"use client";

import { useActionState, useState, useTransition } from "react";
import type { Coach, Player, PlayerRole } from "@/lib/types";
import {
  addPlayerAction,
  removeCoachAction,
  removePlayerAction,
  updatePlayerAction,
  type ActionResult,
} from "@/app/actions";
import { ROLE_LABELS } from "@/lib/labels";

export function RosterEditor({ players }: { players: Player[] }) {
  const sorted = [...players].sort(
    (a, b) => (a.role === b.role ? 0 : a.role === "goalie" ? -1 : 1) || a.lastName.localeCompare(b.lastName, "de"),
  );
  return (
    <div className="space-y-4">
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-600">Noch keine Spieler. Teile den Einladungslink oder erfasse Spieler unten von Hand.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sorted.map((p) => (
            <PlayerRow key={p.id} player={p} />
          ))}
        </ul>
      )}
      <AddPlayer />
    </div>
  );
}

function PlayerRow({ player }: { player: Player }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({
    firstName: player.firstName,
    lastName: player.lastName,
    role: player.role,
    jersey: player.jerseyNumber?.toString() ?? "",
  });

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-2 py-2.5">
        <span className="flex min-w-0 items-baseline gap-2 text-sm">
          {player.jerseyNumber !== null && <span className="w-8 shrink-0 tabular-nums text-slate-400">#{player.jerseyNumber}</span>}
          <span className="min-w-0">
            <span className="block truncate font-medium text-slate-800">{player.firstName} {player.lastName}</span>
            <span className="block text-xs text-slate-500">{ROLE_LABELS[player.role]}</span>
          </span>
        </span>
        <button type="button" className="btn-ghost min-h-9 shrink-0 px-3 text-xs" onClick={() => setEditing(true)}>Bearbeiten</button>
      </li>
    );
  }
  return (
    <li className="space-y-3 rounded-xl bg-slate-50 p-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input aria-label="Vorname" className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
        <input aria-label="Nachname" className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
        <select aria-label="Rolle" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as PlayerRole })}>
          <option value="skater">Feldspieler</option>
          <option value="goalie">Goalie</option>
        </select>
        <input aria-label="Rückennummer" placeholder="Nr." inputMode="numeric" className="input" value={form.jersey} onChange={(e) => setForm({ ...form, jersey: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await updatePlayerAction(player.id, {
                firstName: form.firstName,
                lastName: form.lastName,
                role: form.role,
                jerseyNumber: form.jersey ? Number(form.jersey) : null,
              });
              if (r.ok) setEditing(false);
              else setError(r.error);
            })
          }
        >
          Speichern
        </button>
        <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Abbrechen</button>
        <button
          type="button"
          className="btn ml-auto text-rose-700 hover:bg-rose-50"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`${player.firstName} ${player.lastName} aus dem Kader entfernen? Vergangene Anmeldungen bleiben für die Statistik erhalten.`)) return;
            start(async () => {
              const r = await removePlayerAction(player.id);
              if (!r.ok) setError(r.error);
            });
          }}
        >
          Entfernen
        </button>
      </div>
    </li>
  );
}

function AddPlayer() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(async (prev, fd) => {
    const r = await addPlayerAction(prev, fd);
    if (r.ok) setOpen(false);
    return r;
  }, null);
  if (!open) {
    return <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>+ Spieler von Hand erfassen</button>;
  }
  return (
    <form action={action} className="space-y-3 rounded-xl border border-slate-200 p-3">
      <p className="text-sm text-slate-600">Für Spieler ohne Handy oder Konto. Der Trainer meldet sie dann selbst an oder ab.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input name="firstName" aria-label="Vorname" placeholder="Vorname" required className="input" />
        <input name="lastName" aria-label="Nachname" placeholder="Nachname" className="input" />
        <select name="role" aria-label="Rolle" className="input" defaultValue="skater">
          <option value="skater">Feldspieler</option>
          <option value="goalie">Goalie</option>
        </select>
        <input name="jerseyNumber" aria-label="Rückennummer" placeholder="Nr." inputMode="numeric" className="input" />
      </div>
      {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>Hinzufügen</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Abbrechen</button>
      </div>
    </form>
  );
}

export function CoachList({ coaches, canRemove, selfId }: { coaches: Coach[]; canRemove: boolean; selfId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-slate-100">
        {coaches.map((c) => (
          <li key={c.userId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
            <span>
              <span className="font-medium text-slate-800">{c.name}</span>
              {c.isOwner && <span className="ml-2 text-slate-500">Haupttrainer</span>}
              {c.userId === selfId && <span className="ml-2 text-slate-500">(du)</span>}
            </span>
            {canRemove && !c.isOwner && c.userId !== selfId && (
              <button
                type="button"
                disabled={pending}
                className="btn min-h-9 px-3 text-xs text-rose-700 hover:bg-rose-50"
                onClick={() => {
                  if (!window.confirm(`${c.name} als Trainer entfernen?`)) return;
                  start(async () => {
                    const r = await removeCoachAction(c.userId);
                    if (!r.ok) setError(r.error);
                  });
                }}
              >
                Entfernen
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
