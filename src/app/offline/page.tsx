import type { Metadata } from "next";
import { OfflinePlanView } from "@/components/offline-plan-view";

export const metadata: Metadata = { title: "Letzter Plan – Eistraining" };

/** Statische Seite: wird vom Service Worker vorab gespeichert und funktioniert ohne Netz. */
export default function OfflinePage() {
  return <OfflinePlanView />;
}
