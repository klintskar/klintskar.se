import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import TwoFactorSettings from "@/app/components/TwoFactorSettings";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ needed?: string }>;
}) {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  const enabled = Boolean(session.user.twoFactorEnabled);
  const needed = (await searchParams).needed === "1" && !enabled;

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-xl">
        <Link href="/my-space" className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">
          ← {t("Back to My Space")}
        </Link>
        <h1 className="mt-5 text-4xl font-bold tracking-tight">{t("Two-step sign-in")}</h1>
        <p className="mt-3 leading-7 text-slate-600">
          {t("After your password you also type a code from an app on your phone. A stolen password is then not enough to get in.")}
        </p>
        {needed && (
          <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6">
            {t("Administrators control every server, so the server manager opens when two-step sign-in is on.")}
          </p>
        )}
        <TwoFactorSettings enabled={enabled} />
      </div>
    </main>
  );
}
