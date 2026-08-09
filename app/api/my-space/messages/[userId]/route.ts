import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { userExists } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    await requireAdmin();
    const { userId } = await params;
    if (!userExists(userId)) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    const participant = database
      .prepare("SELECT id, name, username FROM user WHERE id = ?")
      .get(userId);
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
      .all(userId, before) as { created_at: number }[];
    const hasMore = rows.length > 100;
    const messages = rows.slice(0, 100).reverse();
    return NextResponse.json({
      participant,
      messages,
      hasMore,
      nextCursor: hasMore ? messages[0]?.created_at : null,
    });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to load the conversation." },
      { status: 500 },
    );
  }
}
