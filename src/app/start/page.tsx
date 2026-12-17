import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { CodeEntry, CreateTeamForm } from "@/components/onboarding-forms";

export const metadata = { title: "Loslegen – Eistraining" };

export default function StartPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Laden …</p>}>
      <Start />
    </Suspense>
  );
}

async function Start() {
  await connection();
  const repo = await getRepository();
  const user = await repo.getCurrentUser();
  if (!user) redirect("/login?next=/start");
  const viewer = await repo.getViewer();
  if (viewer) redirect(viewer.kind === "coach" ? "/trainer" : "/trainings");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Willkommen{user.name ? `, ${user.name.split(" ")[0]}` : ""}!</h1>
        <p className="mt-1 text-slate-600">Bist du Trainer und willst ein Team anlegen, oder hast du einen Teamcode bekommen?</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Ich bin Trainer</h2>
            <p className="text-sm text-slate-600">Team erstellen, Trainings planen, Spieler einladen.</p>
          </div>
          <CreateTeamForm defaultName={user.name ?? ""} />
        </section>
        <section className="card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Ich spiele mit</h2>
            <p className="text-sm text-slate-600">Gib den Code ein, den du vom Trainer bekommen hast, oder öffne direkt seinen Einladungslink.</p>
          </div>
          <CodeEntry />
        </section>
      </div>
      {repo.source === "mock" && (
        <p className="text-sm text-slate-600">
          Demo: Der Code des Beispielteams ist <span className="font-mono font-semibold">EHC4DM</span>. <Link href="/beitreten/EHC4DM" className="underline">Direkt beitreten</Link>
        </p>
      )}
    </div>
  );
}
