import type { Attendance, AttendanceStatus, Player, Training } from "./types";

export interface AttendanceSummary {
  skatersYes: Player[];
  goaliesYes: Player[];
  declined: Player[];
  pending: Player[];
  statusByPlayer: Map<string, AttendanceStatus>;
}

const byName = (a: Player, b: Player) =>
  a.lastName.localeCompare(b.lastName, "de") || a.firstName.localeCompare(b.firstName, "de");

export function summarizeAttendance(training: Training, players: Player[], attendance: Attendance[]): AttendanceSummary {
  const statusByPlayer = new Map<string, AttendanceStatus>();
  for (const a of attendance) if (a.trainingId === training.id) statusByPlayer.set(a.playerId, a.status);
  const sorted = [...players].sort(byName);
  return {
    skatersYes: sorted.filter((p) => p.role === "skater" && statusByPlayer.get(p.id) === "yes"),
    goaliesYes: sorted.filter((p) => p.role === "goalie" && statusByPlayer.get(p.id) === "yes"),
    declined: sorted.filter((p) => statusByPlayer.get(p.id) === "no"),
    pending: sorted.filter((p) => !statusByPlayer.has(p.id)),
    statusByPlayer,
  };
}

export function playerName(p: Player): string {
  return `${p.firstName} ${p.lastName}`;
}
