"use client";

import { useCallback, useEffect, useState } from "react";
import type { ServiceStatus } from "../lib/server-status";


type StatusResponse = {
  results: ServiceStatus[];
  checkedAt: number;
  nextCheckAllowedAt: number;
};

export default function ServerStatusPanel() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/status");
      if (!response.ok) {
        throw new Error("Could not load server status.");
      }

      setStatus(await response.json());
    } catch {
      setError("Server status could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialCheck = window.setTimeout(() => void loadStatus(), 0);

    const interval = window.setInterval(() => {
      void loadStatus();
    }, 60_000);

    return () => {
      window.clearTimeout(initialCheck);
      window.clearInterval(interval);
    };
  }, [loadStatus]);

  const checkedAt = status
    ? new Date(status.checkedAt).toLocaleTimeString()
    : "Not checked yet";

  return (
    <section className="rounded-3xl border border-sky-200 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
            Live status
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            Server status
          </h1>
          <p className="mt-3 text-slate-600">
            Checks run when this page opens and refresh automatically once per
            minute.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          className="rounded-full bg-sky-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Checking..." : "Refresh status"}
        </button>
      </div>

      {error && (
        <p className="mt-8 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4">
        {status?.results.map((service) => (
          <div
            key={service.port}
            className="flex items-center justify-between rounded-2xl border border-sky-100 bg-sky-50/60 p-5"
          >
            <div>
              <h2 className="font-semibold text-slate-950">{service.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                Connect: {service.connectAddress}
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm font-semibold">
              <span
                className={`h-3 w-3 rounded-full ${
                  service.online ? "bg-emerald-500" : "bg-red-500"
                }`}
              />
              <span className={service.online ? "text-emerald-700" : "text-red-700"}>
                {service.online ? "Online" : "Offline"}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-6 text-sm text-slate-500">
        Last checked: {checkedAt}. A shared five-second cooldown prevents
        repeated port checks from many visitors.
      </p>
    </section>
  );
}
