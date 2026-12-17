import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { dataSource } from "@/lib/data";

export const metadata = { title: "Anmelden – Eistraining" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Anmelden</h1>
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  if (dataSource() === "mock") {
    return (
      <div className="card space-y-3 p-5 text-sm text-slate-600">
        <p>Im Demo-Modus ist keine Anmeldung nötig. Wähle oben rechts eine Rolle, zum Beispiel „Neue Person“, um das Onboarding auszuprobieren.</p>
        <Link href="/start" className="btn-primary">Loslegen</Link>
      </div>
    );
  }
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/start";
  return <LoginForm next={next} linkError={sp.fehler === "link"} />;
}
