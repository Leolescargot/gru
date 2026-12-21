/* F2. Cartes de traduction (carte à retourner, autoévaluation). Module pur : aucun accès à la page ni au stockage.
   Les cartes contiennent les mots et les verbes. Chaque carte a sa propre progression (mode « carte »),
   distincte de celle de l'entraîneur de verbes (mode « verbe »). */
import { NIVEAUX, infinitifAffiche, sens } from "./verbes.js";
import { allemandAffiche } from "./mots.js";
import { normaliserFrancais } from "./comparaison.js";

export const MODE_CARTE = "carte";
export const SENS = { "de-fr": "Allemand → français", "fr-de": "Français → allemand" };
export const cleCarte = (type, id) => MODE_CARTE + ":" + type + ":" + id;

/* Mélange régulier de deux listes en gardant l'ordre de chacune : les éléments de la plus courte
   sont répartis dans la plus longue (200 mots et 50 verbes : un verbe tous les 4 mots environ). */
export function entrelacer(a, b) {
  const pos = (i, n) => (i + 0.5) / n;
  const tous = a.map((x, i) => ({ x, p: pos(i, a.length), o: 0 })).concat(b.map((x, i) => ({ x, p: pos(i, b.length), o: 1 })));
  return tous.sort((u, v) => u.p - v.p || u.o - v.o).map((u) => u.x);
}

/* Toutes les cartes, dans l'ordre où les nouvelles sont proposées : niveau croissant, puis, dans chaque niveau,
   mots et verbes entrelacés, chacun dans l'ordre de son fichier. Carte : { type, fiche, cle }. */
export function fichesCartes(mots, verbes) {
  const carte = (type) => (fiche) => ({ type, fiche, cle: cleCarte(type, fiche.id) });
  const lesMots = mots.map(carte("mot"));
  const lesVerbes = verbes.map(carte("verbe"));
  const niveau = (c) => (NIVEAUX.includes(c.fiche.level) ? c.fiche.level : "");
  const resultat = [];
  for (const n of [...NIVEAUX, ""]) {
    resultat.push(...entrelacer(lesMots.filter((c) => niveau(c) === n), lesVerbes.filter((c) => niveau(c) === n)));
  }
  return resultat;
}

/* Sens de la carte : réglage « aleatoire » (tirage pour chaque carte), « de-fr » ou « fr-de ». */
export function tirerSens(reglage, hasard = Math.random) {
  if (reglage === "de-fr" || reglage === "fr-de") return reglage;
  return hasard() < 0.5 ? "de-fr" : "fr-de";
}

/* Forme allemande courte (recto) : « der Hund », « fahren » (infinitif sans « | »). */
export function allemandCourt(carte) {
  return carte.type === "verbe" ? infinitifAffiche(carte.fiche.inf) : carte.fiche.de;
}

/* Forme allemande complète (verso) : article et pluriel pour les noms, « der Hund (-e) ». */
export function allemandComplet(carte) {
  return carte.type === "verbe" ? infinitifAffiche(carte.fiche.inf) : allemandAffiche(carte.fiche);
}

const sensNormalises = (fiche) => sens(fiche.fr).map((s) => normaliserFrancais(s.replace(/\s*\([^)]*\)\s*/g, " "))).filter(Boolean);

/* Index sens français → cartes, pour retrouver les autres mots allemands qui partagent un sens. */
export function indexDesSens(cartes) {
  const index = new Map();
  for (const c of cartes) {
    for (const s of new Set(sensNormalises(c.fiche))) {
      if (!index.has(s)) index.set(s, []);
      index.get(s).push(c);
    }
  }
  return index;
}

/* En « Français → allemand », le verso rappelle les autres mots allemands qui ont un sens en commun
   avec la carte (anfangen sur la carte beginnen). */
export function autresMotsAllemands(carte, index, max = 5) {
  const vus = new Set([carte.cle]);
  const resultat = [];
  for (const s of sensNormalises(carte.fiche)) {
    for (const autre of index.get(s) || []) {
      if (vus.has(autre.cle)) continue;
      vus.add(autre.cle);
      resultat.push(allemandCourt(autre));
    }
  }
  return [...new Set(resultat)].slice(0, max);
}

/* Phrase d'exemple découpée autour du cloze, pour le mettre en valeur : [avant, cloze, après]. */
export function decouperExemple(exemple, cloze) {
  if (!exemple) return null;
  const i = cloze ? exemple.indexOf(cloze) : -1;
  if (i < 0) return [exemple, "", ""];
  return [exemple.slice(0, i), cloze, exemple.slice(i + cloze.length)];
}
