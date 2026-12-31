import { NextResponse } from "next/server";
import { deleteChat, readChat } from "@/lib/ajax";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ chatId: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const user = await requireMySpaceUser();
    const messages = readChat(user.id, (await params).chatId);
    if (!messages) return NextResponse.json({ error: "The chat was not found." }, { status: 404 });
    return NextResponse.json({ messages });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to load the chat." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    if (!deleteChat(user.id, (await params).chatId)) return NextResponse.json({ error: "The chat was not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to delete the chat." }, { status: 500 });
  }
}
