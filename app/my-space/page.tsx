import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SiteHeader from "../components/SiteHeader";
import SignOutButton from "../components/SignOutButton";
import { auth } from "@/lib/auth";
import RecycleBin from "../components/RecycleBin";
import StorageUsageMeter from "../components/StorageUsageMeter";
import { mustChangePassword } from "@/lib/current-user";
import Link from "next/link";
import FolderExplorer from "../components/FolderExplorer";
import { canAccessTerminal, terminals } from "@/lib/terminals";

export default async function MySpacePage() {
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
    canAccessTerminal(session.user, terminal.id),
  );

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

              <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-600">
                Welcome, {session.user.name}. Your private files and folders
                will appear here.
              </p>
            </div>

            <SignOutButton />
          </div>

          {session.user.role === "admin" && (
            <Link
              href="/my-space/admin/users"
              className="mt-6 inline-flex rounded-xl border border-sky-200 bg-white px-4 py-2 font-semibold text-sky-700 transition hover:bg-sky-50"
            >
              Manage accounts
            </Link>
          )}

          {accessibleTerminals.length > 0 && (
            <section className="mt-10 rounded-3xl border border-cyan-200 bg-slate-950 p-7 text-white shadow-xl sm:p-10">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
                Server terminals
              </p>
              <h2 className="mt-3 text-2xl font-bold">Remote console</h2>
              <div className="mt-5 flex flex-wrap gap-3">
                {accessibleTerminals.map((terminal) => (
                  <Link
                    key={terminal.id}
                    href={`/my-space/terminals/${terminal.id}`}
                    className="rounded-xl bg-cyan-600 px-5 py-3 font-semibold text-white hover:bg-cyan-500"
                  >
                    Open {terminal.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <StorageUsageMeter />
          <FolderExplorer currentFolderId={null} />
          <RecycleBin />
        </section>
      </div>
    </main>
  );
}
