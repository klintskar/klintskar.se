import Link from "next/link";
import CvContent from "./components/CvContent";
import PageShell from "./components/PageShell";
import { getServerStatus } from "./lib/server-status";
import { getServerTranslator } from "@/lib/i18n-server";

const tile =
  "group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-[#0c1626] p-6 transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-white sm:p-7";

export default async function Home() {
  const { t } = await getServerTranslator();
  const { results } = await getServerStatus();
  const down = results.filter((service) => !service.online).length;
  const players = results.reduce((sum, service) => sum + (service.players ?? 0), 0);

  return (
    <PageShell active="home">
      <section className="py-16 sm:py-24">
        <h1 className="max-w-4xl text-5xl font-bold tracking-tight sm:text-7xl">
          {t("Hi, I'm Jacob Klintskär.")}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
          {t("A simple place for my work, projects, and self-hosted services.")}
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <Link href="/bilum-map" className={`${tile} md:col-span-2 md:min-h-80`}>
          <div aria-hidden className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105 motion-reduce:transition-none" style={{ backgroundImage: "url(/bilum-map.jpg)" }} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0c1626] via-[#0c1626]/40 to-transparent" />
          <h2 className="relative text-3xl font-bold">{t("BILUM map")}</h2>
          <p className="relative mt-2 max-w-md leading-7 text-slate-200">{t("Explore our Minecraft world in 3D.")}</p>
        </Link>
        <Link href="/status" className={tile}>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-emerald-500/40 to-transparent" />
          <p className="relative text-7xl leading-none font-bold tabular-nums">{players}</p>
          <p className="relative mt-2 mb-auto text-slate-200">{t(players === 1 ? "player online" : "players online")}</p>
          <h2 className="relative mt-5 text-xl font-bold">{t("Server status")}</h2>
          <p className="relative mt-2 flex items-center gap-2 text-sm text-slate-300">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${down ? "bg-amber-400" : "status-pulse bg-emerald-400"}`} />
            {t(down === 0 ? "Everything is running" : down === 1 ? "One server is down" : `${down} servers are down`)}
          </p>
        </Link>
        <Link href="/my-space" className={tile}>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-sky-500/40 to-transparent" />
          <h2 className="relative text-xl font-bold">{t("My space")}</h2>
          <p className="relative mt-2 leading-7 text-slate-300">{t("Personal tools and access to services selected for your account.")}</p>
        </Link>
        <Link href="/information" className={`${tile} md:col-span-2`}>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-indigo-500/40 to-transparent" />
          <h2 className="relative text-xl font-bold">{t("About this site")}</h2>
          <p className="relative mt-2 max-w-md leading-7 text-slate-300">{t("Public information, projects, and contact details.")}</p>
        </Link>
      </section>

      <section id="cv" className="py-20 sm:py-28">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">{t("Profile")}</h2>
        <div className="mt-8">
          <CvContent />
        </div>
      </section>
    </PageShell>
  );
}
