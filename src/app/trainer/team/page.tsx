import { requestSiteUrl } from "@/lib/site-url";
import { Suspense } from "react";
import Link from "next/link";
import { teamPlan } from "@/lib/entitlements";
import { PLANS } from "@/lib/plans";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { NotSignedIn } from "@/components/not-signed-in";
import { CopyField } from "@/components/copy-field";
import { CoachList, RosterEditor } from "@/components/roster-editor";
import { CsvImport } from "@/components/csv-import";
import { CalendarSubscribe } from "@/components/calendar-subscribe";

export const metadata = { title: "Team – Eistraining" };

export default function TeamPage({ searchParams }: PageProps<"/trainer/team">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Team wird geladen …</p>}>
      <Team searchParams={searchParams} />
    </Suspense>
  );
}

async function Team({ searchParams }: { searchParams: PageProps<"/trainer/team">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return <NotSignedIn need="coach" />;
  const [team, players, coaches, coachCode] = await Promise.all([
    repo.getTeam(viewer.teamId),
    repo.listPlayers(viewer.teamId),
    repo.listCoaches(viewer.teamId),
    repo.getCoachInviteCode(viewer.teamId),
  ]);
  if (!team) return <NotSignedIn need="coach" />;
  const origin = await requestSiteUrl();
  const tier = await teamPlan(repo, viewer.teamId);
  const skaters = players.filter((p) => p.role === "skater").length;

  return (
    <div className="space-y-6">
      {sp.neu === "1" && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Team erstellt. Teile jetzt den Einladungslink mit deinen Spielern und erfasse das erste Training.
        </div>
      )}
      <div>
        <p className="text-sm font-medium text-ice-700">{team.clubName || "Team"}</p>
        <h1 className="text-2xl font-bold tracking-tight">{team.name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Stufe: <strong>{PLANS[tier].label}</strong> · <Link href="/preise" className="underline">Gratis und Pro vergleichen</Link>
        </p>
        <p className="mt-1 text-slate-600">
          {skaters} Feldspieler, {players.length - skaters} {players.length - skaters === 1 ? "Goalie" : "Goalies"} im Kader
        </p>
      </div>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Spieler einladen</h2>
          <p className="text-sm text-slate-600">Link in den Team-Chat stellen. Spieler geben nur Name und Position an.</p>
        </div>
        <CopyField label="Einladungslink" value={`${origin}/beitreten/${team.inviteCode}`} />
        <CopyField label="Oder Teamcode" value={team.inviteCode} mono />
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Kader</h2>
        <RosterEditor players={players} />
        <details className="rounded-xl border border-slate-200 p-3" open={players.length === 0}>
          <summary className="cursor-pointer font-medium">Spielerliste importieren (CSV)</summary>
          <div className="mt-3">
            <CsvImport existing={players.map((p) => ({ firstName: p.firstName, lastName: p.lastName }))} />
          </div>
        </details>
      </section>

      <section className="card space-y-3 p-5">
        <div>
          <h2 className="font-semibold">Trainings im Handykalender</h2>
          <p className="text-sm text-slate-600">Ein Abo für alle Trainings des Teams. Spieler finden den Link auch auf ihrer Trainingsseite.</p>
        </div>
        <CalendarSubscribe url={`${origin}/kalender/${team.calendarToken}.ics`} canRotate />
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Trainer</h2>
          <p className="text-sm text-slate-600">Ein zweiter Trainer hat dieselben Rechte. Den Trainer-Link nur an Trainer weitergeben.</p>
        </div>
        <CoachList coaches={coaches} canRemove={viewer.isOwner} selfId={viewer.userId} />
        {coachCode && <CopyField label="Trainer-Einladungslink" value={`${origin}/trainer/beitreten/${coachCode}`} />}
      </section>
    </div>
  );
}
