import type { Metadata } from "next";
import { LEGAL } from "@/lib/legal";
import { ReviewNotice, V } from "@/components/legal-text";

export const metadata: Metadata = { title: "Impressum – Eistraining" };

export default function ImpressumPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <ReviewNotice />
      <h1 className="text-2xl font-bold tracking-tight">Impressum</h1>
      <section className="space-y-1">
        <h2 className="font-semibold">Betreiberin / Betreiber</h2>
        <p><V>{LEGAL.operatorName}</V></p>
        <p><V>{LEGAL.legalForm}</V></p>
        <p><V>{LEGAL.street}</V></p>
        <p><V>{LEGAL.zipCity}</V>, {LEGAL.country}</p>
      </section>
      <section className="space-y-1">
        <h2 className="font-semibold">Kontakt</h2>
        <p>E-Mail: <V>{LEGAL.email}</V></p>
      </section>
      <section className="space-y-1">
        <h2 className="font-semibold">Unternehmens-Identifikationsnummer</h2>
        <p><V>{LEGAL.uid}</V></p>
      </section>
      <section className="space-y-2 text-sm text-slate-700">
        <h2 className="text-base font-semibold text-slate-900">Haftung</h2>
        <p>
          Die Inhalte dieser App werden mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität, insbesondere der
          Übungsbeschreibungen und automatisch erstellten Trainingspläne, wird keine Gewähr übernommen. Trainerinnen und Trainer
          entscheiden selbst, welche Übungen für ihre Spielerinnen und Spieler geeignet und sicher sind.
        </p>
        <p>Für Inhalte verlinkter externer Seiten sind ausschliesslich deren Betreiber verantwortlich.</p>
      </section>
    </article>
  );
}
