"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "./LanguageRuntime";

export default function RequiredPasswordChangeForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (newPassword !== confirmPassword) {
      setMessage("The new passwords do not match.");
      return;
    }

    setSaving(true);

    const response = await fetch("/api/my-space/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-my-space-request": "1",
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      setMessage(data.error ?? "Unable to change the password.");
      setSaving(false);
      return;
    }

    router.push("/my-space");
    router.refresh();
  }

  async function signOut() {
    await authClient.signOut();
    router.push("/my-space/login");
    router.refresh();
  }

  return (
    <section className="rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
        {t("Password change required")}
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">
        {t("Choose a new password")}
      </h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        {t("Enter the temporary password you used to sign in, then choose your new password. It must be at least 8 characters.")}
      </p>

      <form className="mt-8 space-y-5" onSubmit={changePassword}>
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">
            {t("Temporary password")}
          </span>
          <input
            required
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-slate-700">
            {t("New password")}
          </span>
          <input
            required
            minLength={8}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-slate-700">
            {t("Confirm new password")}
          </span>
          <input
            required
            minLength={8}
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          />
        </label>

        {message && (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {t(message)}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? t("Changing password…") : t("Change password")}
        </button>
      </form>

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-4 w-full rounded-xl border border-emerald-200 px-5 py-3 font-semibold text-emerald-700 transition hover:bg-emerald-50"
      >
        {t("Sign out")}
      </button>
    </section>
  );
}
