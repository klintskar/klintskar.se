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
    <main className="flex-1 relative isolate overflow-hidden bg-[#050b14] px-5 py-10 text-white"><div className="site-aurora" aria-hidden />
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="text-3xl font-bold tracking-tight text-white"
        >
          Klintskär<span className="text-emerald-300">.</span>
        </Link>

        <div className="mt-10">
          <RequiredPasswordChangeForm />
        </div>
      </div>
    </main>
  );
}
