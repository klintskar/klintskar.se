import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { writeAuditEvent } from "@/lib/audit-log";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import {
  getUnreadMessageCount,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES_PER_HOUR,
  userExists,
} from "@/lib/messages";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireMySpaceUser();

    if (user.role === "admin") {
      const threads = database
        .prepare(
          `
            SELECT
              user.id AS user_id,
              user.name,
              user.username,
              message_threads.updated_at,
              (
                SELECT body FROM messages
                WHERE thread_user_id = user.id
                ORDER BY created_at DESC LIMIT 1
              ) AS last_message,
              (
                SELECT COUNT(*) FROM messages
                WHERE thread_user_id = user.id
                  AND sender_user_id = user.id
                  AND created_at > message_threads.admin_last_read_at
              ) AS unread_count
            FROM message_threads
            JOIN user ON user.id = message_threads.user_id
            ORDER BY message_threads.updated_at DESC
          `,
        )
        .all();
      return NextResponse.json({ threads, unreadCount: getUnreadMessageCount(user) });
    }

    const beforeValue = new URL(request.url).searchParams.get("before");
    const before = beforeValue ? Number(beforeValue) : Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(before) || before < 1) {
      return NextResponse.json({ error: "Invalid message cursor." }, { status: 400 });
    }
    const rows = database
      .prepare(
        `
          SELECT messages.id, messages.body, messages.created_at,
            messages.sender_user_id, user.name AS sender_name
          FROM messages
          JOIN user ON user.id = messages.sender_user_id
          WHERE messages.thread_user_id = ? AND messages.created_at < ?
          ORDER BY messages.created_at DESC
          LIMIT 101
        `,
      )
      .all(user.id, before) as { created_at: number }[];
    const hasMore = rows.length > 100;
    const messages = rows.slice(0, 100).reverse();
    return NextResponse.json({
      messages,
      hasMore,
      nextCursor: hasMore ? messages[0]?.created_at : null,
      unreadCount: getUnreadMessageCount(user),
    });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to load messages." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const user = await requireMySpaceUser();
    const body = (await request.json()) as { message?: unknown; userId?: unknown };
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const threadUserId = user.role === "admin"
      ? (typeof body.userId === "string" ? body.userId : "")
      : user.id;

    if (!threadUserId || !userExists(threadUserId)) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    if (!message || message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Messages must be between 1 and ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.` },
        { status: 400 },
      );
    }

    const now = Date.now();
    if (user.role !== "admin") {
      const { sent } = database
        .prepare("SELECT COUNT(*) AS sent FROM messages WHERE sender_user_id = ? AND created_at > ?")
        .get(user.id, now - 60 * 60 * 1000) as { sent: number };
      if (sent >= MAX_MESSAGES_PER_HOUR) {
        return NextResponse.json({ error: "You have sent many messages. Try again in an hour." }, { status: 429 });
      }
    }
    database.transaction(() => {
      database.prepare(
        `
          INSERT INTO message_threads (user_id, created_at, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET updated_at = excluded.updated_at
        `,
      ).run(threadUserId, now, now);
      database.prepare(
        `INSERT INTO messages (id, thread_user_id, sender_user_id, body, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(randomUUID(), threadUserId, user.id, message, now);
      const readColumn = user.role === "admin" ? "admin_last_read_at" : "user_last_read_at";
      database.prepare(
        `UPDATE message_threads SET ${readColumn} = ? WHERE user_id = ?`,
      ).run(now, threadUserId);
    })();

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: threadUserId,
      action: "message.send",
      metadata: { senderRole: user.role === "admin" ? "admin" : "user" },
    });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to send the message." },
      { status: 500 },
    );
  }
}
