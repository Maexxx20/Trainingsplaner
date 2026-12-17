import { expect, test } from "@playwright/test";
import { actAs, expectNoHorizontalOverflow, inDays, newcomerId } from "./helpers";

// Wichtigster Ablauf: Trainer erstellt Team und Training, Spieler tritt per Code bei und meldet sich an,
// Trainer erstellt den Plan und speichert ihn.
test("Trainer erstellt Team, Spieler tritt bei und meldet sich an, Trainer plant", async ({ browser, baseURL }) => {
  const coachCtx = await browser.newContext();
  const coach = await coachCtx.newPage();
  await actAs(coachCtx, baseURL!, newcomerId("c"));
  const teamName = `E2E Team ${Date.now().toString(36)}`;

  // 1. Trainer erstellt ein Team
  await coach.goto("/start");
  await coach.getByLabel("Teamname").fill(teamName);
  await coach.getByLabel("Club (optional)").fill("EHC Test");
  await coach.getByLabel("Dein Name").fill("Petra Trainer");
  await expectNoHorizontalOverflow(coach);
  await coach.getByRole("button", { name: "Team erstellen" }).click();
  await expect(coach).toHaveURL(/\/trainer/);

  // Teamcode auf der Team-Seite ablesen
  await coach.goto("/trainer/team");
  await expect(coach.getByRole("heading", { level: 1 })).toBeVisible();
  const invite = await coach.getByLabel("Einladungslink", { exact: true }).inputValue();
  const code = invite.split("/beitreten/")[1];
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  // 2. Trainer erfasst ein Training in 3 Tagen
  await coach.goto("/trainer");
  await coach.getByRole("button", { name: "+ Training erfassen" }).click();
  await coach.getByLabel("Datum").fill(inDays(3));
  await coach.getByLabel("Startzeit").fill("19:30");
  await coach.getByRole("button", { name: "Training speichern" }).click();
  await expect(coach.getByRole("status").filter({ hasText: "Training gespeichert" })).toBeVisible();

  // 3. Spieler tritt per Code bei (eigener Browser)
  const playerCtx = await browser.newContext();
  const player = await playerCtx.newPage();
  await actAs(playerCtx, baseURL!, newcomerId("p"));
  await player.goto("/start");
  await player.getByLabel("Teamcode").fill(code);
  await player.getByRole("button", { name: "Weiter" }).click();
  await expect(player.getByRole("main").getByText(teamName).first()).toBeVisible();
  await player.getByLabel("Vorname").fill("Mia");
  await player.getByLabel("Nachname").fill("Spielerin");
  await expectNoHorizontalOverflow(player);
  await player.getByRole("button", { name: "Team beitreten" }).click();
  await expect(player).toHaveURL(/\/trainings/);

  // 4. Spieler meldet sich fürs Training an
  const signUp = player.getByRole("button", { name: "Anmelden", exact: true }).first();
  await signUp.click();
  await expect(player.getByRole("button", { name: "✓ Dabei" }).first()).toBeVisible();
  await expectNoHorizontalOverflow(player);

  // 5. Trainer sieht die Anmeldung, erstellt den Plan und speichert ihn
  await coach.goto("/trainer");
  await coach.locator('a[href^="/trainer/trainings/"]:visible').first().click();
  await expect(coach.getByRole("main").getByText("Mia Spielerin").first()).toBeVisible();
  await coach.getByRole("link", { name: "Trainingsplan erstellen" }).click();
  await coach.getByRole("button", { name: "Plan erstellen" }).click();
  // Mit 1 Spieler gibt es evtl. wenige Übungen; ein Plan oder eine klare Meldung muss erscheinen
  const save = coach.getByRole("button", { name: "Plan speichern" });
  await expect(save).toBeVisible();
  await expectNoHorizontalOverflow(coach);
  await save.click();
  await expect(coach.getByRole("button", { name: "✓ Gespeichert" })).toBeVisible();

  // Nach dem Neuladen ist der Plan gespeichert
  await coach.reload();
  await expect(coach.getByRole("button", { name: "✓ Gespeichert" })).toBeVisible();

  await coachCtx.close();
  await playerCtx.close();
});
