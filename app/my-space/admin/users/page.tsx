import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import AdminUserManagement from "@/app/components/AdminUserManagement";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function AdminUsersPage() {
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

  if (session.user.role !== "admin") {
    redirect("/my-space");
  }

  return (
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] text-white"><div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <Link
          href="/my-space"
          className="text-sm font-semibold text-emerald-300 hover:text-emerald-300"
        >
          ← {t("Back to My Space")}
        </Link>
        <h1 className="mt-5 text-4xl font-bold tracking-tight">
          {t("Account management")}
        </h1>
        <p className="mt-3 text-slate-300">
          {t("Create accounts, manage personalized access, and review security events.")}
        </p>

        <div className="mt-8">
          <AdminUserManagement currentUserId={session.user.id} />
        </div>
      </div>
    </main>
  );
}
