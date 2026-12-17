import { describe, expect, it } from "vitest";
import { MAX_IMPORT_ROWS, parseCsv, parsePlayerCsv, parseRole } from "./csv-import";

describe("parseCsv", () => {
  it("erkennt Semikolon, Komma und Tab", () => {
    expect(parseCsv("a;b\n1;2").delimiter).toBe(";");
    expect(parseCsv("a,b\n1,2").delimiter).toBe(",");
    expect(parseCsv("a\tb\n1\t2").delimiter).toBe("\t");
  });
  it("versteht Anführungszeichen, BOM und Windows-Zeilenenden", () => {
    const { rows } = parseCsv('\uFEFFName;Notiz\r\n"Meier, Jonas";"sagt ""Hoi"""\r\n\r\nX;Y');
    expect(rows.map((r) => r.cells)).toEqual([["Name", "Notiz"], ["Meier, Jonas", 'sagt "Hoi"'], ["X", "Y"]]);
    expect(rows[2].line).toBe(4);
  });
});

describe("parseRole", () => {
  it("kennt deutsche, französische und kurze Bezeichnungen", () => {
    expect(parseRole("Goalie")).toBe("goalie");
    expect(parseRole("Torhüter")).toBe("goalie");
    expect(parseRole("gardien")).toBe("goalie");
    expect(parseRole("Feldspieler")).toBe("skater");
    expect(parseRole("Verteidiger")).toBe("skater");
    expect(parseRole("")).toBe("skater");
    expect(parseRole("Trainer")).toBeNull();
  });
});

describe("parsePlayerCsv", () => {
  it("liest Name, Rolle, E-Mail und Nummer", () => {
    const r = parsePlayerCsv("Name;Rolle;E-Mail;Nummer\nLuca Brunner;Goalie;LUCA@Beispiel.ch;1\nJonas Meier;;;");
    expect(r.fileError).toBeNull();
    expect(r.validCount).toBe(2);
    expect(r.rows[0].player).toEqual({ firstName: "Luca", lastName: "Brunner", role: "goalie", jerseyNumber: 1, email: "luca@beispiel.ch" });
    expect(r.rows[1].player).toMatchObject({ role: "skater", email: null, jerseyNumber: null });
  });

  it("akzeptiert getrennte Spalten Vorname/Nachname und «Nachname, Vorname»", () => {
    expect(parsePlayerCsv("Vorname,Nachname\nMia,Muster").rows[0].player).toMatchObject({ firstName: "Mia", lastName: "Muster" });
    expect(parsePlayerCsv('Name\n"Muster, Mia"').rows[0].player).toMatchObject({ firstName: "Mia", lastName: "Muster" });
    expect(parsePlayerCsv("Name\nAnna Lena Keller").rows[0].player).toMatchObject({ firstName: "Anna Lena", lastName: "Keller" });
  });

  it("meldet Fehler pro Zeile mit Zeilennummer", () => {
    const r = parsePlayerCsv("Name;Rolle;E-Mail;Nummer\n;Goalie;;\nTim Test;Trainer;;\nUrs Ulm;;kaputt;\nEva Eis;;;123");
    expect(r.validCount).toBe(0);
    expect(r.rows.map((x) => x.line)).toEqual([2, 3, 4, 5]);
    expect(r.rows[0].errors[0]).toMatch(/Name fehlt/);
    expect(r.rows[1].errors[0]).toMatch(/Rolle «Trainer» unbekannt/);
    expect(r.rows[2].errors[0]).toMatch(/E-Mail «kaputt»/);
    expect(r.rows[3].errors[0]).toMatch(/zwischen 0 und 99/);
  });

  it("erkennt Doppelte in der Datei und im bestehenden Kader", () => {
    const r = parsePlayerCsv("Name\nJonas Meier\njonas meier\nLuca Brunner", [{ firstName: "Luca", lastName: "Brunner" }]);
    expect(r.rows.map((x) => !!x.player)).toEqual([true, false, false]);
    expect(r.rows[1].errors[0]).toMatch(/Doppelt/);
  });

  it("meldet Dateifehler klar", () => {
    expect(parsePlayerCsv("").fileError).toMatch(/leer/);
    expect(parsePlayerCsv("foo;bar\n1;2").fileError).toMatch(/Kopfzeile/);
    expect(parsePlayerCsv("Name\n").fileError).toMatch(/nur die Kopfzeile/);
    const many = "Name\n" + Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `P${i} X`).join("\n");
    expect(parsePlayerCsv(many).fileError).toMatch(/Zu viele Zeilen/);
  });
});
