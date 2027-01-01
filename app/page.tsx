import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getServerLocale } from "@/lib/i18n-server";
import { contact, getPortfolio } from "@/lib/portfolio";
import HiddenContact from "./components/HiddenContact";
import PageShell from "./components/PageShell";
import PortfolioTerminal from "./components/PortfolioTerminal";
import { getServerStatus } from "./lib/server-status";

export const metadata: Metadata = {
  title: "Jacob Klintskär",
  description:
    "Engineering student in information technology at Uppsala University. AI tools, test automation, security and self-hosted servers.",
};

const heading = "text-4xl font-bold tracking-tight sm:text-5xl";
const outlined =
  "rounded-full border border-white/25 px-6 py-3 font-semibold transition hover:border-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white";
const textLink =
  "font-semibold text-emerald-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-white";

function Tech({ items }: { items: string[] }) {
  return <p className="font-mono text-sm text-emerald-300">{items.join("  /  ")}</p>;
}

export default async function Home() {
  const about = getPortfolio(await getServerLocale());
  const { thesis, course, server } = about;
  const { results, memory } = await getServerStatus();
  const players = results.reduce((sum, service) => sum + (service.players ?? 0), 0);
  const live = [
    { label: server.running, value: String(results.filter((service) => service.online).length) },
    { label: server.players, value: String(players) },
    ...(memory
      ? [{ label: server.memory, value: `${Math.round((memory.used / memory.total) * 100)}%` }]
      : []),
  ];

  return (
    <PageShell active="home">
      <section className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-2">
        <div>
          <Image src="/jacob-klintskar.jpg" alt={about.portrait} width={628} height={628} priority className="h-28 w-28 rounded-2xl object-cover sm:h-36 sm:w-36" />
          <h1 className="mt-8 text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-6xl">{about.title}</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">{about.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <HiddenContact code={contact.emailCode} open className="rounded-full bg-emerald-500 px-6 py-3 font-bold text-[#050b14] transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{about.emailMe}</HiddenContact>
            <a href={contact.linkedin} target="_blank" rel="noopener noreferrer" className={outlined}>LinkedIn</a>
            <a href={contact.github} target="_blank" rel="noopener noreferrer" className={outlined}>GitHub</a>
          </div>
        </div>
        <PortfolioTerminal services={results} />
      </section>

      <section id="thesis" className="reveal grid gap-x-12 gap-y-6 rounded-3xl border border-white/10 bg-[#0c1626] p-6 sm:p-12 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">{thesis.heading}</h2>
          <p className="mt-4 font-semibold text-emerald-300">{thesis.where}</p>
        </div>
        <div className="space-y-5">
          {thesis.text.map((paragraph) => <p key={paragraph} className="leading-7 text-slate-200">{paragraph}</p>)}
        </div>
      </section>

      <section id="project-course" className="reveal mt-8 grid gap-12 rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-500/25 via-[#0c1626] to-[#0c1626] p-6 sm:p-12 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <h2 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">{course.heading}</h2>
          <p className="mt-4 font-semibold text-emerald-300">{course.where}</p>
          {course.text.map((paragraph) => <p key={paragraph} className="mt-5 leading-7 text-slate-200">{paragraph}</p>)}
        </div>
        <div role="img" aria-label={course.demo.label} className="flex flex-col justify-center gap-6">
          <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-sky-600 px-5 py-3">{course.demo.question}</p>
          <div>
            <p className="text-sm text-slate-300">{course.demo.finding}</p>
            <div className="mt-3 grid grid-cols-6 gap-2">
              {Array.from({ length: 18 }, (_, index) => {
                const found = index === 4 || index === 13;
                return (
                  <span key={index} className={`flex aspect-[3/4] flex-col gap-1 rounded-sm p-1.5 ${found ? "rule-found bg-emerald-400" : "bg-white/10"}`} style={found ? { animationDelay: `${index * 0.08}s` } : undefined}>
                    {[0, 1, 2, 3].map((line) => <span key={line} className={`h-0.5 ${found ? "bg-[#050b14]/60" : "bg-white/20"} ${line === 3 ? "w-1/2" : ""}`} />)}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="mr-auto max-w-[85%] rounded-2xl rounded-bl-sm bg-white/10 px-5 py-3">
            <p>{course.demo.answer}</p>
            <p className="mt-3 flex gap-2 text-sm font-semibold">
              {[1, 2].map((number) => <span key={number} className="rounded-md bg-emerald-400 px-2.5 py-1 text-[#050b14]">{course.demo.source} {number}</span>)}
            </p>
          </div>
        </div>
      </section>

      <section id="experience" className="py-20 sm:py-28">
        <h2 className={heading}>{about.jobsHeading}</h2>
        <ol className="mt-10">
          {about.jobs.map((job) => (
            <li key={job.id} className="reveal grid gap-x-10 gap-y-3 border-t border-white/15 py-8 md:grid-cols-[10rem_1fr]">
              <p className="text-slate-300 tabular-nums">{job.when}</p>
              <div className="max-w-2xl">
                <h3 className="text-2xl font-bold">{job.role}</h3>
                <p className="mt-1 text-slate-300">{job.place}</p>
                <p className="mt-4 mb-4 leading-7 text-slate-200">{job.text}</p>
                <Tech items={job.tech} />
                {job.link && <p className="mt-4"><a href={job.link.href} target="_blank" rel="noopener noreferrer" className={textLink}>{job.link.label}</a></p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="projects">
        <h2 className={heading}>{about.projectsHeading}</h2>
        <article className="reveal relative isolate mt-10 overflow-hidden rounded-3xl border border-white/10">
          <div aria-hidden className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: "url(/bilum-map.jpg)" }} />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050b14] via-[#050b14]/85 to-[#050b14]/20 lg:bg-gradient-to-r" />
          <div className="max-w-2xl p-6 pt-40 sm:p-12 sm:pt-48 lg:pt-12">
            <h3 className="text-3xl font-bold">{server.name}</h3>
            <p className="mt-4 mb-4 leading-7 text-slate-100">{server.text}</p>
            <Tech items={server.tech} />
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
              {live.map((fact) => (
                <div key={fact.label} className="flex flex-col-reverse">
                  <dt className="text-sm text-slate-200">{fact.label}</dt>
                  <dd className="text-4xl font-bold tabular-nums">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-8 flex flex-wrap gap-3">
              <Link href="/status" className={`${outlined} bg-[#050b14]/60`}>{server.status}</Link>
              <Link href="/bilum-map" className={`${outlined} bg-[#050b14]/60`}>{server.map}</Link>
            </p>
          </div>
        </article>
        <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {about.projects.map((project) => (
            <article key={project.name} className="reveal border-t border-white/15 pt-6">
              <h3 className="text-2xl font-bold">{project.name}</h3>
              <p className="mt-3 mb-4 leading-7 text-slate-300">{project.text}</p>
              <Tech items={project.tech} />
              {project.href && <p className="mt-4"><a href={project.href} target="_blank" rel="noopener noreferrer" className={textLink}>{about.seeCode}</a></p>}
            </article>
          ))}
        </div>
      </section>

      <section id="skills" className="grid gap-16 py-20 sm:py-28 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className={heading}>{about.skillsHeading}</h2>
          <dl className="mt-10 space-y-8">
            {about.skills.map((group) => (
              <div key={group.name}>
                <dt className="text-slate-300">{group.name}</dt>
                <dd className="mt-1 text-xl leading-9 font-semibold">{group.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className={heading}>{about.educationHeading}</h2>
          <p className="mt-10 text-slate-300 tabular-nums">{about.education.when}</p>
          <h3 className="mt-1 text-xl leading-8 font-semibold">{about.education.name}</h3>
          <p className="mt-1 text-slate-300">{about.education.place}</p>
          <p className="mt-4 leading-7 text-slate-300">{about.education.text}</p>
        </div>
      </section>

      <section id="contact" className="border-t border-white/15 py-20 sm:py-28">
        <h2 className={heading}>{about.contactHeading}</h2>
        <p className="mt-6"><HiddenContact code={contact.emailCode} className="text-xl font-bold break-all text-emerald-300 underline decoration-2 underline-offset-8 transition hover:text-white sm:text-4xl">{about.showEmail}</HiddenContact></p>
      </section>
    </PageShell>
  );
}
