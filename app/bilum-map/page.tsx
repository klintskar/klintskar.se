import type { Metadata } from "next";
import { getServerTranslator } from "@/lib/i18n-server";
import SiteHeader from "../components/SiteHeader";
import { getServerStatus } from "../lib/server-status";

export const metadata: Metadata = {
  title: "BILUM map – Klintskär",
  description: "Explore the BILUM Minecraft world in 3D.",
};
export const dynamic = "force-dynamic";

const mapAddress = "http://klintskar.se:8100";
const worlds = [
  { name: "Overworld", id: "overworld" },
  { name: "Nether", id: "nether" },
  { name: "The End", id: "end" },
];

export default async function BilumMapPage() {
  const { t } = await getServerTranslator();
  const map = (await getServerStatus()).results.find((service) => service.kind === "map");
  const link = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#050b14] text-white">
      <div aria-hidden className="map-drift absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: "url(/bilum-map.jpg)" }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050b14] via-[#050b14]/15 to-[#050b14]/75" />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="bilum-map" dark />
        <div className="mt-auto pt-64 pb-10 sm:pb-16">
          <h1 className="text-6xl font-bold tracking-tight sm:text-8xl">BILUM MAP</h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-slate-200">
            {t("Fly over the whole BILUM world in 3D, straight in your browser. Find your base, or somebody else's.")}
          </p>
          {map && !map.online && (
            <p className="mt-5 max-w-xl rounded-lg bg-rose-950/90 px-4 py-3 text-rose-100">{t("The map is not running right now. Try again later.")}</p>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={mapAddress} target="_blank" rel="noopener" className={`rounded-full bg-emerald-500 px-8 py-4 text-lg font-bold text-[#050b14] transition hover:bg-emerald-400 ${link}`}>
              {t("Open the map")}
            </a>
            {worlds.map((world) => (
              <a key={world.id} href={`${mapAddress}/#${world.id}`} target="_blank" rel="noopener" className={`rounded-full bg-[#050b14]/75 px-6 py-4 font-semibold transition hover:bg-[#050b14] ${link}`}>
                {world.name}
              </a>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
