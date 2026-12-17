"use client";

import { SharePlan } from "./share-plan";
import { ProBadge, ProHint } from "./pro-hint";
import type { Feature } from "@/lib/plans";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { storeOfflinePlan } from "@/lib/offline-plan";
import type { Exercise, Focus, PlanTemplate, SavedPlan, Training } from "@/lib/types";
import { applyTemplate } from "@/lib/templates";
import {
  adjustDuration,
  getGenerator,
  moveItem,
  randomSeed,
  replaceItem,
  replacementOptions,
  validatePlan,
  withStartMinutes,
  type PlanItem,
} from "@/lib/generator";
import { CATEGORY_LABELS, FOCUS_LABELS, FOCUS_OPTIONS, AREA_LABELS } from "@/lib/labels";
import { createTemplateAction, deleteTemplateAction, savePlanAction } from "@/app/actions";
import { IntensityDots } from "./intensity-dots";

interface Props {
  training: Training;
  dateLabel: string;
  counts: { skaters: number; goalies: number };
  registrationOpen: boolean;
  exercises: Exercise[];
  savedPlan: SavedPlan | null;
  /** Bereits geteilter Link zum Plan */
  shareUrl?: string | null;
  /** Was die Abo-Stufe des Teams erlaubt (Phase 5) */
  proFeatures?: { aiSuggestion: boolean; templateLimit: number | null };
  /** Ist die KI-Variante eingerichtet (ANTHROPIC_API_KEY auf dem Server gesetzt)? */
  aiEnabled?: boolean;
  /** Vorlagen des Teams (Extra 2) */
  templates?: PlanTemplate[];
}

interface EditorPlan {
  items: PlanItem[];
  seed: number | null;
  warnings: string[];
  generator: string;
  summary?: string;
}

function restore(saved: SavedPlan | null, exercises: Exercise[]): EditorPlan | null {
  if (!saved) return null;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const items = saved.items
    .map((i) => ({ exercise: byId.get(i.exerciseId), durationMinutes: i.durationMinutes }))
    .filter((i): i is { exercise: Exercise; durationMinutes: number } => !!i.exercise);
  const missing = saved.items.length - items.length;
  return {
    items: withStartMinutes(items),
    seed: saved.seed,
    generator: saved.generator,
    warnings: missing ? [`${missing} gespeicherte Übung(en) gibt es nicht mehr.`] : [],
  };
}

function clock(start: string, plusMinutes: number): string {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + plusMinutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function PlanEditor({ training, dateLabel, counts, registrationOpen, exercises, savedPlan, aiEnabled = false, templates: initialTemplates = [], shareUrl = null, proFeatures = { aiSuggestion: true, templateLimit: null } }: Props) {
  const [fieldPlayers, setFieldPlayers] = useState(savedPlan?.fieldPlayers ?? counts.skaters);
  const [goalies, setGoalies] = useState(savedPlan?.goalies ?? counts.goalies);
  const [iceTime, setIceTime] = useState(savedPlan?.iceTimeMinutes ?? training.iceTimeMinutes);
  const [focus, setFocus] = useState<Focus>(savedPlan?.focus ?? training.focus);
  const [plan, setPlan] = useState<EditorPlan | null>(() => restore(savedPlan, exercises));
  const [error, setError] = useState<string | null>(null);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "dirty">(savedPlan ? "saved" : "idle");
  const [proHint, setProHint] = useState<Feature | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [benchView, setBenchView] = useState(false);
  const [saving, startSaving] = useTransition();
  const [note, setNote] = useState("");
  const [thinking, setThinking] = useState(false);
  const [templates, setTemplates] = useState<PlanTemplate[]>(initialTemplates);
  const [templateId, setTemplateId] = useState(initialTemplates[0]?.id ?? "");
  const [templateName, setTemplateName] = useState<string | null>(null);
  const [templateMsg, setTemplateMsg] = useState<string | null>(null);
  const [templatePending, startTemplate] = useTransition();

  const markDirty = () => setSaveState((s) => (s === "saved" ? "dirty" : s));
  const changeFieldPlayers = (v: number) => (setFieldPlayers(v), markDirty());
  const changeGoalies = (v: number) => (setGoalies(v), markDirty());
  const changeIceTime = (v: number) => (setIceTime(v), markDirty());

  const countsChanged = fieldPlayers !== counts.skaters || goalies !== counts.goalies;

  const issues = useMemo(
    () => (plan ? validatePlan(plan.items, { iceTimeMinutes: iceTime, fieldPlayers, goalies }) : []),
    [plan, iceTime, fieldPlayers, goalies],
  );

  const update = (items: PlanItem[], extra?: Partial<EditorPlan>) => {
    setPlan((p) => (p ? { ...p, ...extra, items } : { items, seed: null, warnings: [], generator: "manual", ...extra }));
    setSaveState("dirty");
    setNotice(null);
  };

  const generate = async () => {
    setError(null);
    setSwapIndex(null);
    setNotice(null);
    const result = await getGenerator().generate({
      fieldPlayers,
      goalies,
      iceTimeMinutes: iceTime,
      focus,
      exercises,
      seed: randomSeed(),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPlan({ items: result.plan.items, seed: result.plan.seed, warnings: result.plan.warnings, generator: getGenerator().id });
    setSaveState("dirty");
  };

  /** KI-Vorschlag über die serverseitige Route. Fällt dort bei Problemen auf den Regel-Generator zurück. */
  const suggest = async () => {
    setError(null);
    setSwapIndex(null);
    setNotice(null);
    setThinking(true);
    try {
      const res = await fetch("/api/plan-vorschlag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trainingId: training.id, fieldPlayers, goalies, iceTimeMinutes: iceTime, focus, note }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        items?: { exerciseId: string; durationMinutes: number }[];
        seed?: number;
        warnings?: string[];
        generator?: string;
        summary?: string;
        proRequired?: string;
      };
      if (data.proRequired) {
        setProHint("aiSuggestion");
        return;
      }
      if (!data.ok || !data.items) {
        setError(data.error ?? "Der Vorschlag konnte nicht erstellt werden.");
        return;
      }
      const byId = new Map(exercises.map((e) => [e.id, e]));
      const items = data.items
        .map((i) => ({ exercise: byId.get(i.exerciseId), durationMinutes: i.durationMinutes }))
        .filter((i): i is { exercise: Exercise; durationMinutes: number } => !!i.exercise);
      setPlan({
        items: withStartMinutes(items),
        seed: data.seed ?? null,
        warnings: data.warnings ?? [],
        generator: data.generator ?? "rule-based",
        summary: data.summary,
      });
      setSaveState("dirty");
    } catch {
      setError("Keine Verbindung. Bitte nochmals versuchen oder den Plan regelbasiert erstellen.");
    } finally {
      setThinking(false);
    }
  };

  const loadTemplate = () => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setError(null);
    setSwapIndex(null);
    let r = applyTemplate(tpl, exercises, iceTime);
    let iceNote: string | null = null;
    if (r.unfitted) {
      // Passt nicht in die gewählte Eiszeit: Eiszeit der Vorlage übernehmen (bleibt änderbar).
      iceNote = `Die Übungen passen nicht in ${iceTime} Minuten. Eiszeit auf ${tpl.iceTimeMinutes} Minuten gesetzt wie in der Vorlage.`;
      r = applyTemplate(tpl, exercises, tpl.iceTimeMinutes);
      setIceTime(tpl.iceTimeMinutes);
    }
    if (r.items.length === 0) {
      setError("Die Übungen dieser Vorlage gibt es nicht mehr.");
      return;
    }
    const warnings: string[] = [];
    if (r.missing) warnings.push(`${r.missing} Übung(en) der Vorlage gibt es nicht mehr.`);
    if (r.adjusted) warnings.push(`Die Vorlage war für ${tpl.iceTimeMinutes} Minuten, die Dauern wurden angepasst.`);
    if (iceNote) warnings.push(iceNote);
    if (r.unfitted) warnings.push("Die Übungen der Vorlage passen nicht genau in die Eiszeit. Bitte Dauern anpassen.");
    setFocus(tpl.focus);
    setPlan({ items: r.items, seed: null, warnings, generator: "template" });
    setSaveState("dirty");
    setNotice(`Vorlage „${tpl.name}“ geladen.`);
  };

  const saveTemplate = () => {
    if (!plan || !templateName?.trim()) return;
    setTemplateMsg(null);
    startTemplate(async () => {
      const r = await createTemplateAction({
        name: templateName,
        focus,
        iceTimeMinutes: iceTime,
        items: plan.items.map((i) => ({ exerciseId: i.exercise.id, durationMinutes: i.durationMinutes })),
      });
      if (r.ok) {
        setTemplates((list) => [r.template, ...list]);
        setTemplateId(r.template.id);
        setTemplateName(null);
        setTemplateMsg(`Als Vorlage „${r.template.name}“ gespeichert.`);
      } else if (r.proRequired) {
        setTemplateName(null);
        setProHint(r.proRequired);
      } else setTemplateMsg(r.error);
    });
  };

  const removeTemplate = () => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl || !window.confirm(`Vorlage „${tpl.name}“ löschen?`)) return;
    startTemplate(async () => {
      const r = await deleteTemplateAction(tpl.id);
      if (r.ok) {
        const rest = templates.filter((t) => t.id !== tpl.id);
        setTemplates(rest);
        setTemplateId(rest[0]?.id ?? "");
      } else setTemplateMsg(r.error);
    });
  };

  const save = () => {
    if (!plan) return;
    setSaveError(null);
    startSaving(async () => {
      const r = await savePlanAction({
        trainingId: training.id,
        iceTimeMinutes: iceTime,
        focus,
        fieldPlayers,
        goalies,
        seed: plan.seed,
        generator: plan.generator,
        items: plan.items.map((i) => ({
          exerciseId: i.exercise.id,
          startMinute: i.startMinute,
          durationMinutes: i.durationMinutes,
        })),
      });
      if (r.ok) setSaveState("saved");
      else setSaveError(r.error);
    });
  };

  // Gespeicherten Plan auch im Browser ablegen, damit er an der Bande offline lesbar ist.
  useEffect(() => {
    if (saveState !== "saved" || !plan) return;
    storeOfflinePlan({
      version: 1,
      savedAt: new Date().toISOString(),
      trainingId: training.id,
      title: `Trainingsplan · ${dateLabel}`,
      subtitle: `${training.startTime} Uhr · ${iceTime} Min. · ${fieldPlayers} Feldspieler, ${goalies} ${
        goalies === 1 ? "Goalie" : "Goalies"
      } · Fokus ${FOCUS_LABELS[focus]}`,
      items: plan.items.map((i) => ({
        name: i.exercise.name,
        description: i.exercise.description,
        category: CATEGORY_LABELS[i.exercise.category],
        from: clock(training.startTime, i.startMinute),
        to: clock(training.startTime, i.startMinute + i.durationMinutes),
        minutes: i.durationMinutes,
        area: AREA_LABELS[i.exercise.area],
      })),
    });
  }, [saveState, plan, training.id, training.startTime, dateLabel, iceTime, fieldPlayers, goalies, focus]);

  const totalPlanned = plan?.items.reduce((s, i) => s + i.durationMinutes, 0) ?? 0;

  return (
    <div className="space-y-6">
      {/* Eingaben */}
      <section className={`no-print card space-y-4 p-4 sm:p-5 ${benchView ? "hidden" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Einstellungen</h2>
          <p className="text-sm text-slate-600">
            Angemeldet: {counts.skaters} Feldspieler, {counts.goalies} {counts.goalies === 1 ? "Goalie" : "Goalies"}
            {registrationOpen ? " (Anmeldungen laufen noch)" : " (definitiv)"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField label="Feldspieler" value={fieldPlayers} min={0} max={40} onChange={changeFieldPlayers} />
          <NumberField label="Goalies" value={goalies} min={0} max={4} onChange={changeGoalies} />
          <NumberField label="Eiszeit (Min.)" value={iceTime} min={15} max={180} step={5} onChange={changeIceTime} />
          <div>
            <label className="label" htmlFor="focus">Fokus</label>
            <select id="focus" className="input" value={focus} onChange={(e) => (setFocus(e.target.value as Focus), markDirty())}>
              {FOCUS_OPTIONS.map((f) => (
                <option key={f} value={f}>{FOCUS_LABELS[f]}</option>
              ))}
            </select>
          </div>
        </div>
        {countsChanged && (
          <p className="text-sm text-amber-700">
            Die Zahlen weichen von den Anmeldungen ab.{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => {
                changeFieldPlayers(counts.skaters);
                changeGoalies(counts.goalies);
              }}
            >
              Anmeldungen übernehmen
            </button>
          </p>
        )}
        {aiEnabled && proFeatures.aiSuggestion && (
          <div>
            <label className="label" htmlFor="ai-note">Notiz für den KI-Vorschlag (optional)</label>
            <textarea
              id="ai-note"
              className="input min-h-[4.5rem]"
              maxLength={300}
              placeholder="z. B. Wir haben am Wochenende einen Match, eher locker"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={generate} disabled={thinking}>
            {plan ? "↻ Neu generieren" : "Plan erstellen"}
          </button>
          {aiEnabled && (
            <button
              type="button"
              className="btn-secondary"
              onClick={proFeatures.aiSuggestion ? suggest : () => setProHint("aiSuggestion")}
              disabled={thinking}
              aria-busy={thinking}
            >
              {thinking ? "KI denkt nach …" : "✨ KI-Vorschlag"}
              {!proFeatures.aiSuggestion && <ProBadge />}
            </button>
          )}
        </div>
        {proHint === "aiSuggestion" && <ProHint feature="aiSuggestion" onClose={() => setProHint(null)} />}
        {templates.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <label className="label" htmlFor="template">Oder eine Vorlage verwenden</label>
            <div className="flex flex-wrap gap-2">
              <select
                id="template"
                className="input min-w-0 flex-1 basis-48"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.iceTimeMinutes} Min. · {FOCUS_LABELS[t.focus]}
                  </option>
                ))}
              </select>
              <button type="button" className="btn-secondary" onClick={loadTemplate} disabled={!templateId || thinking}>
                Laden
              </button>
              <button type="button" className="btn-ghost text-sm text-rose-700" onClick={removeTemplate} disabled={templatePending}>
                Löschen
              </button>
            </div>
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <p className="font-semibold">Kein Plan möglich</p>
            <p>{error}</p>
          </div>
        )}
      </section>

      {!plan && !error && (
        <div className="no-print card p-8 text-center text-slate-600">
          <p className="font-semibold text-slate-800">Noch kein Plan für dieses Training</p>
          <p className="mt-1 text-sm">
            Prüfe die Zahlen oben und tippe auf „Plan erstellen“. Der Plan passt sich an Spieler, Goalies, Eiszeit und
            Fokus an.
          </p>
        </div>
      )}

      {plan && (
        <section className="space-y-4">
          {/* Kopf für Druck und Bande */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Trainingsplan · {dateLabel}</h2>
              <p className="text-sm text-slate-600">
                {training.startTime} Uhr · {iceTime} Min. · {fieldPlayers} Feldspieler, {goalies}{" "}
                {goalies === 1 ? "Goalie" : "Goalies"} · Fokus {FOCUS_LABELS[focus]}
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setBenchView((v) => !v)}>
                {benchView ? "Bearbeiten" : "Bandenansicht"}
              </button>
              <button type="button" className="btn-secondary" onClick={() => window.print()}>
                Drucken
              </button>
              <button type="button" className="btn-primary" onClick={save} disabled={saving || saveState === "saved"}>
                {saving ? "Speichern …" : saveState === "saved" ? "✓ Gespeichert" : "Plan speichern"}
              </button>
            </div>
          </div>

          {saveError && <p role="alert" className="no-print text-sm text-rose-700">{saveError}</p>}
          {!benchView && (
            <div className="no-print">
              {templateName === null ? (
                <button
                  type="button"
                  className="text-sm font-medium text-ice-700 hover:underline"
                  onClick={() => {
                    setTemplateMsg(null);
                    if (proFeatures.templateLimit !== null && templates.length >= proFeatures.templateLimit) setProHint("unlimitedTemplates");
                    else setTemplateName("");
                  }}
                >
                  + Als Vorlage speichern{" "}
                  {proFeatures.templateLimit !== null && (
                    <span className=" font-normal text-slate-600">({templates.length} von {proFeatures.templateLimit})</span>
                  )}
                </button>
              ) : (
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveTemplate();
                  }}
                >
                  <div className="min-w-0 flex-1 basis-48">
                    <label className="label" htmlFor="template-name">Name der Vorlage</label>
                    <input
                      id="template-name"
                      className="input"
                      maxLength={60}
                      autoFocus
                      placeholder="z. B. Dienstag Passspiel"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                    />
                  </div>
                  <button className="btn-primary" disabled={templatePending || !templateName.trim()}>
                    {templatePending ? "Speichern …" : "Vorlage speichern"}
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => setTemplateName(null)}>
                    Abbrechen
                  </button>
                </form>
              )}
              {templateMsg && <p className="mt-1 text-sm text-slate-600" role="status">{templateMsg}</p>}
              {proHint === "unlimitedTemplates" && (
                <div className="mt-2">
                  <ProHint
                    feature="unlimitedTemplates"
                    extra={`Mit Gratis sind es ${proFeatures.templateLimit}. Du kannst eine bestehende Vorlage löschen.`}
                    onClose={() => setProHint(null)}
                  />
                </div>
              )}
            </div>
          )}
          {saveState === "saved" && !benchView && <SharePlan trainingId={training.id} initialUrl={shareUrl} />}
          {saveState === "saved" && !benchView && (
            <p className="no-print text-sm text-slate-600">
              Auf diesem Gerät auch ohne Empfang lesbar:{" "}
              <Link href="/offline" className="font-medium text-ice-700 hover:underline">Letzter Plan</Link>
            </p>
          )}
          {notice && <p className="no-print text-sm text-amber-700">{notice}</p>}

          {plan.generator === "claude" && plan.summary && !benchView && (
            <p className="no-print rounded-xl border border-ice-200 bg-ice-50 px-4 py-3 text-sm text-ice-700">
              <span className="font-semibold">KI-Vorschlag:</span> {plan.summary}
            </p>
          )}

          {(plan.warnings.length > 0 || issues.length > 0) && !benchView && (
            <ul className="no-print space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {[...plan.warnings, ...issues].map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          )}

          <ol className="space-y-3">
            {plan.items.map((item, index) => (
              <li key={`${item.exercise.id}-${index}`} className="card print-avoid-break overflow-hidden">
                <div className="flex">
                  <div
                    className={`flex w-20 shrink-0 flex-col items-center justify-center border-r border-slate-100 px-2 py-3 text-center sm:w-24 ${
                      item.exercise.category === "warmup" || item.exercise.category === "cooldown"
                        ? "bg-slate-50"
                        : item.exercise.category === "game"
                          ? "bg-amber-50"
                          : "bg-ice-50"
                    }`}
                  >
                    <span className={`font-bold tabular-nums text-slate-900 ${benchView ? "text-xl" : "text-lg"}`}>
                      {item.startMinute}–{item.startMinute + item.durationMinutes}′
                    </span>
                    <span className="text-xs tabular-nums text-slate-600">
                      {clock(training.startTime, item.startMinute)}
                    </span>
                    <span className="mt-1 text-xs font-medium text-slate-600">{item.durationMinutes} Min.</span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`font-semibold text-slate-900 ${benchView ? "text-lg" : ""}`}>{item.exercise.name}</h3>
                      <span className="chip border-slate-200 bg-white text-slate-600">
                        {CATEGORY_LABELS[item.exercise.category]}
                      </span>
                      <IntensityDots value={item.exercise.intensity} />
                    </div>
                    <p className={`leading-relaxed text-slate-700 ${benchView ? "text-base" : "text-sm"}`}>
                      {item.exercise.description}
                    </p>
                    <p className="text-xs text-slate-600">
                      {AREA_LABELS[item.exercise.area]}
                      {item.exercise.focus.length > 0 && ` · ${item.exercise.focus.map((f) => FOCUS_LABELS[f]).join(", ")}`}
                    </p>

                    {!benchView && (
                      <div className="no-print flex flex-wrap items-center gap-1.5 pt-1">
                        <IconButton
                          label="Nach oben"
                          disabled={index === 0}
                          onClick={() => update(moveItem(plan.items, index, index - 1))}
                        >
                          ↑
                        </IconButton>
                        <IconButton
                          label="Nach unten"
                          disabled={index === plan.items.length - 1}
                          onClick={() => update(moveItem(plan.items, index, index + 1))}
                        >
                          ↓
                        </IconButton>
                        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
                        <IconButton
                          label="Eine Minute kürzer"
                          disabled={item.durationMinutes <= item.exercise.durationMin}
                          onClick={() => {
                            const next = adjustDuration(plan.items, index, -1);
                            if (next) update(next);
                            else setNotice("Die anderen Übungen können die Minute nicht aufnehmen.");
                          }}
                        >
                          −
                        </IconButton>
                        <IconButton
                          label="Eine Minute länger"
                          disabled={item.durationMinutes >= item.exercise.durationMax}
                          onClick={() => {
                            const next = adjustDuration(plan.items, index, 1);
                            if (next) update(next);
                            else setNotice("Die anderen Übungen lassen sich nicht weiter kürzen.");
                          }}
                        >
                          +
                        </IconButton>
                        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
                        <button
                          type="button"
                          className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          aria-expanded={swapIndex === index}
                          onClick={() => setSwapIndex(swapIndex === index ? null : index)}
                        >
                          Übung tauschen
                        </button>
                      </div>
                    )}

                    {swapIndex === index && !benchView && (
                      <SwapPicker
                        options={replacementOptions(plan.items, index, { exercises, fieldPlayers, goalies, focus })}
                        focus={focus}
                        onCancel={() => setSwapIndex(null)}
                        onPick={(e) => {
                          const next = replaceItem(plan.items, index, e);
                          if (next) {
                            update(next);
                            setSwapIndex(null);
                          } else {
                            setNotice("Diese Übung passt zeitlich nicht in den Plan.");
                          }
                        }}
                      />
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-right text-sm text-slate-600">
            Total {totalPlanned} von {iceTime} Minuten
          </p>
        </section>
      )}
    </div>
  );
}

function SwapPicker({
  options,
  focus,
  onPick,
  onCancel,
}: {
  options: Exercise[];
  focus: Focus;
  onPick: (e: Exercise) => void;
  onCancel: () => void;
}) {
  return (
    <div className="no-print mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">Ersetzen durch …</p>
        <button type="button" className="text-sm text-slate-600 hover:underline" onClick={onCancel}>
          Schliessen
        </button>
      </div>
      {options.length === 0 ? (
        <p className="text-sm text-slate-600">Keine andere Übung passt zu Gruppe und Zeit.</p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {options.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onPick(o)}
                className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-left text-sm hover:bg-ice-50"
              >
                <span>
                  <span className="font-medium text-slate-800">{o.name}</span>
                  {focus !== "mixed" && (o.focus as Focus[]).includes(focus) && (
                    <span className="ml-2 chip border-ice-200 bg-ice-50 text-ice-700">Fokus</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-slate-600">
                  {o.durationMin}–{o.durationMax} Min.
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300 text-base font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const id = `nf-${label}`;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        className="input"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
      />
    </div>
  );
}
