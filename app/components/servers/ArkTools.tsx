"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { OptionsTab } from "./ArkSettings";
import { ask, message } from "./api";
import FilesTab from "./FilesTab";
import { Button, field, Note, useQuestion } from "./ui";

const tasks = [
  ["update", "Update ARK", "Maps that run are stopped, ARK is updated and the same maps start again."],
  ["delayed-update", "Update ARK with a warning", "Players are warned for up to an hour. Then ARK is updated and the same maps start again."],
  ["start-all", "Start all with autostart", "Several maps at the same time need a lot of memory."],
  ["stop-all", "Stop all maps", "Players are warned for up to 5 minutes."],
  ["restart-all", "Restart all maps", "Players are warned for up to 5 minutes."],
] as const;

export default function ArkTools({ changed }: { changed: () => void }) {
  const { t } = useLanguage();
  const [question, dialog] = useQuestion();
  const [tab, setTab] = useState<"tools" | "new" | "standard" | "settings">("tools");
  const [maps, setMaps] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    ask<{ maps: Record<string, string> }>("maps").then((reply) => setMaps(reply.maps)).catch(() => {});
  }, []);

  async function run(work: () => Promise<string>) {
    setStatus({ text: "Working…" });
    try {
      setStatus({ text: await work() });
      changed();
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
  }

  async function start(task: string, title: string, text: string) {
    if ((await question({ title: `${t(title)}?`, text: t(text), confirm: t("Continue"), danger: task !== "start-all" })) === null) return;
    await run(async () => {
      await ask("ark", { task });
      return "Started. Follow it under Activity.";
    });
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    void run(async () => {
      await ask("create", values);
      form.reset();
      return "Started. Follow it under Activity.";
    });
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {dialog}
      <h1 className="px-4 pt-4 text-2xl font-bold">{t("ARK tools")}</h1>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-slate-800 px-3 pt-3">
        {([["tools", "Actions"], ["new", "New map"], ["standard", "Standard INI"], ["settings", "Shared settings"]] as const).map(([id, title]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setStatus(null); }} className={`rounded-t-lg px-4 py-2 text-sm font-semibold whitespace-nowrap ${tab === id ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-100"}`}>{t(title)}</button>
        ))}
      </div>
      {status && (tab === "tools" || tab === "new") && <div className="px-4 pt-4"><Note bad={status.bad}>{t(status.text)}</Note></div>}
      {tab === "tools" && (
        <ul className="flex-1 divide-y divide-slate-800 overflow-auto px-4">
          <li className="flex flex-wrap items-center justify-between gap-3 py-4">
            <span><span className="font-semibold">{t("Check for updates")}</span><span className="block text-sm text-slate-400">{t("Asks Steam whether there is a new version of ARK.")}</span></span>
            <Button onClick={() => void run(async () => ((await ask<{ update: boolean }>("ark_check")).update ? "There is an update for ARK." : "ARK is up to date."))}>{t("Check")}</Button>
          </li>
          {tasks.map(([task, title, text]) => (
            <li key={task} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <span className="max-w-xl"><span className="font-semibold">{t(title)}</span><span className="block text-sm text-slate-400">{t(text)}</span></span>
              <Button onClick={() => void start(task, title, text)}>{t("Run")}</Button>
            </li>
          ))}
        </ul>
      )}
      {tab === "new" && (
        <form onSubmit={create} className="grid max-w-xl flex-1 content-start gap-4 overflow-auto p-4">
          <label className="grid gap-1 text-sm font-semibold">{t("Short name (a-z, 0-9 and hyphen)")}<input name="name" required maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="island-pvp" className={field} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t("Map (for modded maps: type the name)")}<input name="map" required list="ark-maps" pattern="\w+" className={field} /></label>
          <datalist id="ark-maps">{Object.entries(maps).map(([name, id]) => <option key={id} value={id}>{name}</option>)}</datalist>
          <label className="grid gap-1 text-sm font-semibold">{t("Name in the server list")}<input name="title" required maxLength={100} className={field} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t("Mods (optional, IDs with commas)")}<input name="mods" className={field} /></label>
          <label className="grid gap-1 text-sm font-semibold">{t("Password for players (empty = open to all)")}<input name="password" type="password" autoComplete="new-password" className={field} /></label>
          <p className="text-sm text-slate-400">{t("The map gets the standard INI and free ports. The game port must be opened in the router before others can join.")}</p>
          <Button type="submit" look="go" className="justify-self-start">{t("Create map")}</Button>
        </form>
      )}
      {tab === "standard" && <FilesTab server="_standard" kind="standard" admin />}
      {tab === "settings" && <OptionsTab />}
    </section>
  );
}
