import { database } from "./database";

const MAX_FAILED_ATTEMPTS = 10;
const LOCK_DURATION_MS = 60 * 60 * 1000;

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

export function isAccountLocked(username: string) {
  const normalized = normalizeUsername(username);

  const row = database
    .prepare(
      "SELECT locked_until FROM login_security WHERE username = ?",
    )
    .get(normalized) as { locked_until: number | null } | undefined;

  return Boolean(row?.locked_until && row.locked_until > Date.now());
}

export function recordFailedLogin(username: string) {
  const normalized = normalizeUsername(username);

  // Do not keep lockout records for usernames that do not exist.
  const user = database
    .prepare("SELECT id FROM user WHERE username = ? COLLATE NOCASE")
    .get(normalized);

  if (!user) {
    return;
  }

  const now = Date.now();

  const transaction = database.transaction(() => {
    const current = database
      .prepare(
        "SELECT failed_count, locked_until FROM login_security WHERE username = ?",
      )
      .get(normalized) as
      | { failed_count: number; locked_until: number | null }
      | undefined;

    const previousLockExpired =
      current?.locked_until !== null &&
      current?.locked_until !== undefined &&
      current.locked_until <= now;

    const failedCount =
      !current || previousLockExpired ? 1 : current.failed_count + 1;

    const lockedUntil =
      failedCount >= MAX_FAILED_ATTEMPTS ? now + LOCK_DURATION_MS : null;

    database
      .prepare(
        `
          INSERT INTO login_security (
            username, failed_count, locked_until, updated_at
          )
          VALUES (?, ?, ?, ?)
          ON CONFLICT(username) DO UPDATE SET
            failed_count = excluded.failed_count,
            locked_until = excluded.locked_until,
            updated_at = excluded.updated_at
        `,
      )
      .run(normalized, failedCount, lockedUntil, now);
  });

  transaction();
}

export function resetFailedLogins(username: string) {
  database
    .prepare("DELETE FROM login_security WHERE username = ?")
    .run(normalizeUsername(username));
}