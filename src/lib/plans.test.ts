import { describe, expect, it } from "vitest";
import { PLANS, canAddTeam, canAddTemplate, defaultPlan, effectivePlan, hasFeature } from "./plans";

const now = new Date("2027-01-15T12:00:00Z");

describe("Abo-Stufen", () => {
  it("Gratis: ein Team, regelbasiert, begrenzte Vorlagen, keine Statistik und keine KI", () => {
    expect(hasFeature("free", "aiSuggestion")).toBe(false);
    expect(hasFeature("free", "statistics")).toBe(false);
    expect(hasFeature("free", "unlimitedTemplates")).toBe(false);
    expect(hasFeature("free", "multipleTeams")).toBe(false);
    expect(canAddTemplate("free", PLANS.free.maxTemplates! - 1)).toBe(true);
    expect(canAddTemplate("free", PLANS.free.maxTemplates!)).toBe(false);
    expect(canAddTeam("free", 0)).toBe(true);
    expect(canAddTeam("free", 1)).toBe(false);
  });

  it("Pro: alles freigeschaltet", () => {
    for (const f of ["aiSuggestion", "statistics", "unlimitedTemplates", "multipleTeams"] as const) expect(hasFeature("pro", f)).toBe(true);
    expect(canAddTemplate("pro", 500)).toBe(true);
    expect(canAddTeam("pro", 1)).toBe(true);
  });

  it("Standardstufe über DEFAULT_PLAN", () => {
    expect(defaultPlan({})).toBe("free");
    expect(defaultPlan({ DEFAULT_PLAN: "pro" })).toBe("pro");
    expect(defaultPlan({ DEFAULT_PLAN: "gold" })).toBe("free");
  });

  it("effektive Stufe aus dem Abo-Stand", () => {
    expect(effectivePlan(null, now, "free")).toBe("free");
    expect(effectivePlan(null, now, "pro")).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "active", currentPeriodEnd: null }, now, "free")).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "trialing", currentPeriodEnd: null }, now, "free")).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "canceled", currentPeriodEnd: null }, now, "free")).toBe("free");
    // Zahlung offen: Kulanz bis Periodenende
    expect(effectivePlan({ plan: "pro", status: "past_due", currentPeriodEnd: "2027-01-20T00:00:00Z" }, now, "free")).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "past_due", currentPeriodEnd: "2027-01-10T00:00:00Z" }, now, "free")).toBe("free");
  });
});
