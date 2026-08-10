"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLanguage } from "./LanguageRuntime";

type ManagedUser = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: string | null;
  created_at: number;
  must_change_password: number;
  cosycrafts_access: number;
};

type AuditEvent = {
  id: number;
  action: string;
  outcome: string;
  metadata: string | null;
  created_at: number;
  actor_username: string | null;
  target_username: string | null;
};

type TerminalAccess = {
  id: string;
  name: string;
  consoleGranted: boolean;
  inherited: boolean;
  scripts: { id: string; name: string; granted: boolean }[];
};

const auditActionLabels: Record<string, string> = {
  "auth.login": "Login",
  "auth.password_change": "Password change",
  "admin.user_create": "User created",
  "admin.user_update": "User updated",
  "admin.password_reset": "Password reset",
  "admin.terminal_access_update": "Server access updated",
  "storage.folder_create": "Folder created",
  "storage.folder_move": "Folder moved",
  "storage.folder_delete": "Folder deleted",
  "storage.folder_tree_delete": "Folder tree deleted",
  "storage.file_upload": "File uploaded",
  "storage.file_download": "File downloaded",
  "storage.file_move": "File moved",
  "storage.file_recycle": "File moved to recycle bin",
  "storage.file_restore": "File restored",
  "storage.file_delete": "File permanently deleted",
  "storage.file_expire": "Recycled file expired",
  "terminal.open": "Server console opened",
  "terminal.command": "Server command sent",
  "terminal.script": "Server script started",
  "message.send": "Message sent",
  "admin.cosycrafts_access.update": "CosyCrafts access updated",
  "cosycrafts.product.create": "CosyCrafts product created",
  "cosycrafts.product.update": "CosyCrafts product updated",
  "cosycrafts.product.delete": "CosyCrafts product deleted",
};

export default function AdminUserManagement({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const { t, formatDateTime } = useLanguage();
  const [tab, setTab] = useState<"accounts" | "audit">("accounts");
  const [userSearch, setUserSearch] = useState("");
  const [temporaryOnly, setTemporaryOnly] = useState(false);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [editUser, setEditUser] = useState<ManagedUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [terminalAccessUser, setTerminalAccessUser] =
    useState<ManagedUser | null>(null);
  const [terminalAccess, setTerminalAccess] = useState<TerminalAccess[]>([]);
  const filteredUsers = users.filter((user) => {
    const query = userSearch.trim().toLowerCase();
    return (!temporaryOnly || user.must_change_password === 1) &&
      (!query || [user.name, user.username, user.email].some((value) =>
        value?.toLowerCase().includes(query),
      ));
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const response = await fetch("/api/my-space/admin/users", {
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as { users: ManagedUser[] };
      setUsers(data.users);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    void fetch("/api/my-space/admin/users", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as { users: ManagedUser[] };

        if (active) {
          setUsers(data.users);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadUsers]);

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setMessage("");

    const response = await fetch("/api/my-space/admin/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-my-space-request": "1",
      },
      body: JSON.stringify({ name, username, email, temporaryPassword }),
    });
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setMessage(data.error ?? "Unable to create the account.");
      setWorking(false);
      return;
    }

    setName("");
    setUsername("");
    setEmail("");
    setTemporaryPassword("");
    setMessage("Account created. Give the temporary password to the user.");
    setWorking(false);
    await loadUsers();
  }

  async function resetAccountPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!resetUser) {
      return;
    }

    setWorking(true);
    setMessage("");

    const response = await fetch(
      `/api/my-space/admin/users/${resetUser.id}/reset-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-my-space-request": "1",
        },
        body: JSON.stringify({ temporaryPassword: resetPassword }),
      },
    );
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setMessage(data.error ?? "Unable to reset the password.");
      setWorking(false);
      return;
    }

    setMessage(
      `Password reset for ${resetUser.username}. Their existing sessions were signed out.`,
    );
    setResetUser(null);
    setResetPassword("");
    setWorking(false);
    await loadUsers();
  }

  async function updateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editUser) {
      return;
    }

    setWorking(true);
    setMessage("");
    const response = await fetch(
      `/api/my-space/admin/users/${editUser.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-my-space-request": "1",
        },
        body: JSON.stringify({ name: editName, email: editEmail }),
      },
    );
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setMessage(data.error ?? "Unable to update the account.");
      setWorking(false);
      return;
    }

    setMessage(`Updated ${editUser.username}.`);
    setEditUser(null);
    setWorking(false);
    await loadUsers();
  }

  async function loadAuditLog() {
    const response = await fetch("/api/my-space/admin/audit-log", {
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as { events: AuditEvent[] };
      setAuditEvents(data.events);
    }
  }

  async function openTerminalAccess(user: ManagedUser) {
    setMessage("");
    const response = await fetch(
      `/api/my-space/admin/users/${user.id}/terminal-access`,
      { cache: "no-store" },
    );
    const data = (await response.json()) as {
      terminals?: TerminalAccess[];
      error?: string;
    };

    if (!response.ok || !data.terminals) {
      setMessage(data.error ?? "Unable to load terminal access.");
      return;
    }

    setTerminalAccessUser(user);
    setTerminalAccess(data.terminals);
  }

  async function saveTerminalAccess() {
    if (!terminalAccessUser) {
      return;
    }

    setWorking(true);
    setMessage("");
    const response = await fetch(
      `/api/my-space/admin/users/${terminalAccessUser.id}/terminal-access`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-my-space-request": "1",
        },
        body: JSON.stringify({
          permissions: terminalAccess.map((terminal) => ({
            terminalId: terminal.id,
            consoleGranted: terminal.consoleGranted,
            scriptIds: terminal.scripts
              .filter((script) => script.granted)
              .map((script) => script.id),
          })),
        }),
      },
    );
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to update terminal access.");
      return;
    }

    setMessage(`Updated server access for ${terminalAccessUser.username}.`);
    setTerminalAccessUser(null);
  }

  async function setCosyCraftsAccess(user: ManagedUser, granted: boolean) {
    setWorking(true);
    setMessage("");
    const response = await fetch(`/api/my-space/admin/users/${user.id}/cosycrafts-access`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ granted }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) setMessage(data.error ?? "Unable to update CosyCrafts access.");
    else {
      setMessage(granted ? `Granted CosyCrafts access to ${user.username}.` : `Removed CosyCrafts access from ${user.username}.`);
      await loadUsers();
    }
    setWorking(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 rounded-2xl border border-emerald-200 bg-white p-2" role="tablist" aria-label={t("Administration sections")}>
        <button role="tab" aria-selected={tab === "accounts"} onClick={() => setTab("accounts")} className={`rounded-xl px-4 py-2 font-semibold ${tab === "accounts" ? "bg-emerald-600 text-white" : "text-slate-700 hover:bg-emerald-50"}`}>{t("Accounts and access")}</button>
        <button role="tab" aria-selected={tab === "audit"} onClick={() => setTab("audit")} className={`rounded-xl px-4 py-2 font-semibold ${tab === "audit" ? "bg-emerald-600 text-white" : "text-slate-700 hover:bg-emerald-50"}`}>{t("Security audit log")}</button>
      </div>

      <section className={`${tab === "accounts" ? "" : "hidden"} rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10`}>
        <h2 className="text-2xl font-bold">{t("Create account")}</h2>
        <p className="mt-2 text-sm text-slate-600">
          {t("The user must replace the temporary password after signing in.")}
        </p>

        <form
          className="mt-6 grid gap-4 sm:grid-cols-2"
          onSubmit={createAccount}
        >
          <label className="block">
            <span className="text-sm font-semibold">{t("Name")}</span>
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">{t("Username")}</span>
            <input
              required
              minLength={3}
              maxLength={30}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">{t("Email")}</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">{t("Temporary password")}</span>
            <input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={temporaryPassword}
              onChange={(event) => setTemporaryPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <button
            type="submit"
            disabled={working}
            className="rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white hover:bg-sky-700 disabled:opacity-60 sm:col-span-2"
          >
            {working ? t("Creating…") : t("Create account")}
          </button>
        </form>
      </section>

      {message && (
        <p className="rounded-xl border border-sky-200 bg-white p-4 text-sm">
          {t(message)}
        </p>
      )}

      <section className={`${tab === "accounts" ? "" : "hidden"} rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="text-2xl font-bold">{t("Accounts")}</h2><p className="mt-1 text-sm text-slate-600">{t("Search accounts or filter users who still have a temporary password.")}</p></div>
          <div className="flex flex-col gap-2 sm:items-end">
            <label className="text-sm font-semibold">{t("Search users")}<input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} className="mt-1 block rounded-xl border border-emerald-200 px-3 py-2 font-normal" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={temporaryOnly} onChange={(event) => setTemporaryOnly(event.target.checked)} className="accent-emerald-600" />{t("Temporary passwords only")}</label>
          </div>
        </div>
        {loading ? (
          <p className="mt-5 text-slate-600">{t("Loading accounts…")}</p>
        ) : (
          <ul className="mt-5 divide-y divide-sky-100">
            {filteredUsers.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {user.name}{" "}
                    <span className="font-normal text-slate-500">
                      ({user.username ?? t("no username")})
                    </span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {t(user.role ?? "user")}
                    {user.must_change_password === 1
                      ? ` · ${t("temporary password")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditUser(user);
                      setEditName(user.name);
                      setEditEmail(user.email);
                      setMessage("");
                    }}
                    className="w-fit rounded-xl border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50"
                  >
                    {t("Edit")}
                  </button>
                  {user.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => void openTerminalAccess(user)}
                      className="w-fit rounded-xl border border-cyan-200 px-4 py-2 text-sm font-semibold text-cyan-700 hover:bg-cyan-50"
                    >
                      {t("Server access")}
                    </button>
                  )}
                  {user.role !== "admin" && (
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void setCosyCraftsAccess(user, user.cosycrafts_access !== 1)}
                      className={`w-fit rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50 ${user.cosycrafts_access === 1 ? "border-pink-300 bg-pink-50 text-pink-800 hover:bg-pink-100" : "border-pink-200 text-pink-700 hover:bg-pink-50"}`}
                    >
                      {t(user.cosycrafts_access === 1 ? "Remove CosyCrafts access" : "Grant CosyCrafts access")}
                    </button>
                  )}
                {user.id !== currentUserId && user.role !== "admin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetUser(user);
                      setResetPassword("");
                      setMessage("");
                    }}
                    className="w-fit rounded-xl border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50"
                  >
                    {t("Reset password")}
                  </button>
                )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tab === "accounts" && editUser && (
        <section className="rounded-3xl border border-sky-200 bg-sky-50 p-7">
          <h2 className="text-xl font-bold">{t("Edit")} {editUser.username}</h2>
          <form className="mt-5 grid gap-4" onSubmit={updateAccount}>
            <label>
              <span className="text-sm font-semibold">{t("Name")}</span>
              <input
                required
                maxLength={100}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-sky-200 bg-white px-4 py-3"
              />
            </label>
            <label>
              <span className="text-sm font-semibold">{t("Email")}</span>
              <input
                required
                type="email"
                value={editEmail}
                onChange={(event) => setEditEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-sky-200 bg-white px-4 py-3"
              />
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={working}
                className="rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
              >
                {working ? t("Saving…") : t("Save changes")}
              </button>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-xl border border-sky-300 px-5 py-3 font-semibold"
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === "accounts" && terminalAccessUser && (
        <section className="rounded-3xl border border-cyan-200 bg-cyan-50 p-7">
          <h2 className="text-xl font-bold">
            {t(`Server access for ${terminalAccessUser.username}`)}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {t("Grant console access and individual server actions separately. A server appears in My Space when at least one permission is granted.")}
          </p>
          <div className="mt-5 space-y-3">
            {terminalAccess.map((terminal) => (
              <section key={terminal.id} className="rounded-xl border border-cyan-200 bg-white p-4">
                <h3 className="font-bold">{terminal.name}</h3>
                <div className="mt-3 space-y-3">
                  <label className="flex cursor-pointer items-center gap-3">
                    <input type="checkbox" checked={terminal.consoleGranted} disabled={terminal.inherited} onChange={(event) => setTerminalAccess((current) => current.map((item) => item.id === terminal.id ? { ...item, consoleGranted: event.target.checked } : item))} className="h-5 w-5 accent-cyan-600" />
                    <span className="font-semibold">{t("Console and live log")}</span>
                  </label>
                  {terminal.scripts.map((script) => (
                    <label key={script.id} className="flex cursor-pointer items-center gap-3 pl-4">
                      <input type="checkbox" checked={script.granted} disabled={terminal.inherited} onChange={(event) => setTerminalAccess((current) => current.map((item) => item.id === terminal.id ? { ...item, scripts: item.scripts.map((candidate) => candidate.id === script.id ? { ...candidate, granted: event.target.checked } : candidate) } : item))} className="h-5 w-5 accent-cyan-600" />
                      <span>{t("Run script:")} <strong>{script.name}</strong></span>
                    </label>
                  ))}
                  {terminal.scripts.length === 0 && <p className="pl-4 text-sm text-slate-500">{t("No configured scripts are available on this machine.")}</p>}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              disabled={working}
              onClick={() => void saveTerminalAccess()}
              className="rounded-xl bg-cyan-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
            >
              {working ? t("Saving…") : t("Save server access")}
            </button>
            <button
              type="button"
              onClick={() => setTerminalAccessUser(null)}
              className="rounded-xl border border-cyan-300 px-5 py-3 font-semibold"
            >
              {t("Cancel")}
            </button>
          </div>
        </section>
      )}

      {tab === "accounts" && resetUser && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-7">
          <h2 className="text-xl font-bold">
            {t(`Reset password for ${resetUser.username}`)}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {t("This signs the user out and requires them to choose a new password.")}
          </p>
          <form className="mt-5 flex flex-col gap-3" onSubmit={resetAccountPassword}>
            <label>
              <span className="text-sm font-semibold">
                {t("New temporary password")}
              </span>
              <input
                required
                minLength={8}
                type="password"
                autoComplete="new-password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-amber-200 bg-white px-4 py-3"
              />
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={working}
                className="rounded-xl bg-amber-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
              >
                {working ? t("Resetting…") : t("Set temporary password")}
              </button>
              <button
                type="button"
                onClick={() => setResetUser(null)}
                className="rounded-xl border border-amber-300 px-5 py-3 font-semibold"
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={`${tab === "audit" ? "" : "hidden"} rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{t("Security audit log")}</h2>
            <p className="mt-2 text-sm text-slate-600">
              {t("The latest 250 security-sensitive actions.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAuditLog()}
            className="rounded-xl border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50"
          >
            {t("Load log")}
          </button>
        </div>
        {auditEvents.length > 0 && (
          <ul className="mt-5 max-h-[32rem] divide-y divide-sky-100 overflow-auto">
            {auditEvents.map((event) => (
              <li key={event.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {t(auditActionLabels[event.action] ?? event.action)} · {t(event.outcome)}
                </p>
                <p className="text-slate-500">
                  {formatDateTime(event.created_at)} · {t("actor:")}{" "}
                  {event.actor_username ?? t("system")} · {t("target:")}{" "}
                  {event.target_username ?? t("none")}
                </p>
                {event.metadata && (
                  <details className="mt-1 text-xs text-slate-500">
                    <summary className="cursor-pointer font-medium">{t("Details")}</summary>
                    <p className="mt-1 break-all font-mono">{event.metadata}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
