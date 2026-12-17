"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="text-xl font-bold">Etwas ist schiefgelaufen</h1>
      <p className="mt-2 text-sm text-slate-600">{error.message || "Bitte später nochmals versuchen."}</p>
      <button className="btn-secondary mt-4" onClick={reset}>Nochmals versuchen</button>
    </div>
  );
}
