"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { translateText } from "@/lib/i18n";

const LANGUAGES: { locale: Locale; flag: string; name: string }[] = [
  { locale: "sv", flag: "🇸🇪", name: "Svenska" },
  { locale: "en", flag: "🇬🇧", name: "English" },
];

/** The usual sign for translation: a Chinese character next to a Latin A. */
function TranslateIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
    </svg>
  );
}

function saveLanguage(locale: Locale) {
  return fetch("/api/language", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
  });
}

export default function LanguageSwitcher({ locale, chosen }: { locale: Locale; chosen: boolean }) {
  const [hint, setHint] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (container.current?.contains(event.target as Node)) return;
      setOpen(false);
      setHint(false);
    }
    function closeWithEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        container.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, []);

  // Visitors who have never chosen a language get a short reminder that they can.
  useEffect(() => {
    if (chosen) return;
    const show = setTimeout(() => setHint(true), 1200);
    const hide = setTimeout(() => setHint(false), 14000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [chosen]);

  // Keeping the current language is also a choice, so the reminder does not come back.
  function keep() {
    setHint(false);
    void saveLanguage(locale).catch(() => undefined);
  }

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [open]);

  async function choose(nextLocale: Locale) {
    if (nextLocale === locale || saving) {
      setOpen(false);
      if (!saving) keep();
      return;
    }
    setSaving(true);
    const response = await saveLanguage(nextLocale).catch(() => null);
    if (response?.ok) window.location.reload();
    else setSaving(false);
  }

  return (
    <div ref={container} className="fixed right-3 top-3 z-50 sm:right-5 sm:top-5">
      <button type="button" onClick={() => { setHint(false); setOpen((current) => !current); }} aria-haspopup="menu" aria-expanded={open} aria-label={translateText(locale, "Choose language")} className={`ml-auto flex items-center gap-2 rounded-full border bg-[#0c1626] px-3 py-2 text-sm font-semibold text-white shadow-lg hover:bg-[#16243a] ${hint ? "language-pulse border-emerald-400" : "border-white/15"}`}>
        <TranslateIcon className="h-5 w-5" />
        <span className="sm:hidden">{locale.toUpperCase()}</span>
        <span className="hidden sm:inline">{locale === "sv" ? "Svenska" : "English"}</span>
      </button>
      {hint && !open && (
        <div role="group" aria-label={translateText(locale, "Choose language")} className="language-hint absolute right-0 top-full mt-3 w-max rounded-2xl border border-emerald-400/60 bg-[#0c1626] p-3 text-white shadow-2xl">
          <span aria-hidden="true" className="absolute -top-[7px] right-7 h-3 w-3 rotate-45 border-l border-t border-emerald-400/60 bg-[#0c1626]" />
          <div className="flex items-center gap-2">
            {LANGUAGES.map((language) => (
              <button key={language.locale} type="button" lang={language.locale} disabled={saving} onClick={() => void choose(language.locale)} className={`flex flex-col items-center gap-1 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-white/10 ${language.locale === locale ? "border-emerald-400/60 bg-emerald-400/10" : "border-white/15"}`}>
                <span className="text-3xl leading-none" aria-hidden="true">{language.flag}</span>
                {language.name}
              </button>
            ))}
            <button type="button" onClick={keep} aria-label={translateText(locale, "Close")} className="self-start rounded-full px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white">✕</button>
          </div>
        </div>
      )}
      {open && (
        <div ref={menu} role="menu" aria-label={translateText(locale, "Language")} className="mt-2 min-w-40 rounded-2xl border border-white/15 bg-[#0c1626] p-2 text-white shadow-xl">
          <button role="menuitemradio" aria-checked={locale === "sv"} type="button" disabled={saving} onClick={() => void choose("sv")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10 ${locale === "sv" ? "bg-emerald-400/10 text-emerald-300" : ""}`}><span className="text-xl" aria-hidden="true">🇸🇪</span>Svenska</button>
          <button role="menuitemradio" aria-checked={locale === "en"} type="button" disabled={saving} onClick={() => void choose("en")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10 ${locale === "en" ? "bg-sky-400/10 text-sky-300" : ""}`}><span className="text-xl" aria-hidden="true">🇬🇧</span>English</button>
        </div>
      )}
    </div>
  );
}
