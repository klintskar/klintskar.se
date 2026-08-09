import CvContent from "./components/CvContent";
import SiteHeader from "./components/SiteHeader";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function Home() {
  const { t } = await getServerTranslator();
  return (
    <main
      id="home"
      className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-100 text-slate-900"
    >
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="home" />

        <section className="py-16 sm:py-24">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-sky-700">
              {t("Personal site and home server")}
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl">
              {t("Hi, I'm Jacob Klintskär.")}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
              {t("A simple place for my work, projects, and self-hosted services.")}
            </p>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          <a
            id="my-space"
            href="/my-space"
            className="rounded-2xl border border-sky-200 bg-white/75 p-6 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:border-sky-400 hover:shadow-md"
          >
            <p className="text-sm font-semibold text-sky-700">{t("MY SPACE")}</p>
            <h2 className="mt-2 text-xl font-bold">{t("Personal services")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t("Personal tools and access to services selected for your account.")}
            </p>
          </a>

          <a
            id="server-status"
            href="/status"
            className="rounded-2xl border border-sky-200 bg-white/75 p-6 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:border-sky-400 hover:shadow-md"
          >
            <p className="text-sm font-semibold text-sky-700">{t("SERVERS")}</p>
            <h2 className="mt-2 text-xl font-bold">{t("Status dashboard")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t("See current availability and connection details for my game servers and services.")}
            </p>
          </a>

          <a
            id="information"
            href="/information"
            className="rounded-2xl border border-sky-200 bg-white/75 p-6 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:border-sky-400 hover:shadow-md"
          >
            <p className="text-sm font-semibold text-sky-700">{t("INFORMATION")}</p>
            <h2 className="mt-2 text-xl font-bold">{t("About this site")}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t("Public information, projects, and contact details.")}
            </p>
          </a>
        </section>

        <section
          id="cv"
          className="my-16 rounded-3xl border border-white/80 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-12"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
            {t("Curriculum vitae")}
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            {t("Profile")}
          </h2>

          <div className="mt-8">
            <CvContent />
          </div>
        </section>

        <footer className="border-t border-sky-200 py-8 text-sm text-slate-500">
          © {new Date().getFullYear()} Klintskär
        </footer>
      </div>
    </main>
  );
}
