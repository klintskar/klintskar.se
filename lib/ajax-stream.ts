import { followAnswer, type AjaxEvent } from "./ajax";

/** Shows an answer while it is being made. Leaving the stream does not stop the answer. */
export function streamAnswer(userId: string, chat: { id: string; title: string }) {
  const encoder = new TextEncoder();
  let leave: (() => void) | null = null;
  let alive: NodeJS.Timeout | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const end = () => {
        clearInterval(alive);
        leave?.();
        try { controller.close(); } catch { /* The visitor has already left. */ }
      };
      const put = (text: string) => { try { controller.enqueue(encoder.encode(text)); } catch { end(); } };
      const send = (event: AjaxEvent) => {
        put(`data: ${JSON.stringify(event)}\n\n`);
        if (event.type === "done") end();
      };
      alive = setInterval(() => put(": \n\n"), 15_000);
      send({ type: "chat", id: chat.id, title: chat.title });
      leave = followAnswer(userId, chat.id, send);
      if (!leave) end();
    },
    cancel() {
      clearInterval(alive);
      leave?.();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}
