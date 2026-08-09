"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageRuntime";

type Usage = {
  usedBytes: number;
  limitBytes: number;
  percentUsed: number;
};

function formatStorage(bytes: number) {
  const kib = 1024;
  const mib = 1024 * 1024;
  const gib = 1024 * 1024 * 1024;

  if (bytes < mib) {
    return `${(bytes / kib).toFixed(0)} KiB`;
  }

  if (bytes < gib) {
    return `${(bytes / mib).toFixed(2)} MiB`;
  }

  return `${(bytes / gib).toFixed(2)} GiB`;
}

export default function StorageUsageMeter() {
  const { t } = useLanguage();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadUsage() {
    setLoading(true);

    const response = await fetch("/api/my-space/usage", {
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as Usage;
      setUsage(data);
    }

    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadUsage(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <section className="mt-10 rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50">
        <p className="text-slate-600">{t("Loading storage usage…")}</p>
      </section>
    );
  }

  if (!usage) {
    return null;
  }

  return (
    <section className="mt-10 rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            {t("Storage usage")}
          </p>
          <h2 className="mt-3 text-2xl font-bold">{t("Your available space")}</h2>
          <p className="mt-2 text-slate-600">
            {formatStorage(usage.usedBytes)} {t("of")}{" "}
            {formatStorage(usage.limitBytes)} {t("used")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsage()}
          className="w-fit rounded-xl border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
        >
          {t("Refresh usage")}
        </button>
      </div>

      <div
        className="mt-6 h-4 overflow-hidden rounded-full bg-emerald-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(usage.percentUsed)}
        aria-label={t("Storage used")}
      >
        <div
          className={`h-full rounded-full transition-all ${
            usage.percentUsed >= 90 ? "bg-red-500" : "bg-emerald-600"
          }`}
          style={{ width: `${usage.percentUsed}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {t("Files in the recycle bin still use space until permanently deleted.")}
      </p>
    </section>
  );
}
