"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { setViewerAction } from "@/app/actions";

export function ViewerSwitcher({
  current,
  currentIsNewcomer,
  options,
}: {
  current: string;
  currentIsNewcomer: boolean;
  options: { value: string; label: string }[];
}) {
  const known = options.some((o) => o.value === current);
  const selected = known ? current : currentIsNewcomer ? "__current" : current;
  const allOptions = known || !currentIsNewcomer ? options : [{ value: "__current", label: "Neue Person (aktuell)" }, ...options];
  const formRef = useRef<HTMLFormElement>(null);
  const pathname = usePathname();
  return (
    <form ref={formRef} action={setViewerAction} className="flex items-center gap-2">
      <label htmlFor="viewer" className="sr-only text-xs font-medium text-slate-600 sm:not-sr-only">
        Demo-Rolle
      </label>
      <input type="hidden" name="redirectTo" value={pathname} />
      <select
        id="viewer"
        name="viewer"
        defaultValue={selected}
        key={selected}
        onChange={(e) => {
          const form = formRef.current;
          if (!form || e.target.value === "__current") return;
          const target = form.elements.namedItem("redirectTo") as HTMLInputElement;
          target.value = roleHome(e.target.value, pathname);
          form.requestSubmit();
        }}
        className="min-h-10 max-w-[13rem] rounded-xl border border-slate-300 bg-white px-2 text-sm"
      >
        {allOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </form>
  );
}

/** Nach dem Rollenwechsel auf eine passende Seite springen */
function roleHome(viewer: string, pathname: string): string {
  if (pathname === "/" || pathname.startsWith("/uebungen") || pathname.startsWith("/beitreten")) return pathname;
  void viewer;
  // /start leitet je nach Rolle weiter (Trainer, Spieler oder Onboarding)
  return "/start";
}
