/* F4. Phrases à trous. Module pur : aucun accès à la page ni au stockage.
   - Seules les fiches (mots ou verbes) qui ont example_de et un cloze présent dans la phrase sont proposées.
   - La phrase est affichée avec un trou à la place du cloze ; le joueur tape le mot ou choisit parmi 4 propositions.
   - QCM : 3 fausses propositions = cloze d'autres fiches de même catégorie (les verbes irréguliers comptent
     comme des verbes) et de même niveau ; s'il n'y en a pas assez, niveau voisin, puis tous les niveaux.
     Pour un nom, les fiches de même article passent en premier.
   - Progression propre au mode « trou ». */
import { NIVEAUX, lireVariantes, sansMarque, FORMES } from "./verbes.js";
import { decouperNom } from "./mots.js";
import { comparerAllemand, normaliserAllemand } from "./comparaison.js";
import { entrelacer } from "./cartes.js";

export const MODE_TROU = "trou";
export const cleTrou = (type, id) => MODE_TROU + ":" + type + ":" + id;

export const aUnTrou = (fiche) => Boolean(fiche.example_de && fiche.cloze && fiche.example_de.includes(fiche.cloze));

/* Fiches des phrases à trous, dans l'ordre des nouvelles : niveau croissant, mots et verbes entrelacés,
   chacun dans l'ordre de son fichier. Trou : { type, fiche, cle }. */
export function fichesTrous(mots, verbes) {
  const trou = (type) => (fiche) => ({ type, fiche, cle: cleTrou(type, fiche.id) });
  const lesMots = mots.filter(aUnTrou).map(trou("mot"));
  const lesVerbes = verbes.filter(aUnTrou).map(trou("verbe"));
  const niveau = (t) => (NIVEAUX.includes(t.fiche.level) ? t.fiche.level : "");
  const resultat = [];
  for (const n of [...NIVEAUX, ""]) {
    resultat.push(...entrelacer(lesMots.filter((t) => niveau(t) === n), lesVerbes.filter((t) => niveau(t) === n)));
  }
  return resultat;
}

/* La phrase coupée au premier cloze : [avant, après]. */
export function decouperPhrase(fiche) {
  const i = fiche.example_de.indexOf(fiche.cloze);
  return [fiche.example_de.slice(0, i), fiche.example_de.slice(i + fiche.cloze.length)];
}

/* Catégorie d'un trou, pour les fausses propositions : « v » pour tous les verbes. */
export const categorieTrou = (trou) => (trou.type === "verbe" ? "v" : trou.fiche.pos);

const article = (trou) => (trou.type === "mot" && trou.fiche.pos === "n" ? (decouperNom(trou.fiche.de) || {}).article : null);

/* Réponses acceptées : le cloze, puis les variantes du champ alt qui le concernent.
   Mot : chaque variante de alt (« der Burnout » donne « Burnout » si le cloze est sans article).
   Verbe : les variantes de la forme dont le cloze est la valeur (pret3=buk pour le cloze « backte »). */
export function reponsesAcceptees(trou) {
  const { fiche } = trou;
  const attendues = [{ valeur: fiche.cloze }];
  if (trou.type === "mot") {
    for (const brut of String(fiche.alt || "").split(";").map((s) => s.trim()).filter(Boolean)) {
      const m = /^(.+?)\s*(\(ancienne\))?$/.exec(brut);
      let valeur = m[1];
      const nom = decouperNom(valeur);
      if (nom && !decouperNom(fiche.cloze)) valeur = nom.lemme;
      attendues.push({ valeur, ancienne: Boolean(m[2]) });
    }
  } else {
    const formes = FORMES.filter((f) => sansMarque(fiche[f]) === fiche.cloze);
    for (const v of lireVariantes(fiche.alt).variantes) {
      if (formes.includes(v.forme)) attendues.push({ valeur: sansMarque(v.valeur), ancienne: v.ancienne });
    }
  }
  return attendues;
}

/* Correction d'une réponse tapée ou choisie : { juste, ancienne, attendue }. */
export function corrigerTrou(trou, reponse, options = {}) {
  const r = comparerAllemand(reponse, reponsesAcceptees(trou), options);
  return { juste: r.juste, ancienne: r.ancienne, attendue: trou.fiche.cloze };
}

function melanger(liste, hasard) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* QCM : la bonne réponse et 3 cloze d'autres fiches, mélangés. tous : tous les trous jouables.
   Jamais une proposition acceptée comme juste, jamais deux propositions identiques. */
export function propositionsTrou(trou, tous, hasard = Math.random) {
  const cat = categorieTrou(trou);
  const niv = NIVEAUX.indexOf(trou.fiche.level);
  const art = article(trou);
  const candidats = tous.filter((t) => t.cle !== trou.cle && categorieTrou(t) === cat);
  const distance = (t) => Math.abs(NIVEAUX.indexOf(t.fiche.level) - niv);
  // Paliers : même niveau (et même article pour un nom), même niveau, niveau voisin, tous les niveaux.
  const paliers = [
    candidats.filter((t) => distance(t) === 0 && art && article(t) === art),
    candidats.filter((t) => distance(t) === 0),
    candidats.filter((t) => distance(t) === 1),
    candidats,
    // Secours, si la catégorie compte moins de 4 fiches (une seule conjonction dans le pack) : toutes les fiches.
    tous.filter((t) => t.cle !== trou.cle)
  ];
  const attendues = reponsesAcceptees(trou);
  const vues = new Set([normaliserAllemand(trou.fiche.cloze, { tolerance: false })]);
  const fausses = [];
  for (const palier of paliers) {
    for (const t of melanger(palier, hasard)) {
      if (fausses.length >= 3) break;
      const c = t.fiche.cloze;
      const n = normaliserAllemand(c, { tolerance: false });
      if (vues.has(n) || comparerAllemand(c, attendues, { tolerance: false }).juste) continue;
      vues.add(n);
      fausses.push(c);
    }
  }
  return melanger([trou.fiche.cloze, ...fausses], hasard);
}
