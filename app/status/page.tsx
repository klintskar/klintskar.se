import SiteHeader from "../components/SiteHeader";
import ServerStatusPanel from "../components/ServerStatusPanel";

export default function StatusPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-100 text-slate-900">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active="server-status" />

        <div className="py-16 sm:py-24">
          <ServerStatusPanel />
        </div>

        <footer className="border-t border-sky-200 py-8 text-sm text-slate-500">
          © {new Date().getFullYear()} Klintskär
        </footer>
      </div>
    </main>
  );
}