import "server-only";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, translateText, type Locale } from "./i18n";

export async function getServerLocale(): Promise<Locale> {
  return (await cookies()).get(LANGUAGE_COOKIE)?.value === "sv" ? "sv" : "en";
}

export async function getServerTranslator() {
  const locale = await getServerLocale();
  return { locale, t: (value: string) => translateText(locale, value) };
}
