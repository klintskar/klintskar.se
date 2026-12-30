"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { ask, message, type Server } from "./api";
import { Button, field } from "./ui";

type Line = { id: number; kind: "log" | "sent" | "reply" | "error"; text: string };

const colours = {
  log: "text-slate-300",
  sent: "text-emerald-300",
  reply: "text-amber-200",
  error: "text-rose-300",
};

export default function ConsoleTab({ server }: { server: Server }) {
  const { t } = useLanguage();
  const [lines, setLines] = useState<Line[]>([]);
  const [available, setAvailable] = useState(true);
  const [command, setCommand] = useState("");
  const [sending, setSending] = useState(false);
  const count = useRef(0);
  const output = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const typed = useRef<string[]>([]);
  const place = useRef(0);

  function add(kind: Line["kind"], text: string) {
    if (!text) return;
    count.current += 1;
    const line = { id: count.current, kind, text };
    setLines((current) => [...current.slice(-1500), line]);
  }

  useEffect(() => {
    let active = true;
    let timer: number;
    let cursor = "";
    async function poll() {
      try {
        if (!document.hidden || !cursor) {
          const reply = await ask<{ cursor: string; text: string; available: boolean }>("log", {
            server: server.id,
            cursor,
          });
          if (!active) return;
          cursor = reply.cursor;
          setAvailable(reply.available);
          add("log", reply.text);
        }
      } catch {
        if (active) setAvailable(false);
      }
      if (active) timer = window.setTimeout(poll, 1500);
    }
    void poll();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [server.id]);

  useEffect(() => {
    if (atEnd.current) output.current?.scrollTo({ top: output.current.scrollHeight });
  }, [lines]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = command.trim();
    if (!text || sending) return;
    typed.current.push(text);
    place.current = typed.current.length;
    setCommand("");
    setSending(true);
    atEnd.current = true;
    add("sent", `> ${text}`);
    try {
      const { reply } = await ask<{ reply: string }>("command", { server: server.id, text });
      add("reply", reply || t("(no reply)"));
    } catch (error) {
      add("error", t(message(error)));
    }
    setSending(false);
  }

  function recall(event: KeyboardEvent) {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!step || typed.current.length === 0) return;
    event.preventDefault();
    place.current = Math.max(0, Math.min(typed.current.length, place.current + step));
    setCommand(typed.current[place.current] ?? "");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={output}
        tabIndex={0}
        aria-label={t("Live log")}
        onScroll={(event) => {
          const box = event.currentTarget;
          atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
        }}
        className="min-h-64 flex-1 overflow-auto bg-black/40 p-4 font-mono text-[13px] leading-5 break-words whitespace-pre-wrap"
      >
        {!available && (
          <p className="text-slate-500">
            {t(server.running ? "The log is not available right now." : "The server is stopped. The log appears when it starts.")}
          </p>
        )}
        {lines.map((line) => (
          <div key={line.id} className={colours[line.kind]}>{line.text}</div>
        ))}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-slate-800 p-3">
        <input
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          onKeyDown={recall}
          disabled={!server.running}
          maxLength={1000}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label={t("Command")}
          placeholder={t(server.running ? "Type a command, for example list" : "Start the server to send commands")}
          className={`min-w-0 flex-1 font-mono ${field}`}
        />
        <Button type="submit" look="go" disabled={sending || !command.trim() || !server.running}>{t("Send")}</Button>
      </form>
    </div>
  );
}
