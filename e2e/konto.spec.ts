import { expect, test } from "@playwright/test";
import { actAs, expectNoHorizontalOverflow, newcomerId } from "./helpers";

test("Spieler lädt seine Daten herunter und löscht sein Konto (in der Demo)", async ({ page }) => {
  await page.goto("/demo?als=spieler");
  await page.getByRole("link", { name: "Konto" }).first().click();
  await expect(page.getByRole("heading", { name: "Mein Konto" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Daten herunterladen (JSON)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  const data = JSON.parse(await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8")));
  expect(data.account).toBeTruthy();
  expect(Array.isArray(data.as_player)).toBe(true);
  expect(data.as_player.length).toBeGreaterThan(0);

  // Falsche Bestätigung wird abgelehnt
  await page.getByLabel("Zur Bestätigung LÖSCHEN eintippen").fill("nein");
  await page.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page.locator("#delete-error")).toContainText("LÖSCHEN");

  await page.getByLabel("Zur Bestätigung LÖSCHEN eintippen").fill("LÖSCHEN");
  await page.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Konto ist gelöscht" })).toBeVisible();
});

test("Trainer ohne Co-Trainer: Konto löschen entfernt auch das Team", async ({ page, context, baseURL }) => {
  await actAs(context, baseURL!, newcomerId("del"));
  const teamName = `Löschteam ${Date.now().toString(36)}`;
  await page.goto("/start");
  await page.getByLabel("Teamname").fill(teamName);
  await page.getByLabel("Dein Name").fill("Lena Löschtest");
  await page.getByRole("button", { name: "Team erstellen" }).click();
  await expect(page).toHaveURL(/\/trainer/);

  await page.goto("/konto");
  await expect(page.getByText(/übernimmt er das Team/)).toBeVisible();
  await page.getByLabel("Zur Bestätigung LÖSCHEN eintippen").fill("löschen");
  await page.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Konto ist gelöscht" })).toBeVisible();

  // Danach ist man eine neue Person ohne Team
  await page.goto("/trainer");
  await expect(page.getByText(teamName)).toHaveCount(0);
});

test("Datenschutz und Impressum sind als Vorlage markiert", async ({ page }) => {
  for (const path of ["/datenschutz", "/impressum"]) {
    await page.goto(path);
    await expect(page.getByText(/Vorlage – vor der Veröffentlichung prüfen lassen/)).toBeVisible();
    await expect(page.locator("mark").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
  await page.goto("/");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Datenschutz" })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Impressum" })).toBeVisible();
});
