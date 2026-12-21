/* Réglages simples, enregistrés dans localStorage (clé « gru.reglages »). */
import { normaliserReglages } from "../logique/reglages.js";

const CLE = "gru.reglages";
const abonnes = new Set();

export function lireReglages() {
  try {
    return normaliserReglages(JSON.parse(localStorage.getItem(CLE) || "{}"));
  } catch (e) {
    return normaliserReglages({});
  }
}

export function ecrireReglages(reglages) {
  const r = normaliserReglages(reglages);
  try { localStorage.setItem(CLE, JSON.stringify(r)); } catch (e) { /* stockage plein ou interdit */ }
  for (const fn of abonnes) fn(r);
  return r;
}

export function modifierReglages(changements) {
  return ecrireReglages({ ...lireReglages(), ...changements });
}

/* Être prévenu de chaque changement de réglages (thème, etc.). */
export function suivreReglages(fn) { abonnes.add(fn); }
