import { isPlaceholder } from "@/lib/legal";

/** Zeigt einen Wert; Platzhalter werden gelb markiert, damit nichts vergessen geht. */
export function V({ children }: { children: string }) {
  return isPlaceholder(children) ? (
    <mark className="rounded bg-amber-200 px-1 text-amber-950">{children}</mark>
  ) : (
    <>{children}</>
  );
}

export function ReviewNotice() {
  return (
    <div role="note" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-bold">⚠️ Vorlage – vor der Veröffentlichung prüfen lassen</p>
      <p className="mt-1">
        Dieser Text ist ein Entwurf und keine Rechtsberatung. Gelb markierte Stellen sind Platzhalter. Bitte alle Angaben
        ergänzen und den Text vor dem Einsatz mit echten Nutzern von einer Fachperson (Datenschutz/Recht) prüfen lassen.
      </p>
    </div>
  );
}
