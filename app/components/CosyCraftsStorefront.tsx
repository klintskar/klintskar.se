"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useLanguage } from "./LanguageRuntime";
import type { CosyCraftsProduct } from "@/lib/cosycrafts";

const sizeOrder = { small: 0, medium: 1, large: 2 };

export default function CosyCraftsStorefront({ products }: { products: CosyCraftsProduct[] }) {
  const { locale, t } = useLanguage();
  const [sort, setSort] = useState("name");
  const sorted = useMemo(() => [...products].sort((a, b) => {
    if (sort === "price-low") return a.price_ore - b.price_ore;
    if (sort === "price-high") return b.price_ore - a.price_ore;
    if (sort === "size") return sizeOrder[a.size] - sizeOrder[b.size] || a.price_ore - b.price_ore;
    const aName = locale === "sv" ? a.name_sv : a.name_en;
    const bName = locale === "sv" ? b.name_sv : b.name_en;
    return aName.localeCompare(bName, locale);
  }), [locale, products, sort]);

  return (
    <>
      <div className="mx-auto mt-10 flex max-w-6xl justify-end px-5 sm:px-8">
        <label className="flex items-center gap-3 rounded-full bg-white/80 px-4 py-2 text-sm font-bold text-pink-950 shadow-sm">
          {t("Sort by")}
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-full border border-pink-200 bg-white px-3 py-2 font-medium outline-none focus:ring-4 focus:ring-pink-100">
            <option value="name">{t("Name")}</option>
            <option value="price-low">{t("Price: low to high")}</option>
            <option value="price-high">{t("Price: high to low")}</option>
            <option value="size">{t("Size: small to large")}</option>
          </select>
        </label>
      </div>
      <section className="mx-auto grid max-w-6xl gap-7 px-5 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        {sorted.length === 0 && <p className="col-span-full rounded-3xl bg-white/80 p-10 text-center text-pink-900 shadow-sm">{t("No products are available yet.")}</p>}
        {sorted.map((product) => {
          const name = locale === "sv" ? product.name_sv : product.name_en;
          const description = locale === "sv" ? product.description_sv : product.description_en;
          return (
            <article key={product.id} className="group overflow-hidden rounded-[2rem] border border-pink-200 bg-white shadow-lg shadow-pink-200/40 transition hover:-translate-y-1 hover:shadow-xl">
              <div className="relative aspect-square overflow-hidden bg-pink-100">
                <Image unoptimized fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" src={`/api/cosycrafts/images/${product.id}?v=${product.updated_at}`} alt={name} className="object-cover transition duration-500 group-hover:scale-105" />
                {product.stock === 0 && <span className="absolute inset-x-5 top-5 rounded-full bg-slate-950/90 px-4 py-2 text-center text-sm font-black uppercase tracking-wider text-white">{t("Out of stock")}</span>}
              </div>
              <div className="p-6">
                <div className="flex items-start justify-between gap-4"><h2 className="text-2xl font-black text-pink-950">{name}</h2><span className="shrink-0 rounded-full bg-pink-600 px-3 py-1 text-sm font-black text-white">{(product.price_ore / 100).toLocaleString(locale === "sv" ? "sv-SE" : "en-SE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} kr</span></div>
                <p className="mt-3 leading-7 text-slate-600">{description}</p>
                <div className="mt-5 flex items-center justify-between border-t border-pink-100 pt-4 text-sm">
                  <span className="rounded-full bg-pink-50 px-3 py-1 font-bold text-pink-800">{t("Size")}: {t(product.size[0].toUpperCase() + product.size.slice(1))}</span>
                  <span className={`font-bold ${product.stock === 0 ? "text-slate-500" : "text-emerald-700"}`}>{product.stock === 0 ? t("Unavailable") : t(`${product.stock} in stock`)}</span>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
