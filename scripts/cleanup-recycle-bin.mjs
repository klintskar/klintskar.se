import { unlinkSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dataDirectory = path.resolve(process.env.APP_DATA_DIR ?? "./data");
const database = new Database(path.join(dataDirectory, "app.db"));
database.pragma("foreign_keys = ON");
database.pragma("busy_timeout = 5000");

const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
const expiredFiles = database
  .prepare(
    `
      SELECT id, user_id, stored_name, size_bytes
      FROM files
      WHERE deleted_at IS NOT NULL AND deleted_at <= ?
    `,
  )
  .all(cutoff);

let purged = 0;

for (const file of expiredFiles) {
  if (!/^[a-f0-9-]{36}$/i.test(file.stored_name)) {
    console.error(`Skipped unsafe stored name for file ${file.id}.`);
    continue;
  }

  const filePath = path.join(
    dataDirectory,
    "recycle-bin",
    file.user_id,
    file.stored_name,
  );

  try {
    unlinkSync(filePath);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.error(`Unable to remove recycled file ${file.id}.`);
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
      .run(file.size_bytes, Date.now(), file.user_id);
    database
      .prepare(
        `
          INSERT INTO audit_log (
            actor_user_id, target_user_id, action, outcome, metadata, created_at
          )
          VALUES (NULL, ?, 'recycle.expired', 'success', ?, ?)
        `,
      )
      .run(
        file.user_id,
        JSON.stringify({ fileId: file.id, sizeBytes: file.size_bytes }),
        Date.now(),
      );
  });

  finalize();
  purged += 1;
}

database.close();
console.log(`Purged ${purged} expired recycle-bin file(s).`);
