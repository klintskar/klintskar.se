import { unlinkSync } from "node:fs";
import path from "node:path";
import { writeAuditEvent } from "./audit-log";
import { database } from "./database";
import { userRecycleBinDirectory } from "./storage";

export const RECYCLE_BIN_RETENTION_DAYS = 30;
export const RECYCLE_BIN_RETENTION_MS =
  RECYCLE_BIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;

type ExpiredFile = {
  id: string;
  user_id: string;
  stored_name: string;
  size_bytes: number;
};

export function purgeExpiredRecycleBinFiles(now = Date.now()) {
  const expiredFiles = database
    .prepare(
      `
        SELECT id, user_id, stored_name, size_bytes
        FROM files
        WHERE deleted_at IS NOT NULL AND deleted_at <= ?
      `,
    )
    .all(now - RECYCLE_BIN_RETENTION_MS) as ExpiredFile[];

  let purged = 0;

  for (const file of expiredFiles) {
    if (!/^[a-f0-9-]{36}$/i.test(file.stored_name)) {
      writeAuditEvent({
        targetUserId: file.user_id,
        action: "recycle.expiry",
        outcome: "failure",
        metadata: { fileId: file.id, reason: "invalid stored name" },
      });
      continue;
    }

    const filePath = path.join(
      userRecycleBinDirectory(file.user_id),
      file.stored_name,
    );

    try {
      unlinkSync(filePath);
    } catch (error) {
      if (
        !error ||
        typeof error !== "object" ||
        !("code" in error) ||
        error.code !== "ENOENT"
      ) {
        writeAuditEvent({
          targetUserId: file.user_id,
          action: "recycle.expiry",
          outcome: "failure",
          metadata: { fileId: file.id, reason: "file removal failed" },
        });
        continue;
      }
    }

    const finalize = database.transaction(() => {
      database
        .prepare("DELETE FROM files WHERE id = ? AND user_id = ?")
        .run(file.id, file.user_id);
      database
        .prepare(
          `
            UPDATE storage_usage
            SET used_bytes = MAX(used_bytes - ?, 0), updated_at = ?
            WHERE user_id = ?
          `,
        )
        .run(file.size_bytes, now, file.user_id);
    });

    try {
      finalize();
      purged += 1;
      writeAuditEvent({
        targetUserId: file.user_id,
        action: "recycle.expired",
        metadata: { fileId: file.id, sizeBytes: file.size_bytes },
      });
    } catch {
      writeAuditEvent({
        targetUserId: file.user_id,
        action: "recycle.expiry",
        outcome: "failure",
        metadata: { fileId: file.id, reason: "database update failed" },
      });
    }
  }

  return purged;
}
