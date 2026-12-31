import "server-only";
import { createHmac } from "node:crypto";
import { writeAuditEvent } from "./audit-log";
import { auth } from "./auth";
import { database } from "./database";
import type { SignupField, SignupValues } from "./signup-rules";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ATTEMPTS_PER_HOUR = 20;
const ACCOUNTS_PER_VISITOR = 2; // a day
const ACCOUNTS_IN_TOTAL = 20; // a day

export class SignupError extends Error {
  constructor(message: string, public readonly status: number, public readonly field?: SignupField) {
    super(message);
  }
}

export function isSignupOpen() {
  const row = database.prepare("SELECT value FROM site_settings WHERE key = 'signup_open'").get() as
    | { value: string }
    | undefined;
  return row?.value === "1";
}

export function setSignupOpen(open: boolean) {
  database
    .prepare("INSERT INTO site_settings (key, value) VALUES ('signup_open', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(open ? "1" : "0");
}

/** The web server puts the visitor's address last. It is only kept in scrambled form, and for a day. */
function visitorKey(request: Request) {
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  // An IPv6 customer has a whole /64 network to pick addresses from.
  const network = address.includes(":") && !address.includes(".") ? expand(address).slice(0, 4).join(":") : address;
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(`signup:${network}`).digest("base64url");
}

function expand(address: string) {
  const [start, end] = address.toLowerCase().split("::");
  const head = start ? start.split(":") : [];
  const tail = end ? end.split(":") : [];
  return [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail].map((part) => part.replace(/^0+(?=.)/, ""));
}

function count(sql: string, ...values: (string | number)[]) {
  return (database.prepare(`SELECT COUNT(*) AS n FROM signup_attempts WHERE ${sql}`).get(...values) as { n: number }).n;
}

/** Counts every try, before anything slow is done. */
export function countAttempt(request: Request) {
  const visitor = visitorKey(request);
  const now = Date.now();
  database.transaction(() => {
    database.prepare("DELETE FROM signup_attempts WHERE created_at < ?").run(now - DAY);
    if (count("visitor = ? AND created_at > ?", visitor, now - HOUR) >= ATTEMPTS_PER_HOUR) {
      throw new SignupError("Too many attempts. Try again later.", 429);
    }
    database.prepare("INSERT INTO signup_attempts (visitor, created_account, created_at) VALUES (?, 0, ?)").run(visitor, now);
  })();
  return visitor;
}

let busy = false;

/** Creates an account without any permissions. One at a time, because hashing a password takes a lot of memory. */
export async function createAccount(visitor: string, { name, username, email, password }: SignupValues) {
  if (busy) throw new SignupError("Somebody else is creating an account right now. Try again in a moment.", 429);
  busy = true;
  try {
    if (count("visitor = ? AND created_account = 1", visitor) >= ACCOUNTS_PER_VISITOR || count("created_account = 1") >= ACCOUNTS_IN_TOTAL) {
      throw new SignupError("No more accounts can be created today. Try again tomorrow.", 429);
    }
    if (database.prepare("SELECT 1 FROM user WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE").get(username, email)) {
      throw new SignupError("The username or email is already used.", 409, "username");
    }
    const admins = database.prepare("SELECT name FROM user WHERE role = 'admin'").all() as { name: string }[];
    if (admins.some((admin) => admin.name.trim().toLowerCase() === name.toLowerCase())) {
      throw new SignupError("That name is reserved. Choose another one.", 409, "name");
    }

    let userId: string | undefined;
    try {
      // The role and every other field are set here. Nothing but the four checked values comes from the visitor.
      const result = await auth.api.createUser({
        body: { name, email, password, role: "user", data: { username, displayUsername: username } },
      });
      userId = result.user.id;
      database.transaction(() => {
        database.prepare("INSERT INTO self_registered (user_id, created_at) VALUES (?, ?)").run(userId, Date.now());
        database.prepare("INSERT INTO signup_attempts (visitor, created_account, created_at) VALUES (?, 1, ?)").run(visitor, Date.now());
      })();
    } catch (error) {
      // Only this function creates accounts with this name, and never two at once, so this is the unfinished one.
      if (userId) database.prepare("DELETE FROM user WHERE id = ?").run(userId);
      else database.prepare("DELETE FROM user WHERE username = ? AND id NOT IN (SELECT userId FROM account)").run(username);
      throw error;
    }
    writeAuditEvent({ actorUserId: userId, targetUserId: userId, action: "account.register", metadata: { username } });
  } finally {
    busy = false;
  }
}
