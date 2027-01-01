import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { requestAccess } from "@/lib/ajax";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Asks the administrators to be let in to Ajax. Asking again changes nothing. */
export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    const { access, added } = requestAccess(user);
    if (added) writeAuditEvent({ actorUserId: user.id, targetUserId: user.id, action: "ajax.access.request", metadata: {} });
    return NextResponse.json({ access });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to send the request." }, { status: 500 });
  }
}
