import { NextResponse } from "next/server";
import { listChats, messagesLeft } from "@/lib/ajax";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireMySpaceUser();
    return NextResponse.json({ chats: listChats(user.id), left: messagesLeft(user) });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to load the chats." }, { status: 500 });
  }
}
