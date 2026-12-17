import { expect, test } from "@playwright/test";
import { actAs, expectNoHorizontalOverflow } from "./helpers";

const CSV = [
  "Name;Rolle;E-Mail;Nummer",
  "Anna Import;Goalie;anna@beispiel.ch;35",
  "Beat Import;Feldspieler;;",
  ";Goalie;;",
  "Carla Import;Trainer;;",
  "Dario Import;;kaputt;",
].join("\n");

test("CSV-Import mit Vorschau und Fehlern pro Zeile; Beitritt übernimmt importierten Spieler", async ({ page, context, baseURL }) => {
  await page.goto("/demo"); // eigene Sandbox, damit andere Tests nicht gestört werden
  await page.goto("/trainer/team");
  await page.getByText("Spielerliste importieren (CSV)").click();
  await page.getByLabel("CSV-Datei wählen").setInputFiles({ name: "kader.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await expect(page.getByText("2 von 5 Zeilen bereit, 3 mit Fehlern")).toBeVisible();
  await expect(page.getByRole("cell", { name: /Name fehlt/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Rolle «Trainer» unbekannt/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: /E-Mail «kaputt» ist ungültig/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "2 Spieler importieren" }).click();
  await expect(page.getByText("2 Spieler importiert, 3 Zeilen übersprungen.")).toBeVisible();
  await expect(page.getByRole("main").getByText("Anna Import").first()).toBeVisible();

  // Beat tritt mit dem Teamcode bei und übernimmt seinen importierten Eintrag (kein Duplikat)
  await actAs(context, baseURL!, "u-new-beat");
  await page.goto("/beitreten/EHC4DM");
  await page.getByLabel("Vorname").fill("Beat");
  await page.getByLabel("Nachname").fill("Import");
  await page.getByRole("button", { name: "Team beitreten" }).click();
  await expect(page).toHaveURL(/\/trainings/);
  await actAs(context, baseURL!, "u-coach");
  await page.goto("/trainer/team");
  await expect(page.getByRole("main").getByText("Beat Import")).toHaveCount(1);
});

test("Kalender-Abo liefert die Trainings als ICS", async ({ page, request, context, baseURL }) => {
  await actAs(context, baseURL!, "u-p-3");
  await page.goto("/trainings");
  await page.getByText("📅 Trainings im Handykalender").click();
  const url = await page.getByLabel("Kalender-Link", { exact: true }).inputValue();
  expect(url).toMatch(/\/kalender\/[a-z0-9]{24,}\.ics$/);
  await expect(page.getByRole("link", { name: "📅 Im Kalender abonnieren" })).toHaveAttribute("href", /^webcal:\/\//);
  const res = await request.get(new URL(url).pathname); // ohne Cookies, wie eine Kalender-App
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/calendar");
  const ics = await res.text();
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ics).toContain("BEGIN:VEVENT");
  expect((await request.get("/kalender/falschfalschfalschfalschfalsch.ics")).status()).toBe(404);
});

test("Plan per Link teilen (nur lesen) und Freigabe aufheben", async ({ page, context, baseURL, browser }) => {
  await actAs(context, baseURL!, "u-coach");
  await page.goto("/trainer");
  const href = await page.locator('a[href^="/trainer/trainings/"]:visible').first().getAttribute("href");
  await page.goto(`${href}/plan`);
  await page.getByRole("button", { name: /Plan erstellen|Neu generieren/ }).click();
  await page.getByRole("button", { name: "Plan speichern" }).click();
  await expect(page.getByRole("button", { name: "✓ Gespeichert" })).toBeVisible();
  await page.getByRole("button", { name: "🔗 Link zum Plan teilen" }).click();
  const url = await page.getByLabel("Link zum Plan (nur lesen)", { exact: true }).inputValue();
  expect(url).toMatch(/\/plan\/[a-z0-9]{24,}$/);

  // Assistenztrainer ohne Konto öffnet den Link
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(new URL(url).pathname);
  await expect(guest.getByRole("heading", { level: 1, name: /Trainingsplan/ })).toBeVisible();
  await expect(guest.getByText("Nur zum Lesen.")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Plan speichern" })).toHaveCount(0);
  await expectNoHorizontalOverflow(guest);

  await page.getByRole("button", { name: "Freigabe aufheben" }).click();
  await expect(page.getByRole("button", { name: "🔗 Link zum Plan teilen" })).toBeVisible();
  await guest.goto(new URL(url).pathname);
  await expect(guest.getByRole("heading", { name: "Seite nicht gefunden" })).toBeVisible();
  await expect(guest.getByText("Nur zum Lesen.")).toHaveCount(0);
});
