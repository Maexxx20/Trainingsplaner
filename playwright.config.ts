import { defineConfig, devices } from "@playwright/test";

// End-to-End-Tests im Mock-Modus (keine Datenbank, keine externen Dienste).
// Lokal: `npm run e2e` startet `next dev` auf Port 3100 (oder nutzt einen laufenden Server).
// In CI wird vorher gebaut und `next start` verwendet.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  // Der Mock-Speicher ist pro Server-Prozess global: Tests laufen nacheinander.
  workers: 1,
  fullyParallel: false,
  retries: isCI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "de-CH",
    timezoneId: "Europe/Zurich",
    trace: "off",
    launchOptions: process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH } : undefined,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: isCI ? `npx next start -p ${PORT}` : `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
    env: { DATA_SOURCE: "mock", ANTHROPIC_API_KEY: "", NEXT_PUBLIC_SITE_URL: "" },
  },
});
