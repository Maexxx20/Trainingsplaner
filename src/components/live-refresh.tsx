"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Lädt die Seite regelmässig neu, solange sie sichtbar ist (einfacher "Live"-Zähler). */
export function LiveRefresh({ intervalMs = 15000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);
  return null;
}
