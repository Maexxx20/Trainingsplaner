import { expect, test } from "@playwright/test";
import { actAs, inDays, newcomerId } from "./helpers";

test("Gratis-Team: freundliche Pro-Hinweise bei Statistik und Vorlagen-Limit", async ({ page, context, baseURL }) => {
  await actAs(context, baseURL!, newcomerId("free"));
  await page.goto("/start");
  await page.getByLabel("Teamname").fill(`Gratis ${Date.now().toString(36)}`);
  await page.getByRole("button", { name: "Team erstellen" }).click();
  await expect(page).toHaveURL(/\/trainer/);

  // Statistik: Vorschau mit Hinweis statt Fehler
  await page.goto("/trainer/statistik");
  await expect(page.getByText("gehört zu Pro")).toBeVisible();
  await expect(page.getByRole("link", { name: "Was Pro bietet" })).toBeVisible();

  // Team-Seite zeigt die Stufe
  await page.goto("/trainer/team");
  await expect(page.getByText("Stufe: Gratis")).toBeVisible();

  // Training + Plan, dann Vorlagen bis zum Limit
  await page.goto("/trainer");
  await page.getByRole("button", { name: "+ Training erfassen" }).click();
  await page.getByLabel("Datum").fill(inDays(4));
  await page.getByRole("button", { name: "Training speichern" }).click();
  await page.locator('a[href^="/trainer/trainings/"]:visible').first().click();
  await page.getByRole("link", { name: "Trainingsplan erstellen" }).click();
  await page.getByLabel("Feldspieler").fill("12");
  await page.getByRole("button", { name: "Plan erstellen" }).click();
  for (let i = 1; i <= 3; i++) {
    await page.getByRole("button", { name: /\+ Als Vorlage speichern/ }).click();
    await page.getByLabel("Name der Vorlage").fill(`Vorlage ${i}`);
    await page.getByRole("button", { name: "Vorlage speichern" }).click();
    await expect(page.getByText(`Als Vorlage „Vorlage ${i}“ gespeichert.`)).toBeVisible();
  }
  await page.getByRole("button", { name: /\+ Als Vorlage speichern \(3 von 3\)/ }).click();
  await expect(page.getByText("Unbegrenzte Vorlagen")).toBeVisible();
  await expect(page.getByLabel("Name der Vorlage")).toHaveCount(0);
  await page.getByRole("button", { name: "Hinweis schliessen" }).click();
  await expect(page.getByText("Unbegrenzte Vorlagen")).toHaveCount(0);
});

test("Beispielteam (Pro) sieht die Statistik, Preisseite vergleicht die Stufen", async ({ page }) => {
  await page.goto("/demo");
  await page.goto("/trainer/statistik");
  await expect(page.getByText("gehört zu Pro")).toHaveCount(0);
  await page.goto("/preise");
  await expect(page.getByRole("table", { name: "Vergleich Gratis und Pro" })).toBeVisible();
  await expect(page.getByText("Dein Team nutzt Pro.")).toBeVisible();
});
