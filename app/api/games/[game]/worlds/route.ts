import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { listWorlds } from "@/lib/games/worlds";
import { findGame } from "@/lib/games/catalogue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in player's own worlds, the last played first. */
export async function GET(_request: Request, { params }: RouteContext<"/api/games/[game]/worlds">) {
  try {
    const user = await requireMySpaceUser();
    const { game } = await params;
    if (!findGame("en", game)) return NextResponse.json({ error: "The game was not found." }, { status: 404 });
    return NextResponse.json({ worlds: listWorlds(user.id, game) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to read the worlds." }, { status: 500 });
  }
}
