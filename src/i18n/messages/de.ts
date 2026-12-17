// Deutsch (Schweiz): Referenzsprache. Jeder Schlüssel hier muss existieren; andere Sprachen dürfen Lücken haben.
export const de = {
  common: {
    appName: "Eistraining",
    skipToContent: "Zum Inhalt springen",
    loading: "Laden …",
    save: "Speichern",
    cancel: "Abbrechen",
    delete: "Löschen",
    back: "Zurück",
  },
  nav: {
    trainings: "Trainings",
    team: "Team",
    stats: "Statistik",
    exercises: "Übungen",
    account: "Konto",
    myTrainings: "Meine Trainings",
    getStarted: "Loslegen",
    signIn: "Anmelden",
    signOut: "Abmelden",
  },
  demo: {
    banner: "mit Beispielteam. Ändere ruhig alles, nichts wird gespeichert.",
    label: "Demo",
    reset: "Zurücksetzen",
    end: "Demo beenden",
    role: "Demo-Rolle",
    newPerson: "Neue Person (ohne Team)",
  },
  footer: {
    label: "Fusszeile",
    pricing: "Preise",
    privacy: "Datenschutz",
    imprint: "Impressum",
    language: "Sprache",
    partial: "",
  },
  attendance: {
    yes: "Anmelden",
    no: "Abmelden",
    attending: "✓ Dabei",
    declined: "Abgemeldet",
    deadlinePassed: "Anmeldeschluss vorbei",
  },
  labels: {
    focus: {
      passing: "Passspiel",
      buildup: "Spielaufbau",
      shooting: "Abschluss",
      special_teams: "Powerplay/Boxplay",
      skating: "Skating",
      goalie: "Goalie-lastig",
      mixed: "Gemischt",
    },
    category: {
      warmup: "Aufwärmen",
      main: "Hauptteil",
      game: "Spielform",
      cooldown: "Abschluss/Cooldown",
    },
    area: {
      full: "Ganzes Feld",
      half: "Halbes Feld",
      third: "Drittel",
      zone: "Zone",
    },
    role: {
      skater: "Feldspieler",
      goalie: "Goalie",
    },
    intensity: {
      1: "locker",
      2: "mittel",
      3: "hoch",
    },
  },
  reminder: {
    subject: "Training morgen ({time} Uhr): bitte an- oder abmelden",
    greeting: "Hoi {name}",
    cta: "An- oder abmelden",
  },
};

export type Messages = typeof de;
