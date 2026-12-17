import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { RATE_LIMITS, hit, rateLimitMessage } from "@/lib/rate-limit";
import { clientIp } from "@/lib/client-ip";
import { JoinTeamForm } from "@/components/onboarding-forms";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Team beitreten – Eistraining" };

export default function JoinPage({ params }: PageProps<"/beitreten/[code]">) {
  return (
    <div className="mx-auto max-w-md">
      <Suspense fallback={<p className="text-slate-600">Laden …</p>}>
        <Join params={params} />
      </Suspense>
    </div>
  );
}

async function Join({ params }: { params: Promise<{ code: string }> }) {
  await connection();
  const { code } = await params;
  const repo = await getRepository();
  // Schutz vor Durchprobieren von Teamcodes
  const limit = hit("teamCode", await clientIp(), RATE_LIMITS.teamCode);
  if (!limit.ok) {
    return (
      <div className="card space-y-3 p-6 text-center" role="alert">
        <h1 className="text-xl font-bold">Kurze Pause</h1>
        <p className="text-sm text-slate-600">{rateLimitMessage(limit)}</p>
      </div>
    );
  }
  const team = code.length <= 40 ? await repo.previewTeam(decodeURIComponent(code)) : null;
  if (!team) {
    return (
      <div className="card space-y-3 p-6 text-center">
        <h1 className="text-xl font-bold">Code nicht gefunden</h1>
        <p className="text-sm text-slate-600">Prüfe den Code oder frag deinen Trainer nach einem neuen Link.</p>
        <Link href="/start" className="btn-secondary">Code nochmals eingeben</Link>
      </div>
    );
  }
  const user = await repo.getCurrentUser();
  const viewer = user ? await repo.getViewer() : null;
  const heading = (
    <div className="space-y-1">
      <p className="text-sm font-medium text-ice-700">Einladung</p>
      <h1 className="text-2xl font-bold tracking-tight">{team.name}</h1>
      {team.clubName && <p className="text-slate-600">{team.clubName}</p>}
    </div>
  );

  if (!user) {
    return (
      <div className="space-y-4">
        {heading}
        <p className="text-slate-600">Melde dich mit deiner E-Mail an. Danach brauchst du nur noch Name und Position.</p>
        <LoginForm next={`/beitreten/${code}`} />
      </div>
    );
  }
  if (viewer?.teamId === team.id) {
    return (
      <div className="space-y-4">
        {heading}
        <div className="card space-y-3 p-5">
          <p>Du bist schon in diesem Team.</p>
          <Link href={viewer.kind === "coach" ? "/trainer" : "/trainings"} className="btn-primary">Zu den Trainings</Link>
        </div>
      </div>
    );
  }
  if (viewer?.kind === "coach") {
    return (
      <div className="space-y-4">
        {heading}
        <p className="card p-5 text-sm text-slate-600">
          Du bist bereits Trainer eines anderen Teams. Spieler-Einladungen sind für Spieler gedacht.
          {repo.source === "mock" && " Wähle oben rechts „Neue Person“, um den Beitritt auszuprobieren."}
        </p>
      </div>
    );
  }
  const [first, ...rest] = (user.name ?? "").split(" ");
  return (
    <div className="space-y-4">
      {heading}
      <div className="card p-5">
        <JoinTeamForm code={code} defaultFirstName={first ?? ""} defaultLastName={rest.join(" ")} />
      </div>
    </div>
  );
}
