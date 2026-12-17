import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { actAs } from "./helpers";

// Automatische Barrierefreiheits-Prüfung (axe-core, WCAG 2.1 AA): Kontraste, Labels, Rollen, Namen.
async function audit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = result.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`,
  );
  expect(summary, `Barrierefreiheit auf ${path}`).toEqual([]);
}

test.describe("Barrierefreiheit Trainer", () => {
  test.beforeEach(async ({ context, baseURL }) => actAs(context, baseURL!, "u-coach"));
  for (const path of ["/", "/trainer", "/trainer/team", "/trainer/statistik", "/uebungen", "/status", "/offline", "/konto", "/preise", "/datenschutz", "/impressum"]) {
    test(path, async ({ page }) => audit(page, path));
  }
  test("Trainingsdetail und Planeditor", async ({ page }) => {
    await page.goto("/trainer");
    const href = await page.locator('a[href^="/trainer/trainings/"]:visible').first().getAttribute("href");
    await audit(page, href!);
    await audit(page, `${href}/plan`);
    await page.getByRole("button", { name: /Plan erstellen|Neu generieren/ }).click();
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

test.describe("Barrierefreiheit Spieler und Neue", () => {
  test("Spieler: Trainings", async ({ page, context, baseURL }) => {
    await actAs(context, baseURL!, "u-p-3");
    await audit(page, "/trainings");
  });
  test("Neue Person: Start und Beitritt", async ({ page, context, baseURL }) => {
    await actAs(context, baseURL!, "u-new-a11y");
    await audit(page, "/start");
    await audit(page, "/beitreten/EHC4DM");
  });
  test("Login", async ({ page }) => audit(page, "/login"));
});

test("Tastatur: Spieler kann sich nur mit der Tastatur anmelden", async ({ page, context, baseURL }) => {
  await actAs(context, baseURL!, "u-p-4");
  await page.goto("/trainings");
  const button = page.getByRole("button", { name: /^(Anmelden|✓ Dabei)$/ }).first();
  await button.focus();
  await expect(button).toBeFocused();
  const before = await button.getAttribute("aria-pressed");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "✓ Dabei" }).first()).toBeVisible();
  expect(before === "true" || (await page.getByRole("button", { name: "✓ Dabei" }).count()) > 0).toBe(true);
});

test("Tastatur: Fokus ist sichtbar und Sprunglink führt zum Inhalt", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Zum Inhalt springen" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#inhalt")).toBeFocused();
  // Nächster Tab landet auf einem Element mit sichtbarem Fokusrahmen
  await page.keyboard.press("Tab");
  // Im Dev-Modus hängt Next.js ein eigenes Overlay an, das überspringen wir
  if (await page.evaluate(() => document.activeElement?.tagName === "NEXTJS-PORTAL")) await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    const ok = s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? "outline" : s.boxShadow !== "none" ? "shadow" : "none";
    return ok === "none" ? `none: ${el.outerHTML.slice(0, 120)} ${s.outlineStyle} ${s.outlineWidth}` : ok;
  });
  expect(outline).toMatch(/^(outline|shadow)$/);
});

test("Übungsskizzen sind beschriftet und barrierefrei", async ({ page }) => {
  await page.goto("/uebungen");
  const summary = page.locator("summary", { hasText: "Skizze anzeigen" }).first();
  await summary.click();
  const svg = page.getByRole("img", { name: /^Skizze: / }).first();
  await expect(svg).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
