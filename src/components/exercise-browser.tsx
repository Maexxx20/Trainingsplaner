"use client";

import { useMemo, useState } from "react";
import type { Exercise, ExerciseCategory, Focus } from "@/lib/types";
import { CATEGORY_LABELS, CATEGORY_OPTIONS, FOCUS_LABELS, FOCUS_OPTIONS } from "@/lib/labels";
import { ExerciseCard } from "./exercise-card";

type FocusFilter = Exclude<Focus, "mixed"> | "all";

export function ExerciseBrowser({ exercises, canManage = false }: { exercises: Exercise[]; canManage?: boolean }) {
  const [focus, setFocus] = useState<FocusFilter>("all");
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [ownOnly, setOwnOnly] = useState(false);
  const hasOwn = exercises.some((e) => e.teamId);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter(
      (e) =>
        (focus === "all" || e.focus.includes(focus)) &&
        (category === "all" || e.category === category) &&
        (!ownOnly || !hasOwn || !!e.teamId) &&
        (!q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)),
    );
  }, [exercises, focus, category, query, ownOnly, hasOwn]);

  const focusTags = FOCUS_OPTIONS.filter((f): f is Exclude<Focus, "mixed"> => f !== "mixed");

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-4">
        <div>
          <span className="label">Fokus</span>
          <div className="flex flex-wrap gap-2">
            <FilterButton active={focus === "all"} onClick={() => setFocus("all")}>
              Alle
            </FilterButton>
            {focusTags.map((f) => (
              <FilterButton key={f} active={focus === f} onClick={() => setFocus(f)}>
                {FOCUS_LABELS[f]}
              </FilterButton>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Kategorie</span>
          <div className="flex flex-wrap gap-2">
            <FilterButton active={category === "all"} onClick={() => setCategory("all")}>
              Alle
            </FilterButton>
            {CATEGORY_OPTIONS.map((c) => (
              <FilterButton key={c} active={category === c} onClick={() => setCategory(c)}>
                {CATEGORY_LABELS[c]}
              </FilterButton>
            ))}
            {hasOwn && (
              <FilterButton active={ownOnly} onClick={() => setOwnOnly((v) => !v)}>
                Nur eigene
              </FilterButton>
            )}
          </div>
        </div>
        <div>
          <label htmlFor="q" className="label">
            Suche
          </label>
          <input
            id="q"
            className="input"
            placeholder="z. B. Breakout, Slot, Kanten …"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <p className="text-sm text-slate-600" aria-live="polite">
        {filtered.length} von {exercises.length} Übungen
      </p>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-slate-600">
          <p className="font-medium">Keine Übung passt zu diesen Filtern.</p>
          <button
            className="btn-secondary mt-4"
            onClick={() => {
              setFocus("all");
              setCategory("all");
              setQuery("");
              setOwnOnly(false);
            }}
          >
            Filter zurücksetzen
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((e) => (
            <ExerciseCard key={e.id} exercise={e} canDelete={canManage && !!e.teamId} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-10 rounded-full border px-3.5 text-sm font-medium transition-colors ${
        active ? "border-ice-600 bg-ice-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}
