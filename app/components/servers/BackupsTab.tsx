"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { ask, message, size, type Server } from "./api";
import { Button, Note, useQuestion } from "./ui";

type Backup = { file: string; size: number; time: number; automatic: boolean };

export default function BackupsTab({
  server,
  admin,
  working,
  changed,
}: {
  server: Server;
  admin: boolean;
  working: boolean;
  changed: () => void;
}) {
  const { t, formatDateTime } = useLanguage();
  const [question, dialog] = useQuestion();
  const [backups, setBackups] = useState<Backup[] | null>(null);
  const [problem, setProblem] = useState("");

  // Read again when a job on this server has ended
  useEffect(() => {
    let active = true;
    ask<{ backups: Backup[] }>("backups", { server: server.id })
      .then((reply) => active && setBackups(reply.backups))
      .catch((error) => active && setProblem(message(error)));
    return () => {
      active = false;
    };
  }, [server.id, working]);

  async function run(action: string, data: Record<string, unknown>) {
    setProblem("");
    try {
      await ask(action, { server: server.id, ...data });
      changed();
    } catch (error) {
      setProblem(message(error));
    }
  }

  async function restore(backup: Backup) {
    const text = server.kind === "ark"
      ? "The world, start settings and INI files are replaced. Characters and items on their way between maps are shared by all maps and are replaced too. What exists now is saved as a new backup first."
      : "The whole server folder is replaced: world, mods and settings. What exists now is saved as a new backup first.";
    if ((await question({ title: t(`Restore ${server.name} from ${formatDateTime(backup.time * 1000)}?`), text: t(text), confirm: t("Restore"), danger: true })) !== null) {
      await run("restore", { file: backup.file });
    }
  }

  return (
    <div className="flex-1 space-y-4 overflow-auto p-4">
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{t("The server can keep running during a backup.")}</p>
        <Button look="go" disabled={working} onClick={() => void run("backup", {})}>{t("Back up now")}</Button>
      </div>
      {problem && <Note bad>{t(problem)}</Note>}
      {backups?.length === 0 && <Note>{t("No backups yet.")}</Note>}
      <ul className="divide-y divide-slate-800">
        {(backups ?? []).map((backup) => (
          <li key={backup.file} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{formatDateTime(backup.time * 1000)}</p>
              <p className="text-sm text-slate-400">{size(backup.size)}{backup.automatic ? ` · ${t("automatic")}` : ""}</p>
            </div>
            {admin && (
              <Button disabled={working || server.running} title={server.running ? t("Stop the server first") : undefined} onClick={() => void restore(backup)}>{t("Restore")}</Button>
            )}
          </li>
        ))}
      </ul>
      {admin && server.running && (backups?.length ?? 0) > 0 && <p className="text-sm text-slate-500">{t("Stop the server to restore a backup.")}</p>}
    </div>
  );
}
