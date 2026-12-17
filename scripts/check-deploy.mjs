#!/usr/bin/env node
// Prüft ein Deployment von aussen: node scripts/check-deploy.mjs https://deine-app.vercel.app
// Ruft /api/health auf und gibt eine verständliche Liste aus. Exit-Code 0 = bereit, 1 = Probleme.

const base = (process.argv[2] || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const icon = { ok: "✓", optional: "·", warning: "!", missing: "✗", invalid: "✗", error: "✗" };

let res;
try {
  res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(20000) });
} catch (e) {
  console.error(`✗ ${base} ist nicht erreichbar (${e.cause?.code ?? e.message}).`);
  console.error("  Stimmt die Adresse? Ist das Deployment auf Vercel fertig?");
  process.exit(1);
}

let report;
try {
  report = await res.json();
} catch {
  console.error(`✗ ${base}/api/health antwortet nicht mit JSON (HTTP ${res.status}).`);
  console.error("  Läuft dort wirklich diese App? Bei HTTP 404: neuste Version deployen.");
  process.exit(1);
}

console.log(`Prüfung von ${base}\n`);
console.log(`Datenquelle: ${report.dataSource}`);
console.log(`${icon[report.database.status]} Datenbank: ${report.database.message}`);
console.log(`${icon[report.ai.status]} KI-Vorschlag: ${report.ai.message}\n`);
console.log("Umgebungsvariablen:");
for (const c of report.env) {
  console.log(`  ${icon[c.status]} ${c.name}: ${c.message}`);
  if (c.status === "missing" || c.status === "invalid") console.log(`      → ${c.where}`);
}
console.log(report.ok ? "\n✓ Alles bereit." : "\n✗ Noch nicht bereit. Details auch auf " + base + "/status");
process.exit(report.ok ? 0 : 1);
