import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import FolderExplorer from "@/app/components/FolderExplorer";
import RecycleBin from "@/app/components/RecycleBin";
import StorageUsageMeter from "@/app/components/StorageUsageMeter";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function StoragePage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/my-space" className="font-semibold text-emerald-700 hover:text-emerald-900">← {t("Back to My Space")}</Link>
        <p className="mt-8 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">{t("Personal storage")}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">{t("Storage")}</h1>
        <p className="mt-3 max-w-2xl text-slate-600">{t("Manage the files and folders belonging to your account.")}</p>
        <StorageUsageMeter />
        <FolderExplorer currentFolderId={null} />
        <RecycleBin />
      </div>
    </main>
  );
}
