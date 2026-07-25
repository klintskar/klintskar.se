import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { userUploadsDirectory } from "@/lib/storage";
import path from "node:path";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";
import { purgeExpiredRecycleBinFiles } from "@/lib/recycle-bin-cleanup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1 GiB
const STORAGE_LIMIT = 10 * 1024 * 1024 * 1024; // 10 GiB

function safeDisplayName(name: string) {
  return name
    .replace(/[\\/\0]/g, "_")
    .trim()
    .slice(0, 200);
}

function reserveStorage(userId: string, fileSize: number) {
  const reserve = database.transaction(() => {
    const current = database
      .prepare(
        "SELECT used_bytes FROM storage_usage WHERE user_id = ?",
      )
      .get(userId) as { used_bytes: number } | undefined;

    const usedBytes = current?.used_bytes ?? 0;

    if (usedBytes + fileSize > STORAGE_LIMIT) {
      return false;
    }

    database
      .prepare(
        `
          INSERT INTO storage_usage (user_id, used_bytes, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            used_bytes = excluded.used_bytes,
            updated_at = excluded.updated_at
        `,
      )
      .run(userId, usedBytes + fileSize, Date.now());

    return true;
  });

  return reserve();
}

function releaseStorage(userId: string, fileSize: number) {
  database
    .prepare(
      `
        UPDATE storage_usage
        SET used_bytes = MAX(used_bytes - ?, 0), updated_at = ?
        WHERE user_id = ?
      `,
    )
    .run(fileSize, Date.now(), userId);
}

export async function POST(request: Request) {
  let storedFilePath: string | undefined;
  let userId: string | undefined;
  let fileSize = 0;

  if (!isTrustedMySpaceRequest(request)) {
  return NextResponse.json(
    { error: "Invalid request origin." },
    { status: 403 },
  );
  }

  try {
    const user = await requireMySpaceUser();
    userId = user.id;
    purgeExpiredRecycleBinFiles();

    const formData = await request.formData();
    const uploadedFile = formData.get("file");
    const requestedFolderId = formData.get("folderId");
    const folderId =
      typeof requestedFolderId === "string" && requestedFolderId
        ? requestedFolderId
        : null;

    if (!(uploadedFile instanceof File)) {
      return NextResponse.json({ error: "Choose a file first." }, { status: 400 });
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

    const displayName = safeDisplayName(uploadedFile.name);

    if (!displayName) {
      return NextResponse.json({ error: "The file name is invalid." }, { status: 400 });
    }

    if (uploadedFile.size < 1) {
      return NextResponse.json({ error: "Empty files cannot be uploaded." }, { status: 400 });
    }

    if (uploadedFile.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Each file must be 1 GiB or smaller." },
        { status: 400 },
      );
    }

    fileSize = uploadedFile.size;

    if (!reserveStorage(user.id, fileSize)) {
      return NextResponse.json(
        { error: "This upload would exceed your 10 GiB storage limit." },
        { status: 413 },
      );
    }

    const storedName = randomUUID();
    const fileId = randomUUID();
    storedFilePath = path.join(userUploadsDirectory(user.id), storedName);

    await writeFile(storedFilePath, Buffer.from(await uploadedFile.arrayBuffer()));

    database
      .prepare(
        `
          INSERT INTO files (
            id, user_id, folder_id, original_name, stored_name,
            mime_type, size_bytes, created_at, deleted_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
        `,
      )
      .run(
        fileId,
        user.id,
        folderId,
        displayName,
        storedName,
        uploadedFile.type || "application/octet-stream",
        fileSize,
        Date.now(),
      );

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "file.upload",
      metadata: { fileId, folderId, sizeBytes: fileSize },
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch {
    if (storedFilePath) {
      await unlink(storedFilePath).catch(() => undefined);
    }

    if (userId && fileSize > 0) {
      releaseStorage(userId, fileSize);
    }

    if (userId) {
      writeAuditEvent({
        actorUserId: userId,
        targetUserId: userId,
        action: "file.upload",
        outcome: "failure",
      });
    }

    return NextResponse.json(
      { error: "The upload could not be completed." },
      { status: 500 },
    );
  }
}
