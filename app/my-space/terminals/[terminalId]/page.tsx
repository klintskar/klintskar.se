import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import {
  canAccessServerTools,
  canAccessTerminalConsole,
  canAccessTerminalScript,
  findTerminal,
  getTerminalStartScripts,
} from "@/lib/terminals";
import RconTerminal from "@/app/components/RconTerminal";
import ServerStartScripts from "@/app/components/ServerStartScripts";
import { getServerTranslator } from "@/lib/i18n-server";

type PageProps = {
  params: Promise<{ terminalId: string }>;
};

export default async function TerminalPage({ params }: PageProps) {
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

  const { terminalId } = await params;
  const terminal = findTerminal(terminalId);

  if (!terminal || !canAccessServerTools(session.user, terminalId)) {
    notFound();
  }

  const startScripts = getTerminalStartScripts(terminalId).filter((script) =>
    canAccessTerminalScript(session.user, terminalId, script.id),
  ).map(
    ({ id, name }) => ({ id, name }),
  );

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-8 text-slate-100">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/my-space"
          className="font-semibold text-emerald-300 hover:text-emerald-200"
        >
          ← {t("Back to My Space")}
        </Link>
        <h1 className="mt-6 text-4xl font-bold">{t(`${terminal.name} tools`)}</h1>
        <p className="mt-3 max-w-3xl text-slate-400">{t("Tools and actions available to your account for this server.")}</p>
        {startScripts.length > 0 && (
          <ServerStartScripts
            terminalId={terminal.id}
            scripts={startScripts}
          />
        )}
        {canAccessTerminalConsole(session.user, terminalId) && (
          <RconTerminal terminalId={terminal.id} terminalName={terminal.name} />
        )}
      </div>
    </main>
  );
}
