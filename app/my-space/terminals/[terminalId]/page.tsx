import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import {
  canAccessTerminal,
  findTerminal,
  getTerminalStartScripts,
} from "@/lib/terminals";
import RconTerminal from "@/app/components/RconTerminal";
import ServerStartScripts from "@/app/components/ServerStartScripts";

type PageProps = {
  params: Promise<{ terminalId: string }>;
};

export default async function TerminalPage({ params }: PageProps) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/my-space/login");
  }

  if (mustChangePassword(session.user.id)) {
    redirect("/my-space/change-password");
  }

  const { terminalId } = await params;
  const terminal = findTerminal(terminalId);

  if (!terminal || !canAccessTerminal(session.user, terminalId)) {
    notFound();
  }

  const startScripts = getTerminalStartScripts(terminalId).map(
    ({ id, name }) => ({ id, name }),
  );

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-8 text-slate-100">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/my-space"
          className="font-semibold text-cyan-300 hover:text-cyan-200"
        >
          ← Back to My Space
        </Link>
        <h1 className="mt-6 text-4xl font-bold">Server terminal</h1>
        <p className="mt-3 max-w-3xl text-slate-400">
          This view shows log messages written after you opened the page.
          History is kept only in this browser tab and clears when you leave or
          refresh.
        </p>
        {startScripts.length > 0 && (
          <ServerStartScripts
            terminalId={terminal.id}
            scripts={startScripts}
          />
        )}
        <RconTerminal
          terminalId={terminal.id}
          terminalName={terminal.name}
        />
      </div>
    </main>
  );
}
