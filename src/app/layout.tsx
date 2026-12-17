import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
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
        <Suspense fallback={<footer className="no-print h-16 border-t border-slate-200" />}>
          <SiteFooter />
        </Suspense>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
