"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { SERVER_PERMISSIONS, type ServerPermission } from "@/lib/server-permissions";
import { useLanguage } from "./LanguageRuntime";

type Server = { id: string; name: string; folder: string; kind: string; missing: boolean };
type Rights = Record<string, ServerPermission[]>;

const names: Record<ServerPermission, string> = {
  console: "Console", start: "Start", stop: "Stop", files: "Files", backup: "Backup",
};

/** One checkbox for every permission on every server. */
export default function ServerAccess({
  userId,
  username,
  onClose,
}: {
  userId: string;
  username: string;
  onClose: (saved: boolean) => void;
}) {
  const { t } = useLanguage();
  const [servers, setServers] = useState<Server[] | null>(null);
  const [rights, setRights] = useState<Rights>({});
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);
  const section = useRef<HTMLElement>(null);
  const url = `/api/my-space/admin/users/${userId}/server-access`;

  useEffect(() => {
    let active = true;
    fetch(url, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!active) return;
        if (!response.ok) throw new Error(data.error);
        setServers(data.servers);
        setRights(data.rights);
        section.current?.scrollIntoView({ block: "start" });
      })
      .catch((error) => active && setProblem(error.message || "Unable to load server access."));
    return () => {
      active = false;
    };
  }, [url]);

  function toggle(id: string, permission: ServerPermission) {
    setRights((current) => {
      const has = current[id] ?? [];
      return {
        ...current,
        [id]: has.includes(permission)
          ? has.filter((item) => item !== permission)
          : [...has, permission],
      };
    });
  }

  async function save() {
    setWorking(true);
    setProblem("");
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ rights }),
    }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as { error?: string } | null;
    setWorking(false);
    if (response?.ok) onClose(true);
    else setProblem(data?.error ?? "Unable to update server access.");
  }

  const folders = [...new Set((servers ?? []).map((server) => server.folder))].sort((a, b) => a.localeCompare(b));

  return (
    <section ref={section} className="rounded-3xl border border-white/15 bg-cyan-400/10 p-5 sm:p-7">
      <h2 className="text-xl font-bold">{t(`Server access for ${username}`)}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-300">
        {t("Everybody who is signed in can see which servers are running. Each box gives one more permission. Restart needs both Start and Stop.")}
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-300">
        <li>{t("Console: read the log and send commands. In Minecraft that is enough to become an operator and to stop the server.")}</li>
        <li>{t("Files: change settings files. Passwords are hidden and start scripts are not included.")}</li>
        <li>{t("Backup: make backups. Only administrators can restore them.")}</li>
      </ul>
      {problem && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">{t(problem)}</p>}
      {!servers && !problem && <p className="mt-4 text-sm">{t("Loading…")}</p>}
      {servers && (
        <div className="mt-5 overflow-x-auto rounded-xl border border-white/15 bg-white/5">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-white/15 text-left">
                <th scope="col" className="px-4 py-3">{t("Server")}</th>
                {SERVER_PERMISSIONS.map((permission) => <th key={permission} scope="col" className="px-2 py-3 text-center">{t(names[permission])}</th>)}
              </tr>
            </thead>
            <tbody>
              {folders.map((folder) => (
                <Fragment key={folder}>
                  <tr className="bg-cyan-400/10"><th scope="colgroup" colSpan={6} className="px-4 py-2 text-left font-semibold text-slate-300">{folder.replaceAll("/", " / ") || t("No longer on the computer")}</th></tr>
                  {servers.filter((server) => server.folder === folder).map((server) => (
                    <tr key={server.id} className="border-t border-white/15">
                      <th scope="row" className="px-4 py-2 text-left font-medium">{server.name}</th>
                      {SERVER_PERMISSIONS.map((permission) => (
                        <td key={permission} className="px-2 py-2 text-center">
                          {server.kind === "service" && !server.missing && !["start", "stop"].includes(permission) ? (
                            <span className="text-slate-300" aria-hidden>–</span>
                          ) : (
                            <input
                              type="checkbox"
                              aria-label={`${server.name}: ${t(names[permission])}`}
                              checked={rights[server.id]?.includes(permission) ?? false}
                              onChange={() => toggle(server.id, permission)}
                              className="h-5 w-5 cursor-pointer accent-cyan-600"
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex gap-3">
        <button type="button" disabled={working || !servers} onClick={() => void save()} className="rounded-xl bg-cyan-600 px-5 py-3 font-semibold text-white disabled:opacity-60">
          {working ? t("Saving…") : t("Save server access")}
        </button>
        <button type="button" onClick={() => onClose(false)} className="rounded-xl border border-white/15 px-5 py-3 font-semibold">{t("Cancel")}</button>
      </div>
    </section>
  );
}
