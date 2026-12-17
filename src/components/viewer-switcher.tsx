"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { setViewerAction } from "@/app/actions";

export function ViewerSwitcher({
  current,
  options,
}: {
  current: string;
  options: { value: string; label: string }[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const pathname = usePathname();
  return (
    <form ref={formRef} action={setViewerAction} className="flex items-center gap-2">
      <label htmlFor="viewer" className="hidden text-xs font-medium text-slate-500 sm:block">
        Demo-Rolle
      </label>
      <input type="hidden" name="redirectTo" value={roleHome(current, pathname)} />
      <select
        id="viewer"
        name="viewer"
        defaultValue={current}
        key={current}
        onChange={(e) => {
          const form = formRef.current;
          if (!form) return;
          const target = form.elements.namedItem("redirectTo") as HTMLInputElement;
          target.value = roleHome(e.target.value, pathname);
          form.requestSubmit();
        }}
        className="min-h-10 max-w-[13rem] rounded-xl border border-slate-300 bg-white px-2 text-sm"
      >
        {options.map((o) => (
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
  if (pathname === "/" || pathname.startsWith("/uebungen")) return pathname;
  return viewer === "coach" ? "/trainer" : "/trainings";
}
