import "server-only";
import type { Repository } from "./data/repository";
import { effectivePlan, type PlanId } from "./plans";

/** Gültige Abo-Stufe eines Teams (serverseitig, für Prüfungen in Actions und API-Routen). */
export async function teamPlan(repo: Repository, teamId: string): Promise<PlanId> {
  return effectivePlan(await repo.getTeamSubscription(teamId));
}
