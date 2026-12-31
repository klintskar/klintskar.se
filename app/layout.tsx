import type { Metadata } from "next";
import { cookies } from "next/headers";
import LanguageRuntime from "./components/LanguageRuntime";
import LanguageSwitcher from "./components/LanguageSwitcher";
import { LANGUAGE_COOKIE, type Locale } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Klintskär",
  description:
    "Jacob Klintskär's personal website and self-hosted learning project.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const savedLocale = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  const locale: Locale = savedLocale === "sv" ? "sv" : "en";

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <LanguageRuntime locale={locale}>
          <LanguageSwitcher locale={locale} chosen={Boolean(savedLocale)} />
          {children}
        </LanguageRuntime>
      </body>
    </html>
  );
}
