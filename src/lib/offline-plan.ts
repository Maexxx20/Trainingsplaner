// Speichert den zuletzt gespeicherten Trainingsplan im Browser (localStorage),
// damit er an der Bande auch ohne Empfang lesbar ist. Nur im Browser verwenden.

export const OFFLINE_PLAN_KEY = "eistraining:letzter-plan";

export interface OfflinePlan {
  version: 1;
  savedAt: string;
  trainingId: string;
  title: string;
  subtitle: string;
  items: {
    name: string;
    description: string;
    category: string;
    from: string;
    to: string;
    minutes: number;
    area: string;
  }[];
}

export function storeOfflinePlan(plan: OfflinePlan): void {
  try {
    localStorage.setItem(OFFLINE_PLAN_KEY, JSON.stringify(plan));
  } catch {
    // Speicher voll oder gesperrt (z. B. privater Modus): dann eben ohne Offline-Kopie.
  }
}

export function loadOfflinePlan(): OfflinePlan | null {
  try {
    const raw = localStorage.getItem(OFFLINE_PLAN_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as OfflinePlan;
    return data?.version === 1 && Array.isArray(data.items) ? data : null;
  } catch {
    return null;
  }
}
