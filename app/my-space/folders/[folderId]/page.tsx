import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { database } from "@/lib/database";
import { mustChangePassword } from "@/lib/current-user";
import SiteHeader from "@/app/components/SiteHeader";
import SignOutButton from "@/app/components/SignOutButton";
import StorageUsageMeter from "@/app/components/StorageUsageMeter";
import FolderExplorer from "@/app/components/FolderExplorer";
import RecycleBin from "@/app/components/RecycleBin";

type PageProps = {
  params: Promise<{ folderId: string }>;
};

export default async function FolderPage({ params }: PageProps) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/my-space/login");
  }

  if (mustChangePassword(session.user.id)) {
    redirect("/my-space/change-password");
  }

  const { folderId } = await params;
  const folder = database
    .prepare(
      `
        SELECT id
        FROM folders
        WHERE id = ? AND user_id = ? AND deleted_at IS NULL
      `,
    )
    .get(folderId, session.user.id);

  if (!folder) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-100 text-slate-900">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="my-space" />

        <section className="py-16 sm:py-24">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
                Private area
              </p>
              <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950">
                My Space
              </h1>
              <Link
                href="/my-space"
                className="mt-4 inline-block font-semibold text-sky-700 hover:underline"
              >
                Back to root
              </Link>
            </div>
            <SignOutButton />
          </div>

          <StorageUsageMeter />
          <FolderExplorer currentFolderId={folderId} />
          <RecycleBin />
        </section>
      </div>
    </main>
  );
}
