"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type ManagedUser = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: string | null;
  created_at: number;
  must_change_password: number;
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
  granted: boolean;
  inherited: boolean;
};

export default function AdminUserManagement({
  currentUserId,
}: {
  currentUserId: string;
}) {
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
          terminalIds: terminalAccess
            .filter((terminal) => terminal.granted)
            .map((terminal) => terminal.id),
        }),
      },
    );
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to update terminal access.");
      return;
    }

    setMessage(`Updated terminal access for ${terminalAccessUser.username}.`);
    setTerminalAccessUser(null);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-sky-200 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-10">
        <h2 className="text-2xl font-bold">Create account</h2>
        <p className="mt-2 text-sm text-slate-600">
          The user must replace the temporary password after signing in.
        </p>

        <form
          className="mt-6 grid gap-4 sm:grid-cols-2"
          onSubmit={createAccount}
        >
          <label className="block">
            <span className="text-sm font-semibold">Name</span>
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">Username</span>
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
            <span className="text-sm font-semibold">Email</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-sky-200 px-4 py-3"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">Temporary password</span>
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
            {working ? "Creating…" : "Create account"}
          </button>
        </form>
      </section>

      {message && (
        <p className="rounded-xl border border-sky-200 bg-white p-4 text-sm">
          {message}
        </p>
      )}

      <section className="rounded-3xl border border-sky-200 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-10">
        <h2 className="text-2xl font-bold">Accounts</h2>
        {loading ? (
          <p className="mt-5 text-slate-600">Loading accounts…</p>
        ) : (
          <ul className="mt-5 divide-y divide-sky-100">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {user.name}{" "}
                    <span className="font-normal text-slate-500">
                      ({user.username ?? "no username"})
                    </span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {user.role ?? "user"}
                    {user.must_change_password === 1
                      ? " · temporary password"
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
                    Edit
                  </button>
                  {user.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => void openTerminalAccess(user)}
                      className="w-fit rounded-xl border border-cyan-200 px-4 py-2 text-sm font-semibold text-cyan-700 hover:bg-cyan-50"
                    >
                      Terminal access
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
                    Reset password
                  </button>
                )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editUser && (
        <section className="rounded-3xl border border-sky-200 bg-sky-50 p-7">
          <h2 className="text-xl font-bold">Edit {editUser.username}</h2>
          <form className="mt-5 grid gap-4" onSubmit={updateAccount}>
            <label>
              <span className="text-sm font-semibold">Name</span>
              <input
                required
                maxLength={100}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-sky-200 bg-white px-4 py-3"
              />
            </label>
            <label>
              <span className="text-sm font-semibold">Email</span>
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
                {working ? "Saving…" : "Save changes"}
              </button>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-xl border border-sky-300 px-5 py-3 font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {terminalAccessUser && (
        <section className="rounded-3xl border border-cyan-200 bg-cyan-50 p-7">
          <h2 className="text-xl font-bold">
            Terminal access for {terminalAccessUser.username}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Checked terminals appear in this user&apos;s My Space.
          </p>
          <div className="mt-5 space-y-3">
            {terminalAccess.map((terminal) => (
              <label
                key={terminal.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-cyan-200 bg-white p-4"
              >
                <input
                  type="checkbox"
                  checked={terminal.granted}
                  disabled={terminal.inherited}
                  onChange={(event) =>
                    setTerminalAccess((current) =>
                      current.map((item) =>
                        item.id === terminal.id
                          ? { ...item, granted: event.target.checked }
                          : item,
                      ),
                    )
                  }
                  className="h-5 w-5 accent-cyan-600"
                />
                <span className="font-semibold">{terminal.name}</span>
              </label>
            ))}
          </div>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              disabled={working}
              onClick={() => void saveTerminalAccess()}
              className="rounded-xl bg-cyan-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
            >
              {working ? "Saving…" : "Save terminal access"}
            </button>
            <button
              type="button"
              onClick={() => setTerminalAccessUser(null)}
              className="rounded-xl border border-cyan-300 px-5 py-3 font-semibold"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {resetUser && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-7">
          <h2 className="text-xl font-bold">
            Reset password for {resetUser.username}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            This signs the user out and requires them to choose a new password.
          </p>
          <form className="mt-5 flex flex-col gap-3" onSubmit={resetAccountPassword}>
            <label>
              <span className="text-sm font-semibold">
                New temporary password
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
                {working ? "Resetting…" : "Set temporary password"}
              </button>
              <button
                type="button"
                onClick={() => setResetUser(null)}
                className="rounded-xl border border-amber-300 px-5 py-3 font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-3xl border border-sky-200 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Security audit log</h2>
            <p className="mt-2 text-sm text-slate-600">
              The latest 250 security-sensitive actions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAuditLog()}
            className="rounded-xl border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-50"
          >
            Load log
          </button>
        </div>
        {auditEvents.length > 0 && (
          <ul className="mt-5 max-h-[32rem] divide-y divide-sky-100 overflow-auto">
            {auditEvents.map((event) => (
              <li key={event.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {event.action} · {event.outcome}
                </p>
                <p className="text-slate-500">
                  {new Date(event.created_at).toLocaleString()} · actor:{" "}
                  {event.actor_username ?? "system"} · target:{" "}
                  {event.target_username ?? "none"}
                </p>
                {event.metadata && (
                  <p className="mt-1 break-all text-xs text-slate-500">
                    {event.metadata}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
