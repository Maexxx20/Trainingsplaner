import Link from "next/link";
import { connection } from "next/server";
import { setLocaleAction } from "@/app/actions";
import { LOCALE_NAMES, LOCALE_STATUS, LOCALE_TAGS, LOCALES } from "@/i18n/config";
import { getServerMessages } from "@/i18n/server";

export async function SiteFooter() {
  await connection();
  const { locale, m } = await getServerMessages();
  return (
    <footer lang={LOCALE_TAGS[locale]} className="no-print border-t border-slate-200 py-6 text-center text-xs text-slate-600">
      <nav aria-label={m.footer.label} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <span>{m.common.appName}</span>
        <Link href="/preise" className="hover:underline">{m.footer.pricing}</Link>
        <Link href="/datenschutz" className="hover:underline">{m.footer.privacy}</Link>
        <Link href="/impressum" className="hover:underline">{m.footer.imprint}</Link>
        <form action={setLocaleAction} className="flex items-center gap-1" aria-label={m.footer.language}>
          {LOCALES.map((l) => (
            <button
              key={l}
              name="locale"
              value={l}
              lang={LOCALE_TAGS[l]}
              aria-pressed={l === locale}
              className={`rounded px-1.5 py-0.5 ${l === locale ? "bg-slate-200 font-semibold text-slate-900" : "hover:underline"}`}
            >
              {LOCALE_NAMES[l]}
              {LOCALE_STATUS[l] === "struktur" ? " (bêta)" : ""}
            </button>
          ))}
        </form>
      </nav>
      {m.footer.partial && <p className="mt-2">{m.footer.partial}</p>}
    </footer>
  );
}
