// Route-Test mit gemockter Datenschicht und gemocktem SDK. Keine echten API-Aufrufe.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EXERCISES } from "../../../../data/exercises";
import { generatePlan } from "@/lib/generator";

vi.mock("server-only", () => ({}));

const viewer = { current: { kind: "coach", teamId: "t1" } as { kind: string; teamId: string } | null };
const sandbox = vi.hoisted(() => ({ current: false }));
const subscription = vi.hoisted(() => ({ current: { plan: "pro", status: "active", currentPeriodEnd: null } as unknown }));
vi.mock("@/lib/data", () => ({
  isSandbox: () => sandbox.current,
  getRepository: async () => ({
    getViewer: async () => viewer.current,
    getTraining: async (id: string) => (id === "tr1" ? { id: "tr1", teamId: "t1" } : id === "fremd" ? { id, teamId: "t2" } : null),
    listExercises: async () => EXERCISES,
    getTeamSubscription: async () => subscription.current,
  }),
}));

const create = vi.fn();
vi.mock("@anthropic-ai/sdk", async (orig) => {
  const actual = await orig<typeof import("@anthropic-ai/sdk")>();
  class FakeAnthropic extends actual.default {
    constructor(opts: ConstructorParameters<typeof actual.default>[0]) {
      super(opts);
      Object.defineProperty(this, "beta", { value: { messages: { create } } });
    }
  }
  return { ...actual, default: FakeAnthropic };
});

const body = { trainingId: "tr1", fieldPlayers: 12, goalies: 2, iceTimeMinutes: 60, focus: "shooting", note: "locker" };
const post = async (b: unknown) => {
  const { POST } = await import("./route");
  const res = await POST(new Request("http://localhost/api/plan-vorschlag", { method: "POST", body: JSON.stringify(b) }));
  return { status: res.status, data: await res.json() };
};

beforeEach(() => {
  vi.resetModules();
  create.mockReset();
  (globalThis as { __rateLimits?: Map<string, number[]> }).__rateLimits?.clear();
  viewer.current = { kind: "coach", teamId: "t1" };
  vi.stubGlobal("fetch", () => {
    throw new Error("Echte Netzwerkaufrufe sind in Tests verboten");
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/plan-vorschlag", () => {
  it("liefert ohne API-Key einen regelbasierten Plan mit Hinweis", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { status, data } = await post(body);
    expect(status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.generator).toBe("rule-based");
    expect(data.fallbackReason).toMatch(/nicht eingerichtet/);
    expect(create).not.toHaveBeenCalled();
  });

  it("liefert mit (gemocktem) Key den KI-Plan", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key-nicht-echt");
    const r = generatePlan({ ...body, focus: "shooting", exercises: EXERCISES, seed: 3 });
    if (!r.ok) throw new Error(r.error);
    const items = r.plan.items.map((i) => ({ exerciseId: i.exercise.id, durationMinutes: i.durationMinutes }));
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ items, summary: "Gut." }) }] });
    const { data } = await post(body);
    expect(data.generator).toBe("claude");
    expect(data.items).toEqual(items);
    expect(JSON.stringify(data)).not.toContain("test-key-nicht-echt");
  });

  it("fällt zurück, wenn die KI-Antwort ungültig ist", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key-nicht-echt");
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "nope" }] });
    const { data } = await post(body);
    expect(data.ok).toBe(true);
    expect(data.generator).toBe("rule-based");
  });

  it("lehnt Spieler und fremde Trainings ab", async () => {
    viewer.current = { kind: "player", teamId: "t1" };
    expect((await post(body)).status).toBe(403);
    viewer.current = { kind: "coach", teamId: "t1" };
    expect((await post({ ...body, trainingId: "fremd" })).status).toBe(404);
  });

  it("prüft die Eingaben", async () => {
    expect((await post({ ...body, goalies: 9 })).status).toBe(400);
    expect((await post({ ...body, focus: "egal" })).status).toBe(400);
  });
  it("ist in der Demo-Sandbox ausgeschaltet (keine Kosten durch anonyme Besucher)", async () => {
    sandbox.current = true;
    try {
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key-nicht-echt");
      const { status } = await post(body);
      expect(status).toBe(403);
      expect(create).not.toHaveBeenCalled();
    } finally {
      sandbox.current = false;
    }
  });
  it("Gratis-Teams bekommen einen freundlichen Pro-Hinweis statt KI (keine Kosten)", async () => {
    subscription.current = null;
    try {
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key-nicht-echt");
      const { status, data } = await post(body);
      expect(status).toBe(403);
      expect(data.proRequired).toBe("aiSuggestion");
      expect(data.error).toMatch(/Teil von Pro/);
      expect(create).not.toHaveBeenCalled();
    } finally {
      subscription.current = { plan: "pro", status: "active", currentPeriodEnd: null };
    }
  });
  it("begrenzt KI-Vorschläge pro Konto (Rate-Limit, 429)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    viewer.current = { kind: "coach", teamId: "t1", userId: "rate-limit-test" } as typeof viewer.current;
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await post(body)).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
