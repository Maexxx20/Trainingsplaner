import Link from "next/link";
import { EmptyState } from "./empty-state";

export function NotSignedIn({ need }: { need: "player" | "coach" }) {
  return (
    <EmptyState title={need === "coach" ? "Diese Seite ist für Trainer." : "Diese Seite ist für Spieler."}>
      <p>
        {need === "coach"
          ? "Wechsle oben auf die Rolle „Trainer“ oder melde dich mit einem Trainerkonto an."
          : "Wechsle oben auf einen Spieler oder melde dich mit deinem Spielerkonto an."}
      </p>
      <Link href="/" className="btn-secondary mt-4">
        Zur Startseite
      </Link>
    </EmptyState>
  );
}
