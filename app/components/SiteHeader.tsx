"use client";

import Link from "next/link";
import { useLanguage } from "./LanguageRuntime";

export type SiteSection = "home" | "my-space" | "games" | "ajax" | "server-status" | "bilum-map" | "information";

const navigation = [
  { label: "Home", href: "/", key: "home" },
  { label: "My space", href: "/my-space", key: "my-space" },
  { label: "Games", href: "/games", key: "games" },
  { label: "Ajax", href: "/ajax", key: "ajax" },
  { label: "Server status", href: "/status", key: "server-status" },
  { label: "BILUM map", href: "/bilum-map", key: "bilum-map" },
  { label: "Information", href: "/information", key: "information" },
];

export default function SiteHeader({ active }: { active?: SiteSection }) {
  const { t } = useLanguage();
  const activeClass = "bg-white text-slate-950";
  const idleClass = "text-slate-200 hover:bg-white/15 hover:text-white";
  return (
    <header className="flex flex-col gap-5 border-b border-white/15 pb-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href="/"
        className="text-3xl font-bold tracking-tight text-white"
      >
        Klintskär<span className="text-sky-400">.</span>
      </Link>

      <nav className="flex flex-wrap gap-2 pr-12 sm:pr-0" aria-label={t("Main navigation")}>
        {navigation.map((item) => {
          const isActive = item.key === active;

          return (
            <Link
              key={item.key}
              href={item.href}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                isActive
                  ? activeClass
                  : idleClass
              }`}
            >
              {t(item.label)}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
