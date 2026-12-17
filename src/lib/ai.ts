import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createClaudeGenerator } from "./generator/claude";
import type { PlanGenerator } from "./generator";

/**
 * Ist die KI-Variante eingerichtet? Der Key kommt ausschliesslich aus der Umgebungsvariable
 * ANTHROPIC_API_KEY und wird nie an den Browser gegeben.
 */
export function aiAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY?.trim();
}

let cached: PlanGenerator | null = null;

export function getClaudeGenerator(): PlanGenerator | null {
  if (!aiAvailable()) return null;
  if (!cached) {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 1 });
    cached = createClaudeGenerator({ client, model: process.env.ANTHROPIC_MODEL?.trim() || undefined });
  }
  return cached;
}
