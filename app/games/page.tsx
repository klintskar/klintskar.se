import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import PageShell from "@/app/components/PageShell";
import { auth } from "@/lib/auth";
import { getBuildSizes } from "@/lib/games/builds";
import { getGames } from "@/lib/games/catalogue";
import { getServerTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Games – Klintskär",
  description: "Games by Jacob Klintskär that you play in the browser.",
};
export const dynamic = "force-dynamic";

const button = "rounded-full px-8 py-4 text-lg font-bold";

export default async function GamesPage() {
  const { locale, t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  const games = await Promise.all(getGames(locale).map(async (game) => ({ ...game, ready: Boolean(await getBuildSizes(game.id)) })));

  return (
    <PageShell active="games">
      <section className="py-12 sm:py-16">
        <h1 className="text-6xl font-bold tracking-tight sm:text-8xl">{t("Games")}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-200">{t("Games I have made. They run in the browser, so there is nothing to install.")}</p>
        <div className="mt-10 grid gap-8">
          {games.map((game) => (
            <article key={game.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c1626]">
              <Image src={game.cover} alt="" width={1440} height={720} unoptimized priority className="aspect-[2/1] w-full object-cover [image-rendering:pixelated] sm:aspect-[5/2]" />
              <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <h2 className="text-4xl font-bold tracking-tight">{game.name}</h2>
                  <p className="mt-3 max-w-2xl text-lg leading-8 text-slate-200">{game.text}</p>
                  <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-slate-400">
                    {game.facts.map((fact) => <li key={fact}>{fact}</li>)}
                  </ul>
                </div>
                {game.ready ? (
                  // An ordinary link: the game page has its own security rules, which only a full page load brings.
                  <a href={session ? `/games/${game.id}` : `/my-space/login?next=/games/${game.id}`} className={`${button} shrink-0 self-start bg-emerald-500 text-[#050b14] transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:self-auto`}>
                    {t(session ? "Play" : "Sign in to play")}
                  </a>
                ) : (
                  <p className={`${button} shrink-0 self-start border border-white/20 text-slate-300 lg:self-auto`}>{t("Coming soon")}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
