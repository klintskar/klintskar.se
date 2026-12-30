import type { Metadata } from "next";
import PageShell from "../components/PageShell";
import ServerStatusPanel from "../components/ServerStatusPanel";
import { getServerStatus } from "../lib/server-status";

export const metadata: Metadata = { title: "Server status – Klintskär" };
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  return (
    <PageShell active="server-status">
      <ServerStatusPanel initial={await getServerStatus()} />
    </PageShell>
  );
}
