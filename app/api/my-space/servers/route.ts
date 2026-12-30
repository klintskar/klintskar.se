import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { callServerManager, ServerManagerError } from "@/lib/server-manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 5 * 1024 * 1024;
// Everything else changes something, or may do so, and is written to the audit log.
const READING = new Set([
  "overview", "log", "files", "read", "history", "standard", "backups", "warnings",
  "options", "mods", "maps", "job", "ark_check",
]);

function text(value: unknown) {
  return typeof value === "string" ? value.slice(0, 120) : null;
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const user = await requireMySpaceUser();
    const raw = await request.text();
    let body: { action?: unknown; data?: unknown };
    try {
      if (raw.length > MAX_BODY) throw new Error("Too large");
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const action = typeof body?.action === "string" ? body.action : "";
    const data =
      body?.data && typeof body.data === "object" && !Array.isArray(body.data)
        ? (body.data as Record<string, unknown>)
        : {};

    // An administrator controls every server, so a password alone is not enough.
    if (user.role === "admin" && !user.twoFactorEnabled) {
      return NextResponse.json(
        { error: "Turn on two-step sign-in first." },
        { status: 403 },
      );
    }

    const audit = (outcome: "success" | "failure") => {
      if (READING.has(action) && !(action === "log" && !data.cursor)) return;
      writeAuditEvent({
        actorUserId: user.id,
        targetUserId: user.id,
        action: `server.${action.replace(/[^a-z_]/g, "").slice(0, 30)}`,
        outcome,
        // Never commands, file contents or passwords.
        metadata: { server: text(data.server), file: text(data.file), task: text(data.task) },
      });
    };

    try {
      const reply = await callServerManager(user, action, data);
      audit("success");
      return NextResponse.json(reply, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      audit("failure");
      throw error;
    }
  } catch (error) {
    if (error instanceof ServerManagerError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return (
      accessErrorResponse(error) ??
      NextResponse.json({ error: "The action failed." }, { status: 500 })
    );
  }
}
