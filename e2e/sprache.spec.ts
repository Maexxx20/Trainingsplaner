import { expect, test } from "@playwright/test";

test("Sprache wechseln: Französisch als Struktur, Deutsch bleibt Standard", async ({ page }) => {
  await page.goto("/uebungen");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("button", { name: "Deutsch" })).toHaveAttribute("aria-pressed", "true");

  await footer.getByRole("button", { name: /Français/ }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Exercices" })).toBeVisible();
  await expect(footer.getByText("Version française en préparation")).toBeVisible();
  await expect(footer.getByRole("link", { name: "Mentions légales" })).toBeVisible();

  await footer.getByRole("button", { name: "Deutsch" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Übungen" })).toBeVisible();
  await expect(footer.getByText("Version française en préparation")).toHaveCount(0);
});
