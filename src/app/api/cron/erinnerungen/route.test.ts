import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/reminder-source", () => ({
  ReminderSetupError: class extends Error {},
  loadReminderJobs: async () => [],
}));

const { GET } = await import("./route");

afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("/api/cron/erinnerungen", () => {
  it("ist aus, solange CRON_SECRET fehlt", async () => {
    const res = await GET(new Request("http://x/api/cron/erinnerungen"));
    expect(res.status).toBe(503);
  });

  it("lehnt falsches Geheimnis ab", async () => {
    process.env.CRON_SECRET = "ein-langes-geheimnis-123";
    const res = await GET(new Request("http://x/api/cron/erinnerungen", { headers: { authorization: "Bearer falsch" } }));
    expect(res.status).toBe(401);
  });

  it("läuft mit richtigem Geheimnis und meldet, dass nichts verschickt wird", async () => {
    process.env.CRON_SECRET = "ein-langes-geheimnis-123";
    const res = await GET(new Request("http://x/api/cron/erinnerungen?tag=2030-01-15", { headers: { authorization: "Bearer ein-langes-geheimnis-123" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, day: "2030-01-15", delivers: false, sent: 0 });
  });
});
