import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import {
  getServerRights,
  listManagedServers,
  ServerManagerError,
} from "@/lib/server-manager";
import { SERVER_PERMISSIONS, type ServerPermission } from "@/lib/server-permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

function findUser(userId: string) {
  return database.prepare("SELECT id, role FROM user WHERE id = ?").get(userId) as
    | { id: string; role: string | null }
    | undefined;
}

function errorResponse(error: unknown) {
  if (error instanceof ServerManagerError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return (
    accessErrorResponse(error) ??
    NextResponse.json({ error: "Unable to load server access." }, { status: 500 })
  );
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { userId } = await params;
    if (!findUser(userId)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const servers = (await listManagedServers()).map(({ id, name, folder, kind }) => ({
      id, name, folder, kind, missing: false,
    }));
    const rights = getServerRights(userId);
    // Permissions for a server that is gone stay visible, so that they can be removed.
    for (const id of Object.keys(rights)) {
      if (!servers.some((server) => server.id === id)) {
        servers.push({ id, name: id, folder: "", kind: "service", missing: true });
      }
    }
    return NextResponse.json({ servers, rights });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const user = findUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (user.role === "admin") {
      return NextResponse.json(
        { error: "Administrators already have access to every server." },
        { status: 400 },
      );
    }

    const body = (await request.json().catch(() => null)) as { rights?: unknown } | null;
    const wanted = body?.rights;
    const known = new Set([
      ...(await listManagedServers()).map((server) => server.id),
      ...Object.keys(getServerRights(userId)),
    ]);
    const valid =
      wanted !== null && typeof wanted === "object" && !Array.isArray(wanted) &&
      Object.entries(wanted as object).every(
        ([id, list]) =>
          known.has(id) && Array.isArray(list) &&
          new Set(list).size === list.length &&
          list.every((item) => SERVER_PERMISSIONS.includes(item)),
      );
    if (!valid) {
      return NextResponse.json({ error: "Invalid server access." }, { status: 400 });
    }

    const rights = wanted as Record<string, ServerPermission[]>;
    database.transaction(() => {
      database.prepare("DELETE FROM server_access WHERE user_id = ?").run(userId);
      const grant = database.prepare(
        `INSERT INTO server_access
           (user_id, server_id, permission, granted_by_user_id, granted_at)
         VALUES (?, ?, ?, ?, ?)`,
      );
      for (const [id, list] of Object.entries(rights)) {
        for (const permission of list) {
          grant.run(userId, id, permission, admin.id, Date.now());
        }
      }
    })();

    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: userId,
      action: "admin.server_access.update",
      metadata: {
        rights: Object.entries(rights)
          .filter(([, list]) => list.length > 0)
          .map(([id, list]) => `${id}: ${list.join(", ")}`)
          .join("; "),
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
