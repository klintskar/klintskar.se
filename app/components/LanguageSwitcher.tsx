"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { translateText } from "@/lib/i18n";

export default function LanguageSwitcher({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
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

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [open]);

  async function choose(nextLocale: Locale) {
    if (nextLocale === locale || saving) {
      setOpen(false);
      return;
    }
    setSaving(true);
    const response = await fetch("/api/language", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: nextLocale }),
    });
    if (response.ok) window.location.reload();
    else setSaving(false);
  }

  return (
    <div ref={container} className="fixed right-3 top-3 z-50 sm:right-5 sm:top-5">
      <button type="button" onClick={() => setOpen((current) => !current)} aria-haspopup="menu" aria-expanded={open} aria-label={translateText(locale, "Choose language")} className="flex items-center gap-2 rounded-full border border-white/15 bg-[#0c1626] px-3 py-2 text-sm font-semibold text-white shadow-lg hover:bg-[#16243a]">
        <span aria-hidden="true">🌐</span>
        <span className="hidden sm:inline">{locale === "sv" ? "Svenska" : "English"}</span>
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label={translateText(locale, "Language")} className="mt-2 min-w-40 rounded-2xl border border-white/15 bg-[#0c1626] p-2 text-white shadow-xl">
          <button role="menuitemradio" aria-checked={locale === "sv"} type="button" disabled={saving} onClick={() => void choose("sv")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10 ${locale === "sv" ? "bg-emerald-400/10 text-emerald-300" : ""}`}><span className="text-xl" aria-hidden="true">🇸🇪</span>Svenska</button>
          <button role="menuitemradio" aria-checked={locale === "en"} type="button" disabled={saving} onClick={() => void choose("en")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10 ${locale === "en" ? "bg-sky-400/10 text-sky-300" : ""}`}><span className="text-xl" aria-hidden="true">🇬🇧</span>English</button>
        </div>
      )}
    </div>
  );
}
