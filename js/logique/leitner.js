/* Boîtes de Leitner (F2, F3, F4) : une progression par fiche et par mode.
   Progression : { cle, boite (1 à 5), echeance (AAAA-MM-JJ), passages, derniers (7 dernières notes),
   consecutives (bonnes réponses d'affilée), premiereVue, majLe (horodatage, sert à la fusion). */
import { ajouterJours } from "./dates.js";

export const NOTES = ["encore", "dur", "bien", "facile"];
export const BOITE_MAX = 5;

export function boiteApres(boite, note) {
  if (note === "encore") return 1;
  if (note === "dur") return boite;
  if (note === "bien") return Math.min(BOITE_MAX, boite + 1);
  if (note === "facile") return Math.min(BOITE_MAX, boite + 2);
  throw new Error("note inconnue : " + note);
}

/* Applique une note. progression vaut null pour une fiche jamais vue (elle part de la boîte 1).
   La prochaine révision tombe le jour de la réponse plus l'intervalle de la nouvelle boîte. */
export function noter(progression, note, { cle, jour, intervalles, maintenant = Date.now() }) {
  const p = progression
    ? { ...progression, derniers: [...(progression.derniers || [])] }
    : { cle, boite: 1, passages: 0, derniers: [], consecutives: 0, premiereVue: jour };
  p.boite = boiteApres(p.boite, note);
  p.echeance = ajouterJours(jour, intervalles[p.boite - 1]);
  p.passages += 1;
  p.derniers = p.derniers.concat(note).slice(-7);
  p.consecutives = note === "encore" ? 0 : (p.consecutives || 0) + 1;
  p.majLe = maintenant;
  return p;
}

/* Jours avant la prochaine révision pour chaque note possible (pour l'affichage des boutons). */
export function delaisParNote(progression, intervalles) {
  const boite = progression ? progression.boite : 1;
  return Object.fromEntries(NOTES.map((n) => [n, intervalles[boiteApres(boite, n) - 1]]));
}

export function estEchue(progression, jour) {
  return Boolean(progression && progression.echeance && progression.echeance <= jour);
}

/* Fiche « difficile » : au moins 3 « Encore » sur les 7 derniers passages. */
export function estDifficile(progression) {
  return Boolean(progression) && (progression.derniers || []).filter((n) => n === "encore").length >= 3;
}
