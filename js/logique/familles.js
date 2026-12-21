/* F5. Familles de verbes : une racine (fahren) et ses verbes préfixés (ab|fahren, erfahren…).
   Le rattachement vient uniquement des champs root, prefix et separable, jamais déduit à l'exécution.
   L'exercice (participe II d'un verbe préfixé, à partir de celui de la racine) est un entraînement libre :
   ni boîte ni progression. */
import { idVerbe, infinitifAffiche, marqueAuxiliaire, sansMarque } from "./verbes.js";
import { corrigerForme } from "./entraineur.js";

const ordreAllemand = (a, b) => a.localeCompare(b, "de", { sensitivity: "base" });

/* Familles du lot de verbes (base et perso fusionnés). Une famille n'existe que si sa racine est un verbe
   du lot, lui-même sans racine. Un verbe dont la racine est inconnue (orphelin) n'apparaît nulle part.
   Renvoie [{ id, racine, membres }], racines dans l'ordre alphabétique, membres triés par préfixe. */
export function familles(verbes) {
  const parId = new Map(verbes.map((v) => [v.id, v]));
  const groupes = new Map();
  for (const v of verbes) {
    if (!v.root) continue;
    const racine = parId.get(idVerbe(v.root));
    if (!racine || racine.root || racine.id === v.id) continue;
    if (!groupes.has(racine.id)) groupes.set(racine.id, { id: racine.id, racine, membres: [] });
    groupes.get(racine.id).membres.push(v);
  }
  const liste = [...groupes.values()];
  for (const g of liste) {
    g.membres.sort((a, b) => ordreAllemand(a.prefix, b.prefix) || (a.separable === "oui" ? -1 : 1) || ordreAllemand(a.inf, b.inf));
  }
  return liste.sort((a, b) => ordreAllemand(infinitifAffiche(a.racine.inf), infinitifAffiche(b.racine.inf)));
}

/* Id de la famille d'un verbe : la sienne s'il est une racine, celle de sa racine s'il est préfixé ; sinon null. */
export function familleDuVerbe(listeFamilles, id) {
  for (const g of listeFamilles) {
    if (g.id === id || g.membres.some((m) => m.id === id)) return g.id;
  }
  return null;
}

/* « ist gekommen », « hat genommen », « hat ou ist gefahren ». */
export function participeAvecAuxiliaire(part2) {
  const marque = marqueAuxiliaire(part2);
  const aux = marque === "*" ? "ist" : marque === "(*)" ? "hat ou ist" : "hat";
  return aux + " " + sansMarque(part2);
}

export const mentionSeparable = (verbe) => (verbe.separable === "oui" ? "séparable" : "inséparable");

/* Réponse du joueur : « ist angekommen » vaut « angekommen* », « hat genommen » vaut « genommen ».
   La notation de l'entraîneur (« angekommen* ») est aussi acceptée. */
export function lireParticipe(texte) {
  const t = String(texte ?? "").trim().replace(/\s+/g, " ");
  const m = /^(ist|hat)\s+(.+)$/i.exec(t);
  if (!m) return t;
  const reste = sansMarque(m[2]);
  return m[1].toLowerCase() === "ist" ? reste + "*" : reste;
}

/* Corrige le participe II d'un verbe préfixé (variantes du champ alt acceptées, auxiliaire vérifié). */
export function corrigerParticipe(verbe, reponse, options = {}) {
  const r = corrigerForme(verbe, "part2", lireParticipe(reponse), options);
  return { ...r, attendue: participeAvecAuxiliaire(verbe.part2) };
}

/* Série d'exercices : les membres d'une famille (ou de toutes), mélangés ; « taille » limite la série.
   Renvoie [{ racine, verbe }]. */
export function serieExercice(listeFamilles, { famille = null, taille = 10, hasard = Math.random } = {}) {
  const choisies = famille ? listeFamilles.filter((g) => g.id === famille) : listeFamilles;
  const tout = choisies.flatMap((g) => g.membres.map((verbe) => ({ racine: g.racine, verbe })));
  for (let i = tout.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [tout[i], tout[j]] = [tout[j], tout[i]];
  }
  return famille ? tout : tout.slice(0, taille);
}

/* Explication après la réponse. */
export function explication(verbe) {
  if (verbe.separable === "oui") return "Préfixe séparable « " + verbe.prefix + " » : ge- se place entre le préfixe et le verbe.";
  return "Préfixe inséparable « " + verbe.prefix + " » : pas de ge- ajouté au participe.";
}
