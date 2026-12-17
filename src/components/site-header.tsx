import Link from "next/link";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { ViewerSwitcher } from "./viewer-switcher";
import { signOutAction } from "@/app/actions";
import { ROLE_LABELS } from "@/lib/labels";

export async function SiteHeader() {
  await connection();
  const repo = getRepository();
  const viewer = await repo.getViewer();
  const players = viewer ? await repo.listPlayers(viewer.teamId) : [];

  const links =
    viewer?.kind === "coach"
      ? [
          { href: "/trainer", label: "Trainings" },
          { href: "/uebungen", label: "Übungen" },
        ]
      : viewer?.kind === "player"
        ? [
            { href: "/trainings", label: "Meine Trainings" },
            { href: "/uebungen", label: "Übungen" },
          ]
        : [{ href: "/uebungen", label: "Übungen" }];

  return (
    <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-slate-900">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-ice-600 text-sm text-white">
            ET
          </span>
          Eistraining
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {repo.source === "mock" ? (
            <ViewerSwitcher
              current={viewer?.kind === "player" ? viewer.player.id : "coach"}
              options={[
                { value: "coach", label: "Trainer" },
                ...players.map((p) => ({
                  value: p.id,
                  label: `${p.firstName} ${p.lastName} (${ROLE_LABELS[p.role]})`,
                })),
              ]}
            />
          ) : viewer ? (
            <form action={signOutAction} className="flex items-center gap-2 text-sm text-slate-600">
              <span className="hidden sm:inline">{viewer.name}</span>
              <button className="btn-ghost">Abmelden</button>
            </form>
          ) : (
            <Link href="/login" className="btn-secondary">
              Anmelden
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
