import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, DEMO_COOKIE_OPTIONS, isValidSandboxId, newSandboxId, resetSandbox } from "@/lib/data/demo-sandbox";
import { VIEWER_COOKIE } from "@/lib/data/mock-repository";
import { MOCK_COACH_USER } from "@/lib/data/mock-seed";

/** Beispielspieler für die Spieler-Sicht der Demo (Feldspieler mit Konto) */
const DEMO_PLAYER_USER = "u-p-3";

// «Live ausprobieren»: startet eine frische Demo-Sandbox mit Beispielteam und öffnet die Trainer-Sicht.
// Kein Konto nötig, nichts wird in der Datenbank gespeichert.
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const old = jar.get(DEMO_COOKIE)?.value;
  if (isValidSandboxId(old)) resetSandbox(old);
  const id = newSandboxId();
  jar.set(DEMO_COOKIE, id, DEMO_COOKIE_OPTIONS);
  const asPlayer = request.nextUrl.searchParams.get("als") === "spieler";
  jar.set(VIEWER_COOKIE, asPlayer ? DEMO_PLAYER_USER : MOCK_COACH_USER, DEMO_COOKIE_OPTIONS);
  const target = asPlayer ? "/trainings" : "/trainer?tour=1";
  const res = NextResponse.redirect(new URL(target, request.url), 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
