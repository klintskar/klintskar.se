import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { deleteWorld, MAX_WORLD_BYTES, parseWorld, readWorld, writeWorld } from "@/lib/games/worlds";
import { findGame } from "@/lib/games/catalogue";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = RouteContext<"/api/games/[game]/worlds/[world]">;

const gameNotFound = () => NextResponse.json({ error: "The game was not found." }, { status: 404 });

/** Reads the save, but stops as soon as it is larger than allowed. */
async function readLimited(request: Request) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_WORLD_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const user = await requireMySpaceUser();
    const { game, world: id } = await params;
    if (!findGame("en", game)) return gameNotFound();
    const world = readWorld(user.id, game, id);
    if (!world) return NextResponse.json({ error: "The world was not found." }, { status: 404 });
    return NextResponse.json(world, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to read the world." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    const { game, world: id } = await params;
    if (!findGame("en", game)) return gameNotFound();
    const text = await readLimited(request);
    if (text === null) return NextResponse.json({ error: "The world is too large." }, { status: 413 });
    const world = parseWorld(text);
    const result = world ? writeWorld(user.id, game, id, world) : "invalid";
    if (result === "invalid") return NextResponse.json({ error: "The world is not valid." }, { status: 400 });
    if (result === "full") return NextResponse.json({ error: "You have too many worlds. Delete one first." }, { status: 409 });
    return NextResponse.json(result);
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to save the world." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    const { game, world } = await params;
    if (!findGame("en", game)) return gameNotFound();
    deleteWorld(user.id, game, world);
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to delete the world." }, { status: 500 });
  }
}
