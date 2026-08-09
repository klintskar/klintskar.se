import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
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

  if (session.user.role !== "admin") {
    redirect("/my-space");
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 text-slate-900">
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <Link
          href="/my-space"
          className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
        >
          ← {t("Back to My Space")}
        </Link>
        <h1 className="mt-5 text-4xl font-bold tracking-tight">
          {t("Account management")}
        </h1>
        <p className="mt-3 text-slate-600">
          {t("Create accounts, manage personalized access, and review security events.")}
        </p>

        <div className="mt-8">
          <AdminUserManagement currentUserId={session.user.id} />
        </div>
      </div>
    </main>
  );
}
