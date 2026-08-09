import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { database } from "@/lib/database";
import { mustChangePassword } from "@/lib/current-user";
import StorageUsageMeter from "@/app/components/StorageUsageMeter";
import FolderExplorer from "@/app/components/FolderExplorer";
import RecycleBin from "@/app/components/RecycleBin";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function StorageFolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  const { folderId } = await params;
  const folder = database.prepare("SELECT 1 FROM folders WHERE id = ? AND user_id = ? AND deleted_at IS NULL").get(folderId, session.user.id);
  if (!folder) notFound();

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/my-space" className="font-semibold text-emerald-700 hover:text-emerald-900">← {t("Back to My Space")}</Link>
        <p className="mt-8 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">{t("Personal storage")}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">{t("Storage")}</h1>
        <StorageUsageMeter />
        <FolderExplorer currentFolderId={folderId} />
        <RecycleBin />
      </div>
    </main>
  );
}
