import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">Eistraining</h1>
      <Link href="/uebungen" className="btn-primary">Übungen ansehen</Link>
    </div>
  );
}
