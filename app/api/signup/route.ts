import { NextResponse } from "next/server";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { countAttempt, createAccount, isSignupOpen, SignupError } from "@/lib/signup";
import { checkSignup, readSignup } from "@/lib/signup-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 4_096;

function refuse(error: string, status: number, field?: string) {
  return NextResponse.json({ error, field }, { status });
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) return refuse("Invalid request origin.", 403);
  if (!isSignupOpen()) return refuse("New accounts are closed right now.", 403);
  const size = Number(request.headers.get("content-length"));
  if (request.headers.get("content-type") !== "application/json" || !(size > 0 && size <= MAX_BODY)) {
    return refuse("Invalid request.", 400);
  }

  try {
    const visitor = countAttempt(request);
    const signup = readSignup(await request.json().catch(() => null));
    if (!signup || signup.trap) return refuse("Invalid request.", 400);
    const problem = checkSignup(signup.values);
    if (problem) return refuse(problem.error, 400, problem.field);
    await createAccount(visitor, signup.values);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    if (error instanceof SignupError) return refuse(error.message, error.status, error.field);
    console.error("Unable to create an account:", error);
    return refuse("Unable to create the account.", 500);
  }
}
