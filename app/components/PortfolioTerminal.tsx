"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { reveal } from "@/lib/hidden-contact";
import { contact, getPortfolio } from "@/lib/portfolio";
import type { ServerStatus, ServiceStatus } from "../lib/server-status";
import { useLanguage } from "./LanguageRuntime";

type Line = { text: string; href?: string; tone?: "good" | "bad" | "strong" };
type Entry = { id: number; command: string; lines: Line[] };

const commands = ["whoami", "thesis", "course", "jobs", "projects", "skills", "status", "contact"];
const tones = { good: "text-emerald-300", bad: "text-rose-300", strong: "font-bold text-white" };

export default function PortfolioTerminal({ services }: { services: ServiceStatus[] }) {
  const { locale } = useLanguage();
  const about = getPortfolio(locale);
  const words = about.terminal;
  const statusLines = (results: ServiceStatus[]): Line[] =>
    results.map((service) => ({
      text: `${service.online ? "●" : "○"} ${service.name}  ${service.online ? words.online : words.offline}${
        service.players === null ? "" : `, ${service.players} ${words.players}`
      }`,
      tone: service.online ? "good" : "bad",
    }));
  const nextId = useRef(1);
  const output = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [position, setPosition] = useState(0);
  const [entries, setEntries] = useState<Entry[]>([
    { id: 0, command: "status", lines: statusLines(services) },
  ]);

  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight;
  }, [entries]);

  function answer(name: string): Line[] {
    switch (name) {
      case "help":
        return [{ text: [...commands, "clear"].join("  ") }];
      case "whoami":
        return [{ text: about.intro }];
      case "thesis":
        return [{ text: about.thesis.where, tone: "strong" }, { text: about.thesis.short }];
      case "course":
        return [{ text: about.course.where, tone: "strong" }, { text: about.course.short }];
      case "jobs":
        return about.jobs.flatMap((job) => [
          { text: `${job.when}  ${job.place}`, tone: "strong" as const },
          { text: job.role },
        ]);
      case "projects":
        return [about.server, ...about.projects].map((project) => ({
          text: `${project.name} (${project.tech.join(", ")})`,
        }));
      case "skills":
        return about.skills.map((group) => ({ text: `${group.name}: ${group.items.join(", ")}` }));
      case "contact":
        return [
          { text: reveal(contact.emailCode), href: `mailto:${reveal(contact.emailCode)}` },
          { text: "LinkedIn", href: contact.linkedin },
          { text: "GitHub", href: contact.github },
        ];
      case "status":
        return [{ text: words.loading }];
      case "sudo":
        return [{ text: words.sudo, tone: "bad" }];
      default:
        return [{ text: `${name}: ${words.unknown}`, tone: "bad" }];
    }
  }

  async function loadStatus(id: number) {
    let lines: Line[];
    try {
      const response = await fetch("/api/status");
      if (!response.ok) throw new Error();
      lines = statusLines(((await response.json()) as ServerStatus).results);
    } catch {
      lines = [{ text: words.failed, tone: "bad" }];
    }
    setEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, lines } : entry)));
  }

  function run(raw: string) {
    const command = raw.trim().slice(0, 80);
    setDraft("");
    if (!command) return;
    const past = [...history, command].slice(-30);
    setHistory(past);
    setPosition(past.length);
    const name = command.split(/\s+/)[0].toLowerCase();
    if (name === "clear") {
      setEntries([]);
      return;
    }
    const id = nextId.current++;
    setEntries((current) => [...current, { id, command, lines: answer(name) }].slice(-40));
    if (name === "status") void loadStatus(id);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    run(draft);
  }

  function browseHistory(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = Math.min(history.length, Math.max(0, position + (event.key === "ArrowUp" ? -1 : 1)));
    setPosition(next);
    setDraft(history[next] ?? "");
  }

  return (
    <section aria-label={words.label} className="flex h-[27rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#030710]/90 font-mono text-sm shadow-2xl shadow-black/50">
      <div ref={output} role="log" onClick={() => { if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true }); }} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 leading-6">
        {entries.map((entry) => (
          <div key={entry.id}>
            <p><span className="text-emerald-400">~ $</span> {entry.command}</p>
            {entry.lines.map((line, index) => (
              <p key={index} className={`break-words whitespace-pre-wrap ${line.tone ? tones[line.tone] : "text-slate-300"}`}>
                {line.href ? <a href={line.href} className="text-sky-300 underline underline-offset-4 hover:text-white">{line.text}</a> : line.text}
              </p>
            ))}
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/10 px-5 py-3 focus-within:bg-white/5">
        <span className="text-emerald-400" aria-hidden>~ $</span>
        <input ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={browseHistory} aria-label={words.input} placeholder={words.hint} maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} className="min-w-0 flex-1 bg-transparent py-1 text-base text-white outline-none placeholder:text-sm placeholder:text-slate-400" />
      </form>
      <div className="flex flex-wrap gap-2 px-5 pb-5">
        {commands.map((command) => (
          <button key={command} type="button" onClick={() => run(command)} className="rounded-md bg-white/10 px-3 py-1.5 transition hover:bg-emerald-400 hover:text-[#050b14] focus-visible:outline-2 focus-visible:outline-white">{command}</button>
        ))}
      </div>
    </section>
  );
}
