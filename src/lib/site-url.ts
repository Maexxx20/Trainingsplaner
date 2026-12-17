import "server-only";
import { headers } from "next/headers";
import { siteUrl } from "./env";

/** Öffentliche Adresse der App für Links (E-Mail, Einladungen, Kalender, geteilte Pläne). */
export async function requestSiteUrl(): Promise<string> {
  const h = await headers();
  const fallback = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return siteUrl(fallback);
}
