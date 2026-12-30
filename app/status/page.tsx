import type { Metadata } from "next";
import SiteHeader from "../components/SiteHeader";
import ServerStatusPanel from "../components/ServerStatusPanel";
import { getServerStatus } from "../lib/server-status";

export const metadata: Metadata = { title: "Server status – Klintskär" };
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#050b14] text-white">
      <div className="status-aurora" aria-hidden />
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="server-status" dark />
        <ServerStatusPanel initial={await getServerStatus()} />
        <footer className="border-t border-white/15 py-8 text-sm text-slate-400">
          © {new Date().getFullYear()} Klintskär
        </footer>
      </div>
    </main>
  );
}
