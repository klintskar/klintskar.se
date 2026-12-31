import { NextResponse } from "next/server";
import { AjaxError, answer, MAX_PROMPT_LENGTH, startAnswer, type AjaxEvent } from "@/lib/ajax";
import { isModelReady } from "@/lib/ajax-model";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Asks Ajax something. The answer comes back piece by piece as server-sent events. */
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

    const chat = startAnswer(user, chatId, message);
    const stop = new AbortController();
    const signal = AbortSignal.any([request.signal, stop.signal, AbortSignal.timeout(10 * 60 * 1000)]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const put = (text: string) => { try { controller.enqueue(encoder.encode(text)); } catch { stop.abort(); } };
        const alive = setInterval(() => put(": \n\n"), 15_000);
        await answer(user, chat, signal, (event: AjaxEvent) => put(`data: ${JSON.stringify(event)}\n\n`));
        clearInterval(alive);
        try { controller.close(); } catch { /* The visitor has already left. */ }
      },
      cancel() { stop.abort(); },
    });
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform" },
    });
  } catch (error) {
    if (error instanceof AjaxError) return NextResponse.json({ error: error.message }, { status: error.status });
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Ajax could not answer. Try again in a while." }, { status: 500 });
  }
}
