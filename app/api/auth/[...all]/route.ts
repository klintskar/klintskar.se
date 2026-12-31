import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

// The library has many more addresses, for example for changing names and managing users.
// The site does that in its own routes, with its own checks, so everything it does not use is closed.
const OPEN = new Set([
  "get-session",
  "sign-in/username",
  "sign-out",
  "revoke-other-sessions",
  "two-factor/enable",
  "two-factor/disable",
  "two-factor/verify-totp",
  "two-factor/verify-backup-code",
]);

function only(handle: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    const path = new URL(request.url).pathname.replace(/^\/api\/auth\//, "");
    return OPEN.has(path) ? handle(request) : new Response(null, { status: 404 });
  };
}

export const GET = only(handler.GET);
export const POST = only(handler.POST);
