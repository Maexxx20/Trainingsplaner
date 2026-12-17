import { connection } from "next/server";
import { getRepository } from "@/lib/data";

// Datenexport (Auskunft und Datenherausgabe nach revDSG): alle eigenen Daten als JSON-Datei.
export async function GET() {
  await connection();
  const repo = await getRepository();
  const user = await repo.getCurrentUser();
  if (!user) return Response.json({ ok: false, error: "Bitte zuerst anmelden." }, { status: 401 });
  try {
    const data = await repo.exportMyData();
    const date = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="eistraining-meine-daten-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ ok: false, error: "Export fehlgeschlagen. Bitte später nochmals." }, { status: 500 });
  }
}
