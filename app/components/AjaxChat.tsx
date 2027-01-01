"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { AjaxAccess, AjaxEvent, AjaxMessage, Source } from "@/lib/ajax";
import AjaxText from "./AjaxText";
import { useLanguage } from "./LanguageRuntime";

type Chat = { id: string; title: string };
type Shown = Omit<AjaxMessage, "id">;

const suggestions = [
  "What is happening in the world today?",
  "Explain how a graphics card can run an AI",
  "Give me five building ideas for Minecraft",
  "Write a Python script that draws a tree, and run it",
];
const locks = {
  "signed-out": { title: "The chat is locked", text: "You need to be signed in with an account to talk to Ajax." },
  none: { title: "Ask for access", text: "Ajax is only open to accounts that an administrator has let in." },
  requested: { title: "Your request has been sent", text: "An administrator has to approve it. Come back later to see if you have been let in." },
  denied: { title: "You do not have access", text: "An administrator has said no or removed your access. Send a message if you think it is a mistake." },
  granted: { title: "", text: "" },
};
const tools: Record<string, string> = {
  bash: "Running a command", python: "Running code", create_document: "Writing a document", update_document: "Editing a document",
  edit_document: "Editing a document", write_file: "Writing a file", edit_file: "Editing a file", apply_patch: "Editing a file",
  read_file: "Reading a file", private_browser: "Using the browser", get_weather: "Checking the weather", youtube_tool: "Looking at YouTube",
  manage_notes: "Working with notes", manage_memory: "Remembering", trigger_research: "Researching", manage_research: "Researching", update_plan: "Planning",
};
const json = { "Content-Type": "application/json", "x-my-space-request": "1" };

/** The chat. Those who have not been let in see all of it, but greyed out and locked. */
export default function AjaxChat({ access: initialAccess, ready, initialChats, initialLeft }: {
  access: AjaxAccess | "signed-out";
  ready: boolean;
  initialChats: Chat[];
  initialLeft: number | null;
}) {
  const { t } = useLanguage();
  const [access, setAccess] = useState(initialAccess);
  const [asking, setAsking] = useState(false);
  const [requestError, setRequestError] = useState("");
  const locked = access !== "granted";
  const [chats, setChats] = useState(initialChats);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Shown[]>([]);
  const [draft, setDraft] = useState("");
  const [left, setLeft] = useState(initialLeft);
  const [doing, setDoing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const stop = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const answering = doing !== null;

  useEffect(() => {
    if (follow.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, doing]);
  useEffect(() => () => stop.current?.abort(), []);

  async function askForAccess() {
    setAsking(true);
    setRequestError("");
    try {
      const response = await fetch("/api/ajax/access", { method: "POST", headers: json, body: "{}" });
      const data = (await response.json()) as { access?: AjaxAccess; error?: string };
      if (!response.ok || !data.access) setRequestError(data.error ?? "Unable to send the request.");
      else if (data.access === "granted") window.location.reload();
      else setAccess(data.access);
    } catch {
      setRequestError("The connection was lost. Try again.");
    } finally {
      setAsking(false);
    }
  }

  async function openChat(id: string) {
    if (answering) return;
    setError("");
    const response = await fetch(`/api/ajax/chats/${id}`, { cache: "no-store" });
    const data = (await response.json()) as { messages?: AjaxMessage[]; error?: string };
    if (!response.ok || !data.messages) return setError(data.error ?? "Unable to load the chat.");
    follow.current = true;
    setChatId(id);
    setMessages(data.messages);
  }

  function newChat() {
    if (answering) return;
    setChatId(null);
    setMessages([]);
    setError("");
  }

  async function removeChat(chat: Chat) {
    if (answering || !window.confirm(t("Delete this chat? This cannot be undone."))) return;
    const response = await fetch(`/api/ajax/chats/${chat.id}`, { method: "DELETE", headers: json });
    if (!response.ok) return setError("Unable to delete the chat.");
    setChats((current) => current.filter((item) => item.id !== chat.id));
    if (chat.id === chatId) newChat();
  }

  function handle(event: AjaxEvent) {
    if (event.type === "chat") {
      setChatId(event.id);
      setChats((current) => [current.find((item) => item.id === event.id) ?? { id: event.id, title: event.title }, ...current.filter((item) => item.id !== event.id)]);
    } else if (event.type === "waiting") setDoing(`Waiting in line, place ${event.place}`);
    else if (event.type === "working") setDoing("Thinking…");
    else if (event.type === "search") setDoing(`Searching for ${event.query}`);
    else if (event.type === "read") setDoing(`Reading ${event.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}`);
    else if (event.type === "tool") setDoing(tools[event.name] ?? "Using a tool");
    else if (event.type === "error") setError(event.error);
    else {
      if (event.type === "text") setDoing("Writing…");
      else setLeft(event.left);
      setMessages((current) => {
        const last = current[current.length - 1];
        const base: Shown = last?.role === "assistant" ? last : { role: "assistant", body: "", sources: [], files: [] };
        const changed = event.type === "text" ? { ...base, body: base.body + event.text } : { ...base, body: event.text, sources: event.sources, files: event.files };
        return [...(last?.role === "assistant" ? current.slice(0, -1) : current), changed];
      });
    }
  }

  async function ask(text: string) {
    const message = text.trim();
    if (locked || answering || !message) return;
    const control = new AbortController();
    stop.current = control;
    follow.current = true;
    setError("");
    setDoing("Thinking…");
    try {
      const response = await fetch("/api/ajax", {
        method: "POST", headers: json, signal: control.signal, body: JSON.stringify({ message, chatId }),
      });
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Ajax could not answer. Try again in a while.");
        return;
      }
      setDraft("");
      setMessages((current) => [...current, { role: "user", body: message, sources: [], files: [] }]);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) if (part.startsWith("data: ")) handle(JSON.parse(part.slice(6)) as AjaxEvent);
      }
    } catch {
      if (!control.signal.aborted) setError("The connection was lost. Try again.");
    } finally {
      setDoing(null);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    // On a phone, Enter makes a new line and the button sends.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    void ask(draft);
  }

  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <div className="relative">
      <div inert={locked} className={`grid grid-cols-1 overflow-hidden rounded-3xl border border-white/15 bg-[#0c1626] lg:h-[44rem] lg:grid-cols-[16rem_1fr] ${locked ? "opacity-55 grayscale select-none" : ""}`}>
        <aside className="flex max-h-52 min-w-0 flex-col border-b border-white/15 p-4 lg:max-h-none lg:border-r lg:border-b-0">
          <button type="button" onClick={newChat} disabled={answering} className={`rounded-xl bg-white/10 px-4 py-3 text-left font-semibold hover:bg-white/15 disabled:opacity-50 ${focus}`}>
            + {t("New chat")}
          </button>
          <ul className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto">
            {chats.length === 0 && <li className="px-3 py-2 text-sm text-slate-400">{t("Your chats end up here.")}</li>}
            {chats.map((chat) => (
              <li key={chat.id} className={`flex items-center rounded-xl ${chat.id === chatId ? "bg-emerald-400/15" : "hover:bg-white/5"}`}>
                <button type="button" onClick={() => void openChat(chat.id)} aria-current={chat.id === chatId} className={`min-w-0 flex-1 truncate rounded-xl px-3 py-2.5 text-left text-sm ${focus}`}>{chat.title}</button>
                <button type="button" onClick={() => void removeChat(chat)} aria-label={`${t("Delete chat")}: ${chat.title}`} className={`rounded-lg px-3 py-2.5 text-slate-400 hover:text-rose-300 ${focus}`}>✕</button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="flex h-[34rem] min-h-0 min-w-0 flex-col lg:h-auto" aria-label="Ajax">
          <div
            ref={list}
            onScroll={(event) => { const box = event.currentTarget; follow.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80; }}
            className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-7"
          >
            {messages.length === 0 && !answering && (
              <div className={`flex min-h-full flex-col ${locked ? "" : "justify-end"}`}>
                <h2 className="text-3xl font-bold sm:text-4xl">{t("What do you want to know?")}</h2>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {suggestions.map((text) => (
                    <button key={text} type="button" onClick={() => void ask(t(text))} className={`rounded-2xl border border-white/15 px-4 py-4 text-left text-slate-200 transition hover:border-emerald-400/60 hover:bg-white/5 ${focus}`}>{t(text)}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((message, index) => message.role === "user" ? (
              <p key={index} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-emerald-700 px-4 py-3 leading-7 break-words whitespace-pre-wrap">{message.body}</p>
            ) : (
              <article key={index} className="max-w-3xl">
                <AjaxText text={message.body} />
                {message.sources.length > 0 && <Sources sources={message.sources} label={t("Pages Ajax read")} />}
                {message.files.length > 0 && (
                  <div className="mt-4 text-sm">
                    <p className="text-slate-400">{t("Files Ajax made")}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {message.files.map((file) => (
                        <li key={file} className="max-w-full"><a href={`/api/ajax/file?name=${encodeURIComponent(file)}`} download className={`block truncate rounded-xl border border-white/20 px-4 py-2.5 font-semibold text-emerald-300 hover:bg-white/5 ${focus}`}>{file}</a></li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
            {doing && <p role="status" className="flex items-center gap-3 text-slate-300"><span aria-hidden className="status-pulse h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" /><span className="min-w-0 truncate">{t(doing)}</span></p>}
            {error && <p role="alert" className="rounded-xl bg-rose-400/10 px-4 py-3 text-rose-200">{t(error)}</p>}
          </div>

          <form onSubmit={submit} className="border-t border-white/15 p-4 sm:p-5">
            <div className="flex items-end gap-3">
              <label htmlFor="ajax-draft" className="sr-only">{t("Message to Ajax")}</label>
              <textarea
                id="ajax-draft" rows={2} maxLength={4_000} value={draft} onKeyDown={onKey}
                onChange={(event) => setDraft(event.target.value)} placeholder={t("Write to Ajax…")}
                className="min-w-0 flex-1 resize-none rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-base outline-none placeholder:text-slate-400 focus:border-emerald-500"
              />
              {answering
                ? <button type="button" onClick={() => stop.current?.abort()} className={`rounded-2xl bg-white/10 px-5 py-4 font-bold hover:bg-white/15 ${focus}`}>{t("Stop")}</button>
                : <button disabled={!draft.trim()} className={`rounded-2xl bg-emerald-500 px-5 py-4 font-bold text-[#050b14] hover:bg-emerald-400 disabled:opacity-40 ${focus}`}>{t("Send")}</button>}
            </div>
            <p className="mt-3 text-sm text-slate-400">
              {t("Ajax can be wrong. Check what matters, and do not write anything secret.")}
              {left !== null && <> {t(`${left} messages left today.`)}</>}
            </p>
          </form>
        </section>
      </div>

      {locked && (
        <div className="absolute inset-0 flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl border border-white/20 bg-[#050b14] p-7 text-center shadow-2xl shadow-black/60 sm:p-9">
            <svg aria-hidden viewBox="0 0 24 24" className="mx-auto h-10 w-10 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            <h2 className="mt-4 text-2xl font-bold">{t(locks[access].title)}</h2>
            <p className="mt-3 leading-7 text-slate-300">{t(locks[access].text)}</p>
            {access === "none" && (
              <button type="button" disabled={asking} onClick={() => void askForAccess()} className={`mt-6 rounded-full bg-emerald-500 px-6 py-3 font-bold text-[#050b14] hover:bg-emerald-400 disabled:opacity-50 ${focus}`}>{t("Ask for access")}</button>
            )}
            {requestError && <p role="alert" className="mt-4 text-rose-200">{t(requestError)}</p>}
            {access === "signed-out" && <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/my-space/login" className={`rounded-full bg-emerald-500 px-6 py-3 font-bold text-[#050b14] hover:bg-emerald-400 ${focus}`}>{t("Sign in")}</Link>
              <Link href="/my-space/register" className={`rounded-full border border-white/25 px-6 py-3 font-semibold hover:bg-white/10 ${focus}`}>{t("Create an account")}</Link>
            </div>}
          </div>
        </div>
      )}
      {!locked && !ready && <p role="alert" className="mt-4 rounded-xl bg-amber-400/10 px-4 py-3 text-amber-200">{t("Ajax is not running right now. Try again later.")}</p>}
    </div>
  );
}

function Sources({ sources, label }: { sources: Source[]; label: string }) {
  return (
    <div className="mt-4 text-sm">
      <p className="text-slate-400">{label}</p>
      <ul className="mt-1 space-y-1">
        {sources.filter((source) => /^https?:\/\//.test(source.url)).map((source) => (
          <li key={source.url} className="truncate"><a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="text-emerald-300 underline underline-offset-4 hover:text-emerald-200">{source.title}</a></li>
        ))}
      </ul>
    </div>
  );
}
