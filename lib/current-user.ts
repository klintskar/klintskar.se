import { headers } from "next/headers";
import { auth } from "./auth";
import { database } from "./database";

export class AccessError extends Error {
  constructor(
    public readonly reason:
      | "unauthenticated"
      | "forbidden"
      | "password_change_required"
      | "two_factor_required",
  ) {
    super(reason);
  }
}

export async function requireUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    throw new AccessError("unauthenticated");
  }

  return session.user;
}

export function mustChangePassword(userId: string) {
  const row = database
    .prepare(
      "SELECT must_change_password FROM account_security WHERE user_id = ?",
    )
    .get(userId) as { must_change_password: number } | undefined;

  return row?.must_change_password === 1;
}

/** Administrators control everything, so a password alone is not enough for them. */
export function mustSetUpTwoFactor(user: { role?: string | null; twoFactorEnabled?: boolean | null }) {
  return user.role === "admin" && !user.twoFactorEnabled;
}

export async function requireMySpaceUser() {
  const user = await requireUser();

  if (mustChangePassword(user.id)) {
    throw new AccessError("password_change_required");
  }

  if (mustSetUpTwoFactor(user)) {
    throw new AccessError("two_factor_required");
  }

  return user;
}

export async function requireAdmin() {
  const user = await requireMySpaceUser();

  if (user.role !== "admin") {
    throw new AccessError("forbidden");
  }

  return user;
}
