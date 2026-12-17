import { connection } from "next/server";
import { runHealthCheck } from "@/lib/health";

// Maschinenlesbare Prüfung fürs Deployment (scripts/check-deploy.mjs). Gibt nie Werte von Variablen aus.
export async function GET() {
  await connection();
  const report = await runHealthCheck();
  return Response.json(report, {
    status: report.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
