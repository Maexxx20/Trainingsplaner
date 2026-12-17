import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { ReviewNotice, V } from "@/components/legal-text";

export const metadata: Metadata = { title: "Datenschutzerklärung – Eistraining" };

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-2 text-lg font-semibold text-slate-900">{children}</h2>;
}

export default function DatenschutzPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 text-slate-700">
      <ReviewNotice />
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Datenschutzerklärung</h1>
      <p className="text-sm">Stand: <V>{LEGAL.lastUpdated}</V></p>
      <p>
        Diese Erklärung beschreibt, welche Personendaten Eistraining bearbeitet, wozu und welche Rechte du hast. Massgebend ist
        das Schweizer Datenschutzgesetz (revDSG). Soweit die EU-Datenschutz-Grundverordnung (DSGVO) anwendbar ist, gelten
        zusätzlich deren Bestimmungen.
      </p>

      <H>1. Verantwortlich</H>
      <p>
        <V>{LEGAL.operatorName}</V>, <V>{LEGAL.street}</V>, <V>{LEGAL.zipCity}</V>, {LEGAL.country}. E-Mail:{" "}
        <V>{LEGAL.email}</V>.
      </p>
      <p className="text-sm">
        Für die Daten eines Teams (Kader, Trainings, Anmeldungen) ist zusätzlich der Verein bzw. die Trainerin oder der
        Trainer verantwortlich, die das Team in Eistraining führen. Eistraining stellt dafür die Software bereit.
      </p>

      <H>2. Welche Daten wir bearbeiten</H>
      <ul className="list-disc space-y-1 pl-5">
        <li><strong>Konto:</strong> E-Mail-Adresse, Zeitpunkt der Registrierung und des letzten Logins.</li>
        <li><strong>Teamdaten:</strong> Vor- und Nachname, Rolle (Feldspieler/Goalie), Rückennummer, Teamzugehörigkeit, bei Trainern ein Anzeigename.</li>
        <li><strong>Trainingsdaten:</strong> Trainingstermine, Ort, An- und Abmeldungen, Trainingspläne, Vorlagen, eigene Übungen.</li>
        <li><strong>Importierte Kontakte:</strong> E-Mail-Adressen, die ein Trainer per CSV-Import erfasst. Sichtbar nur für Trainer des Teams.</li>
        <li><strong>Technische Daten:</strong> IP-Adresse und Zeitpunkt von Anfragen (Server-Protokolle des Hostings, kurzzeitig zur Missbrauchsabwehr).</li>
      </ul>
      <p>Wir bearbeiten keine besonders schützenswerten Personendaten (z. B. Gesundheitsdaten) und erstellen keine Persönlichkeitsprofile.</p>

      <H>3. Zweck</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>Betrieb der App: An- und Abmeldungen, Trainingsplanung, Statistik für Trainer.</li>
        <li>Login per E-Mail-Link (Magic Link).</li>
        <li>Sicherheit und Missbrauchsabwehr (z. B. Begrenzung von Anmeldeversuchen).</li>
        <li>Falls künftig angeboten: Abwicklung eines kostenpflichtigen Abos.</li>
      </ul>
      <p className="text-sm">
        Rechtsgrundlage nach DSGVO, soweit anwendbar: Vertragserfüllung (Art. 6 Abs. 1 lit. b) und berechtigte Interessen
        (Art. 6 Abs. 1 lit. f) an einem sicheren Betrieb.
      </p>

      <H>4. Wer die Daten sieht</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>Trainer eines Teams sehen Kader, Anmeldungen und Statistik ihres Teams.</li>
        <li>Spieler sehen die Trainings, die Kaderliste und die Anmeldungen ihres Teams, nicht aber E-Mail-Adressen.</li>
        <li>Wer einen geteilten Plan-Link oder Kalender-Link erhält, sieht nur Termine bzw. den Plan, keine Namen.</li>
      </ul>

      <H>5. Auftragsbearbeiter und Bekanntgabe ins Ausland</H>
      <p>Wir setzen folgende Dienstleister ein, die Daten in unserem Auftrag bearbeiten:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li><strong>Supabase</strong> (Datenbank, Login): Speicherort <V>{LEGAL.databaseRegion}</V>.</li>
        <li><strong>Vercel</strong> (Hosting der Webseite): Verarbeitung auch in den USA möglich.</li>
        <li><strong><V>{LEGAL.emailProvider}</V></strong> (Versand der Login-Mails).</li>
        <li>
          <strong>Anthropic</strong> (nur wenn ein Trainer den KI-Vorschlag nutzt): Übermittelt werden Eiszeit, Fokus, Anzahl
          Spieler, die Übungsliste und die freiwillige Notiz des Trainers, aber keine Namen oder E-Mail-Adressen. Verarbeitung in
          den USA.
        </li>
      </ul>
      <p className="text-sm">
        Bei Übermittlungen in Länder ohne angemessenes Datenschutzniveau (z. B. USA) stützen wir uns auf das Swiss-U.S. Data
        Privacy Framework, soweit der Anbieter zertifiziert ist, oder auf Standardvertragsklauseln.{" "}
        <V>[PRÜFEN: Zertifizierung bzw. Verträge der Anbieter]</V>
      </p>

      <H>6. Cookies</H>
      <p>
        Wir verwenden nur technisch notwendige Cookies: für die Anmeldung (Sitzung) und für den Demo-Modus «Live ausprobieren».
        Es gibt keine Werbe- oder Analyse-Cookies und kein Tracking. Auf dem Gerät gespeichert wird zudem der zuletzt
        gespeicherte Trainingsplan, damit er ohne Empfang lesbar ist.
      </p>

      <H>7. Aufbewahrung und Löschung</H>
      <p>
        Daten werden gespeichert, solange dein Konto besteht. Du kannst dein Konto jederzeit unter{" "}
        <Link href="/konto" className="underline">Mein Konto</Link> selbst löschen. Dabei werden dein Konto und deine
        Spielereinträge mit An- und Abmeldungen gelöscht. Server-Protokolle werden nach <V>[ANZAHL]</V> Tagen gelöscht.
        Gesetzliche Aufbewahrungspflichten (z. B. für Abo-Rechnungen) bleiben vorbehalten.
      </p>

      <H>8. Deine Rechte</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>Auskunft über deine Daten und Herausgabe in einem gängigen Format: unter <Link href="/konto" className="underline">Mein Konto</Link> als Datei herunterladen.</li>
        <li>Berichtigung unrichtiger Daten (Name und Rolle passt der Trainer an, oder du beim Beitritt).</li>
        <li>Löschung (siehe Ziffer 7) und Widerspruch gegen bestimmte Bearbeitungen.</li>
        <li>Beschwerde beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB), in der EU bei der zuständigen Aufsichtsbehörde.</li>
      </ul>
      <p>Für Anliegen erreichst du uns unter <V>{LEGAL.email}</V>.</p>

      <H>9. Datensicherheit</H>
      <p>
        Verbindungen sind verschlüsselt (HTTPS). Der Zugriff auf Daten ist in der Datenbank pro Team abgesichert (Row Level
        Security). Geheime Schlüssel liegen nur auf dem Server.
      </p>

      <H>10. Änderungen</H>
      <p>Wir passen diese Erklärung an, wenn sich die App oder die Rechtslage ändert. Es gilt die jeweils hier veröffentlichte Fassung.</p>
    </article>
  );
}
