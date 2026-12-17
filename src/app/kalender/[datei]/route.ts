import { type NextRequest } from "next/server";
import { getRepository } from "@/lib/data";
import { buildIcs } from "@/lib/ics";
import { requestSiteUrl } from "@/lib/site-url";

// Kalender-Abo: /kalender/<geheimer-token>.ics, ohne Login (Kalender-Apps senden keine Cookies).
export async function GET(_req: NextRequest, ctx: RouteContext<"/kalender/[datei]">) {
  const { datei } = await ctx.params;
  const token = datei.replace(/\.ics$/i, "");
  if (!/^[a-z0-9]{24,64}$/i.test(token)) return new Response("Kalender nicht gefunden.", { status: 404 });
  const repo = await getRepository();
  let feed;
  try {
    feed = await repo.getCalendarFeed(token);
  } catch {
    return new Response("Kalender ist gerade nicht verfügbar.", { status: 503, headers: { "Retry-After": "600" } });
  }
  if (!feed) return new Response("Kalender nicht gefunden. Vielleicht wurde der Link erneuert.", { status: 404 });
  const ics = buildIcs({ ...feed, siteUrl: await requestSiteUrl() });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="eistraining.ics"`,
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
}
