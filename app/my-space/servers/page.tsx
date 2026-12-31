import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import ServerManager from "@/app/components/servers/ServerManager";
import { auth } from "@/lib/auth";
import { mustChangePassword, mustSetUpTwoFactor } from "@/lib/current-user";

export const metadata: Metadata = { title: "Serverhanterare – Klintskär" };

export default async function ServersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/my-space/login");
  if (mustChangePassword(session.user.id)) redirect("/my-space/change-password");
  if (mustSetUpTwoFactor(session.user)) redirect("/my-space/security");

  const admin = session.user.role === "admin";

  return <ServerManager admin={admin} />;
}
