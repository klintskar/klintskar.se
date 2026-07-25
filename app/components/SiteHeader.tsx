import Link from "next/link";

type SiteHeaderProps = {
  active?: "home" | "my-space" | "server-status" | "information";
};

const navigation = [
  { label: "Home", href: "/", key: "home" },
  { label: "My space", href: "/my-space", key: "my-space" },
  { label: "Server status", href: "/status", key: "server-status" },
  { label: "Information", href: "/information", key: "information" },
];

export default function SiteHeader({ active }: SiteHeaderProps) {
  return (
    <header className="flex flex-col gap-5 border-b border-sky-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href="/"
        className="text-3xl font-bold tracking-tight text-slate-950"
      >
        Klintskär<span className="text-sky-600">.</span>
      </Link>

      <nav className="flex flex-wrap gap-2" aria-label="Main navigation">
        {navigation.map((item) => {
          const isActive = item.key === active;

          return (
            <Link
              key={item.key}
              href={item.href}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-700 hover:bg-white hover:text-sky-700 hover:shadow-sm"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}