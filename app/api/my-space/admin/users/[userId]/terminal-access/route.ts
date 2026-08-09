import { NextResponse } from "next/server";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { getTerminalStartScripts, terminals } from "@/lib/terminals";
import { accessErrorResponse } from "@/lib/api-errors";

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
    const grantedScripts = database
      .prepare(
        "SELECT terminal_id, script_id FROM terminal_script_access WHERE user_id = ?",
      )
      .all(userId) as { terminal_id: string; script_id: string }[];
    const grantedScriptKeys = new Set(
      grantedScripts.map((row) => `${row.terminal_id}:${row.script_id}`),
    );

    return NextResponse.json({
      terminals: terminals.map((terminal) => ({
        id: terminal.id,
        name: terminal.name,
        consoleGranted: user.role === "admin" || grantedIds.has(terminal.id),
        inherited: user.role === "admin",
        scripts: getTerminalStartScripts(terminal.id).map((script) => ({
          id: script.id,
          name: script.name,
          granted:
            user.role === "admin" ||
            grantedScriptKeys.has(`${terminal.id}:${script.id}`),
        })),
      })),
    });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to load server access." },
      { status: 500 },
    );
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
    const body = (await request.json()) as { permissions?: unknown };
    const permissions = Array.isArray(body.permissions) ? body.permissions : [];
    const valid = permissions.length === terminals.length && permissions.every(
      (entry) => {
        if (!entry || typeof entry !== "object") return false;
        const item = entry as { terminalId?: unknown; consoleGranted?: unknown; scriptIds?: unknown };
        if (
          typeof item.terminalId !== "string" ||
          typeof item.consoleGranted !== "boolean" ||
          !Array.isArray(item.scriptIds) ||
          item.scriptIds.some((id) => typeof id !== "string")
        ) return false;
        const terminal = terminals.find((candidate) => candidate.id === item.terminalId);
        if (!terminal) return false;
        const knownScripts = new Set(getTerminalStartScripts(terminal.id).map((script) => script.id));
        return item.scriptIds.length === new Set(item.scriptIds).size &&
          item.scriptIds.every((id) => knownScripts.has(id as string));
      },
    );

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid server-tool selection." },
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
      database
        .prepare("DELETE FROM terminal_script_access WHERE user_id = ?")
        .run(userId);
      const grantConsole = database.prepare(
        `
          INSERT INTO terminal_access (
            user_id, terminal_id, granted_by_user_id, granted_at
          )
          VALUES (?, ?, ?, ?)
        `,
      );
      const grantScript = database.prepare(
        `INSERT INTO terminal_script_access (
           user_id, terminal_id, script_id, granted_by_user_id, granted_at
         ) VALUES (?, ?, ?, ?, ?)`,
      );

      for (const rawPermission of permissions) {
        const permission = rawPermission as {
          terminalId: string;
          consoleGranted: boolean;
          scriptIds: string[];
        };
        const now = Date.now();
        if (permission.consoleGranted) {
          grantConsole.run(userId, permission.terminalId, admin.id, now);
        }
        for (const scriptId of permission.scriptIds) {
          grantScript.run(userId, permission.terminalId, scriptId, admin.id, now);
        }
      }
    });

    replaceAccess();
    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: userId,
      action: "admin.terminal_access.update",
      metadata: {
        consoleCount: permissions.filter((entry) =>
          (entry as { consoleGranted: boolean }).consoleGranted,
        ).length,
        scriptCount: permissions.reduce(
          (count, entry) =>
            count + (entry as { scriptIds: string[] }).scriptIds.length,
          0,
        ),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to update server access." },
      { status: 500 },
    );
  }
}
