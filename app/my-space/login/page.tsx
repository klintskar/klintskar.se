"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/app/components/LanguageRuntime";

export default function MySpaceLoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [secondStep, setSecondStep] = useState(false);
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const result = await authClient.signIn.username({
      username,
      password,
    });

    setLoading(false);

    if (result.error) {
      setError("Invalid username or password.");
      return;
    }

    if (result.data && "twoFactorRedirect" in result.data) {
      setPassword("");
      setSecondStep(true);
      return;
    }

    router.push("/my-space");
    router.refresh();
  }

  async function handleCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const values = { code: useBackup ? code.trim() : code.replace(/\s/g, ""), trustDevice };
    const result = useBackup
      ? await authClient.twoFactor.verifyBackupCode(values)
      : await authClient.twoFactor.verifyTotp(values);
    setLoading(false);

    if (result.error) {
      setCode("");
      setError(
        result.error.status === 429
          ? "Too many attempts. Wait a moment and try again."
          : "The code was incorrect or has expired.",
      );
      return;
    }

    router.push("/my-space");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="text-3xl font-bold tracking-tight text-slate-950"
        >
          Klintskär<span className="text-emerald-600">.</span>
        </Link>

        <section className="mt-10 rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            {t("Personalized services")}
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            {t("Sign in to My Space")}
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            {t("Accounts are created by an administrator.")}
          </p>

          {secondStep && (
            <form className="mt-8 space-y-5" onSubmit={handleCode}>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">
                  {t(useBackup ? "Backup code" : "Code from your authenticator app")}
                </span>
                <input
                  required
                  autoFocus
                  key={useBackup ? "backup" : "app"}
                  inputMode={useBackup ? "text" : "numeric"}
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 text-lg tracking-widest outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                />
              </label>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" checked={trustDevice} onChange={(event) => setTrustDevice(event.target.checked)} className="h-5 w-5 accent-emerald-600" />
                {t("Do not ask on this device for 30 days")}
              </label>
              {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{t(error)}</p>}
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? t("Signing in...") : t("Sign in")}
              </button>
              <button type="button" onClick={() => { setUseBackup(!useBackup); setCode(""); setError(""); }} className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">
                {t(useBackup ? "Use the app instead" : "Use a backup code instead")}
              </button>
            </form>
          )}

          <form className={secondStep ? "hidden" : "mt-8 space-y-5"} onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                {t("Username")}
              </span>
              <input
                required
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                {t("Password")}
              </span>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
            </label>

            {error && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {t(error)}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t("Signing in...") : t("Sign in")}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
