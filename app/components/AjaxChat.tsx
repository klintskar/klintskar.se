"use client";

import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { AjaxAccess, AjaxEvent, AjaxMessage, Source, Status, Step } from "@/lib/ajax";
import AjaxSteps, { toolName } from "./AjaxSteps";
import AjaxText from "./AjaxText";
import { useLanguage } from "./LanguageRuntime";

type Chat = { id: string; title: string; working: boolean };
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
const endings: Partial<Record<AjaxMessage["state"], string>> = {
  stopped: "You stopped the answer here.",
  late: "Ajax had worked for an hour and was stopped. Ask it to continue, or to do a smaller part.",
  failed: "Ajax could not finish the answer. Try again in a while.",
};
const noAnswer: Shown = { role: "assistant", body: "", sources: [], files: [], steps: [], state: "working" };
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
  // What Ajax is doing in the chat that is open, or null when it is not working there.
  const [status, setStatus] = useState<Status | null>(null);
  const [began, setBegan] = useState(0);
  const [lost, setLost] = useState(false);
  const [error, setError] = useState("");
  // Which answer the page is watching. Looking away never stops Ajax.
  const watching = useRef<AbortController | null>(null);
  const watched = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const answering = status !== null;
  const elsewhere = chats.some((chat) => chat.working && chat.id !== chatId);

  useEffect(() => {
    if (follow.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, status]);
  useEffect(() => {
    // Somebody who comes back lands in the chat Ajax is working in.
    const open = initialChats.find((chat) => chat.working);
    const timer = open && setTimeout(() => void openChat(open.id), 0);
    return () => { clearTimeout(timer); watching.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!elsewhere) return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch("/api/ajax/chats", { cache: "no-store" });
        if (response.ok) setChats(((await response.json()) as { chats: Chat[] }).chats);
      } catch { /* It is asked again soon. */ }
    }, 8_000);
    return () => clearInterval(timer);
  }, [elsewhere]);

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

  function look() {
    watching.current?.abort();
    watching.current = new AbortController();
    setStatus(null);
    setLost(false);
    setError("");
    follow.current = true;
    return watching.current;
  }

  async function openChat(id: string) {
    const control = look();
    try {
      const response = await fetch(`/api/ajax/chats/${id}`, { cache: "no-store", signal: control.signal });
      const data = (await response.json()) as { messages?: AjaxMessage[]; error?: string };
      if (!response.ok || !data.messages) return setError(data.error ?? "Unable to load the chat.");
      setChatId(id);
      setMessages(data.messages);
      if (data.messages.at(-1)?.state === "working") await comeBack(id, control);
    } catch {
      if (!control.signal.aborted) setError("The connection was lost. Try again.");
    }
  }

  function newChat() {
    look();
    setChatId(null);
    setMessages([]);
  }

  async function removeChat(chat: Chat) {
    if (!window.confirm(t("Delete this chat? This cannot be undone."))) return;
    const response = await fetch(`/api/ajax/chats/${chat.id}`, { method: "DELETE", headers: json });
    if (!response.ok) return setError("Unable to delete the chat.");
    setChats((current) => current.filter((item) => item.id !== chat.id));
    if (chat.id === chatId) newChat();
  }

  function change(make: (message: Shown) => Shown) {
    setMessages((current) => {
      const last = current.at(-1);
      return last?.role === "assistant" ? [...current.slice(0, -1), make(last)] : [...current, make(noAnswer)];
    });
  }

  function handle(event: AjaxEvent) {
    if (event.type === "chat") {
      setChatId(event.id);
      setChats((current) => [{ id: event.id, title: current.find((item) => item.id === event.id)?.title ?? event.title, working: true }, ...current.filter((item) => item.id !== event.id)]);
    } else if (event.type === "sofar") {
      setLost(false);
      setStatus(event.status);
      setBegan(Date.now() - event.elapsed);
      change((message) => ({ ...message, body: event.text, steps: event.steps, state: "working" }));
    } else if (event.type === "status") setStatus(event.status);
    else if (event.type === "step") {
      change((message) => {
        const steps = [...message.steps];
        steps[event.index] = event.step;
        return { ...message, steps };
      });
    } else if (event.type === "grow") {
      change((message) => ({ ...message, steps: message.steps.map((step, index) => index === event.index ? { ...step, output: step.output + event.text } : step) }));
    } else if (event.type === "text") change((message) => ({ ...message, body: message.body + event.text }));
    else if (event.type === "clear") change((message) => ({ ...message, body: "" }));
    else {
      setLeft(event.left);
      setStatus(null);
      change((message) => ({ ...message, ...event.message }));
      setChats((current) => current.map((item) => item.id === watched.current ? { ...item, working: false } : item));
    }
  }

  /** Reads events until the answer is done. Gives false if the connection was cut before that. */
  async function read(response: Response, control: AbortController) {
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done || control.signal.aborted) return false;
      buffer += value;
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        if (!part.startsWith("data: ")) continue;
        const event = JSON.parse(part.slice(6)) as AjaxEvent;
        if (event.type === "chat") watched.current = event.id;
        handle(event);
        if (event.type === "done") return true;
      }
    }
  }

  /** Finds the way back to an answer, also after the phone has slept or the connection was gone for a while. */
  async function comeBack(id: string, control: AbortController) {
    while (!control.signal.aborted) {
      try {
        const response = await fetch(`/api/ajax/chats/${id}/run`, { cache: "no-store", signal: control.signal });
        if (response.status === 200 && response.body) {
          if (await read(response, control)) return;
        } else if (response.status < 500) {
          // It was finished while nobody was watching.
          const kept = await fetch(`/api/ajax/chats/${id}`, { cache: "no-store", signal: control.signal });
          const data = (await kept.json()) as { messages?: AjaxMessage[]; error?: string };
          if (data.messages) setMessages(data.messages);
          else setError(data.error ?? "Unable to load the chat.");
          setStatus(null);
          setLost(false);
          setChats((current) => current.map((item) => item.id === id ? { ...item, working: false } : item));
          return;
        }
      } catch { /* No connection right now. */ }
      if (control.signal.aborted) return;
      setLost(true);
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  }

  async function ask(text: string) {
    const message = text.trim();
    if (locked || answering || !message) return;
    const control = look();
    watched.current = null;
    setStatus({ name: "thinking" });
    setBegan(Date.now());
    try {
      const response = await fetch("/api/ajax", {
        method: "POST", headers: json, signal: control.signal, body: JSON.stringify({ message, chatId }),
      });
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Ajax could not answer. Try again in a while.");
        setStatus(null);
        return;
      }
      setDraft("");
      setMessages((current) => [...current, { role: "user", body: message, sources: [], files: [], steps: [], state: "done" }]);
      if (await read(response, control)) return;
    } catch { /* The connection was cut. The answer goes on without it. */ }
    if (control.signal.aborted) return;
    if (watched.current) return comeBack(watched.current, control);
    setStatus(null);
    setError("The connection was lost. Try again.");
  }

  async function stop() {
    if (!chatId) return;
    try {
      await fetch(`/api/ajax/chats/${chatId}/run`, { method: "DELETE", headers: json });
    } catch {
      setError("The connection was lost. Try again.");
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
          <button type="button" onClick={newChat} className={`rounded-xl bg-white/10 px-4 py-3 text-left font-semibold hover:bg-white/15 ${focus}`}>
            + {t("New chat")}
          </button>
          <ul className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto">
            {chats.length === 0 && <li className="px-3 py-2 text-sm text-slate-400">{t("Your chats end up here.")}</li>}
            {chats.map((chat) => (
              <li key={chat.id} className={`flex items-center rounded-xl ${chat.id === chatId ? "bg-emerald-400/15" : "hover:bg-white/5"}`}>
                <button type="button" onClick={() => void openChat(chat.id)} aria-current={chat.id === chatId} className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm ${focus}`}>
                  {chat.working && <span role="img" aria-label={t("Ajax is working")} className="status-pulse h-2 w-2 shrink-0 rounded-full bg-emerald-400" />}
                  <span className="truncate">{chat.title}</span>
                </button>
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
                {message.steps.length > 0 && <AjaxSteps steps={message.steps} working={message.state === "working"} />}
                <AjaxText text={message.body} />
                {endings[message.state] && <p className="mt-3 text-amber-200">{t(endings[message.state]!)}</p>}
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
            {status && <Working status={status} began={began} lost={lost} tool={messages.at(-1)?.steps.at(-1)} />}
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
                ? <button type="button" onClick={() => void stop()} className={`rounded-2xl bg-white/10 px-5 py-4 font-bold hover:bg-white/15 ${focus}`}>{t("Stop")}</button>
                : <button disabled={!draft.trim()} className={`rounded-2xl bg-emerald-500 px-5 py-4 font-bold text-[#050b14] hover:bg-emerald-400 disabled:opacity-40 ${focus}`}>{t("Send")}</button>}
            </div>
            <p className="mt-3 text-sm text-slate-400">
              {t("Ajax can be wrong, so check what matters. It keeps working if you close the page.")}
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

function Working({ status, began, lost, tool }: { status: Status; began: number; lost: boolean; tool?: Step }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(began);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - began) / 1000));
  const text = lost ? "Finding the connection again. Ajax keeps working…"
    : status.name === "waiting" ? `Waiting in line, place ${status.place}`
    : status.name === "reading" ? `Reading what it has so far, ${Math.floor((100 * (status.done ?? 0)) / (status.total || 1))} %`
    : status.name === "writing" ? "Writing…"
    : status.name === "tool" && tool?.kind === "tool" ? toolName(tool.name)
    : "Thinking…";
  return (
    <p className="flex items-center gap-3 text-slate-300">
      <span aria-hidden className={`status-pulse h-2.5 w-2.5 shrink-0 rounded-full ${lost ? "bg-amber-400" : "bg-emerald-400"}`} />
      <span role="status" className="min-w-0 truncate">{t(text)}</span>
      <span className="shrink-0 text-slate-400 tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
    </p>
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
