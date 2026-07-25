import { NextResponse } from "next/server";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { terminals } from "@/lib/terminals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { userId } = await params;
    const user = database
      .prepare("SELECT id, role FROM user WHERE id = ?")
      .get(userId) as { id: string; role: string | null } | undefined;

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const granted = database
      .prepare("SELECT terminal_id FROM terminal_access WHERE user_id = ?")
      .all(userId) as { terminal_id: string }[];
    const grantedIds = new Set(granted.map((row) => row.terminal_id));

    return NextResponse.json({
      terminals: terminals.map((terminal) => ({
        ...terminal,
        granted: user.role === "admin" || grantedIds.has(terminal.id),
        inherited: user.role === "admin",
      })),
    });
  } catch {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const body = (await request.json()) as { terminalIds?: unknown };
    const terminalIds = Array.isArray(body.terminalIds)
      ? body.terminalIds.filter(
          (value): value is string => typeof value === "string",
        )
      : [];
    const knownIds = new Set(terminals.map((terminal) => terminal.id));

    if (
      terminalIds.length !== new Set(terminalIds).size ||
      terminalIds.some((terminalId) => !knownIds.has(terminalId as never))
    ) {
      return NextResponse.json(
        { error: "Invalid terminal selection." },
        { status: 400 },
      );
    }

    const user = database
      .prepare("SELECT id, role FROM user WHERE id = ?")
      .get(userId) as { id: string; role: string | null } | undefined;

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (user.role === "admin") {
      return NextResponse.json(
        { error: "Administrators already have access to every terminal." },
        { status: 400 },
      );
    }

    const replaceAccess = database.transaction(() => {
      database
        .prepare("DELETE FROM terminal_access WHERE user_id = ?")
        .run(userId);
      const grant = database.prepare(
        `
          INSERT INTO terminal_access (
            user_id, terminal_id, granted_by_user_id, granted_at
          )
          VALUES (?, ?, ?, ?)
        `,
      );

      for (const terminalId of terminalIds) {
        grant.run(userId, terminalId, admin.id, Date.now());
      }
    });

    replaceAccess();
    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: userId,
      action: "admin.terminal_access.update",
      metadata: { terminalCount: terminalIds.length },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to update terminal access." },
      { status: 500 },
    );
  }
}
