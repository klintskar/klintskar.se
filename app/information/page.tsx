import PageShell from "../components/PageShell";
import { getServerTranslator } from "@/lib/i18n-server";

const sections = [
  {
    title: "A practical home server project",
    text: "Klintskär is a personal website and self-hosted project built for useful everyday services. It is designed to grow gradually as I learn, rather than trying to solve everything at once.",
  },
  {
    title: "Personalized tools and services",
    text: "My Space gives each account a personalized place for useful tools, administrator messaging, and access to selected self-hosted services such as game-server controls.",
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
    <PageShell
      active="information"
      footer={
        <p className="mb-2">
          {t("This website has been developed with the help of AI. I am learning to use AI in a responsible, robust, and security-conscious way.")}
        </p>
      }
    >
      <section className="max-w-4xl py-20 sm:py-28">
        <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
          {t("A personal site built to be useful.")}
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-300">
          {t("Klintskär combines a public profile with private tools, personalized service access, server status information, and a place to learn by building.")}
        </p>
      </section>

      <section className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {sections.map((section) => (
          <article key={section.title} className="border-t border-white/15 pt-6">
            <h2 className="text-2xl font-bold">{t(section.title)}</h2>
            <p className="mt-3 leading-7 text-slate-300">{t(section.text)}</p>
          </article>
        ))}
      </section>

      <section className="my-20 rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/25 via-[#0c1626] to-[#0c1626] p-7 sm:p-12">
        <h2 className="text-3xl font-bold tracking-tight">
          {t("Security is part of the project.")}
        </h2>
        <p className="mt-5 max-w-3xl leading-7 text-slate-200">
          {t("Accounts and server controls are not only useful features: they are also a way for me to learn how websites should protect users. I am learning about secure logins, permissions, backups, updates, and protecting personal information before adding features that depend on them.")}
        </p>
      </section>
    </PageShell>
  );
}
