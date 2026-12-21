/* Contenu d'une session (cartes, verbes, phrases à trous) et quota du jour.
   Une session propose toutes les fiches échues (sans limite), puis les nouvelles fiches (dans la limite
   « nouvelles fiches par jour », 20 au plus), par niveau croissant puis dans l'ordre du fichier.
   Le quota est un total par jour et par mode, toutes sessions confondues.
   La révision libre repropose à volonté les fiches déjà vues, sans changer leurs boîtes. */
import { NIVEAUX } from "./verbes.js";

/* Quotas déjà utilisés aujourd'hui, d'après le journal des réponses du jour pour ce mode.
   Chaque fiche ne compte qu'une fois, selon qu'elle était nouvelle ou non à sa première réponse du jour. */
export function quotasUtilises(reponsesDuJour) {
  const vues = new Map();
  const triees = [...reponsesDuJour].sort((a, b) => (a.heure || 0) - (b.heure || 0));
  for (const r of triees) if (!vues.has(r.cle)) vues.set(r.cle, Boolean(r.nouvelle));
  let nouvelles = 0;
  for (const estNouvelle of vues.values()) if (estNouvelle) nouvelles++;
  return { revisions: vues.size - nouvelles, nouvelles, dejaVues: new Set(vues.keys()) };
}

/* Ordre des nouvelles fiches : niveau croissant, puis ordre du fichier (tri stable). */
export function ordonnerParNiveau(fiches) {
  return fiches
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (NIVEAUX.indexOf(a.f.level) - NIVEAUX.indexOf(b.f.level)) || (a.i - b.i))
    .map((x) => x.f);
}

/* fiches : fiches du mode, dans l'ordre du fichier ; cleDe(fiche) : clé de progression ;
   progressions : Map clé → progression. Renvoie les fiches échues et nouvelles à proposer,
   et ce qui empêche d'aller plus loin (quota de nouvelles atteint). */
export function contenuSession({ fiches, cleDe, progressions, reponsesDuJour, jour, reglages }) {
  const quotas = quotasUtilises(reponsesDuJour);
  const resteNouvelles = Math.max(0, reglages.nouvellesParJour - quotas.nouvelles);

  const toutesEchues = fiches
    .map((f, i) => ({ f, i, p: progressions.get(cleDe(f)) }))
    .filter(({ f, p }) => p && p.echeance <= jour && !quotas.dejaVues.has(cleDe(f)))
    .sort((a, b) => (a.p.echeance < b.p.echeance ? -1 : a.p.echeance > b.p.echeance ? 1 : a.i - b.i))
    .map((x) => x.f);
  const toutesNouvelles = ordonnerParNiveau(fiches.filter((f) => !progressions.has(cleDe(f))));

  return {
    echues: toutesEchues,
    nouvelles: toutesNouvelles.slice(0, resteNouvelles),
    quotaNouvellesAtteint: resteNouvelles === 0 && toutesNouvelles.length > 0,
    restantes: { echues: toutesEchues.length, nouvelles: toutesNouvelles.length },
    quotas
  };
}

/* File d'attente d'une session. Une fiche « Encore » revient après 3 autres fiches,
   ou à la fin s'il en reste moins. */
export function remettreDansLaFile(file, element) {
  const position = Math.min(3, file.length);
  return [...file.slice(0, position), element, ...file.slice(position)];
}

/* Révision libre : les fiches déjà vues (base de la progression), mélangées, les boîtes les plus basses
   d'abord (les moins bien sues). taille : nombre de fiches par tour. Renvoie { fiches, total }. */
export function fichesLibres({ fiches, cleDe, progressions, taille = 20, hasard = Math.random }) {
  const vues = fiches.filter((f) => progressions.has(cleDe(f)));
  for (let i = vues.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [vues[i], vues[j]] = [vues[j], vues[i]];
  }
  const boite = (f) => progressions.get(cleDe(f)).boite || 1;
  const triees = vues.map((f, i) => ({ f, i })).sort((a, b) => boite(a.f) - boite(b.f) || a.i - b.i).map((x) => x.f);
  return { fiches: triees.slice(0, taille), total: vues.length };
}
