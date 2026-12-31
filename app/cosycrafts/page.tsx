import type { Metadata } from "next";
import Link from "next/link";
import HiddenContact from "@/app/components/HiddenContact";
import CosyCraftsStorefront from "@/app/components/CosyCraftsStorefront";
import { listCosyCraftsProducts } from "@/lib/cosycrafts";
import { getServerTranslator } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "CosyCraftsByVera", description: "Handgjorda virkade produkter från CosyCraftsByVera." };

export default async function CosyCraftsPage() {
  const { t } = await getServerTranslator();
  const products = listCosyCraftsProducts();
  return (
    <main className="min-h-screen [color-scheme:light] bg-[radial-gradient(circle_at_top_left,_#fce7f3,_transparent_35%),linear-gradient(135deg,#fff1f2,#fdf2f8_48%,#fbcfe8)] text-slate-900">
      <div className="mx-auto max-w-7xl px-5 pt-5 sm:px-8">
        <Link href="/" className="inline-flex rounded-full border border-pink-200 bg-white/90 px-4 py-2 text-sm font-bold text-pink-900 shadow-sm hover:bg-pink-50">← {t("Back to klintskar.se")}</Link>
      </div>
      <header className="mx-auto max-w-5xl px-5 pt-16 text-center sm:px-8 sm:pt-24">
        <p className="text-sm font-black uppercase tracking-[0.35em] text-pink-600">{t("Handmade with care")}</p>
        <h1 className="mt-5 font-serif text-5xl font-black tracking-tight text-pink-950 sm:text-7xl">CosyCraftsByVera</h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-pink-900/75">{t("Discover handmade crochet creations. Contact Vera to ask a question or place an order.")}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <HiddenContact code="NzY1NDMyMTA3NjQr" scheme="sms" className="rounded-full bg-pink-700 px-5 py-3 font-bold text-white hover:bg-pink-800">{t("SMS Vera")}</HiddenContact>
          <HiddenContact code="bW9jLmVscG1heGVAYXJldg==" className="rounded-full border border-pink-300 bg-white/80 px-5 py-3 font-bold text-pink-900 hover:bg-white">{t("Email Vera")}</HiddenContact>
        </div>
        <p className="mt-4 text-xs font-semibold text-pink-700">{t("Prototype contact details")}</p>
      </header>
      <CosyCraftsStorefront products={products} />
      <footer className="mt-10 border-t border-pink-200 bg-white/40 px-5 py-10 text-center text-sm text-pink-900">© {new Date().getFullYear()} CosyCraftsByVera · {t("Handmade crochet")}</footer>
    </main>
  );
}
