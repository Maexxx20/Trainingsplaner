import Link from "next/link";

export const metadata = { title: "Konto gelöscht" };

export default function KontoGeloeschtPage() {
  return (
    <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
      <h1 className="text-xl font-bold">Dein Konto ist gelöscht</h1>
      <p className="text-slate-600">
        Deine persönlichen Daten wurden entfernt. Danke, dass du die App ausprobiert hast.
      </p>
      <Link href="/" className="btn-primary">
        Zur Startseite
      </Link>
    </div>
  );
}
