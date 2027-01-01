import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AjaxChat from "@/app/components/AjaxChat";
import PageShell from "@/app/components/PageShell";
import { accessOf, listChats, messagesLeft } from "@/lib/ajax";
import { isModelReady } from "@/lib/ajax-model";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";
import { getServerTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Ajax – Klintskär",
  description: "An AI that runs on Jacob Klintskär's own computer.",
};
export const dynamic = "force-dynamic";

const facts = [
  { title: "At home, not in the cloud", text: "Ajax runs on the graphics card in the same computer as this website and the game servers." },
  { title: "Looks things up", text: "It can search the web, read pages and shows which ones it read." },
  { title: "Can do things", text: "It can write and run code, make files and documents, and use a browser. All of it happens in a closed box that only belongs to you." },
  { title: "Your own chats", text: "Each account has its own chats. Delete one and it is gone." },
];

export default async function AjaxPage() {
  const { t } = await getServerTranslator();
  const session = await auth.api.getSession({ headers: await headers() });
  if (session && mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  if (session && mustSetUpTwoFactor(session.user)) redirect("/my-space/security");
  const access = session ? accessOf(session.user) : "signed-out";
  const allowed = session && access === "granted";
  const ready = await isModelReady();

  return (
    <PageShell active="ajax">
      <section className="py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h1 className="text-6xl font-bold tracking-tight sm:text-8xl">Ajax</h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-200">
              {t("An AI that lives on my own computer. Ask it something, or let it search the web for you.")}
            </p>
          </div>
          <p className="flex items-center gap-2.5 font-semibold">
            <span aria-hidden className={`h-3 w-3 rounded-full ${ready ? "status-pulse bg-emerald-400" : "bg-slate-500"}`} />
            {t(ready ? "Awake" : "Asleep")}
          </p>
        </div>
        <div className="mt-10">
          <AjaxChat
            access={access} ready={ready}
            initialChats={allowed ? listChats(session.user.id).map(({ id, title, working }) => ({ id, title, working })) : []}
            initialLeft={allowed ? messagesLeft(session.user) : null}
          />
        </div>
        <dl className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.title} className="border-t-2 border-emerald-400/60 pt-4">
              <dt className="text-lg font-bold">{t(fact.title)}</dt>
              <dd className="mt-2 leading-7 text-slate-300">{t(fact.text)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 max-w-3xl leading-7 text-slate-400">
          {t("Ajax is a 9B model made by PewDiePie, based on Qwen 3.5. It works inside Odysseus, his open source assistant, and I built this page around them.")}{" "}
          <a href="https://data.pewdiepie.com/" target="_blank" rel="noopener" className="text-emerald-300 underline underline-offset-4 hover:text-emerald-200">{t("Read about the model")}</a>
        </p>
      </section>
    </PageShell>
  );
}
