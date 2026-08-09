import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { mustChangePassword } from "@/lib/current-user";
import RequiredPasswordChangeForm from "@/app/components/RequiredPasswordChangeForm";

export default async function ChangePasswordPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/my-space/login");
  }

  if (!mustChangePassword(session.user.id)) {
    redirect("/my-space");
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-green-50 to-lime-100 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="text-3xl font-bold tracking-tight text-slate-950"
        >
          Klintskär<span className="text-emerald-600">.</span>
        </Link>

        <div className="mt-10">
          <RequiredPasswordChangeForm />
        </div>
      </div>
    </main>
  );
}
