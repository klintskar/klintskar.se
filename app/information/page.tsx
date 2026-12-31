import type { Metadata } from "next";
import Link from "next/link";
import HiddenContact from "../components/HiddenContact";
import PageShell from "../components/PageShell";
import { getServerLocale } from "@/lib/i18n-server";
import { getInformation } from "@/lib/information";

export const metadata: Metadata = {
  title: "Information – Klintskär",
  description: "How to join the game servers, get an account, and what klintskar.se saves about you.",
};

const heading = "text-3xl font-bold tracking-tight sm:text-4xl";
const link = "font-semibold text-emerald-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const section = "scroll-mt-6 border-t border-white/15 py-14 sm:py-16";

export default async function InformationPage() {
  const info = getInformation(await getServerLocale());
  const { play, rules, account, questions, privacy, built } = info;

  return (
    <PageShell active="information">
      <section className="py-16 sm:py-24">
        <h1 className="max-w-4xl text-5xl font-bold tracking-tight text-balance sm:text-7xl">{info.title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">{info.intro}</p>
        <nav aria-label={info.contents} className="mt-10 flex flex-wrap gap-3">
          {[play, rules, account, questions, privacy, built].map((part) => (
            <a key={part.id} href={`#${part.id}`} className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
              {part.heading}
            </a>
          ))}
        </nav>
      </section>

      <section id={play.id} className={section}>
        <h2 className={heading}>{play.heading}</h2>
        <p className="mt-3 leading-7 text-slate-300">
          {play.text} <Link href="/status" className={link}>{play.link}</Link>
        </p>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {play.games.map((game, index) => (
            <article key={game.name} className={`rounded-2xl border border-white/10 bg-gradient-to-br to-[#0c1626] to-60% p-6 sm:p-8 ${index ? "from-orange-500/25" : "from-emerald-500/25"}`}>
              <h3 className="text-3xl font-bold tracking-tight">{game.name}</h3>
              <p className="mt-1 text-slate-300">{game.game}</p>
              <ol className="mt-6 space-y-3">
                {game.steps.map((step, number) => (
                  <li key={step} className="flex gap-4 leading-7">
                    <span className="w-4 shrink-0 font-bold text-slate-400 tabular-nums">{number + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <ul className="mt-6 space-y-1 border-t border-white/15 pt-5 text-sm leading-6 text-slate-300">
                {game.facts.map((fact) => <li key={fact}>{fact}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section id={rules.id} className={section}>
        <h2 className={heading}>{rules.heading}</h2>
        <p className="mt-3 max-w-2xl leading-7 text-slate-300">{rules.text}</p>
        <ul className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {rules.items.map((rule) => (
            <li key={rule.title}>
              <h3 className="text-xl font-bold">{rule.title}</h3>
              <p className="mt-2 leading-7 text-slate-300">{rule.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id={account.id} className={section}>
        <h2 className={heading}>{account.heading}</h2>
        <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {account.items.map((item) => (
            <div key={item.title}>
              <h3 className="text-xl font-bold">{item.title}</h3>
              <p className="mt-2 leading-7 text-slate-300">{item.text}</p>
              {item.link && <Link href={item.link.href} className={`mt-2 inline-block ${link}`}>{item.link.label}</Link>}
            </div>
          ))}
        </div>
      </section>

      <section id={questions.id} className={section}>
        <h2 className={heading}>{questions.heading}</h2>
        <div className="mt-8 max-w-3xl divide-y divide-white/15 rounded-2xl border border-white/10 bg-[#0c1626]">
          {questions.items.map((item) => (
            <details key={item.title} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
                {item.title}
                <span aria-hidden className="text-2xl leading-7 text-emerald-300 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl leading-7 text-slate-300">{item.text}</p>
              {item.link && <Link href={item.link.href} className={`mt-3 inline-block ${link}`}>{item.link.label}</Link>}
            </details>
          ))}
        </div>
      </section>

      <section id={privacy.id} className={section}>
        <h2 className={heading}>{privacy.heading}</h2>
        <p className="mt-3 max-w-2xl leading-7 text-slate-300">{privacy.text}</p>
        <dl className="mt-8 max-w-4xl divide-y divide-white/10">
          {privacy.rows.map((row) => (
            <div key={row.title} className="grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="font-semibold">{row.title}</dt>
              <dd className="leading-7 text-slate-300">{row.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 leading-7">{privacy.remove}</p>
      </section>

      <section id={built.id} className={section}>
        <h2 className={heading}>{built.heading}</h2>
        <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-5 leading-7 text-slate-300">
            <p>{built.text}</p>
            <p>{built.ai}</p>
          </div>
          <dl className="space-y-4">
            {built.facts.map(([name, value]) => (
              <div key={name}>
                <dt className="text-sm text-slate-400">{name}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mb-16 rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/25 to-[#0c1626] to-60% p-7 sm:p-12">
        <h2 className={heading}>{info.contact.heading}</h2>
        <HiddenContact code={info.contact.emailCode} className={`mt-4 inline-block text-lg break-all ${link}`}>{info.contact.show}</HiddenContact>
      </section>
    </PageShell>
  );
}
