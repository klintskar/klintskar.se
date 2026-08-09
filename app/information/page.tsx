import SiteHeader from "../components/SiteHeader";
import { getServerTranslator } from "@/lib/i18n-server";

const sections = [
  {
    title: "A practical home server project",
    text: "Klintskär is a personal website and self-hosted project built for useful everyday services. It is designed to grow gradually as I learn, rather than trying to solve everything at once.",
  },
  {
    title: "Personalized tools and services",
    text: "My Space gives each account a personalized place for useful tools, file storage, administrator messaging, and access to selected self-hosted services such as game-server controls.",
  },
  {
    title: "Project and server status",
    text: "The status page makes it easier for friends to see whether my projects and game servers are currently available, together with useful connection information.",
  },
  {
    title: "A place for my CV",
    text: "This website also acts as a public place for my CV, background, projects, and contact details. It gives visitors one clear place to learn about me and the work I am doing.",
  },
];

export default async function InformationPage() {
  const { t } = await getServerTranslator();
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-100 text-slate-900">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="information" />

        <section className="max-w-3xl py-16 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-sky-700">
            {t("About Klintskär")}
          </p>

          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl">
            {t("A personal site built to be useful.")}
          </h1>

          <p className="mt-6 text-lg leading-8 text-slate-600">
            {t("Klintskär combines a public profile with private tools, personalized service access, server status information, and a place to learn by building.")}
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          {sections.map((section) => (
            <article
              key={section.title}
              className="rounded-2xl border border-sky-200 bg-white/80 p-7 shadow-sm backdrop-blur"
            >
              <h2 className="text-xl font-bold text-slate-950">
                {t(section.title)}
              </h2>
              <p className="mt-3 leading-7 text-slate-600">{t(section.text)}</p>
            </article>
          ))}
        </section>

        <section className="my-16 rounded-3xl border border-sky-200 bg-sky-950 p-7 text-sky-50 shadow-xl shadow-sky-200/50 sm:p-12">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-300">
            {t("Learning security")}
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            {t("Security is part of the project.")}
          </h2>

          <p className="mt-5 max-w-3xl leading-7 text-sky-100">
            {t("Accounts and file storage are not only useful features: they are also a way for me to learn how websites should protect users. I am learning about secure logins, permissions, safe file handling, backups, updates, and protecting personal information before adding features that depend on them.")}
          </p>
        </section>

        <footer className="border-t border-sky-200 py-8 text-sm leading-6 text-slate-500">
          <p>
            {t("This website has been developed with the help of AI. I am learning to use AI in a responsible, robust, and security-conscious way.")}
          </p>
          <p className="mt-2">© {new Date().getFullYear()} Klintskär</p>
        </footer>
      </div>
    </main>
  );
}
