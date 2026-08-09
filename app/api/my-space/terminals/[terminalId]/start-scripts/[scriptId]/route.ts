import { NextResponse } from "next/server";
import { writeAuditEvent } from "@/lib/audit-log";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { runTerminalStartScript } from "@/lib/server-start-scripts";
import { canAccessTerminalScript, findTerminal } from "@/lib/terminals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ terminalId: string; scriptId: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  let userId: string | undefined;
  let terminalId: string | undefined;
  let scriptId: string | undefined;

  try {
    const user = await requireMySpaceUser();
    userId = user.id;
    ({ terminalId, scriptId } = await params);

    if (
      !findTerminal(terminalId) ||
      !canAccessTerminalScript(user, terminalId, scriptId)
    ) {
      return NextResponse.json({ error: "Server not found." }, { status: 404 });
    }

    const started = await runTerminalStartScript(terminalId, scriptId);

    if (!started) {
      return NextResponse.json({ error: "Action not found." }, { status: 404 });
    }

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "terminal.start_script",
      metadata: { terminalId, scriptId },
    });

    return NextResponse.json({ message: "Server launch requested." });
  } catch (error) {
    if (userId && terminalId && scriptId) {
      writeAuditEvent({
        actorUserId: userId,
        targetUserId: userId,
        action: "terminal.start_script",
        outcome: "failure",
        metadata: { terminalId, scriptId },
      });
    }

    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "The server action could not be completed." },
        { status: 502 },
      )
    );
  }
}
