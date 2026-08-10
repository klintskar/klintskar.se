import path from "node:path";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { cosyCraftsImagesDirectory } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ productId: string }> }) {
  try {
    const { productId } = await params;
    const image = database.prepare(
      "SELECT image_stored_name, image_mime_type, updated_at FROM cosycrafts_products WHERE id = ?",
    ).get(productId) as { image_stored_name: string; image_mime_type: string; updated_at: number } | undefined;
    if (!image || !/^[a-f0-9-]{36}$/i.test(image.image_stored_name)) {
      return NextResponse.json({ error: "Image not found." }, { status: 404 });
    }
    const filePath = path.join(cosyCraftsImagesDirectory, image.image_stored_name);
    const fileInfo = await stat(filePath);
    return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, {
      headers: {
        "Content-Type": image.image_mime_type,
        "Content-Length": String(fileInfo.size),
        "Cache-Control": "public, max-age=3600, must-revalidate",
        "Last-Modified": new Date(image.updated_at).toUTCString(),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
}
