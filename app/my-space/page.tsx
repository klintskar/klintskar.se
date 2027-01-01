import { headers } from "next/headers";
import { redirect } from "next/navigation";
import PageShell from "../components/PageShell";
import SignOutButton from "../components/SignOutButton";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import Link from "next/link";
import { getUnreadMessageCount } from "@/lib/messages";
import { getServerTranslator } from "@/lib/i18n-server";
import UnreadMessageBadge from "../components/UnreadMessageBadge";
import { countAccessRequests } from "@/lib/ajax";
import { canManageCosyCrafts } from "@/lib/cosycrafts";
import { getServerStatus } from "../lib/server-status";

const tile =
  "relative flex min-h-48 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-[#0c1626] p-6 transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-white sm:p-7";

export default async function MySpacePage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/my-space/login");
  }

  if (mustChangePassword(session.user.id)) {
    redirect("/my-space/change-password");
  }
  if (mustSetUpTwoFactor(session.user)) redirect("/my-space/security");

  const unreadMessages = getUnreadMessageCount(session.user);
  const running = (await getServerStatus()).results.filter((service) => service.online);
  const ajaxRequests = session.user.role === "admin" ? countAccessRequests() : 0;
  const hasCosyCraftsAccess = canManageCosyCrafts(session.user);

  return (
    <PageShell active="my-space">
      <section className="py-14 sm:py-20">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">{t("My Space")}</h1>
            <p className="mt-4 text-lg text-slate-300">{t(`Welcome ${session.user.name}.`)}</p>
          </div>
          <SignOutButton />
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/my-space/servers" className={`${tile} sm:col-span-2 lg:col-span-3 lg:min-h-64`}>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-emerald-500/45 via-sky-600/20 to-transparent" />
            <p className="relative mb-auto flex flex-wrap gap-x-5 gap-y-2 pb-8 text-sm text-slate-200">
              {running.map((service) => (
                <span key={`${service.kind}-${service.name}`} className="flex items-center gap-2">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-emerald-400" />{service.name}
                </span>
              ))}
            </p>
            <h2 className="relative text-3xl font-bold">{t("Server manager")}</h2>
            <p className="relative mt-2 leading-7 text-slate-200">{t("See which servers are running and control the ones you have access to.")}</p>
          </Link>
          <Link href="/ajax" className={tile}>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-emerald-500/35 to-transparent" />
            <h2 className="relative text-xl font-bold">Ajax</h2>
            <p className="relative mt-2 leading-7 text-slate-300">{t("Talk to the AI that runs on my computer.")}</p>
          </Link>
          <Link href="/my-space/messages" className={tile}>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-sky-500/35 to-transparent" />
            <h2 className="relative text-xl font-bold">{t("Messages")}</h2>
            <p className="relative mt-2 leading-7 text-slate-300">{t("Contact the administrators and read their replies.")}</p>
            <UnreadMessageBadge initialCount={unreadMessages} />
          </Link>
          {session.user.role === "admin" && (
            <Link href="/my-space/admin/users" className={tile}>
              <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-indigo-500/35 to-transparent" />
              <h2 className="relative text-xl font-bold">{t("Manage accounts")}</h2>
              <p className="relative mt-2 leading-7 text-slate-300">{t("Create accounts and manage personalized service access.")}</p>
              {ajaxRequests > 0 && <p className="relative mt-3 w-fit rounded-full bg-emerald-400 px-3 py-1 text-sm font-bold text-[#050b14]">{t(ajaxRequests === 1 ? "1 wants to use Ajax" : `${ajaxRequests} want to use Ajax`)}</p>}
            </Link>
          )}
          <Link href="/my-space/security" className={tile}>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-amber-500/30 to-transparent" />
            <h2 className="relative text-xl font-bold">{t("Two-step sign-in")}</h2>
            <p className="relative mt-2 leading-7 text-slate-300">
              {t(session.user.twoFactorEnabled ? "On. A code from your phone protects your account." : "Off. Protect your account with a code from your phone.")}
            </p>
          </Link>
          {hasCosyCraftsAccess && (
            <Link href="/my-space/cosycrafts" className={tile}>
              <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-pink-500/45 to-transparent" />
              <h2 className="relative text-xl font-bold">CosyCraftsByVera</h2>
              <p className="relative mt-2 leading-7 text-slate-300">{t("Manage products, images, prices, sizes, and stock.")}</p>
            </Link>
          )}
        </div>
      </section>
    </PageShell>
  );
}
