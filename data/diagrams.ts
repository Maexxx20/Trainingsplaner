// Eisfeld-Skizzen (Extra 3) für die häufigsten Übungen. Eigene, schematische Darstellungen.
//
// Koordinaten in Fuss auf einem Feld von 200 × 85 (x = Länge, y = Breite, 0/0 = oben links).
// Angegriffen wird immer nach rechts (Tor bei x = 189). view "half" zeigt nur x = 100–200.
// Wege: skate = Laufweg, pass = Pass, shot = Schuss, back = rückwärts fahren.

export type DiagramPoint = [number, number];

export interface DiagramPath {
  kind: "skate" | "pass" | "shot" | "back";
  points: DiagramPoint[];
}

export interface DiagramMarker {
  kind: "player" | "opponent" | "goalie" | "coach" | "cone" | "puck";
  at: DiagramPoint;
  label?: string;
}

export interface ExerciseDiagram {
  view: "full" | "half";
  /** Kurze Beschreibung für Screenreader */
  caption: string;
  markers: DiagramMarker[];
  paths: DiagramPath[];
}

const P = (x: number, y: number, label?: string): DiagramMarker => ({ kind: "player", at: [x, y], label });
const O = (x: number, y: number, label?: string): DiagramMarker => ({ kind: "opponent", at: [x, y], label });
const G = (x = 186, y = 42.5): DiagramMarker => ({ kind: "goalie", at: [x, y] });
const C = (x: number, y: number): DiagramMarker => ({ kind: "cone", at: [x, y] });
const T = (x: number, y: number): DiagramMarker => ({ kind: "coach", at: [x, y], label: "T" });
const puck = (x: number, y: number): DiagramMarker => ({ kind: "puck", at: [x, y] });
const skate = (...points: DiagramPoint[]): DiagramPath => ({ kind: "skate", points });
const pass = (...points: DiagramPoint[]): DiagramPath => ({ kind: "pass", points });
const shot = (...points: DiagramPoint[]): DiagramPath => ({ kind: "shot", points });
const back = (...points: DiagramPoint[]): DiagramPath => ({ kind: "back", points });

const GOAL: DiagramPoint = [189, 42.5];

export const DIAGRAMS: Record<string, ExerciseDiagram> = {
  "wu-tempowechsel": {
    view: "full",
    caption: "Alle laufen im Uhrzeigersinn um das ganze Feld, Tempowechsel auf Pfiff.",
    markers: [P(60, 8), P(140, 77), T(100, 42.5)],
    paths: [skate([40, 8], [160, 8], [190, 25], [190, 60], [160, 77], [40, 77], [10, 60], [10, 25], [36, 9])],
  },
  "wu-kantenarbeit": {
    view: "full",
    caption: "Die fünf Bullykreise werden nacheinander abgefahren.",
    markers: [P(31, 5)],
    paths: [
      skate([31, 5.5], [46, 20.5], [31, 35.5], [16, 20.5], [30, 5.6]),
      skate([45, 30], [100, 27.5]),
      skate([100, 27.5], [115, 42.5], [100, 57.5], [85, 42.5], [99, 27.6]),
      skate([115, 35], [169, 5.5]),
      skate([169, 5.5], [184, 20.5], [169, 35.5], [154, 20.5], [168, 5.6]),
    ],
  },
  "wu-paarpaesse": {
    view: "half",
    caption: "Zu zweit passen, zuerst im Stand, dann parallel in langsamer Fahrt.",
    markers: [P(115, 20), P(115, 35), P(115, 52), P(115, 67)],
    paths: [pass([117, 21], [117, 33]), skate([118, 20], [175, 20]), skate([118, 35], [175, 35]), pass([140, 35], [155, 21]), skate([118, 52], [175, 52]), skate([118, 67], [175, 67]), pass([140, 52], [155, 66])],
  },
  "wu-goalie-einwaermen": {
    view: "half",
    caption: "Spieler im Halbkreis vor dem Tor schiessen nacheinander flach auf den Goalie.",
    markers: [G(), P(150, 15, "1"), P(140, 30, "2"), P(137, 42.5, "3"), P(140, 55, "4"), P(150, 70, "5")],
    paths: [shot([152, 17], [185, 38]), shot([142, 31], [185, 40]), shot([139, 42.5], [184, 42.5])],
  },
  "wu-rundlauf-pass": {
    view: "full",
    caption: "Zwei Kolonnen starten in den Ecken, fahren der Bande entlang und passen an der blauen Linie.",
    markers: [P(15, 12, "A"), P(185, 73, "B"), puck(13, 14)],
    paths: [skate([18, 10], [75, 6], [125, 8], [180, 15], [188, 40]), pass([75, 7], [125, 77]), skate([182, 75], [125, 79], [75, 77], [20, 70], [12, 45]), pass([125, 78], [75, 8])],
  },
  "wu-einschiessen": {
    view: "full",
    caption: "Runde durch die neutrale Zone, Pass an der blauen Linie, Abschluss aufs Tor.",
    markers: [G(), P(100, 75), T(122, 12)],
    paths: [skate([100, 73], [80, 55], [85, 30], [110, 20], [135, 30], [160, 40]), pass([122, 14], [124, 25]), shot([162, 41], [185, 42])],
  },
  "m-kreispaesse-zone": {
    view: "half",
    caption: "Vier Spieler auf den Bullypunkten lassen die Scheibe im Kreis laufen.",
    markers: [G(), P(169, 20.5, "1"), P(132, 20.5, "2"), P(132, 64.5, "3"), P(169, 64.5, "4")],
    paths: [pass([167, 20.5], [134, 20.5]), pass([132, 23], [132, 62]), pass([134, 64.5], [167, 64.5]), shot([170, 62], [185, 45])],
  },
  "m-weave": {
    view: "full",
    caption: "Drei Spieler kreuzen über das ganze Feld ihre Wege und passen zum Spieler, hinter dem sie durchfahren.",
    markers: [G(), P(15, 20, "L"), P(15, 42.5, "C"), P(15, 65, "R")],
    paths: [
      skate([18, 42.5], [55, 20], [95, 62], [135, 22], [170, 40]),
      skate([18, 20], [55, 55], [95, 25], [135, 60], [165, 50]),
      skate([18, 65], [55, 35], [95, 45], [135, 40]),
      pass([50, 24], [56, 52]),
      pass([92, 58], [95, 28]),
      shot([171, 41], [185, 42]),
    ],
  },
  "m-passdreieck": {
    view: "half",
    caption: "Drei Spieler passen im Dreieck und fahren auf die Position, zu der sie gepasst haben.",
    markers: [P(130, 25, "1"), P(165, 25, "2"), P(147, 60, "3"), puck(132, 27)],
    paths: [pass([133, 25], [162, 25]), skate([130, 29], [160, 29]), pass([164, 28], [149, 57]), pass([145, 57], [131, 29])],
  },
  "m-direktschuss-pass": {
    view: "half",
    caption: "Ein Spieler fährt aus der Ecke hinter das Tor und passt quer auf den Direktschuss am Bullykreis.",
    markers: [G(), P(185, 8, "A"), P(165, 66, "B")],
    paths: [skate([183, 10], [196, 30], [194, 55]), pass([193, 57], [167, 64]), shot([167, 63], [185, 45])],
  },
  "m-breakout-bande": {
    view: "full",
    caption: "Trainer spielt in die Ecke, Verteidiger holt die Scheibe und spielt auf den Flügel an der Bande.",
    markers: [{ kind: "goalie", at: [14, 42.5] }, T(70, 42.5), P(40, 50, "V"), P(60, 9, "F"), P(55, 42.5, "C")],
    paths: [pass([68, 40], [12, 12]), skate([38, 52], [22, 20], [12, 14]), pass([13, 12], [58, 10]), skate([62, 9], [110, 10]), skate([57, 40], [80, 25], [110, 22])],
  },
  "m-breakout-d-zu-d": {
    view: "full",
    caption: "Erster Verteidiger spielt hinter dem Tor zum Partner, der den Angriff auslöst.",
    markers: [{ kind: "goalie", at: [14, 42.5] }, P(35, 25, "V1"), P(35, 60, "V2"), P(60, 76, "F")],
    paths: [skate([33, 23], [12, 12], [6, 30]), pass([6, 32], [10, 70]), skate([37, 62], [12, 72]), pass([12, 72], [58, 77]), skate([62, 76], [115, 74])],
  },
  "m-regroup": {
    view: "full",
    caption: "Stürmer spielen in der neutralen Zone zurück zu den Verteidigern und holen die Scheibe mit Tempo wieder ab.",
    markers: [G(), P(120, 20, "F1"), P(120, 65, "F2"), P(70, 30, "V1"), P(70, 55, "V2")],
    paths: [pass([118, 22], [72, 30]), pass([72, 33], [72, 52]), skate([122, 20], [95, 12], [80, 20], [110, 30], [140, 32]), skate([122, 65], [95, 72], [85, 62], [115, 55]), pass([74, 54], [108, 31]), shot([142, 33], [185, 41])],
  },
  "m-2gegen1": {
    view: "full",
    caption: "Zwei Stürmer greifen gegen einen Verteidiger an und schliessen ab.",
    markers: [G(), P(80, 25, "A1"), P(80, 60, "A2"), O(140, 42.5, "V"), puck(83, 27)],
    paths: [skate([83, 25], [150, 22], [165, 30]), skate([83, 60], [150, 62], [170, 52]), back([140, 42.5], [165, 42.5]), pass([165, 31], [169, 50]), shot([171, 51], [185, 44])],
  },
  "m-3gegen2": {
    view: "full",
    caption: "Drei Angreifer starten an der roten Linie gegen zwei Verteidiger.",
    markers: [G(), P(100, 42.5, "C"), P(100, 12, "L"), P(100, 73, "R"), O(140, 30), O(140, 55)],
    paths: [skate([103, 42.5], [150, 42.5]), skate([103, 12], [160, 14], [172, 25]), skate([103, 73], [160, 72], [172, 60]), back([140, 30], [162, 34]), back([140, 55], [162, 51]), pass([150, 45], [171, 58]), shot([172, 58], [185, 45])],
  },
  "m-1gegen1-ecke": {
    view: "half",
    caption: "Angreifer und Verteidiger starten aus der Ecke einer Scheibe nach; wer sie gewinnt, greift an.",
    markers: [G(), P(150, 76, "A"), O(155, 72, "V"), puck(192, 75)],
    paths: [skate([152, 77], [190, 76]), skate([157, 72], [186, 70]), skate([190, 74], [175, 58], [168, 48]), shot([168, 48], [185, 43])],
  },
  "m-slot-serie": {
    view: "half",
    caption: "Ein Passgeber in der Ecke spielt in schneller Folge Scheiben in den Slot.",
    markers: [G(), P(192, 10, "P"), P(160, 42.5, "S")],
    paths: [pass([190, 12], [162, 40]), shot([163, 42.5], [185, 42.5])],
  },
  "m-nachschuss": {
    view: "half",
    caption: "Schuss von der blauen Linie, ein zweiter Spieler vor dem Tor verwertet den Abpraller.",
    markers: [G(), P(128, 30, "1"), P(176, 52, "2")],
    paths: [shot([130, 31], [185, 41]), skate([176, 50], [182, 46])],
  },
  "m-pp-umbrella": {
    view: "half",
    caption: "Powerplay-Umbrella: ein Spieler oben in der Mitte, zwei an den Seiten, zwei vor dem Tor.",
    markers: [G(), P(130, 42.5, "1"), P(145, 15, "2"), P(145, 70, "3"), P(172, 35, "4"), P(176, 52, "5")],
    paths: [pass([132, 41], [143, 17]), pass([132, 44], [143, 68]), pass([147, 68], [171, 37]), shot([131, 42.5], [184, 42.5])],
  },
  "m-boxplay-box": {
    view: "half",
    caption: "Vier Verteidiger halten die Box vor dem Tor und schliessen die Passwege in den Slot.",
    markers: [G(), O(160, 30), O(160, 55), O(178, 30), O(178, 55), P(140, 15), P(140, 70), P(130, 42.5), P(190, 75)],
    paths: [pass([132, 41], [139, 18]), pass([142, 70], [188, 75]), skate([178, 55], [184, 66])],
  },
  "m-achterschleifen": {
    view: "half",
    caption: "Achterschleifen um zwei Bullykreise mit kräftigem Übersetzen.",
    markers: [P(169, 4)],
    paths: [skate([169, 5.5], [186, 20.5], [169, 35.5], [169, 49.5], [154, 64.5], [169, 79.5], [184, 64.5], [169, 49.5], [169, 35.5], [152, 20.5], [168, 5.6])],
  },
  "m-sprints-stopps": {
    view: "full",
    caption: "Sprints von Linie zu Linie mit vollem Stopp.",
    markers: [P(11, 25), P(11, 42.5), P(11, 60)],
    paths: [skate([12, 25], [74, 25]), skate([74, 30], [13, 30]), skate([12, 42.5], [99, 42.5]), skate([99, 47], [13, 47]), skate([12, 60], [124, 60]), skate([124, 65], [13, 65])],
  },
  "m-gap-kontrolle": {
    view: "full",
    caption: "Stürmer fährt mit Scheibe auf einen rückwärts fahrenden Verteidiger zu, der den Abstand hält.",
    markers: [G(), P(85, 42.5, "S"), O(120, 42.5, "V"), puck(88, 43)],
    paths: [skate([88, 42.5], [125, 35], [155, 30]), back([122, 42.5], [160, 38])],
  },
  "g-3gegen3": {
    view: "half",
    caption: "Drei gegen drei in einer Zone auf zwei Tore.",
    markers: [G(186, 42.5), { kind: "goalie", at: [128, 42.5] }, P(150, 25), P(160, 55), P(170, 35), O(145, 50), O(155, 30), O(165, 65)],
    paths: [pass([151, 27], [158, 53]), skate([160, 57], [172, 50]), shot([172, 49], [185, 44])],
  },
  "g-1gegen1-kreis": {
    view: "half",
    caption: "Zwei Spieler kämpfen im Bullykreis um eine Scheibe.",
    markers: [P(162, 18), O(176, 23), puck(169, 20.5)],
    paths: [skate([163, 19], [168, 26], [175, 15])],
  },
  "c-auslaufen": {
    view: "full",
    caption: "Zwei lockere Runden ums Feld, danach Dehnen an der Bande.",
    markers: [P(100, 5), C(100, 42.5)],
    paths: [skate([90, 6], [30, 6], [8, 25], [8, 60], [30, 79], [170, 79], [192, 60], [192, 25], [170, 6], [110, 6])],
  },
};

/** Ziel-Tor als Hilfe für eigene Skizzen */
export const DIAGRAM_GOAL = GOAL;
