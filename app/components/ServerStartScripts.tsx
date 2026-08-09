"use client";

import { useState } from "react";
import type { TerminalStartScript } from "@/lib/terminals";
import { useLanguage } from "./LanguageRuntime";

export default function ServerStartScripts({
  terminalId,
  scripts,
}: {
  terminalId: string;
  scripts: TerminalStartScript[];
}) {
  const { t } = useLanguage();
  const [runningId, setRunningId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function runScript(script: TerminalStartScript) {
    if (runningId) {
      return;
    }

    setRunningId(script.id);
    setMessage("");
    setFailed(false);

    try {
      const response = await fetch(
        `/api/my-space/terminals/${terminalId}/start-scripts/${script.id}`,
        {
          method: "POST",
          headers: { "x-my-space-request": "1" },
        },
      );
      const data = (await response.json()) as {
        message?: string;
        error?: string;
      };

      setFailed(!response.ok);
      setMessage(
        response.ok
          ? (data.message ?? "Server launch requested.")
          : (data.error ?? "The server action could not be completed."),
      );
    } catch {
      setFailed(true);
      setMessage("The server action could not be completed.");
    } finally {
      setRunningId(null);
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-700 bg-slate-900 p-5">
      <h2 className="text-xl font-semibold">{t("Server actions")}</h2>
      <p className="mt-2 text-sm text-slate-400">
        {t("Run a configured start script for this server.")}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {scripts.map((script) => (
          <button
            key={script.id}
            type="button"
            disabled={runningId !== null}
            onClick={() => void runScript(script)}
            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {runningId === script.id ? t("Running…") : script.name}
          </button>
        ))}
      </div>
      {message && (
        <p
          className={`mt-4 text-sm ${failed ? "text-red-300" : "text-emerald-300"}`}
          role="status"
        >
          {t(message)}
        </p>
      )}
    </section>
  );
}
