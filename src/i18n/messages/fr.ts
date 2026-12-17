// Français (Suisse): STRUKTUR – erste Übersetzungen, vor dem Einsatz von einer französischsprachigen
// Person prüfen lassen. Fehlende Schlüssel fallen automatisch auf Deutsch zurück.
import type { DeepPartial } from "../types";
import type { Messages } from "./de";

export const fr: DeepPartial<Messages> = {
  common: {
    appName: "Eistraining",
    skipToContent: "Aller au contenu",
    loading: "Chargement …",
    save: "Enregistrer",
    cancel: "Annuler",
    delete: "Supprimer",
    back: "Retour",
  },
  nav: {
    trainings: "Entraînements",
    team: "Équipe",
    stats: "Statistiques",
    exercises: "Exercices",
    account: "Compte",
    myTrainings: "Mes entraînements",
    getStarted: "Commencer",
    signIn: "Se connecter",
    signOut: "Se déconnecter",
  },
  demo: {
    banner: "avec une équipe exemple. Modifie tout ce que tu veux, rien n'est enregistré.",
    label: "Démo",
    reset: "Réinitialiser",
    end: "Quitter la démo",
  },
  footer: {
    label: "Pied de page",
    pricing: "Tarifs",
    privacy: "Protection des données",
    imprint: "Mentions légales",
    language: "Langue",
    partial: "Version française en préparation : la plupart des pages sont encore en allemand.",
  },
  attendance: {
    yes: "M'inscrire",
    no: "Me désinscrire",
    attending: "✓ Présent",
  },
  labels: {
    focus: {
      passing: "Jeu de passes",
      buildup: "Relance",
      shooting: "Tir",
      special_teams: "Supériorité/infériorité",
      skating: "Patinage",
      goalie: "Axé gardiens",
      mixed: "Mixte",
    },
    role: {
      skater: "Joueur de champ",
      goalie: "Gardien",
    },
  },
};
