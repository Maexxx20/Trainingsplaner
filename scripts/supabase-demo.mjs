// Legt in der LOKALEN Supabase (npx supabase start) Demo-Konten, zwei Teams, Spieler und Trainings an.
// Aufruf: npm run supabase:demo
// Nur für lokale Entwicklung gedacht. Die Passwörter sind Testwerte.
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

function localStatus() {
  const out = execSync("npx supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
}

const status = process.env.SUPABASE_SERVICE_ROLE_KEY ? null : localStatus();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? status.API_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? status.SERVICE_ROLE_KEY;
if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error("Abbruch: Dieses Skript ist nur für eine lokale Supabase gedacht.");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const PASSWORD = "demo-passwort-123";

async function user(email, name) {
  const { data: list } = await admin.auth.admin.listUsers();
  const found = list.users.find((u) => u.email === email);
  if (found) return found.id;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error) throw error;
  return data.user.id;
}

function zurichDate(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d);
}

async function team(name, coachEmail, roster) {
  const coachId = await user(coachEmail, `Trainer ${name}`);
  const { data: existing } = await admin.from("teams").select("id").eq("name", name).maybeSingle();
  if (existing) return console.log(`Team ${name} existiert schon.`);
  const { data: t, error } = await admin
    .from("teams")
    .insert({ name, club_name: "EHC Demo", coach_id: coachId })
    .select("id")
    .single();
  if (error) throw error;
  for (const [i, [first, last, role, email]] of roster.entries()) {
    const userId = email ? await user(email, `${first} ${last}`) : null;
    const { error: e } = await admin
      .from("players")
      .insert({ team_id: t.id, user_id: userId, first_name: first, last_name: last, role, jersey_number: i + 2 });
    if (e) throw e;
  }
  const { error: e2 } = await admin.from("trainings").insert([
    { team_id: t.id, training_date: zurichDate(2), start_time: "20:15", ice_time_minutes: 60, focus: "shooting" },
    { team_id: t.id, training_date: zurichDate(5), start_time: "19:30", ice_time_minutes: 75, focus: "buildup" },
  ]);
  if (e2) throw e2;
  console.log(`Team ${name} angelegt (Trainer: ${coachEmail}).`);
}

const skaters = ["Jonas Meier", "Elias Keller", "Simon Weber", "Fabian Huber", "Marco Schmid", "Nico Steiner",
  "Lars Gerber", "Remo Baumann", "David Fischer", "Pascal Graf"].map((n) => n.split(" "));

await team("Senioren A", "trainer-a@demo.local", [
  ["Luca", "Brunner", "goalie", "goalie-a@demo.local"],
  ["Anna", "Spielerin", "skater", "spieler-a@demo.local"],
  ...skaters.map(([f, l]) => [f, l, "skater", null]),
]);
await team("Senioren B", "trainer-b@demo.local", [
  ["Ben", "Beispiel", "skater", "spieler-b@demo.local"],
  ["Noah", "Frei", "goalie", null],
]);
console.log(`\nAlle Demo-Konten haben das Passwort: ${PASSWORD}`);
