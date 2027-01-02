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

  /** Somebody who wanted to play a game comes back to it. No other address is accepted. */
  function goOn() {
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    if (/^\/games\/[a-z0-9-]+$/.test(next)) {
      window.location.assign(next);
      return;
    }
    router.push("/my-space");
    router.refresh();
  }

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

    goOn();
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

    goOn();
  }

  return (
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] px-5 py-10 text-white"><div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="text-3xl font-bold tracking-tight text-white"
        >
          Klintskär<span className="text-emerald-300">.</span>
        </Link>

        <section className="mt-10 rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10">

          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            {t("Sign in to My Space")}
          </h1>

          {secondStep && (
            <form className="mt-8 space-y-5" onSubmit={handleCode}>
              <label className="block">
                <span className="text-sm font-semibold text-slate-200">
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
                  className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-lg tracking-widest outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/20"
                />
              </label>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" checked={trustDevice} onChange={(event) => setTrustDevice(event.target.checked)} className="h-5 w-5 accent-emerald-500" />
                {t("Do not ask on this device for 30 days")}
              </label>
              {error && <p className="rounded-xl bg-red-400/10 p-3 text-sm text-red-300">{t(error)}</p>}
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? t("Signing in...") : t("Sign in")}
              </button>
              <button type="button" onClick={() => { setUseBackup(!useBackup); setCode(""); setError(""); }} className="text-sm font-semibold text-emerald-300 hover:text-white">
                {t(useBackup ? "Use the app instead" : "Use a backup code instead")}
              </button>
            </form>
          )}

          <form className={secondStep ? "hidden" : "mt-8 space-y-5"} onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-sm font-semibold text-slate-200">
                {t("Username")}
              </span>
              <input
                required
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/20"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-200">
                {t("Password")}
              </span>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/20"
              />
            </label>

            {error && (
              <p className="rounded-xl bg-red-400/10 p-3 text-sm text-red-300">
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
          {!secondStep && (
            <div className="mt-6 space-y-2 text-sm text-slate-300">
              <p>{t("No account yet?")}{" "}<Link href="/my-space/register" className="font-semibold text-emerald-300 hover:text-white">{t("Create account")}</Link></p>
              <p>{t("Forgot your password?")}{" "}<Link href="/information#account" className="font-semibold text-emerald-300 hover:text-white">{t("How to get back in")}</Link></p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
