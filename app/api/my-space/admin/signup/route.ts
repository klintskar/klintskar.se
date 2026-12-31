import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { setSignupOpen } from "@/lib/signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { open?: unknown } | null;
    if (typeof body?.open !== "boolean") return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    setSignupOpen(body.open);
    writeAuditEvent({ actorUserId: admin.id, action: "admin.signup.update", metadata: { open: body.open } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to change the setting." }, { status: 500 });
  }
}
