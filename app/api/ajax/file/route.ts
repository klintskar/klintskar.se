import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { accessOf } from "@/lib/ajax";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { openOdysseusFile } from "@/lib/odysseus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Downloads a file that Ajax has made for the person who asks. It is never shown as a page on this website. */
export async function GET(request: Request) {
  try {
    const user = await requireMySpaceUser();
    const name = new URL(request.url).searchParams.get("name") ?? "";
    if (accessOf(user) !== "granted" || !name || name.length > 500) return NextResponse.json({ error: "The file was not found." }, { status: 404 });
    const file = await openOdysseusFile(user.id, name, request.signal);
    if (!file) return NextResponse.json({ error: "The file was not found." }, { status: 404 });
    return new Response(Readable.toWeb(file) as ReadableStream, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": file.headers["content-length"] ?? "",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name.split("/").pop() ?? "file")}`,
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "The file was not found." }, { status: 500 });
  }
}
