import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, inDays } from "./helpers";

test("Live ausprobieren: Demo ohne Anmeldung, in unter einer Minute zum Plan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "▶ Live ausprobieren" }).first().click();
  await expect(page).toHaveURL(/\/trainer/);
  await expect(page.getByText("mit Beispielteam")).toBeVisible();
  await expect(page.getByRole("heading", { name: "So funktioniert Eistraining in einer Minute" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Schritt 2 der Führung: Plan erstellen und speichern
  await page.getByRole("link", { name: "Trainingsplan erstellen →" }).click();
  await page.getByRole("button", { name: /Plan erstellen|Neu generieren/ }).click();
  await page.getByRole("button", { name: "Plan speichern" }).click();
  await expect(page.getByRole("button", { name: "✓ Gespeichert" })).toBeVisible();
  // Kein KI-Knopf in der Demo (keine Kosten durch anonyme Besucher)
  await expect(page.getByRole("button", { name: "✨ KI-Vorschlag" })).toHaveCount(0);

  // Schritt 3: Spieler-Sicht
  await page.goto("/trainer");
  await page.getByRole("button", { name: "Als Spieler ansehen →" }).click();
  await expect(page).toHaveURL(/\/trainings/);
  await expect(page.getByRole("button", { name: /^(Anmelden|✓ Dabei)$/ }).first()).toBeVisible();
});

test("Jede Demo ist eigenständig und lässt sich zurücksetzen", async ({ browser }) => {
  const marker = `Sandbox-${Date.now().toString(36)}`;
  const a = await (await browser.newContext()).newPage();
  await a.goto("/demo");
  await a.getByRole("button", { name: "+ Training erfassen" }).click();
  await a.getByLabel("Datum").fill(inDays(5));
  await a.getByLabel("Ort (optional)").fill(marker);
  await a.getByRole("button", { name: "Training speichern" }).click();
  await expect(a.getByRole("main").getByText(marker).first()).toBeVisible();

  // Andere Besucherin sieht davon nichts
  const b = await (await browser.newContext()).newPage();
  await b.goto("/demo");
  await expect(b.getByRole("heading", { name: "Trainings", exact: true, level: 1 })).toBeVisible();
  await expect(b.getByText(marker)).toHaveCount(0);
  // Auch ausserhalb der Demo nicht
  const c = await (await browser.newContext()).newPage();
  await c.goto("/trainer");
  await expect(c.getByRole("heading", { name: "Trainings", exact: true, level: 1 })).toBeVisible();
  await expect(c.getByText(marker)).toHaveCount(0);

  // Zurücksetzen stellt das Beispielteam wieder her
  await a.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(a.getByRole("heading", { name: "Trainings", exact: true, level: 1 })).toBeVisible();
  await expect(a.getByText(marker)).toHaveCount(0);

  // Demo beenden führt zur Startseite, Banner ist weg
  await a.getByRole("button", { name: "Demo beenden" }).click();
  await expect(a).toHaveURL(/\/$/);
  await expect(a.getByText("mit Beispielteam")).toHaveCount(0);
});
