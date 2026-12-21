/* Contenu d'une session (cartes, verbes, phrases à trous) et quotas du jour.
   Une session propose les fiches échues (dans la limite « révisions maximum par jour »), puis les
   nouvelles fiches (dans la limite « nouvelles fiches par jour »), par niveau croissant puis dans l'ordre
   du fichier. Les quotas sont des totaux par jour et par mode, toutes sessions confondues. */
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
   et ce qui empêche d'aller plus loin (quotas atteints). */
export function contenuSession({ fiches, cleDe, progressions, reponsesDuJour, jour, reglages }) {
  const quotas = quotasUtilises(reponsesDuJour);
  const resteRevisions = Math.max(0, reglages.revisionsMaxParJour - quotas.revisions);
  const resteNouvelles = Math.max(0, reglages.nouvellesParJour - quotas.nouvelles);

  const toutesEchues = fiches
    .map((f, i) => ({ f, i, p: progressions.get(cleDe(f)) }))
    .filter(({ f, p }) => p && p.echeance <= jour && !quotas.dejaVues.has(cleDe(f)))
    .sort((a, b) => (a.p.echeance < b.p.echeance ? -1 : a.p.echeance > b.p.echeance ? 1 : a.i - b.i))
    .map((x) => x.f);
  const toutesNouvelles = ordonnerParNiveau(fiches.filter((f) => !progressions.has(cleDe(f))));

  return {
    echues: toutesEchues.slice(0, resteRevisions),
    nouvelles: toutesNouvelles.slice(0, resteNouvelles),
    quotaRevisionsAtteint: resteRevisions === 0 && toutesEchues.length > 0,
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
