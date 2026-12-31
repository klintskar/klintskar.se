"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { ask, message, size, type Job, type Overview, type Server } from "./api";
import ArkTools from "./ArkTools";
import ServerView, { Dot, PowerButtons, states } from "./ServerView";
import { Button, Note } from "./ui";

const colours = ["bg-emerald-400", "bg-sky-400", "bg-amber-400", "bg-fuchsia-400", "bg-rose-400"];

function Memory({ overview }: { overview: Overview }) {
  const { t } = useLanguage();
  const { used, total, swap } = overview.memory;
  const running = overview.servers.filter((server) => server.running).sort((a, b) => b.memory - a.memory);
  // Servers can have memory in swap too, so the bar covers both.
  const whole = Math.max(used + swap, total);
  return (
    <div>
      <p className="flex justify-between text-sm"><span className="font-semibold">{t("Memory")}</span><span className="text-slate-400">{size(used)} / {size(total)}</span></p>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-800" aria-hidden>
        {running.map((server, index) => <span key={server.id} className={colours[index % colours.length]} style={{ width: `${(server.memory / whole) * 100}%` }} />)}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {running.map((server, index) => (
          <li key={server.id} className="flex items-center gap-2">
            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-sm ${colours[index % colours.length]}`} />
            <span className="min-w-0 flex-1 truncate">{server.name}</span>
            <span className="text-slate-400">{size(server.memory)}</span>
          </li>
        ))}
      </ul>
      {swap > 2 ** 30 && <p className="mt-2 text-xs leading-5 text-slate-500">{t(`${size(swap)} is in swap on the disk.`)}</p>}
    </div>
  );
}

function Activity({ jobs, admin }: { jobs: Job[]; admin: boolean }) {
  const { t, formatDateTime } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  const [output, setOutput] = useState("");
  const state = jobs.find((job) => job.id === open)?.state;

  useEffect(() => {
    if (open === null) return;
    let active = true;
    const load = () => ask<{ job: Job }>("job", { id: open }).then((reply) => active && setOutput(reply.job.output ?? "")).catch(() => {});
    void load();
    const timer = state === "running" ? window.setInterval(load, 1500) : undefined;
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, state]);

  if (jobs.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-slate-400">{t("Activity")}</h2>
      <ul className="mt-2 divide-y divide-slate-800">
        {[...jobs].reverse().map((job) => (
          <li key={job.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="font-semibold">{job.title}</span>{" "}
                <span className={job.state === "failed" ? "text-rose-300" : job.state === "running" ? "text-amber-300" : "text-emerald-300"}>{t(job.state === "failed" ? "Failed" : job.state === "running" ? "Working" : "Finished")}</span>
                <span className="block text-sm break-words text-slate-400">{job.last || `${job.who} · ${formatDateTime(job.started * 1000)}`}</span>
              </span>
              {admin && <Button onClick={() => { setOutput(""); setOpen(open === job.id ? null : job.id); }}>{t(open === job.id ? "Hide" : "Show output")}</Button>}
            </div>
            {open === job.id && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-black/40 p-3 font-mono text-xs leading-5 whitespace-pre-wrap">{output || "…"}</pre>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row({ server, working, open, changed, failed }: { server: Server; working: boolean; open: () => void; changed: () => void; failed: (text: string) => void }) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
      <button type="button" onClick={open} className="flex min-w-52 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-emerald-400">
        <Dot server={server} />
        <span className="min-w-0">
          <span className="block font-semibold break-words hover:underline">{server.name}</span>
          <span className="block text-sm text-slate-400">
            {[working ? t("Working") : t(states[server.state] ?? "Unknown"), server.running && size(server.memory), server.players !== null && t(`${server.players} online`), server.running && server.kind === "minecraft" && server.port && `klintskar.se:${server.port}`].filter(Boolean).join(" · ")}
          </span>
        </span>
      </button>
      {server.rights.length === 0
        ? <span className="text-sm text-slate-500">{t("View only")}</span>
        : <PowerButtons server={server} working={working} changed={changed} failed={failed} />}
    </li>
  );
}

export default function ServerManager({ admin }: { admin: boolean }) {
  const { t } = useLanguage();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [problem, setProblem] = useState("");
  const [failure, setFailure] = useState("");
  const [place, setPlace] = useState("");
  const asking = useRef(false);

  const load = useCallback(async () => {
    if (asking.current || document.hidden) return;
    asking.current = true;
    try {
      setOverview(await ask<Overview>("overview"));
      setProblem("");
    } catch (error) {
      setProblem(message(error));
    }
    asking.current = false;
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 3000);
    const read = () => setPlace(decodeURIComponent(window.location.hash.slice(1)));
    read();
    window.addEventListener("hashchange", read);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("hashchange", read);
    };
  }, [load]);

  const go = (target: string) => {
    window.location.hash = encodeURIComponent(target);
  };

  const servers = overview?.servers ?? [];
  const jobs = overview?.jobs ?? [];
  const running = servers.filter((server) => server.running);
  const mine = servers.filter((server) => server.running || server.rights.length > 0);
  const folders = [...new Set(mine.map((server) => server.folder))].sort((a, b) => a.localeCompare(b));
  const server = servers.find((item) => item.id === place);
  const folder = place.startsWith("folder:") ? place.slice(7) : null;
  const listed = folder !== null ? mine.filter((item) => item.folder === folder || item.folder.startsWith(`${folder}/`)) : running;
  const link = (active: boolean) => `flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-emerald-400 ${active ? "bg-slate-800 font-semibold text-white" : "text-slate-300 hover:bg-slate-900"}`;

  return (
    <div className="flex h-dvh flex-col bg-slate-950 text-slate-100 md:flex-row">
      <aside className="flex shrink-0 flex-col border-slate-800 md:w-72 md:border-r">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 pr-28 md:pr-4">
          <Link href="/my-space" className="text-sm font-semibold text-emerald-300 hover:text-emerald-200">← {t("My space")}</Link>
          <span className="hidden text-sm font-bold md:block">{t("Server manager")}</span>
        </div>
        <label className="p-3 md:hidden">
          <span className="sr-only">{t("Choose server")}</span>
          <select value={place} onChange={(event) => go(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-3 font-semibold">
            <option value="">{t("Running now")}</option>
            {folders.map((name) => (
              <optgroup key={name} label={name}>
                <option value={`folder:${name}`}>{t(`All in ${name}`)}</option>
                {mine.filter((item) => item.folder === name).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </optgroup>
            ))}
            {admin && <option value="ark-tools">{t("ARK tools")}</option>}
          </select>
        </label>
        <nav aria-label={t("Servers")} className="hidden min-h-0 flex-1 overflow-auto p-3 md:block">
          <button type="button" aria-current={place === ""} onClick={() => go("")} className={link(place === "")}>{t("Running now")}<span className="ml-auto text-slate-500">{running.length || ""}</span></button>
          {folders.map((name) => (
            <div key={name} className="mt-4">
              <button type="button" aria-current={folder === name} onClick={() => go(`folder:${name}`)} className={link(folder === name)}><span aria-hidden>▸</span><span className="font-semibold">{name.replaceAll("/", " / ")}</span></button>
              <ul className="ml-3 border-l border-slate-800 pl-2">
                {mine.filter((item) => item.folder === name).map((item) => (
                  <li key={item.id}><button type="button" aria-current={place === item.id} onClick={() => go(item.id)} className={link(place === item.id)}><Dot server={item} /><span className="min-w-0 truncate">{item.name}</span></button></li>
                ))}
              </ul>
            </div>
          ))}
          {admin && <button type="button" onClick={() => go("ark-tools")} className={`mt-4 ${link(place === "ark-tools")}`}>{t("ARK tools")}</button>}
        </nav>
        {overview && (
          <div className="hidden border-t border-slate-800 p-4 md:block">
            <Memory overview={overview} />
            {overview.backup && <p title={overview.backup[1]} className={`mt-3 text-xs ${overview.backup[2] ? "text-rose-300" : "text-slate-500"}`}>{overview.backup[2] ? "⚠ " : ""}{overview.backup[0]}</p>}
          </div>
        )}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {problem && <div className="px-4 pt-4 md:pr-28"><Note bad>{t(problem)}</Note></div>}
        {!overview && !problem && <p className="p-6 text-slate-400">{t("Loading…")}</p>}
        {overview && (server ? (
          <div className="flex min-h-0 flex-1 flex-col md:pt-10"><ServerView key={server.id} server={server} admin={admin} folders={overview.folders ?? []} jobs={jobs} changed={() => void load()} /></div>
        ) : admin && place === "ark-tools" ? (
          <div className="flex min-h-0 flex-1 flex-col md:pt-10"><ArkTools changed={() => void load()} /></div>
        ) : (
          <div className="flex-1 overflow-auto p-4 md:p-8 md:pt-14">
            <h1 className="text-2xl font-bold">{folder !== null ? folder.replaceAll("/", " / ") : t("Running now")}</h1>
            {failure && <div className="mt-4"><Note bad>{t(failure)}</Note></div>}
            {listed.length === 0 && <p className="mt-4 text-slate-400">{t("Nothing is running right now.")}</p>}
            <ul className="mt-3 divide-y divide-slate-800">
              {listed.map((item) => (
                <Row key={item.id} server={item} working={jobs.some((job) => job.server === item.id && job.state === "running")} open={() => go(item.id)} changed={() => void load()} failed={setFailure} />
              ))}
            </ul>
            {admin && (folder === null || listed.some((item) => item.kind === "ark")) && (
              <button type="button" onClick={() => go("ark-tools")} className="mt-6 flex w-full items-center justify-between gap-4 rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 text-left hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 md:hidden">
                <span><span className="block font-semibold">{t("ARK tools")}</span><span className="block text-sm text-slate-400">{t("Update ARK, create maps and restart them all.")}</span></span>
                <span aria-hidden>→</span>
              </button>
            )}
            {folder === null && <div className="mt-8 md:hidden"><Memory overview={overview} /></div>}
            {folder === null && <Activity jobs={jobs} admin={admin} />}
          </div>
        ))}
      </main>
    </div>
  );
}
