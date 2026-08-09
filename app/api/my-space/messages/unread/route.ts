import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { getUnreadMessageCount } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireMySpaceUser();
    return NextResponse.json({ unreadCount: getUnreadMessageCount(user) });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json(
      { error: "Unable to load unread messages." },
      { status: 500 },
    );
  }
}
