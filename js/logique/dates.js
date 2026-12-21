/* Dates en jours calendaires, heure locale de l'appareil (changement de jour à minuit).
   Un jour s'écrit "AAAA-MM-JJ". Les calculs passent par l'UTC pour ignorer les changements d'heure. */

const deux = (n) => String(n).padStart(2, "0");

/* Jour local d'une date (par défaut : maintenant, d'après l'horloge de l'appareil). */
export function jourLocal(date = new Date()) {
  return date.getFullYear() + "-" + deux(date.getMonth() + 1) + "-" + deux(date.getDate());
}

function versUtc(jour) {
  const [a, m, j] = jour.split("-").map(Number);
  return Date.UTC(a, m - 1, j);
}

function depuisUtc(ms) {
  const d = new Date(ms);
  return d.getUTCFullYear() + "-" + deux(d.getUTCMonth() + 1) + "-" + deux(d.getUTCDate());
}

export function ajouterJours(jour, n) {
  return depuisUtc(versUtc(jour) + n * 86400000);
}

/* Nombre de jours de « de » à « a » (positif si a est après de). */
export function ecartJours(de, a) {
  return Math.round((versUtc(a) - versUtc(de)) / 86400000);
}

export function estJour(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return depuisUtc(versUtc(v)) === v;
}
