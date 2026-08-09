import { open } from "node:fs/promises";
import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import {
  canAccessTerminalConsole,
  findTerminal,
  getTerminalLogFile,
} from "@/lib/terminals";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LOG_BYTES_PER_REQUEST = 64 * 1024;

type RouteContext = {
  params: Promise<{ terminalId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await requireMySpaceUser();
    const { terminalId } = await params;

    if (!findTerminal(terminalId) || !canAccessTerminalConsole(user, terminalId)) {
      return NextResponse.json({ error: "Terminal not found." }, { status: 404 });
    }

    const requestedCursor = new URL(request.url).searchParams.get("cursor");
    const logFile = await getTerminalLogFile(terminalId);

    if (requestedCursor === "end" || requestedCursor === null) {
      writeAuditEvent({
        actorUserId: user.id,
        targetUserId: user.id,
        action: "terminal.open",
        metadata: { terminalId },
      });
      return NextResponse.json({ cursor: logFile.size, text: "" });
    }

    let cursor = Number(requestedCursor);

    if (!Number.isSafeInteger(cursor) || cursor < 0) {
      return NextResponse.json({ error: "Invalid log cursor." }, { status: 400 });
    }

    if (cursor > logFile.size) {
      cursor = 0;
    }

    const bytesToRead = Math.min(
      logFile.size - cursor,
      MAX_LOG_BYTES_PER_REQUEST,
    );

    if (bytesToRead === 0) {
      return NextResponse.json({ cursor, text: "" });
    }

    const file = await open(logFile.path, "r");
    try {
      const buffer = Buffer.alloc(bytesToRead);
      const { bytesRead } = await file.read(buffer, 0, bytesToRead, cursor);
      return NextResponse.json({
        cursor: cursor + bytesRead,
        text: buffer.subarray(0, bytesRead).toString("utf8"),
      });
    } finally {
      await file.close();
    }
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "Live server log is unavailable." },
        { status: 503 },
      )
    );
  }
}
