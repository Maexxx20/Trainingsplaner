import type { Subscription } from "../plans";
import { EXERCISES } from "../../../data/exercises";
import { addDays, toZoned } from "../time";
import type { Attendance, Coach, CurrentUser, Exercise, Player, PlanTemplate, SavedPlan, Team, Training } from "../types";

export interface MockPlayer extends Player {
  userId: string | null;
  active: boolean;
  /** E-Mail-Erinnerungen (Standard: an) */
  remindersEnabled?: boolean;
}

export interface MockDb {
  teams: Team[];
  coachCodes: Record<string, string>;
  coaches: Coach[];
  users: CurrentUser[];
  players: MockPlayer[];
  trainings: Training[];
  attendance: Attendance[];
  exercises: Exercise[];
  plans: SavedPlan[];
  templates: PlanTemplate[];
  /** E-Mail-Adressen aus dem CSV-Import, nur für Trainer (playerId → E-Mail) */
  contacts: Record<string, string>;
  /** Abos pro Konto (userId → Abo) */
  subscriptions: Record<string, Subscription>;
  nextId: number;
}

/** Erfundene Adresse für Demo-Spieler (Erinnerungs-Vorschau); .local wird nie zugestellt */
function demoEmail(first: string, last: string): string {
  const ascii = (v: string) => v.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  return `${ascii(first)}.${ascii(last)}@demo.local`;
}

export const MOCK_TEAM_ID = "team-demo";
export const MOCK_COACH_USER = "u-coach";
export const MOCK_COACH2_USER = "u-coach2";

const ROSTER: Array<[string, string, "skater" | "goalie", number]> = [
  ["Luca", "Brunner", "goalie", 1],
  ["Noah", "Frei", "goalie", 30],
  ["Jonas", "Meier", "skater", 4],
  ["Elias", "Keller", "skater", 5],
  ["Simon", "Weber", "skater", 7],
  ["Fabian", "Huber", "skater", 9],
  ["Marco", "Schmid", "skater", 10],
  ["Nico", "Steiner", "skater", 12],
  ["Lars", "Gerber", "skater", 14],
  ["Remo", "Baumann", "skater", 16],
  ["David", "Fischer", "skater", 17],
  ["Pascal", "Zimmermann", "skater", 19],
  ["Yannick", "Graf", "skater", 21],
  ["Sandro", "Moser", "skater", 22],
  ["Dario", "Wyss", "skater", 24],
  ["Kevin", "Roth", "skater", 27],
  ["Lena", "Bachmann", "skater", 28],
  ["Tim", "Kunz", "skater", 33],
  ["Severin", "Lüthi", "skater", 44],
  ["Adrian", "Suter", "skater", 71],
];

/** Kleiner deterministischer Zufall, damit die Demo-Daten stabil sind */
function pseudo(n: number): number {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function roundUpToQuarter(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const total = Math.ceil((h * 60 + m) / 15) * 15;
  const hh = Math.floor(total / 60) % 24;
  return `${String(hh).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function createMockDb(now: Date = new Date()): MockDb {
  const team: Team = {
    id: MOCK_TEAM_ID,
    name: "Senioren 1",
    clubName: "EHC Demo",
    timezone: "Europe/Zurich",
    inviteCode: "EHC4DM",
    calendarToken: "demo0kalender0abo0senioren1demo0",
  };

  const players: MockPlayer[] = ROSTER.map(([firstName, lastName, role, jersey], i) => ({
    id: `p-${i + 1}`,
    teamId: team.id,
    userId: `u-p-${i + 1}`,
    active: true,
    firstName,
    lastName,
    role,
    jerseyNumber: jersey,
  }));

  const today = toZoned(now, team.timezone).date;
  // Ein Training, das in gut einer Stunde beginnt: Anmeldeschluss ist schon vorbei.
  const soon = toZoned(new Date(now.getTime() + 75 * 60_000), team.timezone);
  const soonTime = roundUpToQuarter(soon.time);

  const trainings: Training[] = [
    {
      id: "t-1",
      teamId: team.id,
      date: addDays(today, -3),
      startTime: "20:00",
      iceTimeMinutes: 60,
      focus: "passing",
      location: "Eishalle Nord",
      notes: null,
      seriesId: null,
    },
    {
      id: "t-2",
      teamId: team.id,
      date: soon.date,
      startTime: soonTime,
      iceTimeMinutes: 60,
      focus: "shooting",
      location: "Eishalle Nord",
      notes: null,
      seriesId: null,
    },
    {
      id: "t-3",
      teamId: team.id,
      date: addDays(today, 2),
      startTime: "20:15",
      iceTimeMinutes: 75,
      focus: "buildup",
      location: "Eishalle Nord",
      notes: null,
      seriesId: null,
    },
    {
      id: "t-4",
      teamId: team.id,
      date: addDays(today, 5),
      startTime: "19:30",
      iceTimeMinutes: 45,
      focus: "special_teams",
      location: "Kunsteisbahn Süd",
      notes: null,
      seriesId: null,
    },
    {
      id: "t-5",
      teamId: team.id,
      date: addDays(today, 9),
      startTime: "20:15",
      iceTimeMinutes: 90,
      focus: "mixed",
      location: "Eishalle Nord",
      notes: null,
      seriesId: null,
    },
  ];

  // Anmeldungen: vergangene und bald startende Trainings fast vollstaendig,
  // spaetere Trainings nur teilweise beantwortet.
  const responseRate: Record<string, number> = { "t-1": 1, "t-2": 0.9, "t-3": 0.6, "t-4": 0.35, "t-5": 0.1 };
  const attendance: Attendance[] = [];
  trainings.forEach((t, ti) => {
    players.forEach((p, pi) => {
      // Spieler 3 (Jonas) bleibt fuer die Demo ab Training 3 unbeantwortet
      if (p.id === "p-3" && ti >= 2) return;
      const r1 = pseudo(ti * 100 + pi);
      if (r1 > responseRate[t.id]) return;
      const r2 = pseudo(ti * 1000 + pi * 7 + 3);
      attendance.push({
        trainingId: t.id,
        playerId: p.id,
        status: r2 < 0.78 ? "yes" : "no",
        updatedAt: now.toISOString(),
      });
    });
  });

  // Vergangene Trainings der letzten 12 Wochen (dienstags/freitags im Abstand zu t-1) für die Statistik.
  // Jeder Spieler hat eine eigene "Grundbeteiligung", damit die Statistik nicht bei allen gleich aussieht.
  const focusCycle: Training["focus"][] = ["passing", "skating", "shooting", "buildup", "special_teams", "mixed"];
  let h = 0;
  for (let d = 6; d <= 84; d++) {
    if (d % 7 !== 3 && d % 7 !== 6) continue;
    const t: Training = {
      id: `t-h${++h}`,
      teamId: team.id,
      date: addDays(today, -d),
      startTime: d % 7 === 3 ? "20:00" : "18:15",
      iceTimeMinutes: 60,
      focus: focusCycle[h % focusCycle.length],
      location: "Eishalle Nord",
      notes: null,
      seriesId: "demo-serie",
    };
    trainings.push(t);
    players.forEach((pl, pi) => {
      const base = 0.45 + 0.5 * pseudo(pi * 31 + 7);
      const r = pseudo(h * 977 + pi * 13);
      if (r > 0.96) return; // nicht reagiert
      attendance.push({ trainingId: t.id, playerId: pl.id, status: r < base ? "yes" : "no", updatedAt: now.toISOString() });
    });
  }

  // Für die Demo: Bei gut besuchten Trainings ist mindestens ein Goalie angemeldet.
  for (const t of trainings) {
    if (responseRate[t.id] < 0.5) continue;
    const goalieYes = attendance.some(
      (a) => a.trainingId === t.id && a.status === "yes" && players.find((p) => p.id === a.playerId)?.role === "goalie",
    );
    if (goalieYes) continue;
    const goalie = players.find((p) => p.role === "goalie")!;
    const existing = attendance.find((a) => a.trainingId === t.id && a.playerId === goalie.id);
    if (existing) existing.status = "yes";
    else attendance.push({ trainingId: t.id, playerId: goalie.id, status: "yes", updatedAt: now.toISOString() });
  }

  const users: CurrentUser[] = [
    { id: MOCK_COACH_USER, email: "trainer@demo.local", name: "Trainer Demo" },
    { id: MOCK_COACH2_USER, email: "assistent@demo.local", name: "Assistenztrainerin Demo" },
    ...players.map((p) => ({ id: p.userId!, email: demoEmail(p.firstName, p.lastName), name: `${p.firstName} ${p.lastName}` })),
  ];

  return {
    teams: [team],
    coachCodes: { [team.id]: "TRAINER7XK2QP" },
    coaches: [
      { teamId: team.id, userId: MOCK_COACH_USER, name: "Trainer Demo", isOwner: true },
      { teamId: team.id, userId: MOCK_COACH2_USER, name: "Assistenztrainerin Demo", isOwner: false },
    ],
    users,
    players,
    trainings,
    attendance,
    exercises: [...EXERCISES],
    plans: [],
    templates: [],
    contacts: {},
    // Das Beispielteam zeigt alle Funktionen (Pro); neu erstellte Teams sind Gratis
    subscriptions: { [MOCK_COACH_USER]: { plan: "pro", status: "active", currentPeriodEnd: null } },
    nextId: 100,
  };
}
