"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLanguage } from "./LanguageRuntime";
import ServerAccess from "./ServerAccess";

type ManagedUser = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: string | null;
  created_at: number;
  must_change_password: number;
  cosycrafts_access: number;
  ajax_unlimited: number;
  ajax_priority: number;
  ajax_access: "none" | "requested" | "granted" | "denied";
  registered_at: number | null;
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

const auditActionLabels: Record<string, string> = {
  "auth.login": "Login",
  "auth.password_change": "Password change",
  "admin.user_create": "User created",
  "admin.user_update": "User updated",
  "admin.password_reset": "Password reset",
  "admin.server_access.update": "Server access updated",
  "admin.terminal_access.update": "Server access updated",
  "terminal.open": "Server console opened",
  "terminal.command": "Server command sent",
  "terminal.start_script": "Server script started",
  "server.log": "Server console opened",
  "server.command": "Server command sent",
  "server.start": "Server started",
  "server.stop": "Server stopped",
  "server.restart": "Server restarted",
  "server.autostart": "Autostart changed",
  "server.write": "Server file saved",
  "server.make_standard": "Standard INI changed",
  "server.backup": "Backup started",
  "server.restore": "Backup restored",
  "server.set": "Start settings changed",
  "server.set_mods": "Mods changed",
  "server.rename": "Server renamed",
  "server.move": "Server moved to another folder",
  "server.create": "ARK map created",
  "server.remove": "ARK map removed",
  "server.ark": "ARK task started",
  "server.delayed": "ARK map stopped or restarted with a warning",
  "server.site": "Website update",
  "message.send": "Message sent",
  "account.register": "Account created by the user",
  "admin.user.delete": "Account deleted",
  "admin.signup.update": "New accounts opened or closed",
  "ajax.access.request": "Asked for access to Ajax",
  "admin.ajax_access.update": "Ajax access updated",
  "admin.ajax_priority.update": "Ajax priority updated",
  "admin.ajax_unlimited.update": "Ajax limit updated",
  "admin.cosycrafts_access.update": "CosyCrafts access updated",
  "cosycrafts.product.create": "CosyCrafts product created",
  "cosycrafts.product.update": "CosyCrafts product updated",
  "cosycrafts.product.delete": "CosyCrafts product deleted",
};

type AjaxSetting = "access" | "unlimited" | "priority";
const ajaxSettings = [
  { setting: "priority", column: "ajax_priority", label: "Ajax priority" },
  { setting: "unlimited", column: "ajax_unlimited", label: "Unlimited Ajax" },
] as const;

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
  const [signupOpen, setSignupOpen] = useState<boolean | null>(null);
  const [accessUser, setAccessUser] = useState<ManagedUser | null>(null);
  const filteredUsers = users.filter((user) => {
    const query = userSearch.trim().toLowerCase();
    return (!temporaryOnly || user.must_change_password === 1) &&
      (!query || [user.name, user.username, user.email].some((value) =>
        value?.toLowerCase().includes(query),
      ));
  });

  // The list stays on screen while it is fetched again, so the page does not jump.
  const loadUsers = useCallback(async () => {
    const response = await fetch("/api/my-space/admin/users", {
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as { users: ManagedUser[]; signupOpen: boolean };
      setUsers(data.users);
      setSignupOpen(data.signupOpen);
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

        const data = (await response.json()) as { users: ManagedUser[]; signupOpen: boolean };

        if (active) {
          setUsers(data.users);
          setSignupOpen(data.signupOpen);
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

  async function send(url: string, method: string, body: object | undefined, done: string) {
    setWorking(true);
    setMessage("");
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: body && JSON.stringify(body),
    });
    const data = (await response.json()) as { error?: string };
    setMessage(response.ok ? done : (data.error ?? "Something went wrong."));
    setWorking(false);
    await loadUsers();
  }

  async function deleteAccount(user: ManagedUser) {
    if (!window.confirm(t(`Delete ${user.username}? This cannot be undone.`))) return;
    await send(`/api/my-space/admin/users/${user.id}`, "DELETE", undefined, "Account deleted.");
  }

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

  async function setAjaxAccess(user: ManagedUser, setting: AjaxSetting, granted: boolean) {
    setWorking(true);
    setMessage("");
    const response = await fetch(`/api/my-space/admin/users/${user.id}/ajax-access`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ setting, granted }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) setMessage(data.error ?? "Unable to update the Ajax access.");
    else {
      setMessage(`Updated Ajax access for ${user.username}.`);
      await loadUsers();
    }
    setWorking(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 rounded-2xl border border-white/15 bg-white/5 p-2" role="tablist" aria-label={t("Administration sections")}>
        <button role="tab" aria-selected={tab === "accounts"} onClick={() => setTab("accounts")} className={`rounded-xl px-4 py-2 font-semibold ${tab === "accounts" ? "bg-emerald-600 text-white" : "text-slate-200 hover:bg-white/10"}`}>{t("Accounts and access")}</button>
        <button role="tab" aria-selected={tab === "audit"} onClick={() => setTab("audit")} className={`rounded-xl px-4 py-2 font-semibold ${tab === "audit" ? "bg-emerald-600 text-white" : "text-slate-200 hover:bg-white/10"}`}>{t("Security audit log")}</button>
      </div>

      {tab === "accounts" && signupOpen !== null && (
        <section className="rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={signupOpen}
              disabled={working}
              onChange={(event) => void send("/api/my-space/admin/signup", "PUT", { open: event.target.checked }, event.target.checked ? "Visitors can create accounts." : "New accounts are closed.")}
              className="mt-1 h-5 w-5 accent-emerald-500"
            />
            <span>
              <span className="font-semibold">{t("Let visitors create their own accounts")}</span>
              <span className="mt-1 block text-sm text-slate-300">{t("New accounts can see the servers and write to you, nothing more.")}</span>
            </span>
          </label>
        </section>
      )}

      <section className={`${tab === "accounts" ? "" : "hidden"} rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10`}>
        <h2 className="text-2xl font-bold">{t("Create account")}</h2>
        <p className="mt-2 text-sm text-slate-300">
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
              className="mt-2 w-full rounded-xl border border-white/15 px-4 py-3"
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
              className="mt-2 w-full rounded-xl border border-white/15 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">{t("Email")}</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-white/15 px-4 py-3"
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
              className="mt-2 w-full rounded-xl border border-white/15 px-4 py-3"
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
        <div role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex w-fit max-w-xl items-center gap-3 rounded-xl border border-white/20 bg-[#13233a] py-2 pr-2 pl-4 text-sm shadow-2xl shadow-black/60">
          <span>{t(message)}</span>
          <button type="button" onClick={() => setMessage("")} aria-label={t("Close")} className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/10">✕</button>
        </div>
      )}

      {tab === "accounts" && users.some((user) => user.ajax_access === "requested") && (
        <section className="rounded-3xl border border-emerald-400/40 bg-emerald-400/10 p-7 sm:p-10">
          <h2 className="text-2xl font-bold">{t("Want to use Ajax")}</h2>
          <ul className="mt-4 divide-y divide-white/10">
            {users.filter((user) => user.ajax_access === "requested").map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p className="min-w-0 break-words"><span className="font-semibold">{user.name}</span> <span className="text-slate-300">({user.username ?? t("no username")})</span></p>
                <div className="flex gap-2">
                  <button type="button" disabled={working} onClick={() => void setAjaxAccess(user, "access", true)} className="rounded-xl bg-emerald-500 px-5 py-2.5 font-bold text-[#050b14] hover:bg-emerald-400 disabled:opacity-50">{t("Let in")}</button>
                  <button type="button" disabled={working} onClick={() => void setAjaxAccess(user, "access", false)} className="rounded-xl border border-white/25 px-5 py-2.5 font-semibold hover:bg-white/10 disabled:opacity-50">{t("Say no")}</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${tab === "accounts" ? "" : "hidden"} rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="text-2xl font-bold">{t("Accounts")}</h2><p className="mt-1 text-sm text-slate-300">{t("Search accounts or filter users who still have a temporary password.")}</p></div>
          <div className="flex flex-col gap-2 sm:items-end">
            <label className="text-sm font-semibold">{t("Search users")}<input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} className="mt-1 block rounded-xl border border-white/15 px-3 py-2 font-normal" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={temporaryOnly} onChange={(event) => setTemporaryOnly(event.target.checked)} className="accent-emerald-600" />{t("Temporary passwords only")}</label>
          </div>
        </div>
        {loading ? (
          <p className="mt-5 text-slate-300">{t("Loading accounts…")}</p>
        ) : (
          <ul className="mt-5 divide-y divide-white/10">
            {filteredUsers.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {user.name}{" "}
                    <span className="font-normal text-slate-400">
                      ({user.username ?? t("no username")})
                    </span>
                  </p>
                  <p className="text-sm text-slate-400">
                    {t(user.role ?? "user")}
                    {user.must_change_password === 1
                      ? ` · ${t("temporary password")}`
                      : ""}
                    {user.registered_at ? ` · ${t("registered by the user")} ${formatDateTime(user.registered_at)}` : ""}
                    <span className="block break-all">{user.email}</span>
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
                    className="w-fit rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-sky-300 hover:bg-white/10"
                  >
                    {t("Edit")}
                  </button>
                  {user.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessage("");
                        setAccessUser(user);
                      }}
                      className="w-fit rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-white/10"
                    >
                      {t("Server access")}
                    </button>
                  )}
                  {user.role !== "admin" && (
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void setCosyCraftsAccess(user, user.cosycrafts_access !== 1)}
                      className={`w-fit rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50 ${user.cosycrafts_access === 1 ? "border-pink-400/30 bg-pink-400/10 text-pink-300 hover:bg-white/10" : "border-pink-400/30 text-pink-300 hover:bg-white/10"}`}
                    >
                      {t(user.cosycrafts_access === 1 ? "Remove CosyCrafts access" : "Grant CosyCrafts access")}
                    </button>
                  )}
                  {user.role !== "admin" && (
                    <label className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-emerald-300 hover:bg-white/10">
                      <input type="checkbox" disabled={working} checked={user.ajax_access === "granted"} onChange={(event) => void setAjaxAccess(user, "access", event.target.checked)} className="h-4 w-4 accent-emerald-500" />
                      {t("Ajax access")}
                    </label>
                  )}
                  {user.ajax_access === "granted" && user.role !== "admin" && ajaxSettings.map(({ setting, column, label }) => (
                    <label key={setting} className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-emerald-300 hover:bg-white/10">
                      <input type="checkbox" disabled={working} checked={user[column] === 1} onChange={(event) => void setAjaxAccess(user, setting, event.target.checked)} className="h-4 w-4 accent-emerald-500" />
                      {t(label)}
                    </label>
                  ))}
                {user.id !== currentUserId && user.role !== "admin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetUser(user);
                      setResetPassword("");
                      setMessage("");
                    }}
                    className="w-fit rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-sky-300 hover:bg-white/10"
                  >
                    {t("Reset password")}
                  </button>
                )}
                {user.id !== currentUserId && user.role !== "admin" && (
                  <button
                    type="button"
                    disabled={working}
                    onClick={() => void deleteAccount(user)}
                    className="w-fit rounded-xl border border-red-400/30 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-white/10 disabled:opacity-50"
                  >
                    {t("Delete account")}
                  </button>
                )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tab === "accounts" && editUser && (
        <section className="rounded-3xl border border-white/15 bg-sky-400/10 p-7">
          <h2 className="text-xl font-bold">{t("Edit")} {editUser.username}</h2>
          <form className="mt-5 grid gap-4" onSubmit={updateAccount}>
            <label>
              <span className="text-sm font-semibold">{t("Name")}</span>
              <input
                required
                maxLength={100}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3"
              />
            </label>
            <label>
              <span className="text-sm font-semibold">{t("Email")}</span>
              <input
                required
                type="email"
                value={editEmail}
                onChange={(event) => setEditEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3"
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
                className="rounded-xl border border-white/15 px-5 py-3 font-semibold"
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === "accounts" && accessUser && (
        <ServerAccess
          key={accessUser.id}
          userId={accessUser.id}
          username={accessUser.username ?? accessUser.name}
          onClose={(saved) => {
            if (saved) setMessage(`Updated server access for ${accessUser.username}.`);
            setAccessUser(null);
          }}
        />
      )}

      {tab === "accounts" && resetUser && (
        <section className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-7">
          <h2 className="text-xl font-bold">
            {t(`Reset password for ${resetUser.username}`)}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {t("This signs the user out, turns off two-step sign-in and requires them to choose a new password.")}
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
                className="mt-2 w-full rounded-xl border border-amber-400/30 bg-white/5 px-4 py-3"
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
                className="rounded-xl border border-amber-400/30 px-5 py-3 font-semibold"
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={`${tab === "audit" ? "" : "hidden"} rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{t("Security audit log")}</h2>
            <p className="mt-2 text-sm text-slate-300">
              {t("The latest 250 security-sensitive actions.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAuditLog()}
            className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-sky-300 hover:bg-white/10"
          >
            {t("Load log")}
          </button>
        </div>
        {auditEvents.length > 0 && (
          <ul className="mt-5 max-h-[32rem] divide-y divide-white/10 overflow-auto">
            {auditEvents.map((event) => (
              <li key={event.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {t(auditActionLabels[event.action] ?? event.action)} · {t(event.outcome)}
                </p>
                <p className="text-slate-400">
                  {formatDateTime(event.created_at)} · {t("actor:")}{" "}
                  {event.actor_username ?? t("system")} · {t("target:")}{" "}
                  {event.target_username ?? t("none")}
                </p>
                {event.metadata && (
                  <details className="mt-1 text-xs text-slate-400">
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
