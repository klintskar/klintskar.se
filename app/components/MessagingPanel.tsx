"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "./LanguageRuntime";

type Thread = { user_id: string; name: string; username: string; updated_at: number; last_message: string; unread_count: number };
type Message = { id: string; body: string; created_at: number; sender_user_id: string; sender_name: string };
type MessageResponse = { messages?: Message[]; hasMore?: boolean; nextCursor?: number | null; error?: string };

export default function MessagingPanel({ currentUserId, isAdmin }: { currentUserId: string; isAdmin: boolean }) {
  const { t, formatDateTime } = useLanguage();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [participantName, setParticipantName] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const nextCursor = useRef<number | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messageList = useRef<HTMLDivElement>(null);
  const preserveScroll = useRef(false);

  const markRead = useCallback(async (userId?: string) => {
    await fetch("/api/my-space/messages/read", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ userId }),
    });
  }, []);

  const loadThreads = useCallback(async () => {
    const response = await fetch("/api/my-space/messages", { cache: "no-store" });
    const data = (await response.json()) as { threads?: Thread[]; error?: string };
    if (!response.ok) setError(data.error ?? "Unable to load conversations.");
    else setThreads(data.threads ?? []);
    setLoading(false);
  }, []);

  const loadConversation = useCallback(async (userId?: string, older = false) => {
    const previousHeight = messageList.current?.scrollHeight ?? 0;
    const previousTop = messageList.current?.scrollTop ?? 0;
    const base = userId ? `/api/my-space/messages/${userId}` : "/api/my-space/messages";
    const url = older && nextCursor.current ? `${base}?before=${nextCursor.current}` : base;
    const response = await fetch(url, { cache: "no-store" });
    const data = (await response.json()) as MessageResponse;
    if (!response.ok) {
      setError(data.error ?? "Unable to load the conversation.");
    } else {
      if (older) preserveScroll.current = true;
      setMessages((current) => older ? [...(data.messages ?? []), ...current] : (data.messages ?? []));
      setHasMore(Boolean(data.hasMore));
      nextCursor.current = data.nextCursor ?? null;
      if (!older) await markRead(userId);
      if (older) {
        window.requestAnimationFrame(() => {
          if (messageList.current) {
            messageList.current.scrollTop =
              messageList.current.scrollHeight - previousHeight + previousTop;
          }
        });
      }
    }
    setLoading(false);
  }, [markRead]);

  const openThread = useCallback(async (thread: Thread) => {
    setSelectedUserId(thread.user_id);
    setParticipantName(thread.name);
    setError("");
    setLoading(true);
    nextCursor.current = null;
    await loadConversation(thread.user_id);
    setThreads((current) => current.map((item) => item.user_id === thread.user_id ? { ...item, unread_count: 0 } : item));
  }, [loadConversation]);

  useEffect(() => {
    const timer = window.setTimeout(() => void (isAdmin ? loadThreads() : loadConversation()), 0);
    const interval = window.setInterval(() => {
      if (isAdmin) {
        void loadThreads();
        if (selectedUserId) void loadConversation(selectedUserId);
      } else void loadConversation();
    }, 10_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [isAdmin, loadConversation, loadThreads, selectedUserId]);

  useEffect(() => {
    if (preserveScroll.current) {
      preserveScroll.current = false;
      return;
    }
    messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, selectedUserId]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending || (isAdmin && !selectedUserId)) return;
    setSending(true);
    setError("");
    const response = await fetch("/api/my-space/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ message, userId: selectedUserId }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) setError(data.error ?? "Unable to send the message.");
    else {
      setDraft("");
      await loadConversation(selectedUserId ?? undefined);
      if (isAdmin) await loadThreads();
    }
    setSending(false);
  }

  const conversation = (
    <section className="rounded-3xl border border-emerald-200 bg-white/90 p-6 shadow-lg shadow-emerald-100/60 sm:p-8">
      <h2 className="text-2xl font-bold text-slate-950">{isAdmin ? (participantName || t("Select a conversation")) : t("Message the administrators")}</h2>
      {!isAdmin && <p className="mt-2 text-sm leading-6 text-slate-600">{t("Every administrator can read this conversation and reply to you.")}</p>}
      <div ref={messageList} className="mt-6 max-h-[28rem] min-h-64 space-y-3 overflow-y-auto rounded-2xl bg-emerald-50/70 p-4" aria-live="polite">
        {hasMore && (
          <button type="button" onClick={() => void loadConversation(selectedUserId ?? undefined, true)} className="mx-auto block rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold text-emerald-700">{t("Load older messages")}</button>
        )}
        {loading ? <p className="text-slate-500">{t("Loading messages…")}</p> : messages.length === 0 ? (
          <p className="text-slate-500">{isAdmin && !selectedUserId ? t("Choose a user from the inbox.") : t("No messages yet.")}</p>
        ) : messages.map((message) => {
          const mine = message.sender_user_id === currentUserId;
          return (
            <article key={message.id} className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? "ml-auto bg-emerald-600 text-white" : "bg-white text-slate-800 shadow-sm"}`}>
              <p className="whitespace-pre-wrap break-words">{message.body}</p>
              <p className={`mt-2 text-xs ${mine ? "text-emerald-100" : "text-slate-500"}`}>{message.sender_name} · {formatDateTime(message.created_at)}</p>
            </article>
          );
        })}
      </div>
      {(!isAdmin || selectedUserId) && (
        <form onSubmit={sendMessage} className="mt-5">
          <label className="block text-sm font-semibold text-slate-700" htmlFor="message-draft">{t("Message")}</label>
          <textarea id="message-draft" required maxLength={4_000} rows={4} value={draft} onChange={(event) => setDraft(event.target.value)} className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">{draft.length}/4,000</span>
            <button disabled={sending || !draft.trim()} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{sending ? t("Sending…") : t("Send message")}</button>
          </div>
        </form>
      )}
      {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{t(error)}</p>}
    </section>
  );

  if (!isAdmin) return conversation;
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
      <aside className="rounded-3xl border border-emerald-200 bg-white/90 p-4 shadow-lg shadow-emerald-100/60">
        <h2 className="px-2 py-2 text-xl font-bold">{t("Administrator inbox")}</h2>
        <p className="px-2 pb-3 text-sm text-slate-600">{t("Conversations are shared by all administrators.")}</p>
        <div className="space-y-2">
          {threads.length === 0 && !loading && <p className="px-2 py-4 text-sm text-slate-500">{t("No users have contacted the administrators.")}</p>}
          {threads.map((thread) => (
            <button key={thread.user_id} type="button" onClick={() => void openThread(thread)} className={`relative w-full rounded-xl p-3 text-left transition ${selectedUserId === thread.user_id ? "bg-emerald-100" : "hover:bg-emerald-50"}`}>
              <span className="block font-semibold">{thread.name}</span><span className="block text-xs text-slate-500">@{thread.username}</span>
              <span className="mt-1 block truncate text-sm text-slate-600">{thread.last_message}</span>
              {thread.unread_count > 0 && <span className="absolute right-3 top-3 min-w-5 rounded-full bg-red-600 px-1.5 py-0.5 text-center text-xs font-bold text-white" aria-label={t(`${thread.unread_count} unread`)}>{thread.unread_count}</span>}
            </button>
          ))}
        </div>
      </aside>
      {conversation}
    </div>
  );
}
