"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { checkSignup, readSignup, type SignupField } from "@/lib/signup-rules";
import { useLanguage } from "./LanguageRuntime";

const FIELDS: { field: SignupField; label: string; hint: string; type: string; autoComplete: string; maxLength: number }[] = [
  { field: "name", label: "Name", hint: "", type: "text", autoComplete: "name", maxLength: 50 },
  { field: "username", label: "Username", hint: "3–20 characters: a–z, numbers and underscores.", type: "text", autoComplete: "username", maxLength: 20 },
  { field: "email", label: "Email", hint: "Use your real address. I need it if you forget your password.", type: "email", autoComplete: "email", maxLength: 254 },
  { field: "password", label: "Password", hint: "At least 8 characters, without your username or email.", type: "password", autoComplete: "new-password", maxLength: 128 },
];

export default function SignupForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [values, setValues] = useState({ name: "", username: "", email: "", password: "" });
  const [repeat, setRepeat] = useState("");
  const [website, setWebsite] = useState("");
  const [problem, setProblem] = useState<{ field?: string; error: string } | null>(null);
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signup = readSignup({ ...values, website });
    const wrong = signup && checkSignup(signup.values);
    if (wrong) return setProblem(wrong);
    if (values.password !== repeat) return setProblem({ field: "repeat", error: "The passwords are not the same." });

    setProblem(null);
    setWorking(true);
    const response = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ ...values, website }),
    }).catch(() => null);
    if (!response?.ok) {
      const data = (await response?.json().catch(() => null)) as { field?: string; error?: string } | null;
      setProblem({ field: data?.field, error: data?.error ?? "Unable to create the account." });
      setWorking(false);
      return;
    }
    const result = await authClient.signIn.username({
      username: values.username.trim().toLowerCase(),
      password: values.password,
    });
    router.push(result.error ? "/my-space/login" : "/my-space");
    router.refresh();
  }

  const box = "mt-2 w-full rounded-xl border bg-white/5 px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/20";
  const error = (field: string) =>
    problem?.field === field && <span id={`${field}-error`} role="alert" className="mt-1 block text-sm text-red-300">{t(problem.error)}</span>;

  return (
    <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
      {FIELDS.map(({ field, label, hint, ...input }) => (
        <label key={field} className="block">
          <span className="text-sm font-semibold text-slate-200">{t(label)}</span>
          <input
            {...input}
            required
            name={field}
            autoCapitalize={field === "name" ? "words" : "none"}
            spellCheck={false}
            value={values[field]}
            onChange={(event) => setValues({ ...values, [field]: event.target.value })}
            aria-invalid={problem?.field === field}
            aria-describedby={problem?.field === field ? `${field}-error` : undefined}
            className={`${box} ${problem?.field === field ? "border-red-400" : "border-white/15"}`}
          />
          {error(field) || (hint && <span className="mt-1 block text-sm text-slate-400">{t(hint)}</span>)}
        </label>
      ))}
      <label className="block">
        <span className="text-sm font-semibold text-slate-200">{t("Repeat password")}</span>
        <input
          required
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          aria-invalid={problem?.field === "repeat"}
          className={`${box} ${problem?.field === "repeat" ? "border-red-400" : "border-white/15"}`}
        />
        {error("repeat")}
      </label>
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
      </div>
      {problem && !problem.field && <p role="alert" className="rounded-xl bg-red-400/10 p-3 text-sm text-red-300">{t(problem.error)}</p>}
      <button type="submit" disabled={working} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
        {working ? t("Creating…") : t("Create account")}
      </button>
    </form>
  );
}
