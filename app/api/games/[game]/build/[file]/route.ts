import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { findBuildFile } from "@/lib/games/builds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The files of a game. They are outside public/, because only people with an account may play. */
export async function GET(request: Request, { params }: RouteContext<"/api/games/[game]/build/[file]">) {
  try {
    await requireMySpaceUser();
    const { game, file: name } = await params;
    const file = await findBuildFile(game, name);
    if (!file) return NextResponse.json({ error: "The file was not found." }, { status: 404 });

    // The browser keeps the files and asks every time if they have changed, so a new version is seen at once.
    const headers = { ETag: `W/"${file.version}"`, "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff" };
    if (request.headers.get("if-none-match")?.includes(file.version)) return new Response(null, { status: 304, headers });
    return new Response(Readable.toWeb(createReadStream(file.path, { signal: request.signal })) as ReadableStream, {
      headers: { ...headers, "Content-Type": file.type, "Content-Length": String(file.size) },
    });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "The file was not found." }, { status: 500 });
  }
}
