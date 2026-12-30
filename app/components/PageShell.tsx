import type { ReactNode } from "react";
import SiteHeader, { type SiteSection } from "./SiteHeader";

/** The dark page with moving light that every page of the site uses. */
export default function PageShell({
  active,
  footer,
  children,
}: {
  active?: SiteSection;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative isolate flex-1 overflow-hidden bg-[#050b14] text-white">
      <div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
        <SiteHeader active={active} />
        {children}
        <footer className="border-t border-white/15 py-8 text-sm leading-6 text-slate-400">
          {footer}
          <p>© {new Date().getFullYear()} Klintskär</p>
        </footer>
      </div>
    </main>
  );
}
