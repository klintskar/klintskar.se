import { NextResponse } from "next/server";
import { listChats, stopAnswer } from "@/lib/ajax";
import { streamAnswer } from "@/lib/ajax-stream";
import { accessErrorResponse } from "@/lib/api-errors";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ chatId: string }> };

/** Comes back to an answer that is still being made. */
export async function GET(_request: Request, { params }: Context) {
  try {
    const user = await requireMySpaceUser();
    const { chatId } = await params;
    const chat = listChats(user.id).find((item) => item.id === chatId);
    if (!chat) return NextResponse.json({ error: "The chat was not found." }, { status: 404 });
    if (!chat.working) return new Response(null, { status: 204 });
    return streamAnswer(user.id, chat);
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to load the chat." }, { status: 500 });
  }
}

/** Stops the answer. */
export async function DELETE(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    return NextResponse.json({ stopped: stopAnswer(user.id, (await params).chatId) });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to stop the answer." }, { status: 500 });
  }
}
