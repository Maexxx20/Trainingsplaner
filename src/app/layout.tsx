import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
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
        <Suspense fallback={<div className="h-16 border-b border-slate-200 bg-white" />}>
          <SiteHeader />
        </Suspense>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="no-print border-t border-slate-200 py-6 text-center text-xs text-slate-500">
          Eistraining · MVP
        </footer>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
