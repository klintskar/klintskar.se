"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useLanguage } from "./LanguageRuntime";

type TerminalLine = {
  id: number;
  kind: "log" | "command" | "response" | "error" | "status";
  text: string;
};

export default function RconTerminal({
  terminalId,
  terminalName,
}: {
  terminalId: string;
  terminalName: string;
}) {
  const { t } = useLanguage();
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [command, setCommand] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(true);
  const cursorRef = useRef<number | null>(null);
  const lineIdRef = useRef(0);
  const outputRef = useRef<HTMLDivElement>(null);

  function appendLine(kind: TerminalLine["kind"], text: string) {
    if (!text) {
      return;
    }

    lineIdRef.current += 1;
    setLines((current) => [
      ...current.slice(-1_999),
      { id: lineIdRef.current, kind, text },
    ]);
  }

  useEffect(() => {
    let active = true;

    async function startLog() {
      const response = await fetch(
        `/api/my-space/terminals/${terminalId}/log?cursor=end`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        if (active) {
          setConnected(false);
          appendLine("error", "Live server log is unavailable.");
        }
        return;
      }

      const data = (await response.json()) as { cursor: number };
      if (active) {
        cursorRef.current = data.cursor;
        appendLine(
          "status",
          t(`Connected to ${terminalName}. Showing new messages from now on.`),
        );
      }
    }

    async function pollLog() {
      const cursor = cursorRef.current;
      if (cursor === null) {
        return;
      }

      try {
        const response = await fetch(
          `/api/my-space/terminals/${terminalId}/log?cursor=${cursor}`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          throw new Error("Log request failed");
        }

        const data = (await response.json()) as {
          cursor: number;
          text: string;
        };

        if (active) {
          cursorRef.current = data.cursor;
          setConnected(true);
          if (data.text) {
            appendLine("log", data.text);
          }
        }
      } catch {
        if (active) {
          setConnected(false);
        }
      }
    }

    void startLog();
    const interval = window.setInterval(() => void pollLog(), 1_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [t, terminalId, terminalName]);

  useEffect(() => {
    outputRef.current?.scrollTo({
      top: outputRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [lines]);

  async function sendCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedCommand = command.trim();

    if (!submittedCommand || sending) {
      return;
    }

    setCommand("");
    setSending(true);
    appendLine("command", `> ${submittedCommand}`);

    const response = await fetch(
      `/api/my-space/terminals/${terminalId}/command`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-my-space-request": "1",
        },
        body: JSON.stringify({ command: submittedCommand }),
      },
    );
    const data = (await response.json()) as {
      response?: string;
      error?: string;
    };

    appendLine(
      response.ok ? "response" : "error",
      response.ok
        ? (data.response ?? "(No response)")
        : (data.error ?? "Command failed."),
    );
    setSending(false);
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-700 bg-slate-900 px-4 py-3">
        <div>
          <h2 className="font-semibold text-slate-100">{terminalName}</h2>
          <p className="text-xs text-slate-400">
            {connected ? t("Live log connected") : t("Waiting for live log")}
          </p>
        </div>
        <span
          className={`h-3 w-3 rounded-full ${
            connected ? "bg-emerald-400" : "bg-amber-400"
          }`}
          aria-label={connected ? t("Connected") : t("Disconnected")}
        />
      </div>

      <div
        ref={outputRef}
        className="h-[34rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-sm leading-6 text-slate-200"
        aria-live="polite"
      >
        {lines.length === 0 ? (
          <p className="text-slate-500">{t("Connecting…")}</p>
        ) : (
          lines.map((line) => (
            <div
              key={line.id}
              className={
                line.kind === "command"
                  ? "text-cyan-300"
                  : line.kind === "error"
                    ? "text-red-300"
                    : line.kind === "status"
                      ? "text-emerald-300"
                      : line.kind === "response"
                        ? "text-amber-200"
                        : "text-slate-200"
              }
            >
              {line.kind === "status" || line.kind === "error"
                ? t(line.text)
                : line.text}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={sendCommand}
        className="flex gap-2 border-t border-slate-700 bg-slate-900 p-3"
      >
        <span className="py-3 font-mono text-cyan-300">&gt;</span>
        <input
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          maxLength={1_000}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("Enter a Minecraft command")}
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 font-mono text-slate-100 outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={sending || !command.trim()}
          className="rounded-lg bg-cyan-600 px-5 py-3 font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? t("Sending…") : t("Send")}
        </button>
      </form>
    </section>
  );
}
