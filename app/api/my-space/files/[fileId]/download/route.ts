import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { userUploadsDirectory } from "@/lib/storage";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ fileId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const user = await requireMySpaceUser();
    const { fileId } = await params;

    const file = database
      .prepare(
        `
          SELECT original_name, stored_name
          FROM files
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(fileId, user.id) as
      | { original_name: string; stored_name: string }
      | undefined;

    if (!file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    // Stored names are generated UUIDs, never user-provided paths.
    if (!/^[a-f0-9-]{36}$/i.test(file.stored_name)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const filePath = path.join(userUploadsDirectory(user.id), file.stored_name);
    const fileInfo = await fs.stat(filePath);

    const safeDownloadName = encodeURIComponent(file.original_name);

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.download",
      metadata: { fileId },
    });

    return new Response(
      Readable.toWeb(createReadStream(filePath)) as ReadableStream,
      {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(fileInfo.size),
          "Content-Disposition": `attachment; filename*=UTF-8''${safeDownloadName}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (error) {
  console.error("Download failed:", error);

  return NextResponse.json(
    { error: "Unable to download the file." },
    { status: 500 },
  );
}
}
