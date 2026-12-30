"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import type { CosyCraftsProduct } from "@/lib/cosycrafts";
import { useLanguage } from "./LanguageRuntime";

type Draft = { nameSv: string; nameEn: string; descriptionSv: string; descriptionEn: string; size: string; price: string; stock: string };
const emptyDraft: Draft = { nameSv: "", nameEn: "", descriptionSv: "", descriptionEn: "", size: "small", price: "", stock: "0" };

export default function CosyCraftsEditor() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<CosyCraftsProduct[]>([]);
  const [editing, setEditing] = useState<CosyCraftsProduct | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  const loadProducts = useCallback(async () => {
    const response = await fetch("/api/my-space/cosycrafts/products", { cache: "no-store" });
    const data = (await response.json()) as { products?: CosyCraftsProduct[]; error?: string };
    if (response.ok) setProducts(data.products ?? []); else setMessage(data.error ?? "Unable to load products.");
    setLoading(false);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void loadProducts(), 0);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  function beginEdit(product: CosyCraftsProduct) {
    setEditing(product);
    setDraft({ nameSv: product.name_sv, nameEn: product.name_en, descriptionSv: product.description_sv, descriptionEn: product.description_en, size: product.size, price: String(product.price_ore / 100), stock: String(product.stock) });
    setImage(null); setMessage(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function reset() { setEditing(null); setDraft(emptyDraft); setImage(null); }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setWorking(true); setMessage("");
    const formData = new FormData(); Object.entries(draft).forEach(([key, value]) => formData.set(key, value));
    if (image) formData.set("image", image);
    const response = await fetch(editing ? `/api/my-space/cosycrafts/products/${editing.id}` : "/api/my-space/cosycrafts/products", { method: editing ? "PUT" : "POST", headers: { "x-my-space-request": "1" }, body: formData });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) setMessage(data.error ?? "Unable to save the product.");
    else { setMessage(editing ? "Product updated." : "Product created."); reset(); await loadProducts(); }
    setWorking(false);
  }

  async function remove(product: CosyCraftsProduct) {
    if (!window.confirm(t(`Delete ${product.name_sv}? This cannot be undone.`))) return;
    setWorking(true); setMessage("");
    const response = await fetch(`/api/my-space/cosycrafts/products/${product.id}`, { method: "DELETE", headers: { "x-my-space-request": "1" } });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) setMessage(data.error ?? "Unable to delete the product."); else { setMessage("Product deleted."); if (editing?.id === product.id) reset(); await loadProducts(); }
    setWorking(false);
  }

  const field = (key: keyof Draft, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div className="space-y-8">
      <form onSubmit={save} className="rounded-[2rem] border border-pink-400/30 bg-[#0c1626] p-6 shadow-xl shadow-black/20 sm:p-8">
        <h2 className="text-2xl font-black text-white">{t(editing ? "Edit product" : "Add product")}</h2>
        <p className="mt-2 text-sm text-slate-300">{t("Swedish is shown by default in the store. English text is shown when English is selected.")}</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="font-bold">{t("Swedish name")}<input required maxLength={120} value={draft.nameSv} onChange={(e) => field("nameSv", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold">{t("English name")}<input required maxLength={120} value={draft.nameEn} onChange={(e) => field("nameEn", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold sm:col-span-1">{t("Swedish description")}<textarea required maxLength={2000} rows={5} value={draft.descriptionSv} onChange={(e) => field("descriptionSv", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold sm:col-span-1">{t("English description")}<textarea required maxLength={2000} rows={5} value={draft.descriptionEn} onChange={(e) => field("descriptionEn", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold">{t("Size")}<select value={draft.size} onChange={(e) => field("size", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 bg-white/5 px-4 py-3 font-normal"><option value="small">{t("Small")}</option><option value="medium">{t("Medium")}</option><option value="large">{t("Large")}</option></select></label>
          <label className="font-bold">{t("Price (kr)")}<input required type="number" min="0" max="1000000" step="0.01" value={draft.price} onChange={(e) => field("price", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold">{t("Stock amount")}<input required type="number" min="0" max="1000000" step="1" value={draft.stock} onChange={(e) => field("stock", e.target.value)} className="mt-2 w-full rounded-xl border border-pink-400/30 px-4 py-3 font-normal" /></label>
          <label className="font-bold">{t(editing ? "Replace image (optional)" : "Product image")}<input required={!editing} accept="image/jpeg,image/png,image/webp,image/gif" type="file" onChange={(e) => setImage(e.target.files?.[0] ?? null)} className="mt-2 block w-full rounded-xl border border-pink-400/30 px-3 py-3 text-sm font-normal" /><span className="mt-1 block text-xs font-normal text-slate-400">JPEG, PNG, WebP or GIF · max 10 MiB</span></label>
        </div>
        <div className="mt-6 flex flex-wrap gap-3"><button disabled={working} className="rounded-xl bg-pink-700 px-5 py-3 font-bold text-white hover:bg-pink-800 disabled:opacity-50">{t(working ? "Saving…" : editing ? "Save changes" : "Create product")}</button>{editing && <button type="button" onClick={reset} className="rounded-xl border border-pink-400/30 px-5 py-3 font-bold text-pink-300">{t("Cancel")}</button>}</div>
        {message && <p className="mt-5 rounded-xl bg-pink-400/10 p-4 text-sm text-pink-300">{t(message)}</p>}
      </form>
      <section><h2 className="text-2xl font-black text-white">{t("Products")}</h2>{loading ? <p className="mt-4">{t("Loading products…")}</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2">{products.map((product) => <article key={product.id} className="flex gap-4 rounded-2xl border border-pink-400/30 bg-white/5 p-4 shadow-sm"><Image unoptimized width={96} height={96} src={`/api/cosycrafts/images/${product.id}?v=${product.updated_at}`} alt="" className="h-24 w-24 rounded-xl object-cover" /><div className="min-w-0 flex-1"><h3 className="truncate font-black">{product.name_sv}</h3><p className="text-sm text-slate-300">{t(product.size[0].toUpperCase() + product.size.slice(1))} · {product.price_ore / 100} kr · {t(`${product.stock} in stock`)}</p><div className="mt-3 flex gap-2"><button type="button" onClick={() => beginEdit(product)} className="rounded-lg bg-pink-400/10 px-3 py-2 text-sm font-bold text-pink-300">{t("Edit")}</button><button disabled={working} type="button" onClick={() => void remove(product)} className="rounded-lg border border-red-400/30 px-3 py-2 text-sm font-bold text-red-300">{t("Delete")}</button></div></div></article>)}</div>}{!loading && products.length === 0 && <p className="mt-4 text-slate-300">{t("No products are available yet.")}</p>}</section>
    </div>
  );
}
