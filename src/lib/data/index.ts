import "server-only";
import type { Repository } from "./repository";
import { MockRepository } from "./mock-repository";
import { SupabaseRepository } from "./supabase-repository";

export type DataSource = "mock" | "supabase";

export function dataSource(): DataSource {
  return process.env.DATA_SOURCE === "supabase" ? "supabase" : "mock";
}

let instance: Repository | null = null;

/** Liefert die Datenschicht je nach DATA_SOURCE (Standard: mock) */
export function getRepository(): Repository {
  if (!instance) {
    instance = dataSource() === "supabase" ? new SupabaseRepository() : new MockRepository();
  }
  return instance;
}

export type { Repository } from "./repository";
