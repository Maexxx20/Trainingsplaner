"use client";

import { useEffect } from "react";

/** Registriert den Service Worker (nur im Produktionsbuild, damit die Entwicklung nicht cached). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}
