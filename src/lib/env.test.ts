import { describe, expect, it } from "vitest";
import { checkEnv } from "./env";

const by = (env: Record<string, string>) => Object.fromEntries(checkEnv(env).map((c) => [c.name, c]));

describe("checkEnv", () => {
  it("im Mock-Modus ist nichts Pflicht", () => {
    const r = by({ DATA_SOURCE: "mock" });
    expect(Object.values(r).every((c) => c.status === "ok" || c.status === "optional")).toBe(true);
  });

  it("im Supabase-Modus fehlen URL, Key und Site-URL", () => {
    const r = by({ DATA_SOURCE: "supabase" });
    expect(r.NEXT_PUBLIC_SUPABASE_URL.status).toBe("missing");
    expect(r.NEXT_PUBLIC_SUPABASE_ANON_KEY.status).toBe("missing");
    expect(r.NEXT_PUBLIC_SITE_URL.status).toBe("missing");
    expect(r.ANTHROPIC_API_KEY.status).toBe("optional");
  });

  it("erkennt falsche Formen, ohne den Wert zu verraten", () => {
    const r = by({ DATA_SOURCE: "supabase", NEXT_PUBLIC_SUPABASE_URL: "abcd.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "kurz", NEXT_PUBLIC_SITE_URL: "https://x.ch/" });
    expect(r.NEXT_PUBLIC_SUPABASE_URL.status).toBe("invalid");
    expect(r.NEXT_PUBLIC_SUPABASE_ANON_KEY.status).toBe("invalid");
    expect(r.NEXT_PUBLIC_SITE_URL.status).toBe("invalid");
    expect(JSON.stringify(r)).not.toContain("kurz\"");
  });

  it("vollständige Konfiguration ist ok", () => {
    const r = by({
      DATA_SOURCE: "supabase",
      NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(40),
      NEXT_PUBLIC_SITE_URL: "https://eistraining.ch",
    });
    expect(["DATA_SOURCE", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SITE_URL"].every((n) => r[n].status === "ok")).toBe(true);
  });

  it("ungültige Datenquelle", () => {
    expect(by({ DATA_SOURCE: "postgres" }).DATA_SOURCE.status).toBe("invalid");
  });
});
