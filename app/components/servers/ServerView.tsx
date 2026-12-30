"use client";

import { useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { OptionsTab, ModsTab } from "./ArkSettings";
import { ask, can, message, size, type Job, type Server } from "./api";
import BackupsTab from "./BackupsTab";
import ConsoleTab from "./ConsoleTab";
import FilesTab from "./FilesTab";
import { Button, field, Note, useQuestion } from "./ui";

export const states: Record<string, string> = {
  active: "Running", activating: "Starting", deactivating: "Stopping", reloading: "Restarting",
  inactive: "Stopped", failed: "Failed", unknown: "Unknown", missing: "Stopped",
};

export function Dot({ server }: { server: Server }) {
  const colour = server.state === "active" ? "bg-emerald-400" : server.running ? "bg-amber-400" : server.state === "failed" ? "bg-rose-500" : "bg-slate-600";
  return <span aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${colour}`} />;
}

/** Start, stop and restart. Only what the person may do is shown. */
export function PowerButtons({
  server,
  working,
  changed,
  failed,
}: {
  server: Server;
  working: boolean;
  changed: () => void;
  failed: (text: string) => void;
}) {
  const { t } = useLanguage();
  const [question, dialog] = useQuestion();
  const [sending, setSending] = useState(false);
  const off = working || sending;

  async function run(action: "start" | "stop" | "restart") {
    failed("");
    setSending(true);
    try {
      let text = "";
      if (action === "start") {
        const { warnings } = await ask<{ warnings: string[] }>("warnings", { server: server.id });
        if (warnings.length && (await question({ title: t("Start anyway?"), text: warnings.join("\n"), confirm: t("Start anyway") })) === null) return;
      } else {
        text = t("Everybody who uses it is disconnected.");
        if (server.players) text += `\n${t(`${server.players} players are online right now.`)}`;
        if (server.kind === "ark" && server.players) text += `\n${t("They are warned for up to 5 minutes first.")}`;
        const title = t(action === "stop" ? `Stop ${server.name}?` : `Restart ${server.name}?`);
        if ((await question({ title, text, confirm: t(action === "stop" ? "Stop" : "Restart"), danger: true })) === null) return;
      }
      await ask(action, { server: server.id });
      changed();
    } catch (error) {
      failed(message(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {dialog}
      {!server.running && can(server, "start") && <Button look="go" disabled={off} onClick={() => void run("start")}>{t("Start")}</Button>}
      {server.running && can(server, "start", "stop") && <Button disabled={off} onClick={() => void run("restart")}>{t("Restart")}</Button>}
      {server.running && can(server, "stop") && !server.keep_running && <Button look="stop" disabled={off} onClick={() => void run("stop")}>{t("Stop")}</Button>}
    </div>
  );
}

function MoreTab({ server, folders, working, changed }: { server: Server; folders: string[]; working: boolean; changed: () => void }) {
  const { t } = useLanguage();
  const [question, dialog] = useQuestion();
  const [folder, setFolder] = useState(server.folder);
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);

  async function run(action: string, data: Record<string, unknown> = {}, done = "Done.") {
    try {
      await ask(action, { server: server.id, ...data });
      setStatus({ text: done });
      changed();
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
  }

  async function rename() {
    const text = server.kind === "minecraft"
      ? "The folder on the computer and the autostart are renamed too. A server that runs is stopped and started again."
      : "Only the name in the server manager changes.";
    const name = await question({ title: t("Rename"), text: t(text), confirm: t("Rename"), value: server.name });
    if (name !== null && name.trim() !== server.name) await run("rename", { name }, server.kind === "minecraft" ? "Started. Follow it under Activity." : "Done.");
  }

  async function confirmed(title: string, text: string, confirm: string, action: string, data = {}) {
    if ((await question({ title: t(title), text: t(text), confirm: t(confirm), danger: true })) !== null) {
      await run(action, data, action === "remove" ? "Done." : "Started. Follow it under Activity.");
    }
  }

  const row = "flex flex-wrap items-center justify-between gap-3 py-4";
  return (
    <div className="flex-1 overflow-auto p-4">
      {dialog}
      {status && <Note bad={status.bad}>{t(status.text)}</Note>}
      <ul className="divide-y divide-slate-800">
        {!server.keep_running && (
          <li className={row}>
            <span>{t("Start with the computer")}</span>
            <Button disabled={working} onClick={() => void run("autostart", { on: !server.autostart })}>{t(server.autostart ? "Turn off autostart" : "Turn on autostart")}</Button>
          </li>
        )}
        <li className={row}><span>{t("Name")}: {server.name}</span><Button disabled={working} onClick={() => void rename()}>{t("Rename")}</Button></li>
        <li className={row}>
          <span>{t("Folder in the list")}</span>
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void run("move", { folder }); }}>
            <input value={folder} onChange={(event) => setFolder(event.target.value)} list="server-folders" required maxLength={100} aria-label={t("Folder in the list")} className={field} />
            <datalist id="server-folders">{folders.map((name) => <option key={name} value={name} />)}</datalist>
            <Button type="submit" disabled={!folder.trim() || folder === server.folder}>{t("Move")}</Button>
          </form>
        </li>
        {server.site && (
          <li className={row}>
            <span>{t("Update from GitHub")}<span className="block text-sm text-slate-400">{t("The new version is built and tested first. The website is then away for a few seconds.")}</span></span>
            <span className="flex gap-2">
              <Button disabled={working} onClick={() => void run("site", { check: true }, "Started. Follow it under Activity.")}>{t("See what is new")}</Button>
              <Button look="go" disabled={working} onClick={() => void confirmed("Update from GitHub?", "The website is away for a few seconds. If something goes wrong, the old version comes back.", "Update", "site")}>{t("Update")}</Button>
            </span>
          </li>
        )}
        {server.kind === "ark" && server.running && (
          <li className={row}>
            <span>{t("With a warning")}<span className="block text-sm text-slate-400">{t("Players are warned for up to an hour. If nobody is online it happens at once.")}</span></span>
            <span className="flex gap-2">
              <Button disabled={working} onClick={() => void confirmed("Restart with a warning?", "Players are warned for up to an hour. If nobody is online it happens at once.", "Restart", "delayed", { again: true })}>{t("Restart")}</Button>
              <Button look="stop" disabled={working} onClick={() => void confirmed("Stop with a warning?", "Players are warned for up to an hour. If nobody is online it happens at once.", "Stop", "delayed")}>{t("Stop")}</Button>
            </span>
          </li>
        )}
        {server.kind === "ark" && (
          <li className={row}>
            <span>{t("Remove the map")}<span className="block text-sm text-slate-400">{t("The world, backups and INI files stay on the disk.")}</span></span>
            <Button look="stop" disabled={working || server.running} onClick={() => void confirmed("Remove the map?", "The map's service and start settings are removed. The world, backups and INI files stay on the disk.", "Remove", "remove")}>{t("Remove")}</Button>
          </li>
        )}
      </ul>
    </div>
  );
}

export default function ServerView({ server, admin, folders, jobs, changed }: { server: Server; admin: boolean; folders: string[]; jobs: Job[]; changed: () => void }) {
  const { t } = useLanguage();
  const [problem, setProblem] = useState("");
  const game = server.kind !== "service";
  const tabs = [
    game && can(server, "console") && "Console",
    game && can(server, "files") && (server.kind === "ark" ? "INI files" : "Files"),
    admin && server.kind === "ark" && "Start settings",
    admin && server.kind === "ark" && "Mods",
    game && can(server, "backup") && "Backups",
    admin && "More",
  ].filter((tab): tab is string => Boolean(tab));
  const [chosen, setTab] = useState(tabs[0] ?? "");
  const tab = tabs.includes(chosen) ? chosen : (tabs[0] ?? "");
  const working = jobs.some((job) => job.server === server.id && job.state === "running");
  const last = jobs.filter((job) => job.server === server.id).at(-1);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-3 text-2xl font-bold break-words"><Dot server={server} />{server.name}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {[t(states[server.state] ?? "Unknown"), server.running && size(server.memory), server.players !== null && t(`${server.players} online`), server.kind === "minecraft" && server.port && `klintskar.se:${server.port}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <PowerButtons server={server} working={working} changed={changed} failed={setProblem} />
      </div>
      {(problem || (last && last.state !== "done")) && (
        <div className="px-4 pt-3">
          {problem ? <Note bad>{t(problem)}</Note> : last && <Note bad={last.state === "failed"}>{last.title}{last.last && `\n${last.last}`}</Note>}
        </div>
      )}
      {tabs.length > 0 ? (
        <>
          <div role="tablist" className="mt-3 flex gap-1 overflow-x-auto border-b border-slate-800 px-3">
            {tabs.map((name) => (
              <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={`rounded-t-lg px-4 py-2 text-sm font-semibold whitespace-nowrap ${tab === name ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-100"}`}>{t(name)}</button>
            ))}
          </div>
          {tab === "Console" && <ConsoleTab server={server} />}
          {(tab === "INI files" || tab === "Files") && <FilesTab server={server.id} kind={server.kind === "ark" ? "ark" : "minecraft"} admin={admin} />}
          {tab === "Start settings" && <OptionsTab server={server.id} />}
          {tab === "Mods" && <ModsTab server={server.id} />}
          {tab === "Backups" && <BackupsTab server={server} admin={admin} working={working} changed={changed} />}
          {tab === "More" && <MoreTab server={server} folders={folders} working={working} changed={changed} />}
        </>
      ) : (
        <div className="p-4"><Note>{t(server.rights.length ? "Use the buttons above to control this server." : "You can see this server, but not control it. Ask an administrator for access.")}</Note></div>
      )}
    </section>
  );
}
