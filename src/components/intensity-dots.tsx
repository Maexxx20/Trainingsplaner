import { INTENSITY_LABELS } from "@/lib/labels";

export function IntensityDots({ value }: { value: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1" title={`Intensität: ${INTENSITY_LABELS[value]}`}>
      <span className="sr-only">Intensität {INTENSITY_LABELS[value]}</span>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          aria-hidden
          className={`h-2 w-2 rounded-full ${i <= value ? (value === 3 ? "bg-rose-500" : value === 2 ? "bg-amber-500" : "bg-emerald-500") : "bg-slate-200"}`}
        />
      ))}
    </span>
  );
}
