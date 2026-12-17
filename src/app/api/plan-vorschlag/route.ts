import { getRepository, isSandbox } from "@/lib/data";
import { aiAvailable, getClaudeGenerator } from "@/lib/ai";
import { teamPlan } from "@/lib/entitlements";
import { RATE_LIMITS, hit, rateLimitMessage } from "@/lib/rate-limit";
import { hasFeature, proRequiredMessage } from "@/lib/plans";
import { fallback, MAX_NOTE_LENGTH } from "@/lib/generator/claude";
import { randomSeed } from "@/lib/generator";
import { FOCUS_OPTIONS } from "@/lib/labels";
import type { Focus } from "@/lib/types";

export interface PlanSuggestionResponse {
  ok: boolean;
  error?: string;
  items?: { exerciseId: string; durationMinutes: number }[];
  seed?: number;
  warnings?: string[];
  generator?: string;
  summary?: string;
  fallbackReason?: string;
  /** Gesetzt, wenn die Funktion zu Pro gehört (Oberfläche zeigt dann einen Hinweis) */
  proRequired?: string;
}

function json(body: PlanSuggestionResponse, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;

/** Serverseitige Route für den KI-Plan-Vorschlag. Nur Trainer des eigenen Teams. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Ungültige Anfrage." }, 400);
  }

  const fieldPlayers = int(body.fieldPlayers, 0, 40);
  const goalies = int(body.goalies, 0, 4);
  const iceTimeMinutes = int(body.iceTimeMinutes, 15, 180);
  const focus = FOCUS_OPTIONS.includes(body.focus as Focus) ? (body.focus as Focus) : null;
  const trainingId = typeof body.trainingId === "string" ? body.trainingId : null;
  const note = typeof body.note === "string" ? body.note.slice(0, MAX_NOTE_LENGTH) : "";
  if (fieldPlayers === null || goalies === null || iceTimeMinutes === null || !focus || !trainingId) {
    return json({ ok: false, error: "Ungültige Anfrage." }, 400);
  }

  const repo = await getRepository();
  if (isSandbox(repo)) return json({ ok: false, error: "In der Demo ist der KI-Vorschlag ausgeschaltet." }, 403);
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return json({ ok: false, error: "Nur Trainer können Pläne erstellen." }, 403);
  const training = await repo.getTraining(trainingId);
  if (!training || training.teamId !== viewer.teamId) return json({ ok: false, error: "Training nicht gefunden." }, 404);
  if (!hasFeature(await teamPlan(repo, viewer.teamId), "aiSuggestion")) {
    return json({ ok: false, error: proRequiredMessage("aiSuggestion"), proRequired: "aiSuggestion" }, 403);
  }
  // Kosten begrenzen: pro Konto nur wenige KI-Vorschläge in kurzer Zeit
  const limit = hit("aiSuggestion", viewer.userId, RATE_LIMITS.aiSuggestion);
  if (!limit.ok) return json({ ok: false, error: rateLimitMessage(limit) }, 429);

  const input = { fieldPlayers, goalies, iceTimeMinutes, focus, note, exercises: await repo.listExercises(), seed: randomSeed() };
  const generator = getClaudeGenerator();
  const result = generator
    ? await generator.generate(input)
    : fallback(input, aiAvailable() ? "Die KI ist nicht verfügbar." : "Die KI ist nicht eingerichtet (ANTHROPIC_API_KEY fehlt).");

  if (!result.ok) return json({ ok: false, error: result.error });
  const p = result.plan;
  return json({
    ok: true,
    items: p.items.map((i) => ({ exerciseId: i.exercise.id, durationMinutes: i.durationMinutes })),
    seed: p.seed,
    warnings: p.warnings,
    generator: p.generator ?? "rule-based",
    summary: p.summary,
    fallbackReason: p.fallbackReason,
  });
}
