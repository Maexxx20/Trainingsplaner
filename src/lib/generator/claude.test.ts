// Tests für die KI-Variante. Es gibt hier KEINE echten API-Aufrufe:
// Der Client ist ein Mock, und fetch ist während der Tests gesperrt.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { EXERCISES } from "../../../data/exercises";
import { generatePlan } from "./generate-plan";
import {
  buildPrompt,
  cleanNote,
  createClaudeGenerator,
  parseSuggestion,
  planFromSuggestion,
  type ClaudeMessagesClient,
  type Suggestion,
} from "./claude";
import type { GeneratorInput } from "./types";

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

const realFetch = globalThis.fetch;
beforeAll(() => {
  globalThis.fetch = (() => {
    throw new Error("Echte Netzwerkaufrufe sind in Tests verboten");
  }) as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

const INPUT: GeneratorInput = {
  fieldPlayers: 14,
  goalies: 2,
  iceTimeMinutes: 60,
  focus: "passing",
  exercises: EXERCISES,
  seed: 7,
  note: "Wir haben am Wochenende einen Match, eher locker",
};

/** Ein gültiger Vorschlag, abgeleitet aus dem Regel-Generator */
function validSuggestion(input: GeneratorInput = INPUT): Suggestion {
  const r = generatePlan(input);
  if (!r.ok) throw new Error(r.error);
  return {
    items: r.plan.items.map((i) => ({ exerciseId: i.exercise.id, durationMinutes: i.durationMinutes })),
    summary: "Lockerer Aufbau mit viel Passspiel vor dem Match.",
  };
}

function message(text: string, stop_reason: BetaMessage["stop_reason"] = "end_turn"): BetaMessage {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text, citations: null }],
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  } as unknown as BetaMessage;
}

type CreateParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

function mockClient(impl: () => Promise<BetaMessage>) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const create = vi.fn((_params: CreateParams, _opts?: { timeout?: number }) => impl());
  const client: ClaudeMessagesClient = { beta: { messages: { create } } };
  return { client, create };
}

describe("KI-Generator: gültige Antwort", () => {
  it("übernimmt einen gültigen Vorschlag und schickt die richtigen Parameter", async () => {
    const s = validSuggestion();
    const { client, create } = mockClient(async () => message(JSON.stringify(s)));
    const result = await createClaudeGenerator({ client }).generate(INPUT);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.generator).toBe("claude");
    expect(result.plan.fallbackReason).toBeUndefined();
    expect(result.plan.summary).toContain("Passspiel");
    expect(result.plan.items.map((i) => i.exercise.id)).toEqual(s.items.map((i) => i.exerciseId));
    expect(result.plan.items.reduce((sum, i) => sum + i.durationMinutes, 0)).toBe(60);

    expect(create).toHaveBeenCalledTimes(1);
    const params = create.mock.calls[0][0];
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.output_config?.format?.type).toBe("json_schema");
    const content = params.messages[0].content as string;
    expect(content).toContain("Wir haben am Wochenende einen Match");
    expect(JSON.stringify(params)).not.toMatch(/sk-ant/);
  });

  it("passt nur die Minuten an, wenn die Summe nicht stimmt", async () => {
    const s = validSuggestion();
    s.items[1].durationMinutes += 3;
    const { client } = mockClient(async () => message(JSON.stringify(s)));
    const result = await createClaudeGenerator({ client }).generate(INPUT);
    expect(result.ok && result.plan.generator).toBe("claude");
    if (!result.ok) return;
    expect(result.plan.items.reduce((sum, i) => sum + i.durationMinutes, 0)).toBe(60);
    expect(result.plan.warnings.join(" ")).toMatch(/angepasst/);
  });

  it("verwendet ein eigenes Modell, wenn angegeben", async () => {
    const { client, create } = mockClient(async () => message(JSON.stringify(validSuggestion())));
    await createClaudeGenerator({ client, model: "claude-sonnet-5-5" }).generate(INPUT);
    expect(create.mock.calls[0][0].model).toBe("claude-sonnet-5-5");
  });
});

describe("KI-Generator: Rückfall auf den Regel-Generator", () => {
  async function expectFallback(impl: () => Promise<BetaMessage>, reason: RegExp) {
    const { client } = mockClient(impl);
    const result = await createClaudeGenerator({ client }).generate(INPUT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.generator).toBe("rule-based");
    expect(result.plan.fallbackReason).toMatch(reason);
    expect(result.plan.warnings[0]).toMatch(/KI-Vorschlag nicht verwendet/);
    expect(result.plan.items.reduce((sum, i) => sum + i.durationMinutes, 0)).toBe(60);
  }

  it("bei einem API-Fehler", async () => {
    await expectFallback(async () => {
      throw new Anthropic.InternalServerError(500, { type: "error" }, "boom", new Headers());
    }, /Fehler/);
  });

  it("bei fehlender Verbindung", async () => {
    await expectFallback(async () => {
      throw new Anthropic.APIConnectionError({ message: "offline" });
    }, /nicht erreichbar/);
  });

  it("bei Zeitüberschreitung", async () => {
    await expectFallback(async () => {
      throw new Anthropic.APIConnectionTimeoutError();
    }, /nicht rechtzeitig/);
  });

  it("bei ungültigem JSON", async () => {
    await expectFallback(async () => message("Hier ist dein Plan: Aufwärmen, dann Pässe."), /kein gültiges JSON/);
  });

  it("bei falschem Format", async () => {
    await expectFallback(async () => message(JSON.stringify({ items: [{ id: "x" }] })), /Format/);
  });

  it("bei einer erfundenen Übung", async () => {
    const s = validSuggestion();
    s.items[1].exerciseId = "erfundene-uebung";
    await expectFallback(async () => message(JSON.stringify(s)), /Unbekannte Übung/);
  });

  it("bei einer doppelten Übung", async () => {
    const s = validSuggestion();
    s.items.splice(2, 0, { ...s.items[1] });
    await expectFallback(async () => message(JSON.stringify(s)), /doppelt|Eiszeit/);
  });

  it("wenn eine Goalie-Übung ohne Goalies vorkommt", async () => {
    const input = { ...INPUT, goalies: 0 };
    const s = validSuggestion(input);
    const goalieExercise = EXERCISES.find((e) => e.goalies > 0 && e.category === "main")!;
    s.items[1] = { exerciseId: goalieExercise.id, durationMinutes: goalieExercise.durationMin };
    const { client } = mockClient(async () => message(JSON.stringify(s)));
    const result = await createClaudeGenerator({ client }).generate(input);
    expect(result.ok && result.plan.generator).toBe("rule-based");
    if (result.ok) expect(result.plan.items.every((i) => i.exercise.goalies === 0)).toBe(true);
  });

  it("wenn das Training nicht mit dem Aufwärmen beginnt", async () => {
    const s = validSuggestion();
    s.items.reverse();
    await expectFallback(async () => message(JSON.stringify(s)), /Aufwärmen|Schluss|Spielform/);
  });

  it("bei einer Ablehnung (refusal)", async () => {
    await expectFallback(async () => message("", "refusal"), /abgelehnt/);
  });

  it("bei abgeschnittener Antwort", async () => {
    await expectFallback(async () => message('{"items": [', "max_tokens"), /unvollständig/);
  });

  it("ruft die KI bei ungültigen Eingaben gar nicht erst auf", async () => {
    const { client, create } = mockClient(async () => message("{}"));
    const result = await createClaudeGenerator({ client }).generate({ ...INPUT, iceTimeMinutes: 5 });
    expect(result.ok).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("KI-Generator: Hilfsfunktionen", () => {
  it("schickt nur passende Übungen mit", () => {
    const prompt = buildPrompt({ ...INPUT, goalies: 0 });
    for (const e of EXERCISES.filter((x) => x.goalies > 0)) expect(prompt).not.toContain(`id=${e.id};`);
    expect(prompt).toContain("Goalies: 0");
  });

  it("kürzt und entschärft die Notiz", () => {
    expect(cleanNote("  <b>locker</b>\n\n bitte ")).toBe("blocker/b bitte");
    expect(cleanNote("x".repeat(500))).toHaveLength(300);
    expect(cleanNote(undefined)).toBe("");
  });

  it("parseSuggestion lehnt leere Pläne ab", () => {
    expect(() => parseSuggestion(message(JSON.stringify({ items: [], summary: "" })))).toThrow();
  });

  it("planFromSuggestion wirft, wenn die Übungen nicht in die Eiszeit passen", () => {
    const s = validSuggestion();
    expect(() => planFromSuggestion({ ...s, items: s.items.slice(0, 2) }, INPUT)).toThrow();
  });
});
