import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { LANGUAGE_COOKIE, type Locale } from "@/lib/i18n";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { locale?: unknown } | null;
  const locale = body?.locale;
  if (locale !== "en" && locale !== "sv") {
    return NextResponse.json({ error: "Unsupported language." }, { status: 400 });
  }
  (await cookies()).set(LANGUAGE_COOKIE, locale satisfies Locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
  return NextResponse.json({ success: true });
}
