import { NextResponse } from "next/server";
import { AjaxError, MAX_PROMPT_LENGTH, startAnswer } from "@/lib/ajax";
import { isModelReady } from "@/lib/ajax-model";
import { streamAnswer } from "@/lib/ajax-stream";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Asks Ajax something. The answer comes back piece by piece as server-sent events, and goes on if the visitor leaves. */
export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    const body = (await request.json().catch(() => null)) as { message?: unknown; chatId?: unknown } | null;
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const chatId = body?.chatId ?? null;
    if (!message || message.length > MAX_PROMPT_LENGTH || (chatId !== null && typeof chatId !== "string")) {
      return NextResponse.json({ error: "Write a message of at most 4,000 characters." }, { status: 400 });
    }
    if (!(await isModelReady())) {
      return NextResponse.json({ error: "Ajax is not running right now. Try again later." }, { status: 503 });
    }

    return streamAnswer(user.id, startAnswer(user, chatId, message));
  } catch (error) {
    if (error instanceof AjaxError) return NextResponse.json({ error: error.message }, { status: error.status });
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Ajax could not answer. Try again in a while." }, { status: 500 });
  }
}
