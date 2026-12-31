import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const body = (await request.json()) as { temporaryPassword?: unknown };
    const temporaryPassword =
      typeof body.temporaryPassword === "string"
        ? body.temporaryPassword
        : "";

    if (temporaryPassword.length < 8) {
      return NextResponse.json(
        { error: "The temporary password must be at least 8 characters." },
        { status: 400 },
      );
    }

    const target = database
      .prepare("SELECT id, role FROM user WHERE id = ?")
      .get(userId) as { id: string; role: string | null } | undefined;

    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (target.id === admin.id || target.role === "admin") {
      return NextResponse.json(
        { error: "Administrator passwords cannot be reset here." },
        { status: 400 },
      );
    }

    await auth.api.setUserPassword({
      headers: await headers(),
      body: {
        userId,
        newPassword: temporaryPassword,
      },
    });

    const markTemporaryAndRevokeSessions = database.transaction(() => {
      database
        .prepare(
          `
            INSERT INTO account_security (
              user_id, must_change_password, temporary_password_set_at
            )
            VALUES (?, 1, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              must_change_password = 1,
              temporary_password_set_at = excluded.temporary_password_set_at
          `,
        )
        .run(userId, Date.now());

      // Also the way back in for somebody who lost their phone.
      database.prepare("DELETE FROM twoFactor WHERE userId = ?").run(userId);
      database.prepare("UPDATE user SET twoFactorEnabled = 0 WHERE id = ?").run(userId);
      database.prepare("DELETE FROM session WHERE userId = ?").run(userId);
    });

    markTemporaryAndRevokeSessions();

    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: userId,
      action: "admin.password.reset",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to reset the password." },
      { status: 500 },
    );
  }
}
