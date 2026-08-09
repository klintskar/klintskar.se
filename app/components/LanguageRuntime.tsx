"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n";
import { translateText } from "@/lib/i18n";

type LanguageContextValue = {
  locale: Locale;
  t: (value: string) => string;
  formatDate: (value: Date | number) => string;
  formatDateTime: (value: Date | number) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export default function LanguageRuntime({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const formattingLocale = locale === "sv" ? "sv-SE" : "en-GB";
  return (
    <LanguageContext.Provider
      value={{
        locale,
        t: (value) => translateText(locale, value),
        formatDate: (value) => new Date(value).toLocaleDateString(formattingLocale),
        formatDateTime: (value) => new Date(value).toLocaleString(formattingLocale),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageRuntime.");
  return context;
}
