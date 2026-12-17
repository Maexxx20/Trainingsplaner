import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="text-xl font-bold">Seite nicht gefunden</h1>
      <p className="mt-2 text-sm text-slate-600">Dieses Training oder diese Seite gibt es nicht (mehr).</p>
      <Link href="/" className="btn-secondary mt-4">Zur Startseite</Link>
    </div>
  );
}
