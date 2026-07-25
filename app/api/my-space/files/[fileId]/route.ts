import { rename } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import {
  userRecycleBinDirectory,
  userUploadsDirectory,
} from "@/lib/storage";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ fileId: string }>;
};

export async function DELETE(request: Request, { params }: RouteContext) {
  let originalPath: string | undefined;
  let recyclePath: string | undefined;

  if (!isTrustedMySpaceRequest(request)) {
  return NextResponse.json(
    { error: "Invalid request origin." },
    { status: 403 },
  );
}

  try {
    const user = await requireMySpaceUser();
    const { fileId } = await params;

    const file = database
      .prepare(
        `
          SELECT id, stored_name, folder_id
          FROM files
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(fileId, user.id) as
      | { id: string; stored_name: string; folder_id: string | null }
      | undefined;

    if (!file || !/^[a-f0-9-]{36}$/i.test(file.stored_name)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    originalPath = path.join(userUploadsDirectory(user.id), file.stored_name);
    recyclePath = path.join(userRecycleBinDirectory(user.id), file.stored_name);

    // Both locations are under the same data directory, so this is a move,
    // not a duplicate copy.
    await rename(originalPath, recyclePath);

    try {
      database
        .prepare(
          `
            UPDATE files
            SET
              deleted_at = ?,
              deleted_from_folder_id = folder_id,
              folder_id = NULL
            WHERE id = ? AND user_id = ?
          `,
        )
        .run(Date.now(), file.id, user.id);
    } catch (error) {
      // Put the file back if the database update fails.
      await rename(recyclePath, originalPath).catch(() => undefined);
      throw error;
    }

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.recycle",
      metadata: { fileId: file.id },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to move the file to the recycle bin." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const user = await requireMySpaceUser();
    const { fileId } = await params;
    const body = (await request.json()) as { folderId?: unknown };
    const folderId =
      typeof body.folderId === "string" && body.folderId
        ? body.folderId
        : null;

    const file = database
      .prepare(
        `
          SELECT id
          FROM files
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(fileId, user.id);

    if (!file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    if (folderId) {
      const folder = database
        .prepare(
          `
            SELECT id
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
          `,
        )
        .get(folderId, user.id);

      if (!folder) {
        return NextResponse.json(
          { error: "Destination folder not found." },
          { status: 404 },
        );
      }
    }

    database
      .prepare(
        "UPDATE files SET folder_id = ? WHERE id = ? AND user_id = ?",
      )
      .run(folderId, fileId, user.id);

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.move",
      metadata: { fileId, folderId },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to move the file." },
      { status: 500 },
    );
  }
}
