import "server-only";
import { database } from "./database";

export const MAX_MESSAGE_LENGTH = 4_000;
export const MAX_MESSAGES_PER_HOUR = 20;

export function getUnreadMessageCount(user: {
  id: string;
  role?: string | null;
}) {
  if (user.role === "admin") {
    const row = database
      .prepare(
        `
          SELECT COUNT(*) AS count
          FROM messages
          JOIN message_threads
            ON message_threads.user_id = messages.thread_user_id
          WHERE messages.sender_user_id = messages.thread_user_id
            AND messages.created_at > message_threads.admin_last_read_at
        `,
      )
      .get() as { count: number };
    return row.count;
  }

  const row = database
    .prepare(
      `
        SELECT COUNT(*) AS count
        FROM messages
        JOIN message_threads
          ON message_threads.user_id = messages.thread_user_id
        WHERE messages.thread_user_id = ?
          AND messages.sender_user_id != ?
          AND messages.created_at > message_threads.user_last_read_at
      `,
    )
    .get(user.id, user.id) as { count: number };
  return row.count;
}

export function userExists(userId: string) {
  return Boolean(
    database
      .prepare("SELECT 1 FROM user WHERE id = ? AND role != 'admin'")
      .get(userId),
  );
}
