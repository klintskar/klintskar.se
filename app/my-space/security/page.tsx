import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import SignOutButton from "@/app/components/SignOutButton";
import TwoFactorSettings from "@/app/components/TwoFactorSettings";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function SecurityPage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  const needed = mustSetUpTwoFactor(session.user);

  return (
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] px-5 py-10 text-white"><div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-xl">
        {needed ? <SignOutButton /> : (
          <Link href="/my-space" className="text-sm font-semibold text-emerald-300 hover:text-white">
            ← {t("Back to My Space")}
          </Link>
        )}
        <h1 className="mt-6 text-4xl font-bold tracking-tight">{t("Two-step sign-in")}</h1>
        <p className="mt-3 leading-7 text-slate-300">
          {t("After your password you also type a code from an app on your phone. A stolen password is then not enough to get in.")}
        </p>
        {needed && (
          <p className="mt-5 rounded-xl border border-amber-300/40 bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">
            {t("Administrators control everything here, so My Space opens when your phone is connected.")}
          </p>
        )}
        <TwoFactorSettings enabled={Boolean(session.user.twoFactorEnabled)} admin={session.user.role === "admin"} />
      </div>
    </main>
  );
}
