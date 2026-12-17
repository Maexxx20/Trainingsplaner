#!/usr/bin/env node
// Prüft nach `next build`, dass im Client-Bundle (.next/static) keine Geheimnisse stecken.
// Aufruf: npm run check:secrets
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
if (!existsSync(root)) {
  console.error("✗ .next/static fehlt – zuerst `npm run build` ausführen.");
  process.exit(1);
}

const patterns = [
  [/sk-ant-[A-Za-z0-9_-]{8,}/, "Anthropic-API-Key"],
  [/sb_secret_[A-Za-z0-9_-]{8,}/, "Supabase Secret Key"],
  [/"role"\s*:\s*"service_role"/, "Supabase service_role-Token"],
  [/sk_(live|test)_[A-Za-z0-9]{8,}/, "Stripe Secret Key"],
  [/whsec_[A-Za-z0-9]{8,}/, "Stripe Webhook Secret"],
  [/ANTHROPIC_API_KEY|SUPABASE_SERVICE_ROLE_KEY|STRIPE_SECRET_KEY/, "Name einer Server-Variable"],
];

// Werte nicht-öffentlicher Umgebungsvariablen (falls beim Build gesetzt) dürfen nie auftauchen.
const serverValues = Object.entries(process.env)
  .filter(([k, v]) => v && v.length >= 12 && /KEY|SECRET|TOKEN|PASSWORD/.test(k) && !k.startsWith("NEXT_PUBLIC_"))
  .map(([k, v]) => [k, v]);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(js|css|json|html|txt|map)$/.test(name)) yield p;
  }
}

let problems = 0;
let count = 0;
for (const file of files(root)) {
  count++;
  const text = readFileSync(file, "utf8");
  for (const [re, label] of patterns) {
    if (re.test(text)) {
      console.error(`✗ ${label} gefunden in ${file}`);
      problems++;
    }
  }
  for (const [k, v] of serverValues) {
    if (text.includes(v)) {
      console.error(`✗ Wert von ${k} gefunden in ${file}`);
      problems++;
    }
  }
}

if (problems) {
  console.error(`\n${problems} Problem(e) in ${count} Dateien. Geheimnisse gehören nur auf den Server.`);
  process.exit(1);
}
console.log(`✓ Keine Geheimnisse im Client-Bundle (${count} Dateien geprüft).`);
