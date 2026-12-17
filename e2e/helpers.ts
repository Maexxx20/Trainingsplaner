import { expect, type BrowserContext, type Page } from "@playwright/test";

/** Im Mock-Modus wird die Person über ein Cookie gewählt. "u-new-…" = neue Person ohne Team. */
export async function actAs(context: BrowserContext, baseURL: string, userId: string) {
  await context.addCookies([{ name: "demo_viewer", value: userId, url: baseURL }]);
}

export function newcomerId(prefix: string) {
  return `u-new-${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Datum in n Tagen als YYYY-MM-DD (Zürich) */
export function inDays(n: number) {
  const d = new Date(Date.now() + n * 86_400_000);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
}

/** Keine horizontale Scrollleiste (wichtig auf 375 px) */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "Seite ist breiter als der Bildschirm").toBeLessThanOrEqual(1);
}
