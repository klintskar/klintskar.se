"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ServerStatus, ServiceStatus } from "../lib/server-status";
import { useLanguage } from "./LanguageRuntime";

const REFRESH_MS = 10_000;

const looks = {
  minecraft: { label: "Minecraft", art: "from-emerald-500 to-lime-700", bar: "bg-emerald-400" },
  ark: { label: "ARK: Survival Ascended", art: "from-cyan-500 to-indigo-800", bar: "bg-cyan-400" },
  map: { label: "Live map", art: "from-amber-500 to-orange-800", bar: "bg-amber-400" },
  website: { label: "Website", art: "from-sky-500 to-blue-900", bar: "bg-fuchsia-400" },
  service: { label: "Service", art: "from-slate-500 to-slate-800", bar: "bg-slate-300" },
};

function gigabytes(bytes: number) {
  return (bytes / 2 ** 30).toFixed(1);
}

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} d ${hours % 24} h`;
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** The picture at the top of a card. */
function Art({ service }: { service: ServiceStatus }) {
  const picture =
    service.kind === "map"
      ? "/bilum-world.jpg"
      : service.kind === "minecraft" && service.name === "BILUM"
        ? "/bilum-map.jpg"
        : null;
  if (picture) {
    return (
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105 motion-reduce:transition-none"
        style={{ backgroundImage: `url(${picture})` }}
      />
    );
  }
  return (
    <div aria-hidden className={`absolute inset-0 bg-gradient-to-br ${looks[service.kind].art}`}>
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full opacity-40" fill="none" stroke="white">
        {service.kind === "minecraft"
          ? Array.from({ length: 50 }, (_, index) => (
              <rect key={index} x={(index % 10) * 40} y={Math.floor(index / 10) * 40} width="40" height="40" fill="white" stroke="none" opacity={((index * 37) % 11) / 30} />
            ))
          : service.kind === "ark"
            ? // Height curves, like on a map of the island
              Array.from({ length: 9 }, (_, index) => (
                <path key={index} strokeWidth="1.2" d={`M${290 - index * 30} 100c0-${22 + index * 17} ${40 + index * 14}-${36 + index * 18} ${70 + index * 26}-${28 + index * 14}s${50 + index * 18} ${40 + index * 12} ${36 + index * 20} ${64 + index * 18}-${60 + index * 22} ${40 + index * 14}-${82 + index * 28} ${16 + index * 10}-${24 + index * 18}-${20 + index * 14}-${24 + index * 18}-${52 + index * 14}z`} />
              ))
            : Array.from({ length: 14 }, (_, index) => (
                <path key={index} strokeWidth="1" d={`M0 ${index * 18}Q200 ${index * 18 - 60} 400 ${index * 18}`} />
              ))}
      </svg>
    </div>
  );
}

function CopyAddress({ address }: { address: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(address).then(() => setCopied(true)).catch(() => {})}
      title={t("Copy the address")}
      className="flex w-full items-center justify-between gap-3 rounded-lg bg-white/10 px-4 py-3 text-left font-mono text-sm transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
    >
      <span className="break-all">{address}</span>
      <span className={`font-sans font-semibold ${copied ? "text-emerald-300" : "text-slate-300"}`} aria-live="polite">{t(copied ? "Copied" : "Copy")}</span>
    </button>
  );
}

function Card({ service, wide }: { service: ServiceStatus; wide: boolean }) {
  const { t } = useLanguage();
  const game = service.kind === "minecraft" || service.kind === "ark";
  const facts = [
    game && service.online && { label: t("Players"), value: service.players === null ? "–" : String(service.players) },
    service.uptime !== null && { label: t("Uptime"), value: duration(service.uptime) },
    service.online && service.memory > 0 && { label: t("Memory"), value: service.memory < 2 ** 30 ? `${Math.round(service.memory / 2 ** 20)} MB` : `${gigabytes(service.memory)} GB` },
  ].filter((fact) => fact !== false);

  return (
    <li className={`group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0c1626] ${service.online ? "" : "opacity-70 grayscale"}`}>
      <div className={`relative overflow-hidden ${wide ? "h-52" : "h-32"}`}>
        <Art service={service} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c1626] via-[#0c1626]/30 to-transparent" aria-hidden />
        <span className={`absolute top-4 right-4 flex items-center gap-2 rounded-full bg-[#050b14]/80 px-3 py-1.5 text-sm font-semibold ${service.online ? "text-emerald-300" : "text-rose-300"}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${service.online ? "status-pulse bg-emerald-400" : "bg-rose-400"}`} aria-hidden />
          {t(service.online ? "Online" : "Offline")}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-5 p-5 pt-1 sm:p-6 sm:pt-1">
        <div>
          <h2 className={`font-bold tracking-tight break-words ${wide ? "text-3xl" : "text-xl"}`}>{service.name}</h2>
          <p className="mt-1 text-sm text-slate-400">{t(looks[service.kind].label)}</p>
        </div>
        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-sm text-slate-400">{fact.label}</dt>
                <dd className={`font-semibold tabular-nums ${wide ? "text-xl" : ""}`}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-auto">
          {service.address && <CopyAddress address={service.address} />}
          {service.kind === "ark" && <p className="rounded-lg bg-white/5 px-4 py-3 text-sm text-slate-300">{t("Find it in the server list in the game.")}</p>}
          {service.kind === "map" && <Link href="/bilum-map" className="block rounded-lg bg-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">{t("Explore the map")} →</Link>}
        </div>
      </div>
    </li>
  );
}

export default function ServerStatusPanel({ initial }: { initial: ServerStatus }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState(initial);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/status");
        if (!response.ok) throw new Error();
        const next = (await response.json()) as ServerStatus;
        if (active) {
          setStatus(next);
          setStale(false);
        }
      } catch {
        if (active) setStale(true);
      }
    };
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const back = () => void load();
    document.addEventListener("visibilitychange", back);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const { results, memory } = status;
  const games = results.filter((service) => service.kind === "minecraft" || service.kind === "ark");
  const others = results.filter((service) => !games.includes(service));
  const down = results.filter((service) => !service.online);
  const players = games.reduce((sum, service) => sum + (service.players ?? 0), 0);
  const running = results.filter((service) => service.online && service.memory > 0).sort((a, b) => b.memory - a.memory);
  // A server can also have memory in the swap file, so the bar may need more room than the RAM.
  const whole = memory ? Math.max(memory.total, running.reduce((sum, service) => sum + service.memory, 0)) : 1;

  return (
    <div className="py-14 sm:py-20">
      <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="max-w-2xl text-5xl font-bold tracking-tight sm:text-7xl">
            {down.length === 0 ? t("Everything is running") : down.length === 1 ? t(`${down[0].name} is down`) : t(`${down.length} servers are down`)}
          </h1>
          <p className="mt-5 flex items-center gap-3 text-slate-300" role="status">
            <span className={`h-2.5 w-2.5 rounded-full ${stale ? "bg-amber-400" : "status-pulse bg-emerald-400"}`} aria-hidden />
            {t(stale ? "Server status could not be loaded. Trying again soon." : "Live, updated every ten seconds")}
          </p>
        </div>
        <p className="flex items-end gap-4">
          <span className="text-7xl leading-none font-bold tabular-nums sm:text-8xl">{players}</span>
          <span className="pb-2 text-lg text-slate-300">{t(players === 1 ? "player online" : "players online")}</span>
        </p>
      </div>

      <ul className="mt-12 grid gap-5 md:grid-cols-2">
        {games.map((service) => <Card key={`${service.kind}-${service.name}`} service={service} wide />)}
      </ul>
      <ul className="mt-5 grid gap-5 md:grid-cols-2">
        {others.map((service) => <Card key={`${service.kind}-${service.name}`} service={service} wide={false} />)}
      </ul>

      {memory && (
        <section className="mt-5 rounded-2xl border border-white/10 bg-[#0c1626] p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-bold">{t("Memory on the computer")}</h2>
            <p className="text-slate-300 tabular-nums">{gigabytes(memory.used)} / {gigabytes(memory.total)} GB</p>
          </div>
          <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
            {running.map((service) => <span key={`${service.kind}-${service.name}`} className={`transition-all duration-700 ${looks[service.kind].bar}`} style={{ width: `${(service.memory / whole) * 100}%` }} />)}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
            {running.map((service) => (
              <li key={`${service.kind}-${service.name}`} className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-sm ${looks[service.kind].bar}`} aria-hidden />{service.name}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
