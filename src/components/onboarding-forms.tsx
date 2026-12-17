"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createTeamAction,
  joinAsCoachAction,
  joinTeamAction,
  type ActionResult,
} from "@/app/actions";

function ErrorText({ state }: { state: ActionResult | null }) {
  return state && !state.ok ? <p role="alert" className="text-sm text-rose-700">{state.error}</p> : null;
}

export function CreateTeamForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createTeamAction, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="teamName">Teamname</label>
        <input id="teamName" name="teamName" required placeholder="z. B. Senioren 1" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="clubName">Club (optional)</label>
        <input id="clubName" name="clubName" placeholder="z. B. EHC Seeland" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="coachName">Dein Name</label>
        <input id="coachName" name="coachName" defaultValue={defaultName} placeholder="Vorname Nachname" className="input" />
      </div>
      <ErrorText state={state} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Team wird erstellt …" : "Team erstellen"}</button>
    </form>
  );
}

export function CodeEntry() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const c = code.replace(/[\s-]/g, "").toUpperCase();
        if (c) router.push(`/beitreten/${c}`);
      }}
    >
      <div>
        <label className="label" htmlFor="code">Teamcode</label>
        <input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="6 Zeichen, z. B. EHC4DM"
          autoCapitalize="characters"
          autoComplete="off"
          className="input font-mono uppercase tracking-widest placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
        />
      </div>
      <button className="btn-secondary w-full" disabled={!code.trim()}>Weiter</button>
    </form>
  );
}

export function JoinTeamForm({ code, defaultFirstName = "", defaultLastName = "" }: { code: string; defaultFirstName?: string; defaultLastName?: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(joinTeamAction, null);
  const [role, setRole] = useState<"skater" | "goalie">("skater");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="role" value={role} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="firstName">Vorname</label>
          <input id="firstName" name="firstName" required defaultValue={defaultFirstName} autoComplete="given-name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="lastName">Nachname</label>
          <input id="lastName" name="lastName" defaultValue={defaultLastName} autoComplete="family-name" className="input" />
        </div>
      </div>
      <fieldset>
        <legend className="label">Ich spiele als</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["skater", "goalie"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={role === r}
              onClick={() => setRole(r)}
              className={`min-h-12 rounded-xl border text-sm font-semibold ${
                role === r ? "border-ice-600 bg-ice-600 text-white" : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {r === "skater" ? "Feldspieler" : "Goalie"}
            </button>
          ))}
        </div>
      </fieldset>
      <ErrorText state={state} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Beitreten …" : "Team beitreten"}</button>
    </form>
  );
}

export function JoinAsCoachForm({ code, defaultName }: { code: string; defaultName: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(joinAsCoachAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="code" value={code} />
      <div>
        <label className="label" htmlFor="displayName">Dein Name</label>
        <input id="displayName" name="displayName" required defaultValue={defaultName} className="input" />
      </div>
      <ErrorText state={state} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Beitreten …" : "Als Trainer beitreten"}</button>
    </form>
  );
}
