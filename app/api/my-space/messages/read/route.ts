import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import { userExists } from "@/lib/messages";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const user = await requireMySpaceUser();
    const body = (await request.json()) as { userId?: unknown };
    const threadUserId = user.role === "admin"
      ? (typeof body.userId === "string" ? body.userId : "")
      : user.id;
    if (!threadUserId || !userExists(threadUserId)) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    const column = user.role === "admin" ? "admin_last_read_at" : "user_last_read_at";
    database.prepare(
      `UPDATE message_threads SET ${column} = ? WHERE user_id = ?`,
    ).run(Date.now(), threadUserId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to update the conversation." },
      { status: 500 },
    );
  }
}
