import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRepository, isSandbox } from "@/lib/data";
import { requestSiteUrl } from "@/lib/site-url";
import { teamPlan } from "@/lib/entitlements";
import { PLANS, hasFeature } from "@/lib/plans";
import { summarizeAttendance } from "@/lib/attendance";
import { formatDateShort, isRegistrationOpen } from "@/lib/time";
import { NotSignedIn } from "@/components/not-signed-in";
import { PlanEditor } from "@/components/plan-editor";
import { aiAvailable } from "@/lib/ai";

export const metadata = { title: "Trainingsplan – Eistraining" };

export default function PlanPage({ params }: PageProps<"/trainer/trainings/[id]/plan">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Plan wird geladen …</p>}>
      <Plan params={params} />
    </Suspense>
  );
}

async function Plan({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return <NotSignedIn need="coach" />;
  const training = await repo.getTraining(id);
  if (!training || training.teamId !== viewer.teamId) notFound();

  const team = await repo.getTeam(viewer.teamId);
  const tz = team?.timezone ?? "Europe/Zurich";
  const [players, attendance, exercises, savedPlan, templates] = await Promise.all([
    repo.listPlayers(viewer.teamId),
    repo.listAttendance([training.id]),
    repo.listExercises(),
    repo.getPlan(training.id),
    repo.listTemplates(viewer.teamId),
  ]);
  const s = summarizeAttendance(training, players, attendance);
  const tier = await teamPlan(repo, viewer.teamId);

  return (
    <div className="space-y-4">
      <Link href={`/trainer/trainings/${training.id}`} className="no-print text-sm font-medium text-ice-700 hover:underline">
        ← Zurück zum Training
      </Link>
      <h1 className="no-print text-2xl font-bold tracking-tight">Trainingsplan</h1>
      <PlanEditor
        key={savedPlan?.updatedAt ?? "neu"}
        training={training}
        dateLabel={formatDateShort(training.date, tz)}
        counts={{ skaters: s.skatersYes.length, goalies: s.goaliesYes.length }}
        registrationOpen={isRegistrationOpen(training, new Date(), tz)}
        exercises={exercises}
        savedPlan={savedPlan}
        aiEnabled={aiAvailable() && !isSandbox(repo)}
        shareUrl={savedPlan?.shareToken ? `${await requestSiteUrl()}/plan/${savedPlan.shareToken}` : null}
        templates={templates}
        proFeatures={{ aiSuggestion: hasFeature(tier, "aiSuggestion"), templateLimit: PLANS[tier].maxTemplates }}
      />
    </div>
  );
}
