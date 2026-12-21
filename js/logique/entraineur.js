/* F3. Entraîneur de verbes : correction des trois formes et propositions du QCM.
   Formes : pres3 (3e personne du présent), pret3 (3e personne du prétérit), part2 (participe II,
   « * » si l'auxiliaire est sein, « (*) » si haben et sein sont possibles selon le sens). */
import { comparerAllemand } from "./comparaison.js";
import { FORMES, lireVariantes, marqueAuxiliaire, sansMarque } from "./verbes.js";

export const LIBELLES_FORMES = {
  pres3: "Présent (er, sie, es)",
  pret3: "Prétérit (er, sie, es)",
  part2: "Participe II"
};

/* Formes acceptées pour une forme : la forme actuelle puis les variantes du champ alt. */
export function formesAcceptees(verbe, forme) {
  const liste = [{ valeur: forme === "part2" ? sansMarque(verbe.part2) : verbe[forme], ancienne: false }];
  for (const v of lireVariantes(verbe.alt).variantes) {
    if (v.forme === forme) liste.push({ valeur: forme === "part2" ? sansMarque(v.valeur) : v.valeur, ancienne: v.ancienne });
  }
  return liste;
}

/* Corrige une forme. Pour le participe, l'étoile est vérifiée à part :
   « * » exigée pour sein, interdite pour haben, facultative pour « (*) ». */
export function corrigerForme(verbe, forme, reponse, options = {}) {
  const attendue = verbe[forme];
  let texte = String(reponse ?? "").trim();
  if (forme !== "part2") {
    const r = comparerAllemand(texte, formesAcceptees(verbe, forme), options);
    return { juste: r.juste, ancienne: r.ancienne, attendue };
  }
  const marqueDonnee = marqueAuxiliaire(texte);
  texte = sansMarque(texte);
  const r = comparerAllemand(texte, formesAcceptees(verbe, "part2"), options);
  const marque = marqueAuxiliaire(verbe.part2);
  const etoileJuste = marque === "(*)" || marqueDonnee === marque;
  return { juste: r.juste && etoileJuste, ancienne: r.juste && etoileJuste && r.ancienne, attendue, etoileFausse: r.juste && !etoileJuste };
}

/* Corrige les trois formes. Une seule boîte par verbe : si une forme est fausse, le verbe passe en « Encore ». */
export function corrigerVerbe(verbe, reponses, options = {}) {
  const formes = {};
  for (const f of FORMES) formes[f] = corrigerForme(verbe, f, reponses[f], options);
  return { formes, toutesJustes: FORMES.every((f) => formes[f].juste) };
}

/* ---------- QCM : 4 propositions plausibles par forme ---------- */

const VOYELLE = /ie|ei|au|eu|äu|[aeiouäöü]/;
const VOISINES = {
  a: ["u", "ie", "ä"], e: ["a", "i", "ie"], i: ["a", "u", "e"], ie: ["i", "o", "ei"], ei: ["ie", "i", "e"],
  o: ["u", "a", "ie"], u: ["o", "a", "ie"], "ä": ["a", "e"], "ö": ["o", "e"], "ü": ["u", "ie"], au: ["o", "ie"], eu: ["o", "ie"], "äu": ["au", "o"]
};

/* Le verbe de base (sans préfixe) et la façon de remettre le préfixe sur une forme.
   Un verbe sans racine dans le pack peut quand même commencer par un préfixe inséparable
   (empfehlen, beginnen, gewinnen) : on le détache pour que les fausses formes touchent le radical. */
const PREFIXES_INSEPARABLES = /^(be|ge|er|ver|zer|ent|emp)/;

function decomposer(verbe, verbesParId) {
  const racine = verbe.root ? verbesParId.get(verbe.root.toLowerCase()) : null;
  let base = racine || verbe;
  let prefixe = racine ? verbe.prefix : "";
  const separable = Boolean(racine) && verbe.separable === "oui";
  if (!racine) {
    const m = PREFIXES_INSEPARABLES.exec(verbe.inf);
    const p2 = sansMarque(verbe.part2);
    if (m && p2.startsWith(m[1]) && !p2.startsWith("ge" + m[1]) && verbe.inf.length - m[1].length >= 4) {
      prefixe = m[1];
      const couper = (t) => t.slice(prefixe.length);
      base = { inf: couper(verbe.inf), pres3: couper(verbe.pres3), pret3: couper(verbe.pret3), part2: "ge" + couper(p2), type: verbe.type };
    }
  }
  const assembler = (forme, valeur) => {
    if (!prefixe) return valeur;
    if (separable) return forme === "part2" ? prefixe + valeur : valeur + " " + prefixe;
    return prefixe + (forme === "part2" ? valeur.replace(/^ge/, "") : valeur);
  };
  return { base, assembler };
}

const radical = (inf) => inf.replace("|", "").replace(/e?n$/, "");

/* Formes régulières fautives : fahrt, fahrte, gefahrt. */
function formeReguliere(base, forme) {
  const r = radical(base.inf);
  const e = /[dt]$/.test(r) ? "e" : "";
  if (forme === "pres3") return r + e + "t";
  if (forme === "pret3") return r + e + "te";
  return "ge" + r + e + "t";
}

/* Remplace la première voyelle du cœur de la forme (après ge- pour le participe). */
function changerVoyelle(valeur, forme, nouvelle) {
  const debut = forme === "part2" && valeur.startsWith("ge") ? 2 : 0;
  const reste = valeur.slice(debut);
  const m = VOYELLE.exec(reste);
  if (!m) return null;
  return valeur.slice(0, debut) + reste.slice(0, m.index) + nouvelle + reste.slice(m.index + m[0].length);
}

const voyelleDe = (valeur, forme) => {
  const v = forme === "part2" && valeur.startsWith("ge") ? valeur.slice(2) : valeur;
  const m = VOYELLE.exec(v);
  return m ? m[0] : null;
};

/* Analogie avec un autre verbe fort de même voyelle à l'infinitif (bringen sur le modèle de singen : brang). */
function formesParAnalogie(base, forme, verbes) {
  const v0 = voyelleDe(radical(base.inf), "pres3");
  const resultats = [];
  for (const autre of verbes) {
    if (autre.root || autre.type !== "fort" || autre.inf === base.inf) continue;
    if (voyelleDe(radical(autre.inf), "pres3") !== v0) continue;
    const v1 = voyelleDe(sansMarque(autre[forme]).replace(/ .*$/, ""), forme);
    if (!v1 || v1 === v0) continue;
    const coeur = changerVoyelle(radical(base.inf), "pres3", v1);
    if (!coeur) continue;
    resultats.push(forme === "pres3" ? coeur + "t" : forme === "pret3" ? coeur : "ge" + coeur + "en");
  }
  return resultats;
}

function melanger(liste, alea) {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

/* 4 propositions distinctes pour une forme, dont la bonne (telle qu'écrite dans la fiche), dans un ordre au hasard.
   Les fausses : forme régulière fautive, voyelle voisine, étoile ajoutée ou retirée, forme d'un autre verbe du même modèle. */
export function propositionsForme(verbe, forme, verbes, alea = Math.random) {
  const parId = new Map(verbes.map((v) => [v.inf.toLowerCase(), v]));
  const { base, assembler } = decomposer(verbe, parId);
  const marque = forme === "part2" ? marqueAuxiliaire(verbe.part2) : "";
  const coeur = forme === "part2" ? sansMarque(base.part2) : base[forme];
  const avecMarque = (v) => (forme === "part2" ? v + marque : v);

  const familles = [
    [avecMarque(assembler(forme, formeReguliere(base, forme)))],
    melanger((VOISINES[voyelleDe(coeur, forme)] || []).map((v) => changerVoyelle(coeur, forme, v)).filter(Boolean), alea)
      .map((v) => avecMarque(assembler(forme, v))),
    melanger(formesParAnalogie(base, forme, verbes), alea).map((v) => avecMarque(assembler(forme, v)))
  ];
  // L'étoile est le piège principal du participe : cette proposition passe en premier.
  const etoile = forme === "part2" && marque === "*" ? [sansMarque(verbe.part2)]
    : forme === "part2" && marque === "" ? [verbe.part2 + "*"] : [];

  const bonne = verbe[forme];
  const vues = new Set([bonne.toLowerCase()]);
  const fausses = [];
  const essayer = (c) => {
    if (!c || fausses.length >= 3 || vues.has(c.toLowerCase())) return;
    if (corrigerForme(verbe, forme, c, { tolerance: false }).juste) return; // jamais une forme acceptée
    vues.add(c.toLowerCase());
    fausses.push(c);
  };
  // Une proposition de chaque famille d'abord (variété), puis le reste.
  for (const c of etoile) essayer(c);
  for (const f of melanger(familles, alea)) essayer(f[0]);
  for (const f of familles) for (const c of f) essayer(c);
  // Secours : d'autres voyelles, puis la même forme d'autres verbes simples.
  for (const voy of melanger(["a", "e", "i", "o", "u", "ie", "ei", "ä", "ö"], alea)) {
    const c = changerVoyelle(coeur, forme, voy);
    if (c) essayer(avecMarque(assembler(forme, c)));
  }
  for (const autre of melanger(verbes.filter((x) => !x.root), alea)) essayer(autre[forme]);
  return melanger([bonne, ...fausses], alea);
}
