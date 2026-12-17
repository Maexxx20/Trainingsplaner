import Link from "next/link";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { ViewerSwitcher } from "./viewer-switcher";
import { endDemoAction, resetSandboxAction, signOutAction } from "@/app/actions";
import { MockRepository } from "@/lib/data/mock-repository";
import { getServerMessages } from "@/i18n/server";
import { LOCALE_TAGS } from "@/i18n/config";

export async function SiteHeader() {
  await connection();
  const repo = await getRepository();
  const [viewer, user, { locale, m }] = await Promise.all([repo.getViewer(), repo.getCurrentUser(), getServerMessages()]);
  const n = m.nav;

  const links =
    viewer?.kind === "coach"
      ? [
          { href: "/trainer", label: n.trainings },
          { href: "/trainer/team", label: n.team },
          { href: "/trainer/statistik", label: n.stats },
          { href: "/uebungen", label: n.exercises },
          { href: "/konto", label: n.account },
        ]
      : viewer?.kind === "player"
        ? [
            { href: "/trainings", label: n.myTrainings },
            { href: "/uebungen", label: n.exercises },
            { href: "/konto", label: n.account },
          ]
        : user
          ? [
              { href: "/start", label: n.getStarted },
              { href: "/uebungen", label: n.exercises },
              { href: "/konto", label: n.account },
            ]
          : [{ href: "/uebungen", label: n.exercises }];

  const sandbox = repo instanceof MockRepository && repo.sandboxId !== null;

  return (
    <header lang={LOCALE_TAGS[locale]} className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      {sandbox && (
        <div className="border-b border-amber-200 bg-amber-50 text-amber-950">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-6">
            <p className="min-w-0 flex-1">
              <strong>{m.demo.label}</strong> {m.demo.banner}
            </p>
            <form action={resetSandboxAction}>
              <button className="rounded-lg px-2 py-1 font-medium underline-offset-2 hover:underline">{m.demo.reset}</button>
            </form>
            <form action={endDemoAction}>
              <button className="rounded-lg px-2 py-1 font-medium underline-offset-2 hover:underline">{m.demo.end}</button>
            </form>
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-slate-900">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-ice-600 text-sm text-white">
            ET
          </span>
          Eistraining
        </Link>
        <nav className="-mx-1 flex items-center gap-0.5 overflow-x-auto text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="shrink-0 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {repo.source === "mock" ? (
            <ViewerSwitcher
              current={user?.id ?? ""}
              currentIsNewcomer={!viewer}
              options={[
                ...(repo instanceof MockRepository ? repo.people() : []).map((p) => ({ value: p.userId, label: p.label })),
                { value: "new", label: m.demo.newPerson },
              ]}
            />
          ) : viewer ? (
            <form action={signOutAction} className="flex items-center gap-2 text-sm text-slate-600">
              <span className="hidden sm:inline">{viewer.name}</span>
              <button className="btn-ghost">{n.signOut}</button>
            </form>
          ) : (
            <Link href="/login" className="btn-secondary">
              {n.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
