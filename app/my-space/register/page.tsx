import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import SignupForm from "@/app/components/SignupForm";
import { auth } from "@/lib/auth";
import { getServerTranslator } from "@/lib/i18n-server";
import { isSignupOpen } from "@/lib/signup";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (await auth.api.getSession({ headers: await headers() })) redirect("/my-space");
  const { t } = await getServerTranslator();
  const open = isSignupOpen();

  return (
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] px-5 py-10 text-white">
      <div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-md">
        <Link href="/" className="text-3xl font-bold tracking-tight text-white">
          Klintskär<span className="text-emerald-300">.</span>
        </Link>
        <section className="mt-10 rounded-3xl border border-white/15 bg-[#0c1626] p-7 shadow-xl shadow-black/20 sm:p-10">
          <h1 className="text-3xl font-bold tracking-tight">{t("Create account")}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            {t(open
              ? "You can see the servers and write to me. I can give you more access later."
              : "New accounts are closed right now.")}
          </p>
          {open && <SignupForm />}
          <p className="mt-6 text-sm text-slate-300">
            {t("Already have an account?")}{" "}
            <Link href="/my-space/login" className="font-semibold text-emerald-300 hover:text-white">{t("Sign in")}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
