import { NextResponse } from "next/server";
import { writeAuditEvent } from "@/lib/audit-log";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { executeMinecraftRconCommand } from "@/lib/minecraft-rcon";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import {
  canAccessTerminalConsole,
  findTerminal,
  getTerminalRconConfig,
} from "@/lib/terminals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ terminalId: string }>;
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

  try {
    const user = await requireMySpaceUser();
    userId = user.id;
    ({ terminalId } = await params);

    if (!findTerminal(terminalId) || !canAccessTerminalConsole(user, terminalId)) {
      return NextResponse.json({ error: "Terminal not found." }, { status: 404 });
    }

    const body = (await request.json()) as { command?: unknown };
    const command =
      typeof body.command === "string" ? body.command.trim() : "";

    if (
      command.length < 1 ||
      command.length > 1_000 ||
      /[\0\r\n]/.test(command)
    ) {
      return NextResponse.json(
        { error: "Enter one command of at most 1,000 characters." },
        { status: 400 },
      );
    }

    const response = await executeMinecraftRconCommand(
      getTerminalRconConfig(terminalId),
      command,
    );

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "terminal.command",
      metadata: { terminalId },
    });

    return NextResponse.json({ response });
  } catch (error) {
    if (userId && terminalId) {
      writeAuditEvent({
        actorUserId: userId,
        targetUserId: userId,
        action: "terminal.command",
        outcome: "failure",
        metadata: { terminalId },
      });
    }

    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "The terminal command could not be completed." },
        { status: 502 },
      )
    );
  }
}
