import { useId } from "react";
import type { DiagramPath, DiagramPoint, ExerciseDiagram } from "../../data/diagrams";

// Schematisches Eisfeld (200 × 85 Fuss) mit Spielern und Wegen. Rein serverseitig gerendert (SVG).

const W = 200;
const H = 85;
const R = 28; // Eckradius

const COLORS = {
  board: "#475569",
  red: "#dc2626",
  blue: "#2563eb",
  crease: "#bfdbfe",
  team: "#1d4f7a",
  opponent: "#be123c",
  path: "#0f172a",
};

/** Glatte Linie durch alle Punkte (Catmull-Rom als kubische Bézierkurven) */
export function smoothPath(points: DiagramPoint[]): string {
  if (points.length < 2) return "";
  const [first] = points;
  let d = `M${first[0]} ${first[1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1: DiagramPoint = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: DiagramPoint = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const r = (n: number) => Math.round(n * 10) / 10;

function Rink() {
  const circles: DiagramPoint[] = [[31, 20.5], [31, 64.5], [169, 20.5], [169, 64.5]];
  const dots: DiagramPoint[] = [[80, 20.5], [80, 64.5], [120, 20.5], [120, 64.5]];
  return (
    <g>
      <rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={R} fill="#ffffff" stroke={COLORS.board} strokeWidth={1.2} />
      <line x1={11} y1={2} x2={11} y2={H - 2} stroke={COLORS.red} strokeWidth={0.5} />
      <line x1={189} y1={2} x2={189} y2={H - 2} stroke={COLORS.red} strokeWidth={0.5} />
      <line x1={75} y1={0.5} x2={75} y2={H - 0.5} stroke={COLORS.blue} strokeWidth={1.4} />
      <line x1={125} y1={0.5} x2={125} y2={H - 0.5} stroke={COLORS.blue} strokeWidth={1.4} />
      <line x1={100} y1={0.5} x2={100} y2={H - 0.5} stroke={COLORS.red} strokeWidth={1.4} strokeDasharray="3 1.5" />
      <circle cx={100} cy={42.5} r={15} fill="none" stroke={COLORS.blue} strokeWidth={0.5} />
      {circles.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={15} fill="none" stroke={COLORS.red} strokeWidth={0.5} />
          <circle cx={x} cy={y} r={1} fill={COLORS.red} />
        </g>
      ))}
      {dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1} fill={COLORS.red} />
      ))}
      {[11, 189].map((x) => (
        <g key={x}>
          <path d={x < 100 ? `M${x} 38.5 A6 6 0 0 1 ${x} 46.5` : `M${x} 38.5 A6 6 0 0 0 ${x} 46.5`} transform={`translate(${x < 100 ? 0 : 0} 0)`} fill={COLORS.crease} stroke={COLORS.red} strokeWidth={0.4} />
          <rect x={x < 100 ? x - 3.3 : x} y={39.5} width={3.3} height={6} fill="none" stroke={COLORS.red} strokeWidth={0.6} />
        </g>
      ))}
    </g>
  );
}

function PathLine({ path, markerId }: { path: DiagramPath; markerId: string }) {
  const d = smoothPath(path.points);
  const common = { d, fill: "none", stroke: COLORS.path, markerEnd: `url(#${markerId}-${path.kind === "shot" ? "shot" : "arrow"})` };
  switch (path.kind) {
    case "pass":
      return <path {...common} strokeWidth={0.8} strokeDasharray="2.2 1.6" />;
    case "shot":
      return <path {...common} strokeWidth={1.6} />;
    case "back":
      return <path {...common} strokeWidth={0.9} strokeDasharray="0.6 1.4" strokeLinecap="round" />;
    default:
      return <path {...common} strokeWidth={0.9} />;
  }
}

export function RinkDiagram({ diagram, title, className = "" }: { diagram: ExerciseDiagram; title: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const viewBox = diagram.view === "half" ? `99 0 ${W - 99} ${H}` : `0 0 ${W} ${H}`;
  return (
    <svg viewBox={viewBox} role="img" aria-labelledby={`${id}-t ${id}-d`} className={`h-auto w-full ${className}`}>
      <title id={`${id}-t`}>{`Skizze: ${title}`}</title>
      <desc id={`${id}-d`}>{diagram.caption}</desc>
      <defs>
        <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX={8} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={COLORS.path} />
        </marker>
        <marker id={`${id}-shot`} viewBox="0 0 10 10" refX={8} refY={5} markerWidth={3} markerHeight={3} orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={COLORS.path} />
        </marker>
      </defs>
      <Rink />
      {diagram.paths.map((p, i) => (
        <PathLine key={i} path={p} markerId={id} />
      ))}
      {diagram.markers.map((m, i) => {
        const [x, y] = m.at;
        switch (m.kind) {
          case "cone":
            return <path key={i} d={`M${x} ${y - 2.4} L${x + 2} ${y + 1.6} L${x - 2} ${y + 1.6} z`} fill="#f97316" />;
          case "puck":
            return <circle key={i} cx={x} cy={y} r={1.1} fill="#0f172a" />;
          case "goalie":
            return (
              <g key={i}>
                <rect x={x - 2.6} y={y - 2.6} width={5.2} height={5.2} rx={1} fill="#ffffff" stroke={COLORS.team} strokeWidth={0.8} />
                <text x={x} y={y + 1.3} textAnchor="middle" fontSize={3.6} fontWeight={700} fill={COLORS.team}>G</text>
              </g>
            );
          default: {
            const color = m.kind === "opponent" ? COLORS.opponent : m.kind === "coach" ? "#334155" : COLORS.team;
            const label = m.label ?? (m.kind === "opponent" ? "×" : "");
            return (
              <g key={i}>
                <circle cx={x} cy={y} r={3} fill={m.kind === "opponent" ? "#ffffff" : color} stroke={color} strokeWidth={0.8} />
                {label && (
                  <text x={x} y={y + 1.2} textAnchor="middle" fontSize={label.length > 1 ? 2.6 : 3.4} fontWeight={700} fill={m.kind === "opponent" ? color : "#ffffff"}>
                    {label}
                  </text>
                )}
              </g>
            );
          }
        }
      })}
    </svg>
  );
}

/** Kleine Legende unter der Skizze */
export function DiagramLegend() {
  const item = (svg: React.ReactNode, label: string) => (
    <span className="inline-flex items-center gap-1">
      <svg viewBox="0 0 16 6" className="h-2 w-5" aria-hidden>{svg}</svg>
      {label}
    </span>
  );
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
      {item(<line x1={0} y1={3} x2={16} y2={3} stroke="#0f172a" strokeWidth={1.2} />, "Laufweg")}
      {item(<line x1={0} y1={3} x2={16} y2={3} stroke="#0f172a" strokeWidth={1.2} strokeDasharray="3 2" />, "Pass")}
      {item(<line x1={0} y1={3} x2={16} y2={3} stroke="#0f172a" strokeWidth={2.6} />, "Schuss")}
      {item(<line x1={0} y1={3} x2={16} y2={3} stroke="#0f172a" strokeWidth={1.4} strokeDasharray="0.5 2" strokeLinecap="round" />, "rückwärts")}
    </p>
  );
}
