// Abo-Stufen (Phase 5). Alle Grenzen stehen hier an EINER Stelle.
// Durchgesetzt wird serverseitig (Server Actions, API-Routen); die Oberfläche zeigt nur Hinweise.

export type PlanId = "free" | "pro";
export type Feature = "aiSuggestion" | "unlimitedTemplates" | "statistics" | "multipleTeams";

export interface PlanLimits {
  label: string;
  /** Anzahl Teams, die ein Konto besitzen darf */
  maxTeams: number;
  /** Anzahl gespeicherter Vorlagen pro Team (null = unbegrenzt) */
  maxTemplates: number | null;
  aiSuggestion: boolean;
  statistics: boolean;
  /** Preis in CHF pro Monat; null = «Preis folgt» */
  priceChfPerMonth: number | null;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    label: "Gratis",
    maxTeams: 1,
    maxTemplates: 3,
    aiSuggestion: false,
    statistics: false,
    priceChfPerMonth: 0,
  },
  pro: {
    label: "Pro",
    maxTeams: 5,
    maxTemplates: null,
    aiSuggestion: true,
    statistics: true,
    priceChfPerMonth: null, // ← Preis hier eintragen, sobald er feststeht
  },
};

/** Was Pro bringt, für Hinweise und die Preisseite */
export const FEATURE_TEXT: Record<Feature, { title: string; text: string }> = {
  aiSuggestion: { title: "KI-Vorschlag", text: "Beschreibe in einem Satz, was du willst, und bekomme einen passenden Plan." },
  unlimitedTemplates: { title: "Unbegrenzte Vorlagen", text: "Speichere so viele Lieblingspläne, wie du willst." },
  statistics: { title: "Statistik", text: "Trainingsbeteiligung pro Spieler und Woche auf einen Blick." },
  multipleTeams: { title: "Mehrere Teams", text: "Verwalte z. B. Senioren und Junioren mit einem Konto." },
};

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "incomplete";

export interface Subscription {
  plan: PlanId;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd?: boolean;
}

/**
 * Standardstufe für Teams ohne Abo-Eintrag. Während der Testphase kann DEFAULT_PLAN=pro
 * gesetzt werden, dann haben alle alle Funktionen.
 */
export function defaultPlan(env: Record<string, string | undefined> = process.env): PlanId {
  return env.DEFAULT_PLAN?.trim() === "pro" ? "pro" : "free";
}

/** Gültige Stufe aus dem Abo-Stand: Pro nur bei aktivem oder Probe-Abo (Kulanz bis Periodenende bei past_due). */
export function effectivePlan(sub: Subscription | null, now: Date = new Date(), fallback: PlanId = defaultPlan()): PlanId {
  if (!sub) return fallback;
  if (sub.plan !== "pro") return fallback === "pro" ? "pro" : "free";
  if (sub.status === "active" || sub.status === "trialing") return "pro";
  if (sub.status === "past_due" && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now) return "pro";
  return fallback;
}

export function hasFeature(plan: PlanId, feature: Feature): boolean {
  const l = PLANS[plan];
  switch (feature) {
    case "aiSuggestion":
      return l.aiSuggestion;
    case "statistics":
      return l.statistics;
    case "unlimitedTemplates":
      return l.maxTemplates === null;
    case "multipleTeams":
      return l.maxTeams > 1;
  }
}

/** Darf noch eine Vorlage gespeichert werden? */
export function canAddTemplate(plan: PlanId, currentCount: number): boolean {
  const max = PLANS[plan].maxTemplates;
  return max === null || currentCount < max;
}

export function canAddTeam(plan: PlanId, ownedTeams: number): boolean {
  return ownedTeams < PLANS[plan].maxTeams;
}

/** Fehlermeldung, wenn eine Pro-Funktion serverseitig abgelehnt wird */
export function proRequiredMessage(feature: Feature): string {
  return `${FEATURE_TEXT[feature].title} ist Teil von Pro.`;
}
