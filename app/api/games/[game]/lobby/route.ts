import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { findGame } from "@/lib/games/catalogue";
import { lobbiesOf } from "@/lib/games/lobbies";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One action in the multiplayer menu, or just a sign of life. The answer is always what the player may see now. */
export async function POST(request: Request, { params }: RouteContext<"/api/games/[game]/lobby">) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    const { game } = await params;
    if (!findGame("en", game)) return NextResponse.json({ error: "The game was not found." }, { status: 404 });
    const body: unknown = Number(request.headers.get("content-length")) <= 1000 ? await request.json().catch(() => null) : null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    const { action, target } = body as { action?: unknown; target?: unknown };
    return NextResponse.json(
      lobbiesOf(game).act(user.id, user.name, typeof action === "string" ? action : "", target, Date.now()),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
