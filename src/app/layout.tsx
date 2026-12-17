import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Link from "next/link";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { ServiceWorkerRegister } from "@/components/service-worker";

export const metadata: Metadata = {
  title: "Eistraining – Trainingsplaner für Eishockeyclubs",
  description: "An- und Abmeldungen fürs Training und automatische Trainingspläne für Amateur-Eishockeyteams.",
  applicationName: "Eistraining",
  appleWebApp: { capable: true, title: "Eistraining", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f679c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de-CH" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a
          href="#inhalt"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-ice-700 focus:shadow-lg"
        >
          Zum Inhalt springen
        </a>
        <Suspense fallback={<div className="h-16 border-b border-slate-200 bg-white" />}>
          <SiteHeader />
        </Suspense>
        <main id="inhalt" tabIndex={-1} className="mx-auto focus:outline-none w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="no-print border-t border-slate-200 py-6 text-center text-xs text-slate-600">
          <nav aria-label="Fusszeile" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            <span>Eistraining</span>
            <Link href="/preise" className="hover:underline">Preise</Link>
            <Link href="/datenschutz" className="hover:underline">Datenschutz</Link>
            <Link href="/impressum" className="hover:underline">Impressum</Link>
          </nav>
        </footer>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
