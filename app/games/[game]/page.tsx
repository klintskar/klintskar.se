import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import GamePlayer from "@/app/components/GamePlayer";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import { getBuildSizes } from "@/lib/games/builds";
import { findGame } from "@/lib/games/catalogue";
import { getServerLocale } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/games/[game]">): Promise<Metadata> {
  const game = findGame("en", (await params).game);
  return { title: game ? `${game.name} – Klintskär` : "Klintskär" };
}

export default async function GamePage({ params }: PageProps<"/games/[game]">) {
  const game = findGame(await getServerLocale(), (await params).game);
  if (!game) notFound();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/my-space/login?next=/games/${game.id}`);
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  if (mustSetUpTwoFactor(session.user)) redirect("/my-space/security");
  const sizes = await getBuildSizes(game.id);
  if (!sizes) redirect("/games");

  return <GamePlayer id={game.id} name={game.name} logo={game.logo} projectName={game.projectName} userId={session.user.id} sizes={sizes} />;
}
