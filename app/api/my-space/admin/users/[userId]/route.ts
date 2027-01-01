import { forgetInOdysseus } from "@/lib/odysseus";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { auth } from "@/lib/auth";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const body = (await request.json()) as { name?: unknown; email?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";

    if (name.length < 1 || name.length > 100 || !email || email.length > 254) {
      return NextResponse.json(
        { error: "Enter a valid name and email address." },
        { status: 400 },
      );
    }

    const target = database
      .prepare("SELECT id FROM user WHERE id = ?")
      .get(userId) as { id: string } | undefined;

    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await auth.api.adminUpdateUser({
      headers: await headers(),
      body: { userId, data: { name, email: email.toLowerCase() } },
    });

    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: userId,
      action: "admin.user.update",
      metadata: { fields: "name,email" },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to update the account. The email may already be used." },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const target = database
      .prepare("SELECT username, role FROM user WHERE id = ?")
      .get(userId) as { username: string | null; role: string | null } | undefined;
    if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
    if (userId === admin.id || target.role === "admin") {
      return NextResponse.json({ error: "Administrators cannot be deleted here." }, { status: 400 });
    }

    // Sessions, permissions and messages belong to the account and go with it.
    database.transaction(() => {
      database.prepare("DELETE FROM login_security WHERE username = ?").run(target.username ?? "");
      database.prepare("DELETE FROM user WHERE id = ?").run(userId);
    })();
    void forgetInOdysseus(userId);
    writeAuditEvent({
      actorUserId: admin.id,
      action: "admin.user.delete",
      metadata: { username: target.username },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to delete the account." }, { status: 500 });
  }
}
