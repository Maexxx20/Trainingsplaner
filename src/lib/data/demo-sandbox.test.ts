import { describe, expect, it } from "vitest";
import { SANDBOX_IDLE_MS, SANDBOX_LIMIT, SANDBOX_MAX_AGE_MS, isValidSandboxId, newSandboxId, resetSandbox, sandboxCount, sandboxDb } from "./demo-sandbox";

describe("Demo-Sandbox", () => {
  it("erzeugt gültige, zufällige IDs", () => {
    const a = newSandboxId();
    expect(isValidSandboxId(a)).toBe(true);
    expect(newSandboxId()).not.toBe(a);
    expect(isValidSandboxId("../etc")).toBe(false);
    expect(isValidSandboxId(undefined)).toBe(false);
  });

  it("jede Sandbox hat ihren eigenen Speicher", () => {
    const a = sandboxDb("aaaaaaaaaaaaaaaaaaaa");
    const b = sandboxDb("bbbbbbbbbbbbbbbbbbbb");
    a.teams[0].name = "Geändert";
    expect(b.teams[0].name).not.toBe("Geändert");
    expect(sandboxDb("aaaaaaaaaaaaaaaaaaaa").teams[0].name).toBe("Geändert");
  });

  it("Zurücksetzen und Ablauf liefern frische Daten", () => {
    const id = "cccccccccccccccccccc";
    const t0 = Date.now();
    sandboxDb(id, t0).teams[0].name = "X";
    resetSandbox(id);
    expect(sandboxDb(id, t0).teams[0].name).not.toBe("X");
    sandboxDb(id, t0).teams[0].name = "Y";
    expect(sandboxDb(id, t0 + SANDBOX_IDLE_MS + 1).teams[0].name).not.toBe("Y");
    const t1 = t0 + SANDBOX_IDLE_MS + 1;
    sandboxDb(id, t1).teams[0].name = "Z";
    // regelmässig genutzt, aber nach MAX_AGE trotzdem zurückgesetzt
    let t = t1;
    while (t < t1 + SANDBOX_MAX_AGE_MS) { t += SANDBOX_IDLE_MS / 2; sandboxDb(id, t); }
    expect(sandboxDb(id, t + 1).teams[0].name).not.toBe("Z");
  });

  it("begrenzt die Anzahl Sandboxen", () => {
    const now = Date.now() + 10 * SANDBOX_MAX_AGE_MS;
    for (let i = 0; i < SANDBOX_LIMIT + 20; i++) sandboxDb(`limit${String(i).padStart(16, "0")}`, now + i);
    expect(sandboxCount()).toBeLessThanOrEqual(SANDBOX_LIMIT);
  });
});
