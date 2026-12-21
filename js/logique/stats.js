/* F7. Série de jours et statistiques. Module pur : aucun accès à la page ni au stockage.
   - Une journée compte dans la série si au moins une session (de n'importe quel mode) y a été terminée :
     c'est l'heure de fin de la session qui fixe le jour (23 h 59 et 0 h 01 font deux jours).
   - La série est le nombre de jours consécutifs jusqu'à aujourd'hui, ou jusqu'à hier s'il n'y a pas
     encore de session aujourd'hui (la série n'est pas perdue avant la fin de la journée).
   - Statistiques par mode (cartes, verbes, phrases à trous) : fiches vues, taux de réussite des 7 derniers
     jours (une réponse est réussie sauf « Encore »), répartition des fiches par boîte. */
import { jourLocal, ajouterJours, ecartJours } from "./dates.js";
import { BOITE_MAX } from "./leitner.js";

/* Jour où une session a été terminée (heure de fin, sinon de début, sinon le jour noté). */
export function jourDeSession(session, jourDe = (ms) => jourLocal(new Date(ms))) {
  const ms = Number(session.fin) || Number(session.debut);
  return ms ? jourDe(ms) : session.jour || null;
}

/* Jours (ensemble « AAAA-MM-JJ ») où au moins une session avec une réponse a été terminée. */
export function joursJoues(sessions, jourDe) {
  const jours = new Set();
  for (const s of sessions || []) {
    if (!s || !(Number(s.reponses) > 0)) continue;
    const j = jourDeSession(s, jourDe);
    if (j) jours.add(j);
  }
  return jours;
}

/* Série actuelle en jours. */
export function serieActuelle(jours, aujourdhui) {
  let jour = jours.has(aujourdhui) ? aujourdhui : ajouterJours(aujourdhui, -1);
  let n = 0;
  while (jours.has(jour)) {
    n++;
    jour = ajouterJours(jour, -1);
  }
  return n;
}

/* Plus longue série de jours consécutifs. */
export function meilleureSerie(jours) {
  const tries = [...jours].sort();
  let meilleure = 0, courante = 0, precedent = null;
  for (const j of tries) {
    courante = precedent && ecartJours(precedent, j) === 1 ? courante + 1 : 1;
    meilleure = Math.max(meilleure, courante);
    precedent = j;
  }
  return meilleure;
}

/* Les 7 derniers jours (le plus ancien d'abord), avec leur activité. */
export function septDerniersJours(jours, aujourdhui) {
  return Array.from({ length: 7 }, (_, i) => {
    const jour = ajouterJours(aujourdhui, i - 6);
    return { jour, joue: jours.has(jour) };
  });
}

export const estReussie = (resultat) => resultat !== "encore";

/* Taux de réussite sur les 7 derniers jours (aujourd'hui compris) : { reponses, reussies, taux (0-100 ou null) }. */
export function reussiteSurSeptJours(reponses, aujourdhui) {
  const debut = ajouterJours(aujourdhui, -6);
  const recentes = (reponses || []).filter((r) => r.jour >= debut && r.jour <= aujourdhui);
  const reussies = recentes.filter((r) => estReussie(r.resultat)).length;
  return { reponses: recentes.length, reussies, taux: recentes.length ? Math.round((100 * reussies) / recentes.length) : null };
}

/* Statistiques d'un mode. progressions : tableau des progressions du mode ; reponses : journal du mode.
   Renvoie { vues, boites [n1..n5], aReviser, difficiles, reussite }. */
export function statsDuMode({ progressions, reponses, aujourdhui }) {
  const boites = Array(BOITE_MAX).fill(0);
  let aReviser = 0;
  for (const p of progressions || []) {
    const b = Math.min(BOITE_MAX, Math.max(1, Number(p.boite) || 1));
    boites[b - 1]++;
    if (p.echeance && p.echeance <= aujourdhui) aReviser++;
  }
  return {
    vues: (progressions || []).length,
    boites,
    aReviser,
    reussite: reussiteSurSeptJours(reponses, aujourdhui)
  };
}

/* Bilan des sessions d'un mode sans boîtes (mode mixte, familles) sur les 7 derniers jours. */
export function bilanSessions(sessions, mode, aujourdhui, jourDe) {
  const debut = ajouterJours(aujourdhui, -6);
  const recentes = (sessions || []).filter((s) => {
    if (s.mode !== mode || !(Number(s.reponses) > 0)) return false;
    const j = jourDeSession(s, jourDe);
    return j >= debut && j <= aujourdhui;
  });
  const reponses = recentes.reduce((n, s) => n + Number(s.reponses || 0), 0);
  const justes = recentes.reduce((n, s) => n + Number(s.justes || 0), 0);
  return { sessions: recentes.length, reponses, justes, taux: reponses ? Math.round((100 * justes) / reponses) : null };
}
