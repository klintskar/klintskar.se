import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, twoFactor, username } from "better-auth/plugins";
import { database } from "./database";
import {
  isAccountLocked,
  recordFailedLogin,
  resetFailedLogins,
} from "./login-security";
import { hashPassword, verifyPassword } from "./password";
import { writeAuditEvent } from "./audit-log";

function getUsername(body: unknown) {
  if (!body || typeof body !== "object") {
    return null;
  }

  const username = (body as Record<string, unknown>).username;

  return typeof username === "string" ? username : null;
}

export const auth = betterAuth({
  appName: "Klintskär",
  database,

  baseURL: process.env.BETTER_AUTH_URL,

  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  ],

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    password: {
      hash: hashPassword,
      verify: verifyPassword,
    },
  },

  rateLimit: {
    enabled: true,
    window: 15 * 60,
    max: 100,
    customRules: {
      "/sign-in/username": {
        window: 15 * 60,
        max: 20,
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/username") {
        return;
      }

      const username = getUsername(ctx.body);

      if (username && isAccountLocked(username)) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Invalid username or password.",
        });
      }
    }),

    after: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path === "/two-factor/verify-totp" ||
        ctx.path === "/two-factor/verify-backup-code"
      ) {
        const verified = ctx.context.newSession;
        writeAuditEvent({
          actorUserId: verified?.user.id,
          targetUserId: verified?.user.id,
          action: "auth.two_factor",
          outcome: verified ? "success" : "failure",
        });
        return;
      }

      if (ctx.path !== "/sign-in/username") {
        return;
      }

      const username = getUsername(ctx.body);

      if (!username) {
        return;
      }

      if (ctx.context.newSession) {
        resetFailedLogins(username);
        writeAuditEvent({
          actorUserId: ctx.context.newSession.user.id,
          targetUserId: ctx.context.newSession.user.id,
          action: "auth.login",
        });
      } else {
        recordFailedLogin(username);
        const user = database
          .prepare("SELECT id FROM user WHERE username = ? COLLATE NOCASE")
          .get(username) as { id: string } | undefined;
        writeAuditEvent({
          targetUserId: user?.id,
          action: "auth.login",
          outcome: "failure",
        });
      }
    }),
  },

  plugins: [
    username(),
    admin(),
    twoFactor(),
    nextCookies(),
  ],
});
