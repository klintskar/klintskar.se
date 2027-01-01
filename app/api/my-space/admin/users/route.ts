import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";
import { isSignupOpen } from "@/lib/signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CreateUserBody = {
  name?: unknown;
  username?: unknown;
  email?: unknown;
  temporaryPassword?: unknown;
};

export async function GET() {
  try {
    await requireAdmin();

    const users = database
      .prepare(
        `
          SELECT
            user.id,
            user.name,
            user.username,
            user.email,
            user.role,
            user.createdAt AS created_at,
            COALESCE(account_security.must_change_password, 0)
              AS must_change_password,
            CASE WHEN cosycrafts_access.user_id IS NULL THEN 0 ELSE 1 END
              AS cosycrafts_access,
            CASE WHEN ajax_unlimited.user_id IS NULL THEN 0 ELSE 1 END
              AS ajax_unlimited,
            CASE WHEN ajax_priority.user_id IS NULL THEN 0 ELSE 1 END
              AS ajax_priority,
            CASE WHEN user.role = 'admin' THEN 'granted' ELSE COALESCE(ajax_access.state, 'none') END
              AS ajax_access,
            self_registered.created_at AS registered_at
          FROM user
          LEFT JOIN account_security
            ON account_security.user_id = user.id
          LEFT JOIN cosycrafts_access
            ON cosycrafts_access.user_id = user.id
          LEFT JOIN ajax_unlimited
            ON ajax_unlimited.user_id = user.id
          LEFT JOIN ajax_priority
            ON ajax_priority.user_id = user.id
          LEFT JOIN ajax_access
            ON ajax_access.user_id = user.id
          LEFT JOIN self_registered
            ON self_registered.user_id = user.id
          ORDER BY user.name COLLATE NOCASE, user.username COLLATE NOCASE
        `,
      )
      .all();

    return NextResponse.json({ users, signupOpen: isSignupOpen() });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const admin = await requireAdmin();
    const body = (await request.json()) as CreateUserBody;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const temporaryPassword =
      typeof body.temporaryPassword === "string"
        ? body.temporaryPassword
        : "";

    if (name.length < 1 || name.length > 100) {
      return NextResponse.json(
        { error: "Name must be between 1 and 100 characters." },
        { status: 400 },
      );
    }

    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters and use only letters, numbers, underscores, or periods.",
        },
        { status: 400 },
      );
    }

    if (!email || email.length > 254) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (temporaryPassword.length < 8) {
      return NextResponse.json(
        { error: "The temporary password must be at least 8 characters." },
        { status: 400 },
      );
    }

    const requestHeaders = await headers();
    const result = await auth.api.createUser({
      headers: requestHeaders,
      body: {
        name,
        email,
        password: temporaryPassword,
        role: "user",
        data: {
          username,
          displayUsername: username,
        },
      },
    });

    try {
      database
        .prepare(
          `
            INSERT INTO account_security (
              user_id, must_change_password, temporary_password_set_at
            )
            VALUES (?, 1, ?)
          `,
        )
        .run(result.user.id, Date.now());
    } catch (error) {
      database.prepare("DELETE FROM user WHERE id = ?").run(result.user.id);
      throw error;
    }

    writeAuditEvent({
      actorUserId: admin.id,
      targetUserId: result.user.id,
      action: "admin.user.create",
      metadata: { username },
    });

    return NextResponse.json(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          username,
          email: result.user.email,
          role: result.user.role,
          must_change_password: 1,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Unable to create the account. Check that the username and email are unique.",
      },
      { status: 400 },
    );
  }
}
