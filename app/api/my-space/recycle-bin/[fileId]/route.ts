import { rename, unlink } from "node:fs/promises";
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

type DeletedFile = {
  id: string;
  stored_name: string;
  size_bytes: number;
};

async function findDeletedFile(userId: string, fileId: string) {
  return database
    .prepare(
      `
        SELECT id, stored_name, size_bytes
        FROM files
        WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL
      `,
    )
    .get(fileId, userId) as DeletedFile | undefined;
}

function hasSafeStoredName(storedName: string) {
  return /^[a-f0-9-]{36}$/i.test(storedName);
}

export async function POST(request: Request, { params }: RouteContext) {
  let recyclePath: string | undefined;
  let uploadPath: string | undefined;

  if (!isTrustedMySpaceRequest(request)) {
  return NextResponse.json(
    { error: "Invalid request origin." },
    { status: 403 },
  );
}
  try {
    const user = await requireMySpaceUser();
    const { fileId } = await params;
    const file = await findDeletedFile(user.id, fileId);

    if (!file || !hasSafeStoredName(file.stored_name)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    recyclePath = path.join(userRecycleBinDirectory(user.id), file.stored_name);
    uploadPath = path.join(userUploadsDirectory(user.id), file.stored_name);

    await rename(recyclePath, uploadPath);

    try {
      // For now, restored files return to the main area.
      database
        .prepare(
          `
            UPDATE files
            SET deleted_at = NULL,
                deleted_from_folder_id = NULL,
                folder_id = NULL
            WHERE id = ? AND user_id = ?
          `,
        )
        .run(file.id, user.id);
    } catch (error) {
      await rename(uploadPath, recyclePath).catch(() => undefined);
      throw error;
    }

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.restore",
      metadata: { fileId: file.id },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to restore the file." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
    if (!isTrustedMySpaceRequest(request)) {
  return NextResponse.json(
    { error: "Invalid request origin." },
    { status: 403 },
  );
}

  try {
    const user = await requireMySpaceUser();
    const { fileId } = await params;
    const file = await findDeletedFile(user.id, fileId);

    if (!file || !hasSafeStoredName(file.stored_name)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const recyclePath = path.join(
      userRecycleBinDirectory(user.id),
      file.stored_name,
    );

    await unlink(recyclePath);

    const removePermanently = database.transaction(() => {
      database
        .prepare("DELETE FROM files WHERE id = ? AND user_id = ?")
        .run(file.id, user.id);

      database
        .prepare(
          `
            UPDATE storage_usage
            SET used_bytes = MAX(used_bytes - ?, 0), updated_at = ?
            WHERE user_id = ?
          `,
        )
        .run(file.size_bytes, Date.now(), user.id);
    });

    removePermanently();

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.delete_permanently",
      metadata: { fileId: file.id, sizeBytes: file.size_bytes },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to permanently delete the file." },
      { status: 500 },
    );
  }
}
