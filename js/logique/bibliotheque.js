/* Bibliothèque : toutes les fiches (base et perso) avec leur statut et leur progression,
   recherche (allemand ou français) et filtres combinables : pack, niveau, catégorie, statut, « difficiles ».
   Module pur : aucun accès à la page ni au stockage. */
import { infinitifAffiche, sansMarque } from "./verbes.js";
import { allemandAffiche, decouperNom } from "./mots.js";
import { estDifficile } from "./leitner.js";

export const CATEGORIES = {
  n: "nom", v: "verbe", adj: "adjectif", adv: "adverbe", prep: "préposition",
  conj: "conjonction", expr: "expression", irr: "verbe irrégulier"
};
export const LIBELLES_STATUT = { ok: "vérifiée", non_verifie: "non vérifiée", signale: "signalée" };
export const LIBELLES_MODE = { carte: "Cartes", verbe: "Formes du verbe", trou: "Phrases à trous" };
export const MODES_DU_TYPE = { mot: ["carte", "trou"], verbe: ["carte", "verbe", "trou"] };

/* Texte comparable pour la recherche : casse, accents et espaces ignorés, ß = ss. */
export function normaliserRecherche(texte) {
  return String(texte || "").toLowerCase().replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}

/* Une entrée par fiche jouable. mots et verbes : fiches déjà fusionnées (règle M4), avec pack
   « base » ou « perso » et remplaceBase ; progressions : Map clé → progression ; etats : Map « type:id » → état. */
export function entreesBibliotheque({ mots = [], verbes = [], progressions = new Map(), etats = new Map() }) {
  const entrees = [];
  const ajouter = (type, fiche, allemand, tri, formes) => {
    const etat = etats.get(type + ":" + fiche.id) || {};
    const progression = {};
    for (const mode of MODES_DU_TYPE[type]) {
      const p = progressions.get(mode + ":" + type + ":" + fiche.id);
      if (p) progression[mode] = p;
    }
    entrees.push({
      cle: type + ":" + fiche.id,
      type,
      id: fiche.id,
      fiche,
      pack: fiche.pack === "perso" ? "perso" : "base",
      remplaceBase: Boolean(fiche.remplaceBase),
      allemand,
      francais: fiche.fr,
      niveau: fiche.level,
      categorie: type === "verbe" ? "irr" : fiche.pos,
      statut: etat.statut || fiche.status,
      javaisJuste: etat.javaisJuste || 0,
      remarque: etat.remarque || "",
      progression,
      difficile: Object.values(progression).some((p) => estDifficile(p)),
      tri: normaliserRecherche(tri),
      recherche: normaliserRecherche([allemand, ...formes].join(" ")) + " | " + normaliserRecherche(fiche.fr)
    });
  };
  for (const f of mots) {
    const nom = f.pos === "n" ? decouperNom(f.de) : null;
    ajouter("mot", f, allemandAffiche(f), nom ? nom.lemme : f.de, f.alt ? [f.alt] : []);
  }
  for (const f of verbes) {
    ajouter("verbe", f, infinitifAffiche(f.inf), infinitifAffiche(f.inf), [f.pres3, f.pret3, sansMarque(f.part2)]);
  }
  entrees.sort((a, b) => (a.tri < b.tri ? -1 : a.tri > b.tri ? 1 : a.cle < b.cle ? -1 : 1));
  return entrees;
}

export const FILTRES_VIDES = Object.freeze({ recherche: "", pack: "", niveau: "", categorie: "", statut: "", difficiles: false });

/* Filtres combinables ; une valeur vide ne filtre pas. */
export function filtrer(entrees, filtres = FILTRES_VIDES) {
  const q = normaliserRecherche(filtres.recherche);
  return entrees.filter((e) =>
    (!filtres.pack || e.pack === filtres.pack) &&
    (!filtres.niveau || e.niveau === filtres.niveau) &&
    (!filtres.categorie || e.categorie === filtres.categorie) &&
    (!filtres.statut || e.statut === filtres.statut) &&
    (!filtres.difficiles || e.difficile) &&
    (!q || e.recherche.includes(q)));
}

export const filtresActifs = (filtres) =>
  ["pack", "niveau", "categorie", "statut"].filter((k) => filtres[k]).length + (filtres.difficiles ? 1 : 0);

/* Valeurs proposées par les filtres : seulement celles présentes dans la bibliothèque. */
export function valeursPresentes(entrees) {
  const ens = (cle) => new Set(entrees.map((e) => e[cle]));
  return { pack: ens("pack"), niveau: ens("niveau"), categorie: ens("categorie"), statut: ens("statut") };
}
