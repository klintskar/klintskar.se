import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { mustChangePassword, requireUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const user = await requireUser();

    if (!mustChangePassword(user.id)) {
      return NextResponse.json(
        { error: "A password change is not required." },
        { status: 400 },
      );
    }

    const body = (await request.json()) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Enter your temporary password." },
        { status: 400 },
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "The new password must be at least 8 characters." },
        { status: 400 },
      );
    }

    await auth.api.changePassword({
      headers: await headers(),
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      },
    });

    database
      .prepare(
        `
          UPDATE account_security
          SET
            must_change_password = 0,
            temporary_password_set_at = NULL,
            password_changed_at = ?
          WHERE user_id = ?
        `,
      )
      .run(Date.now(), user.id);

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "password.change",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "The temporary password was incorrect." },
      { status: 400 },
    );
  }
}
