import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SiteHeader from "../components/SiteHeader";
import SignOutButton from "../components/SignOutButton";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import Link from "next/link";
import { canAccessServerTools, terminals } from "@/lib/terminals";
import { getUnreadMessageCount } from "@/lib/messages";
import { getServerTranslator } from "@/lib/i18n-server";
import UnreadMessageBadge from "../components/UnreadMessageBadge";
import { canManageCosyCrafts } from "@/lib/cosycrafts";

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

  const accessibleTerminals = terminals.filter((terminal) =>
    canAccessServerTools(session.user, terminal.id),
  );
  const unreadMessages = getUnreadMessageCount(session.user);
  const hasCosyCraftsAccess = canManageCosyCrafts(session.user);

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 text-slate-900">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="my-space" />

        <section className="py-16 sm:py-24">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
                {t("Personalized services")}
              </p>

              <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950">
                {t("My Space")}
              </h1>

              <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-600">
                {t(`Welcome ${session.user.name}.`)}
              </p>
            </div>

            <SignOutButton />
          </div>

          <section className="mt-10">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">{t("Your tools")}</p>
            <h2 className="mt-3 text-2xl font-bold">{t("Available to your account")}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Link href="/my-space/storage" className="rounded-2xl border border-emerald-200 bg-white/90 p-6 shadow-sm transition hover:-translate-y-1 hover:border-emerald-400 hover:shadow-lg">
                <span className="text-2xl" aria-hidden="true">📁</span>
                <h3 className="mt-3 text-xl font-bold">{t("Storage")}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t("Manage your files, folders, available space, and recycle bin.")}</p>
              </Link>
              <Link href="/my-space/messages" className="relative rounded-2xl border border-emerald-200 bg-white/90 p-6 shadow-sm transition hover:-translate-y-1 hover:border-emerald-400 hover:shadow-lg">
                <span className="text-2xl" aria-hidden="true">💬</span>
                <h3 className="mt-3 text-xl font-bold">{t("Messages")}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t("Contact the administrators and read their replies.")}</p>
                <UnreadMessageBadge initialCount={unreadMessages} />
              </Link>
              {accessibleTerminals.map((terminal) => (
                <Link key={terminal.id} href={`/my-space/terminals/${terminal.id}`} className="rounded-2xl border border-emerald-200 bg-slate-950 p-6 text-white shadow-sm transition hover:-translate-y-1 hover:border-emerald-400 hover:shadow-lg">
                  <span className="text-2xl" aria-hidden="true">⌨️</span>
                  <h3 className="mt-3 text-xl font-bold">{terminal.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{t("Open the console and server actions available to you.")}</p>
                </Link>
              ))}
              {hasCosyCraftsAccess && (
                <Link href="/my-space/cosycrafts" className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 to-rose-100 p-6 shadow-sm transition hover:-translate-y-1 hover:border-pink-400 hover:shadow-lg">
                  <span className="text-2xl" aria-hidden="true">🧶</span>
                  <h3 className="mt-3 text-xl font-bold text-pink-950">CosyCraftsByVera</h3>
                  <p className="mt-2 text-sm leading-6 text-pink-800">{t("Manage products, images, prices, sizes, and stock.")}</p>
                </Link>
              )}
              {session.user.role === "admin" && (
                <Link href="/my-space/admin/users" className="rounded-2xl border border-emerald-200 bg-white/90 p-6 shadow-sm transition hover:-translate-y-1 hover:border-emerald-400 hover:shadow-lg">
                  <span className="text-2xl" aria-hidden="true">⚙️</span>
                  <h3 className="mt-3 text-xl font-bold">{t("Manage accounts")}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{t("Create accounts and manage personalized service access.")}</p>
                </Link>
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
