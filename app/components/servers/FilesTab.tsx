"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../LanguageRuntime";
import { ask, message } from "./api";
import { Button, field, Note, useQuestion } from "./ui";

function difference(before: string, after: string) {
  const count = (text: string) => {
    const lines = new Map<string, number>();
    for (const line of text.split("\n")) lines.set(line, (lines.get(line) ?? 0) + 1);
    return lines;
  };
  const only = (text: string, other: Map<string, number>) =>
    text.split("\n").filter((line) => {
      const left = other.get(line) ?? 0;
      other.set(line, left - 1);
      return left <= 0;
    });
  return { removed: only(before, count(after)), added: only(after, count(before)) };
}

/** Shows a config file exactly as it is on disk. "server" may be "_standard". */
export default function FilesTab({
  server,
  kind,
  admin,
}: {
  server: string;
  kind: "ark" | "minecraft" | "standard";
  admin: boolean;
}) {
  const { t } = useLanguage();
  const [question, dialog] = useQuestion();
  const [files, setFiles] = useState<string[] | null>(null);
  const [file, setFile] = useState("");
  const [saved, setSaved] = useState({ text: "", version: "" });
  const [text, setText] = useState("");
  const [versions, setVersions] = useState<string[] | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const dirty = text !== saved.text;
  const changes = useMemo(() => difference(saved.text, text), [saved.text, text]);

  const open = useCallback(async (name: string) => {
    setBusy(true);
    setVersions(null);
    setStatus(null);
    try {
      const reply = await ask<{ text: string; version: string }>("read", { server, file: name });
      setFile(name);
      setSaved(reply);
      setText(reply.text);
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
    setBusy(false);
  }, [server]);

  useEffect(() => {
    let active = true;
    ask<{ files: string[] }>("files", { server })
      .then((reply) => {
        if (!active) return;
        setFiles(reply.files);
        if (reply.files[0]) void open(reply.files[0]);
      })
      .catch((error) => active && setStatus({ text: message(error), bad: true }));
    return () => {
      active = false;
    };
  }, [server, open]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function choose(name: string) {
    if (dirty && (await question({ title: t("Discard your changes?"), text: t("The changes in this file are not saved."), confirm: t("Discard"), danger: true })) === null) return;
    await open(name);
  }

  async function run(work: () => Promise<string>) {
    setBusy(true);
    try {
      setStatus({ text: await work() });
    } catch (error) {
      setStatus({ text: message(error), bad: true });
    }
    setBusy(false);
  }

  const save = () => run(async () => {
    const reply = await ask<{ text: string; version: string }>("write", { server, file, text, version: saved.version });
    setSaved(reply);
    setText(reply.text);
    return kind === "standard" ? "Saved." : "Saved. Used from the next start.";
  });

  const load = (action: "standard" | "history", entry?: string) => run(async () => {
    const reply = await ask<{ text: string }>(action, { server, file, entry });
    setText(reply.text);
    setVersions(null);
    return "Loaded in the editor. Nothing changes until you save.";
  });

  const history = () => run(async () => {
    const reply = await ask<{ versions: string[] }>("history", { server, file });
    setVersions(reply.versions);
    return reply.versions.length ? "Choose a version to open it in the editor." : "No earlier versions yet.";
  });

  async function makeStandard() {
    if ((await question({ title: t("Make this the standard?"), text: t("New maps and resets will use it. Other maps are not changed."), confirm: t("Make standard") })) === null) return;
    await run(async () => {
      await ask("make_standard", { server, file });
      return "Saved as the standard.";
    });
  }

  function find() {
    const box = area.current;
    if (!box || !search) return;
    const all = text.toLowerCase();
    const from = all.indexOf(search.toLowerCase(), box.selectionEnd);
    const at = from >= 0 ? from : all.indexOf(search.toLowerCase());
    if (at < 0) {
      setStatus({ text: "Not found in this file." });
      return;
    }
    box.focus();
    box.setSelectionRange(at, at + search.length);
    const line = text.slice(0, at).split("\n").length;
    box.scrollTop = Math.max(0, (line - 6) * 20);
  }

  if (files?.length === 0) return <div className="p-4"><Note>{t("There are no files to edit here.")}</Note></div>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {dialog}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 p-3">
        <select value={file} disabled={busy} aria-label={t("File")} onChange={(event) => void choose(event.target.value)} className={`max-w-full ${field}`}>
          {(files ?? []).map((name) => <option key={name}>{name}</option>)}
        </select>
        <form onSubmit={(event) => { event.preventDefault(); find(); }} className="flex min-w-40 flex-1 gap-2">
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search in the file")} aria-label={t("Search in the file")} className={`min-w-0 flex-1 ${field}`} />
        </form>
        <Button disabled={busy || !file} onClick={() => void history()}>{t("History")}</Button>
        {kind === "ark" && <Button disabled={busy || !file} onClick={() => void load("standard")}>{t("Reset to standard")}</Button>}
        {kind === "ark" && admin && <Button disabled={busy || dirty || !file} onClick={() => void makeStandard()}>{t("Make standard")}</Button>}
      </div>
      {versions && versions.length > 0 && (
        <div className="flex max-h-28 flex-wrap gap-2 overflow-auto border-b border-slate-800 p-3">
          {versions.map((entry) => <Button key={entry} onClick={() => void load("history", entry)}>{entry.replace("_", " ")}</Button>)}
        </div>
      )}
      <textarea
        ref={area}
        value={text}
        onChange={(event) => setText(event.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        wrap="off"
        aria-label={file || t("File")}
        className="min-h-64 flex-1 resize-none bg-black/40 p-4 font-mono text-[13px] leading-5 text-slate-200 outline-none"
      />
      {dirty && (
        <details className="border-t border-slate-800 px-3 py-2 text-sm text-slate-300">
          <summary className="cursor-pointer font-semibold">{t(`${changes.added.length} new and ${changes.removed.length} removed lines`)}</summary>
          <pre className="mt-2 max-h-40 overflow-auto font-mono text-xs leading-5">
            {changes.removed.map((line, index) => <div key={`-${index}`} className="text-rose-300">- {line}</div>)}
            {changes.added.map((line, index) => <div key={`+${index}`} className="text-emerald-300">+ {line}</div>)}
          </pre>
        </details>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 p-3">
        <p role="status" className={`text-sm ${status?.bad ? "text-rose-300" : "text-slate-400"}`}>
          {status ? t(status.text) : t(kind === "standard" ? "New maps start as a copy of this file." : "Changes are used from the next start.")}
        </p>
        <div className="flex gap-2">
          <Button disabled={busy || !dirty} onClick={() => setText(saved.text)}>{t("Undo")}</Button>
          <Button look="go" disabled={busy || !dirty} onClick={() => void save()}>{t("Save")}</Button>
        </div>
      </div>
    </div>
  );
}
