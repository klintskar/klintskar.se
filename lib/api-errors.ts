import { NextResponse } from "next/server";
import { AccessError } from "./current-user";

export function accessErrorResponse(error: unknown) {
  if (!(error instanceof AccessError)) {
    return null;
  }

  if (error.reason === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  if (error.reason === "password_change_required") {
    return NextResponse.json(
      { error: "Password change required." },
      { status: 403 },
    );
  }

  if (error.reason === "two_factor_required") {
    return NextResponse.json(
      { error: "Turn on two-step sign-in first." },
      { status: 403 },
    );
  }

  return NextResponse.json({ error: "Forbidden." }, { status: 403 });
}
