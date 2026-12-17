// CSV-Import der Spielerliste (Phase 4). Reine Funktionen, ohne Server-Abhängigkeiten,
// damit Vorschau (im Browser) und Import (auf dem Server) dieselbe Prüfung verwenden.

import type { PlayerRole } from "./types";

export const MAX_IMPORT_ROWS = 100;
export const MAX_IMPORT_BYTES = 100_000;

export interface ImportPlayer {
  firstName: string;
  lastName: string;
  role: PlayerRole;
  jerseyNumber: number | null;
  email: string | null;
}

export interface ImportRow {
  /** Zeilennummer in der Datei (1 = Kopfzeile) */
  line: number;
  raw: string;
  player: ImportPlayer | null;
  errors: string[];
  warnings: string[];
}

export interface ImportResult {
  rows: ImportRow[];
  /** Fehler, die die ganze Datei betreffen */
  fileError: string | null;
  validCount: number;
}

type Column = "name" | "firstName" | "lastName" | "role" | "email" | "jersey";

const HEADER_ALIASES: Record<Column, string[]> = {
  name: ["name", "spieler", "spielerin", "joueur", "nom complet", "vollständiger name"],
  firstName: ["vorname", "first name", "firstname", "prénom", "prenom"],
  lastName: ["nachname", "last name", "lastname", "familienname", "nom"],
  role: ["rolle", "position", "pos", "role", "funktion", "poste"],
  email: ["e-mail", "email", "mail", "e-mail-adresse", "courriel"],
  jersey: ["nummer", "nr", "nr.", "rückennummer", "trikotnummer", "number", "numéro", "numero", "#"],
};

const GOALIE = ["goalie", "goali", "torhüter", "torhueter", "torwart", "tw", "g", "gardien", "keeper", "goaltender"];
const SKATER = [
  "", "skater", "feldspieler", "feldspielerin", "spieler", "spielerin", "stürmer", "stuermer", "verteidiger",
  "center", "flügel", "f", "d", "c", "w", "attaquant", "défenseur", "defenseur", "joueur",
];

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Zerlegt CSV-Text in Zeilen und Felder (Trennzeichen ; , oder Tab, Anführungszeichen, BOM). */
export function parseCsv(text: string): { delimiter: string; rows: { line: number; cells: string[]; raw: string }[] } {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const firstLine = clean.split("\n").find((l) => l.trim()) ?? "";
  const counts = [";", ",", "\t"].map((d) => [d, firstLine.split(d).length] as const);
  const delimiter = counts.sort((a, b) => b[1] - a[1])[0][1] > 1 ? counts[0][0] : ";";

  const rows: { line: number; cells: string[]; raw: string }[] = [];
  let cells: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let startLine = 1;
  let raw = "";
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { field += '"'; raw += '""'; i++; continue; }
      if (ch === '"') { quoted = false; raw += ch; continue; }
      if (ch === "\n") line++;
      field += ch; raw += ch;
      continue;
    }
    if (ch === '"' && field === "") { quoted = true; raw += ch; continue; }
    if (ch === delimiter) { cells.push(field); field = ""; raw += ch; continue; }
    if (ch === "\n") {
      cells.push(field);
      if (cells.some((c) => c.trim())) rows.push({ line: startLine, cells, raw });
      cells = []; field = ""; raw = ""; line++; startLine = line;
      continue;
    }
    field += ch; raw += ch;
  }
  cells.push(field);
  if (cells.some((c) => c.trim())) rows.push({ line: startLine, cells, raw });
  return { delimiter, rows };
}

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[:*]$/, "");
}

function detectColumns(header: string[]): Partial<Record<Column, number>> | null {
  const map: Partial<Record<Column, number>> = {};
  header.forEach((h, i) => {
    const n = normalize(h);
    for (const [col, aliases] of Object.entries(HEADER_ALIASES) as [Column, string[]][]) {
      if (map[col] === undefined && aliases.includes(n)) map[col] = i;
    }
  });
  const hasName = map.name !== undefined || map.firstName !== undefined || map.lastName !== undefined;
  return hasName ? map : null;
}

export function parseRole(value: string): PlayerRole | null {
  const n = normalize(value);
  if (GOALIE.includes(n)) return "goalie";
  if (SKATER.includes(n)) return "skater";
  return null;
}

/** «Nachname, Vorname» oder «Vorname Nachname» */
function splitName(full: string): { firstName: string; lastName: string } {
  const t = full.trim().replace(/\s+/g, " ");
  if (t.includes(",")) {
    const [last, first] = t.split(",", 2).map((x) => x.trim());
    return { firstName: first ?? "", lastName: last ?? "" };
  }
  const parts = t.split(" ");
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}

const nameKey = (first: string, last: string) => `${first.trim().toLowerCase()}|${last.trim().toLowerCase()}`;

/**
 * Prüft eine CSV-Datei. Erwartet eine Kopfzeile mit mindestens «Name» (oder «Vorname»/«Nachname»),
 * optional «Rolle», «E-Mail», «Nummer». Gibt pro Zeile den erkannten Spieler oder Fehler zurück.
 */
export function parsePlayerCsv(text: string, existing: { firstName: string; lastName: string }[] = []): ImportResult {
  if (!text.trim()) return { rows: [], fileError: "Die Datei ist leer.", validCount: 0 };
  if (text.length > MAX_IMPORT_BYTES) return { rows: [], fileError: "Die Datei ist zu gross (max. 100 KB).", validCount: 0 };
  const { rows } = parseCsv(text);
  const [header, ...data] = rows;
  const cols = detectColumns(header.cells);
  if (!cols) {
    return {
      rows: [],
      fileError: "Keine Kopfzeile gefunden. Die erste Zeile braucht eine Spalte «Name» (oder «Vorname» und «Nachname»), optional «Rolle», «E-Mail» und «Nummer».",
      validCount: 0,
    };
  }
  if (data.length === 0) return { rows: [], fileError: "Die Datei enthält nur die Kopfzeile.", validCount: 0 };
  if (data.length > MAX_IMPORT_ROWS) {
    return { rows: [], fileError: `Zu viele Zeilen (${data.length}). Maximal ${MAX_IMPORT_ROWS} Spieler pro Import.`, validCount: 0 };
  }

  const seen = new Set(existing.map((p) => nameKey(p.firstName, p.lastName)));
  const cell = (cells: string[], col: Column) => (cols[col] === undefined ? "" : (cells[cols[col]!] ?? "").trim());

  const result: ImportRow[] = data.map(({ line, cells, raw }) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    let { firstName, lastName } = { firstName: cell(cells, "firstName"), lastName: cell(cells, "lastName") };
    if (!firstName && !lastName && cols.name !== undefined) ({ firstName, lastName } = splitName(cell(cells, "name")));
    else if (!firstName && cols.name !== undefined && cell(cells, "name")) firstName = cell(cells, "name");
    firstName = firstName.slice(0, 60);
    lastName = lastName.slice(0, 60);
    if (!firstName) errors.push("Name fehlt.");

    const roleText = cell(cells, "role");
    let role = parseRole(roleText);
    if (role === null) {
      errors.push(`Rolle «${roleText.slice(0, 30)}» unbekannt. Erlaubt: Feldspieler oder Goalie.`);
      role = "skater";
    }

    const emailText = cell(cells, "email");
    const email = emailText ? emailText.toLowerCase() : null;
    if (email && (!EMAIL_RE.test(email) || email.length > 254)) errors.push(`E-Mail «${emailText.slice(0, 60)}» ist ungültig.`);

    const jerseyText = cell(cells, "jersey").replace(/^#/, "");
    let jerseyNumber: number | null = null;
    if (jerseyText) {
      const n = Number(jerseyText);
      if (!Number.isInteger(n) || n < 0 || n > 99) errors.push(`Nummer «${jerseyText.slice(0, 10)}» muss zwischen 0 und 99 liegen.`);
      else jerseyNumber = n;
    }

    if (firstName) {
      const key = nameKey(firstName, lastName);
      if (seen.has(key)) errors.push("Doppelt: Diese Person ist schon im Kader oder weiter oben in der Datei.");
      else if (!errors.length) seen.add(key);
    }
    if (!lastName && firstName) warnings.push("Kein Nachname.");

    return {
      line,
      raw: raw.slice(0, 200),
      player: errors.length ? null : { firstName, lastName, role, jerseyNumber, email },
      errors,
      warnings,
    };
  });

  return { rows: result, fileError: null, validCount: result.filter((r) => r.player).length };
}

/** Beispieldatei zum Herunterladen */
export const CSV_TEMPLATE = "Name;Rolle;E-Mail;Nummer\nLuca Brunner;Goalie;luca@beispiel.ch;1\nJonas Meier;Feldspieler;;4\n";
