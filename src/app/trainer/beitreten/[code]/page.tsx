import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { JoinAsCoachForm } from "@/components/onboarding-forms";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Als Trainer beitreten – Eistraining" };

export default function CoachJoinPage({ params }: PageProps<"/trainer/beitreten/[code]">) {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Als Trainer beitreten</h1>
      <Suspense fallback={<p className="text-slate-600">Laden …</p>}>
        <CoachJoin params={params} />
      </Suspense>
    </div>
  );
}

async function CoachJoin({ params }: { params: Promise<{ code: string }> }) {
  await connection();
  const { code } = await params;
  const repo = await getRepository();
  const user = await repo.getCurrentUser();
  if (!user) {
    return (
      <>
        <p className="text-slate-600">Du wurdest als Trainer eingeladen. Melde dich zuerst mit deiner E-Mail an.</p>
        <LoginForm next={`/trainer/beitreten/${code}`} />
      </>
    );
  }
  return (
    <div className="card space-y-3 p-5">
      <p className="text-sm text-slate-600">Mit diesem Link bekommst du dieselben Rechte wie der Haupttrainer: Trainings, Kader und Pläne verwalten.</p>
      <JoinAsCoachForm code={decodeURIComponent(code)} defaultName={user.name ?? ""} />
    </div>
  );
}
