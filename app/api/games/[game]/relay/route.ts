import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { lobbiesOf, relay } from "@/lib/games/lobbies";
import { findGame } from "@/lib/games/catalogue";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 600_000;
const MAX_MESSAGES = 300;
const MAX_BEHIND = 3_000_000; // bytes waiting for somebody whose connection is too slow

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Messages to the others in the lobby: { seq, messages: [[to, text, passing]] }. */
export async function POST(request: Request, { params }: RouteContext<"/api/games/[game]/relay">) {
  if (!isTrustedMySpaceRequest(request)) return refuse("Invalid request origin.", 403);
  try {
    const user = await requireMySpaceUser();
    const { game } = await params;
    if (!findGame("en", game)) return refuse("The game was not found.", 404);
    const body = Number(request.headers.get("content-length") ?? Infinity) <= MAX_BODY ? await request.json().catch(() => null) : null;
    if (!Number.isSafeInteger(body?.seq) || !Array.isArray(body.messages) || body.messages.length > MAX_MESSAGES) return refuse("Invalid request.", 400);
    const now = Date.now();
    const me = lobbiesOf(game).route(user.id, "all");
    if (!me) return refuse("You are not in a lobby.", 409);
    if (relay().isNew(me.id, body.seq, now)) {
      for (const message of body.messages) {
        if (!Array.isArray(message) || typeof message[1] !== "string") continue;
        const route = lobbiesOf(game).route(user.id, message[0]);
        if (route) relay().send(route.ids, route, message[1], message[2] === true, now);
      }
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return accessErrorResponse(error) ?? refuse("Something went wrong.", 500);
  }
}

/** Messages from the others, as they come. The browser connects again by itself and says what it got last. */
export async function GET(request: Request, { params }: RouteContext<"/api/games/[game]/relay">) {
  try {
    const user = await requireMySpaceUser();
    const { game } = await params;
    if (!findGame("en", game)) return refuse("The game was not found.", 404);
    const me = lobbiesOf(game).route(user.id, "");
    if (!me) return refuse("You are not in a lobby.", 409);
    const last = request.headers.get("last-event-id");
    const after = last && /^\d{1,12}$/.test(last) ? Number(last) : null;

    const encoder = new TextEncoder();
    let leave = () => {};
    let alive: NodeJS.Timeout | undefined;
    const stop = () => {
      clearInterval(alive);
      leave();
    };
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const put = (event: string) => {
          try {
            controller.enqueue(encoder.encode(event));
            if ((controller.desiredSize ?? 0) < -MAX_BEHIND) {
              stop();
              controller.close();
            }
          } catch {
            stop(); // the player has already left
          }
        };
        put("retry: 1000\n\n");
        alive = setInterval(() => put(": \n\n"), 15_000);
        leave = relay().listen(me.id, after, put, Date.now());
      },
      cancel: stop,
    }, new ByteLengthQueuingStrategy({ highWaterMark: 65_536 }));
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform" },
    });
  } catch (error) {
    return accessErrorResponse(error) ?? refuse("Something went wrong.", 500);
  }
}
