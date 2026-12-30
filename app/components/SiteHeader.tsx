"use client";

import Link from "next/link";
import { useLanguage } from "./LanguageRuntime";

type SiteHeaderProps = {
  active?: "home" | "my-space" | "server-status" | "bilum-map" | "information";
  dark?: boolean;
};

const navigation = [
  { label: "Home", href: "/", key: "home" },
  { label: "My space", href: "/my-space", key: "my-space" },
  { label: "Server status", href: "/status", key: "server-status" },
  { label: "BILUM map", href: "/bilum-map", key: "bilum-map" },
  { label: "Information", href: "/information", key: "information" },
];

export default function SiteHeader({ active, dark }: SiteHeaderProps) {
  const { t } = useLanguage();
  const activeClass = dark ? "bg-white text-slate-950" : "bg-sky-600 text-white shadow-sm";
  const idleClass = dark
    ? "text-slate-200 hover:bg-white/15 hover:text-white"
    : "text-slate-700 hover:bg-white hover:text-sky-700 hover:shadow-sm";
  return (
    <header className={`flex flex-col gap-5 border-b pb-6 sm:flex-row sm:items-center sm:justify-between ${dark ? "border-white/15" : "border-sky-200"}`}>
      <Link
        href="/"
        className={`text-3xl font-bold tracking-tight ${dark ? "text-white" : "text-slate-950"}`}
      >
        Klintskär<span className={dark ? "text-sky-400" : "text-sky-600"}>.</span>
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
