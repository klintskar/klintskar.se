"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { ask, message } from "./api";
import { Button, field, Note } from "./ui";

type Option = {
  option: string;
  value: string | number | boolean | null;
  default: string | number | boolean | null;
  type: "str" | "int" | "float" | "bool";
  help: string | null;
  options: string[] | null;
  set: boolean;
};

const shown = (value: Option["value"]) => (value === null ? "" : String(value));

/** Start settings of a map, or the shared ARK settings when there is no server. */
export function OptionsTab({ server }: { server?: string }) {
  const { t } = useLanguage();
  const [options, setOptions] = useState<Option[] | null>(null);
  const [extra, setExtra] = useState<{ saved: string; now: string } | null>(null);
  const [edits, setEdits] = useState<Record<string, string | boolean>>({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const reply = await ask<{ options: Option[]; extra: string | null }>("options", { server });
      setOptions(reply.options);
      setExtra(reply.extra === null ? null : { saved: reply.extra, now: reply.extra });
      setEdits({});
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
  }, [server]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function change(option: Option, value: string | boolean) {
    setEdits((current) => {
      const next = { ...current, [option.option]: value };
      const old = option.type === "bool" ? Boolean(option.value) : shown(option.value);
      if (value === old) delete next[option.option];
      return next;
    });
  }

  const extraChanged = extra !== null && extra.now !== extra.saved;
  const dirty = Object.keys(edits).length > 0 || extraChanged;

  async function save() {
    setBusy(true);
    try {
      const { conflicts } = await ask<{ conflicts: string[] }>("set", { server, values: edits, extra: extraChanged ? extra.now : undefined });
      await load();
      setStatus(conflicts.length
        ? { text: `${conflicts.join(". ")}.`, bad: true }
        : { text: server ? "Saved. Used from the next start." : "Saved." });
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-slate-800 p-3">
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search settings")} aria-label={t("Search settings")} className={`w-full ${field}`} />
      </div>
      <div className="flex-1 overflow-auto p-4">
        {!options && !status && <p className="text-sm text-slate-400">{t("Loading…")}</p>}
        {extra && !search && (
          <label className="mb-4 block border-b border-slate-800 pb-4">
            <span className="text-sm font-semibold">{t("Own start parameters")}</span>
            <span className="mt-1 block text-sm text-slate-400">{t("For anything that is not in the list, for example ?Option=value -flag")}</span>
            <input value={extra.now} onChange={(event) => setExtra({ ...extra, now: event.target.value })} spellCheck={false} className={`mt-2 w-full font-mono ${field}`} />
          </label>
        )}
        <ul className="divide-y divide-slate-800">
          {(options ?? []).filter((option) => option.option.toLowerCase().includes(search.toLowerCase())).map((option) => {
            const value = edits[option.option] ?? (option.type === "bool" ? Boolean(option.value) : shown(option.value));
            const secret = /password|webhook/i.test(option.option);
            return (
              <li key={option.option}>
                <label className="grid items-center gap-2 py-3 sm:grid-cols-2">
                  <span>
                    <span className={`text-sm ${option.set || option.option in edits ? "font-semibold text-slate-100" : "text-slate-300"}`}>{option.option}</span>
                    {option.help && <span className="block text-xs leading-5 text-slate-500">{option.help}</span>}
                  </span>
                  {typeof value === "boolean" ? (
                    <input type="checkbox" checked={value} onChange={(event) => change(option, event.target.checked)} className="h-5 w-5 accent-emerald-500" />
                  ) : option.options?.length ? (
                    <select value={value} onChange={(event) => change(option, event.target.value)} className={field}>
                      {[...new Set([value, ...option.options])].map((item) => <option key={item}>{item}</option>)}
                    </select>
                  ) : (
                    <input
                      type={secret ? "password" : "text"}
                      autoComplete={secret ? "new-password" : "off"}
                      inputMode={option.type === "str" ? undefined : "decimal"}
                      value={value}
                      placeholder={shown(option.default)}
                      onFocus={(event) => secret && (event.target.type = "text")}
                      onBlur={(event) => secret && (event.target.type = "password")}
                      onChange={(event) => change(option, event.target.value)}
                      className={field}
                    />
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 p-3">
        <p role="status" className={`text-sm ${status?.bad ? "text-rose-300" : "text-slate-400"}`}>{status ? t(status.text) : server ? t("Changes are used from the next start.") : ""}</p>
        <div className="flex gap-2">
          <Button disabled={busy || !dirty} onClick={() => { setEdits({}); if (extra) setExtra({ ...extra, now: extra.saved }); }}>{t("Undo")}</Button>
          <Button look="go" disabled={busy || !dirty} onClick={() => void save()}>{t("Save")}</Button>
        </div>
      </div>
    </div>
  );
}

type Mod = { id: string; name: string | null };

export function ModsTab({ server }: { server: string }) {
  const { t } = useLanguage();
  const [saved, setSaved] = useState<Mod[] | null>(null);
  const [mods, setMods] = useState<Mod[]>([]);
  const [entry, setEntry] = useState("");
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const dirty = saved !== null && mods.map((mod) => mod.id).join() !== saved.map((mod) => mod.id).join();

  useEffect(() => {
    let active = true;
    ask<{ mods: Mod[] }>("mods", { server })
      .then((reply) => {
        if (!active) return;
        setSaved(reply.mods);
        setMods(reply.mods);
      })
      .catch((error) => active && setStatus({ text: message(error), bad: true }));
    return () => {
      active = false;
    };
  }, [server]);

  function move(index: number, step: number) {
    setMods((current) => {
      const next = [...current];
      const [mod] = next.splice(index, 1);
      next.splice(index + step, 0, mod);
      return next;
    });
  }

  async function save() {
    try {
      await ask("set_mods", { server, mods: mods.map((mod) => mod.id) });
      setSaved(mods);
      setStatus({ text: "Saved. Used from the next start." });
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
  }

  return (
    <div className="flex-1 space-y-4 overflow-auto p-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const ids = entry.split(/[\s,]+/).filter(Boolean);
          if (ids.some((id) => !/^\d+$/.test(id))) {
            setStatus({ text: "A mod ID contains only digits.", bad: true });
            return;
          }
          const fresh = [...new Set(ids)].filter((id) => !mods.some((mod) => mod.id === id));
          setMods([...mods, ...fresh.map((id) => ({ id, name: saved?.find((mod) => mod.id === id)?.name ?? null }))]);
          setEntry("");
          setStatus(null);
        }}
      >
        <input value={entry} onChange={(event) => setEntry(event.target.value)} inputMode="numeric" placeholder={t("Mod ID from CurseForge, for example 942024")} aria-label={t("Mod ID")} className={`min-w-0 flex-1 ${field}`} />
        <Button type="submit" disabled={!saved || !entry.trim()}>{t("Add")}</Button>
      </form>
      {status && <Note bad={status.bad}>{t(status.text)}</Note>}
      {saved && mods.length === 0 && <Note>{t("This map has no extra mods.")}</Note>}
      <ol className="divide-y divide-slate-800">
        {mods.map((mod, index) => (
          <li key={mod.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-40 flex-1"><span className="font-semibold">{mod.name ?? t("Downloaded when the map starts")}</span> <span className="text-sm text-slate-500">{mod.id}</span></span>
            <Button aria-label={t("Move up")} disabled={index === 0} onClick={() => move(index, -1)}>↑</Button>
            <Button aria-label={t("Move down")} disabled={index === mods.length - 1} onClick={() => move(index, 1)}>↓</Button>
            <Button look="stop" onClick={() => setMods(mods.filter((other) => other.id !== mod.id))}>{t("Remove")}</Button>
          </li>
        ))}
      </ol>
      <div className="flex justify-end gap-2">
        <Button disabled={!dirty} onClick={() => saved && setMods(saved)}>{t("Undo")}</Button>
        <Button look="go" disabled={!dirty} onClick={() => void save()}>{t("Save")}</Button>
      </div>
    </div>
  );
}
