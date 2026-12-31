import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canManageCosyCrafts } from "@/lib/cosycrafts";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import { getServerTranslator } from "@/lib/i18n-server";
import CosyCraftsEditor from "@/app/components/CosyCraftsEditor";

export default async function CosyCraftsEditorPage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  if (mustSetUpTwoFactor(session.user)) redirect("/my-space/security");
  if (!canManageCosyCrafts(session.user)) notFound();
  return <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] text-white"><div className="site-aurora" aria-hidden /><div className="mx-auto max-w-5xl px-5 py-10 sm:px-8"><div className="flex flex-wrap items-center justify-between gap-3"><Link href="/my-space" className="font-bold text-pink-300">← {t("Back to My Space")}</Link><Link href="/cosycrafts" className="rounded-full bg-white/5 px-4 py-2 text-sm font-bold text-pink-300 shadow-sm">{t("View store")}</Link></div><h1 className="mt-7 text-4xl font-black text-white">CosyCraftsByVera</h1><p className="mt-3 text-slate-300">{t("Manage every product detail and the current stock shown in the public store.")}</p><div className="mt-8"><CosyCraftsEditor /></div></div></main>;
}
