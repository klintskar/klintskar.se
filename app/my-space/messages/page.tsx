import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import MessagingPanel from "@/app/components/MessagingPanel";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function MessagesPage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  if (mustSetUpTwoFactor(session.user)) redirect("/my-space/security");

  return (
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] px-5 py-10 text-white"><div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-6xl">
        <Link href="/my-space" className="font-semibold text-emerald-300 hover:text-emerald-300">← {t("Back to My Space")}</Link>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">{session.user.role === "admin" ? t("User conversations") : t("Contact the administrators")}</h1>
        <p className="mt-3 mb-8 max-w-2xl text-slate-300">{session.user.role === "admin" ? t("Read and answer messages sent by users with personalized access.") : t("Ask for help, request access, or contact the people who administer these services.")}</p>
        <MessagingPanel currentUserId={session.user.id} isAdmin={session.user.role === "admin"} />
      </div>
    </main>
  );
}
