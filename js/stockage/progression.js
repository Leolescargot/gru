/* Progression, journal des réponses et sessions, dans IndexedDB.
   Clés : progression « <mode>:<type>:<id> » (mode : carte, verbe ou trou), états « <type>:<id> ». */
import { lireTout, lire, ecrire, ecrirePlusieurs, supprimerSi } from "./db.js";
import { ajouterJours } from "../logique/dates.js";

export const cleProgression = (mode, type, id) => mode + ":" + type + ":" + id;
export const cleEtat = (type, id) => type + ":" + id;

/* Toutes les progressions d'un mode : Map clé → progression. */
export async function lireProgressions(mode) {
  const toutes = await lireTout("progression");
  return new Map(toutes.filter((p) => p.cle.startsWith(mode + ":")).map((p) => [p.cle, p]));
}

/* Réponses du jour pour un mode (quotas). */
export async function lireReponsesDuJour(mode, jour) {
  return (await lireTout("reponses")).filter((r) => r.mode === mode && r.jour === jour);
}

let compteur = 0;
const nouvelId = (prefixe) => prefixe + Date.now().toString(36) + "-" + (compteur++).toString(36) + Math.random().toString(36).slice(2, 6);

/* Enregistre une réponse notée : la nouvelle progression et une ligne du journal, ensemble. */
export function enregistrerReponse({ mode, progression, resultat, nouvelle, jour }) {
  return ecrirePlusieurs([
    { magasin: "progression", valeur: progression },
    { magasin: "reponses", valeur: { id: nouvelId("r"), jour, mode, cle: progression.cle, resultat, nouvelle, heure: Date.now() } }
  ]);
}

/* Identifiant d'une nouvelle session. */
export const nouvelleSession = () => nouvelId("s");

/* Session (au moins une réponse) : sert à la série de jours. Réécrite après chaque réponse,
   pour qu'une session interrompue (app fermée en cours de route) compte quand même. */
export function enregistrerSession({ id, mode, jour, debut, reponses, justes, ...autres }) {
  return ecrire("sessions", { ...autres, id, jour, mode, debut, fin: Date.now(), reponses, justes });
}

/* « J'avais juste » : compté par fiche, pour repérer les sens incomplets dans la bibliothèque. */
export async function compterJavaisJuste(type, id) {
  const cle = cleEtat(type, id);
  const etat = (await lire("etats", cle)) || { cle };
  etat.javaisJuste = (etat.javaisJuste || 0) + 1;
  etat.majLe = Date.now();
  return ecrire("etats", etat);
}

/* Le journal des réponses est purgé après 90 jours. */
export function purgerJournal(jour) {
  const limite = ajouterJours(jour, -90);
  return supprimerSi("reponses", (r) => r.jour < limite);
}
