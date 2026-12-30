"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSVG } from "uqr";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "./LanguageRuntime";

const input = "mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100";
const primary = "rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60";

export default function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<{ totpURI: string; backupCodes: string[] } | null>(null);
  const [saved, setSaved] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  async function begin(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setMessage("");
    const { data, error } = enabled
      ? await authClient.twoFactor.disable({ password })
      : await authClient.twoFactor.enable({ password });
    setWorking(false);
    setPassword("");
    if (error) {
      setMessage(error.status === 429 ? "Too many attempts. Wait a moment and try again." : "The password was incorrect.");
    } else if (data && "totpURI" in data) {
      setSetup(data as { totpURI: string; backupCodes: string[] });
    } else {
      setMessage("Two-step sign-in is off.");
      router.refresh();
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setMessage("");
    const { error } = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    if (error) {
      setMessage(error.status === 429 ? "Too many attempts. Wait a moment and try again." : "The code was incorrect. Check that the clock on your phone is set automatically.");
      setWorking(false);
      return;
    }
    // Sessions from before, for example on a lost device, only used the password.
    await authClient.revokeOtherSessions();
    setWorking(false);
    setSetup(null);
    setCode("");
    setMessage("Two-step sign-in is on. Your other devices were signed out.");
    router.refresh();
  }

  const secret = setup ? new URL(setup.totpURI).searchParams.get("secret") : null;

  return (
    <section className="mt-8 rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-10">
      {message && <p role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">{t(message)}</p>}
      {setup ? (
        <form onSubmit={verify} className="space-y-6">
          <div>
            <h2 className="text-xl font-bold">1. {t("Scan the code")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t("Use an authenticator app, for example Google Authenticator, Microsoft Authenticator or 2FAS.")}</p>
            <div className="mt-4 w-52 rounded-xl border border-slate-200 bg-white p-2" role="img" aria-label={t("QR code")} dangerouslySetInnerHTML={{ __html: renderSVG(setup.totpURI) }} />
            <p className="mt-3 text-sm text-slate-600">{t("Cannot scan? Type this key in the app:")}</p>
            <p className="mt-1 font-mono text-sm break-all">{secret}</p>
          </div>
          <div>
            <h2 className="text-xl font-bold">2. {t("Save the backup codes")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t("Each code works once if you lose your phone. Keep them somewhere else than on the phone. They are not shown again.")}</p>
            <pre className="mt-3 rounded-xl bg-slate-100 p-4 font-mono text-sm leading-6">{setup.backupCodes.join("\n")}</pre>
            <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} className="h-5 w-5 accent-emerald-600" />
              {t("I have saved the backup codes")}
            </label>
          </div>
          <label className="block">
            <span className="text-xl font-bold">3. {t("Type the code from the app")}</span>
            <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" value={code} onChange={(event) => setCode(event.target.value)} className={input} />
          </label>
          <button type="submit" disabled={working || !saved} className={primary}>{t("Turn on")}</button>
        </form>
      ) : (
        <form onSubmit={begin} className="space-y-5">
          <p className="font-semibold">{t(enabled ? "Two-step sign-in is on." : "Two-step sign-in is off.")}</p>
          <label className="block text-sm font-semibold">
            {t("Your password")}
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={input} />
          </label>
          <button type="submit" disabled={working} className={enabled ? "rounded-xl border border-rose-300 px-5 py-3 font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-60" : primary}>
            {t(enabled ? "Turn off" : "Continue")}
          </button>
        </form>
      )}
    </section>
  );
}
