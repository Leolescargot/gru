/* Import et export CSV des listes perso (règles M1 à M5). Module pur : aucun accès à la page ni au stockage.
   - Le type (mots ou verbes) est reconnu aux colonnes ; les colonnes inconnues sont ignorées.
   - M1 : une fiche de même id est mise à jour, sa progression (liée à l'id) est conservée.
   - M2 : les fiches absentes du fichier ne sont pas supprimées.
   - M3 : une ligne invalide est rejetée, avec son numéro et la raison ; les avertissements sont listés.
   - M4 : une fiche perso de même id qu'une fiche base la remplace à l'affichage et au jeu.
   - M5 : export de mes listes, mêmes colonnes que l'import, un fichier par type. */
import { lireTableau, ecrireCsv } from "./csv.js";
import { validerMot, CHAMPS_MOT, OBLIGATOIRES_MOT } from "./mots.js";
import { validerVerbe, CHAMPS_VERBE, OBLIGATOIRES_VERBE, idVerbe } from "./verbes.js";

export const TYPES_FICHE = {
  mot: { champs: CHAMPS_MOT, obligatoires: OBLIGATOIRES_MOT, valider: validerMot, nom: "mots" },
  verbe: { champs: CHAMPS_VERBE, obligatoires: OBLIGATOIRES_VERBE, valider: validerVerbe, nom: "verbes" }
};

export const cleFiche = (type, id) => type + ":" + id;

/* Type du fichier d'après sa ligne d'en-tête : "mot", "verbe" ou null. */
export function detecterType(entetes) {
  const a = new Set(entetes);
  const verbe = ["inf", "pres3", "pret3", "part2"].every((c) => a.has(c));
  const mot = ["de", "pos"].every((c) => a.has(c));
  if (verbe && !mot) return "verbe";
  if (mot && !verbe) return "mot";
  return null;
}

const memesValeurs = (a, b, champs) => champs.every((c) => String(a[c] ?? "") === String(b[c] ?? ""));

/* Analyse un fichier sans rien enregistrer.
   persoExistants : Map clé « type:id » → fiche perso déjà enregistrée ;
   idsBase : { mot: Set, verbe: Set } des id du pack base ;
   verbesConnus : Set des id de verbes (base et perso), pour contrôler les racines.
   Renvoie { ok: false, erreur } si le fichier entier est refusé, sinon le rapport et les fiches à écrire. */
export function analyserImport(texte, { persoExistants = new Map(), idsBase = { mot: new Set(), verbe: new Set() }, verbesConnus = new Set(), maintenant = Date.now() } = {}) {
  const { separateur, entetes, lignes } = lireTableau(String(texte || ""));
  const type = detecterType(entetes);
  if (!type) {
    return {
      ok: false,
      erreur: "Ce fichier n'est pas une liste Gru. La première ligne doit contenir les noms des colonnes : " +
        "id, de, pos, fr… pour des mots, ou inf, pres3, pret3, part2, fr… pour des verbes."
    };
  }
  const def = TYPES_FICHE[type];
  const manquantes = def.obligatoires.filter((c) => !entetes.includes(c));
  if (manquantes.length) {
    return { ok: false, erreur: "Colonne(s) obligatoire(s) absente(s) : " + manquantes.join(", ") + ". Rien n'a été importé." };
  }
  if (lignes.length === 0) return { ok: false, erreur: "Ce fichier ne contient aucune fiche, seulement la ligne des colonnes." };

  const colonnesIgnorees = entetes.filter((e) => e && !def.champs.includes(e));
  const rejets = [];
  const avertissements = [];
  const retenues = new Map(); // id → { numero, fiche }

  for (const { numero, valeurs } of lignes) {
    const r = def.valider(valeurs);
    if (r.erreurs.length) { rejets.push({ numero, id: r.id, raisons: r.erreurs }); continue; }
    for (const message of r.avertissements) avertissements.push({ numero, id: r.id, message });
    if (retenues.has(r.id)) {
      avertissements.push({ numero, id: r.id, message: "même id que la ligne " + retenues.get(r.id).numero + " : cette ligne la remplace" });
    }
    retenues.set(r.id, { numero, fiche: r.fiche });
  }

  // Racines des verbes préfixés : connues dans les packs ou dans ce fichier.
  if (type === "verbe") {
    for (const [id, { numero, fiche }] of retenues) {
      if (fiche.root && !verbesConnus.has(idVerbe(fiche.root)) && !retenues.has(idVerbe(fiche.root))) {
        avertissements.push({ numero, id, message: "racine « " + fiche.root + " » inconnue : la famille de ce verbe sera incomplète" });
      }
    }
  }

  const fiches = [];
  let ajoutees = 0, misesAJour = 0, identiques = 0, remplacentBase = 0;
  for (const [id, { numero, fiche }] of retenues) {
    const cle = cleFiche(type, id);
    const ancienne = persoExistants.get(cle);
    if (!ancienne && idsBase[type] && idsBase[type].has(id)) {
      remplacentBase++;
      avertissements.push({ numero, id, message: "même id qu'une fiche du pack base : votre fiche la remplace dans l'app (la fiche base reste intacte)" });
    }
    if (ancienne && memesValeurs(ancienne, fiche, def.champs)) { identiques++; continue; }
    if (ancienne) misesAJour++; else ajoutees++;
    fiches.push({ ...fiche, cle, nature: type, id, majLe: maintenant }); // « nature » : le champ « type » d'un verbe (fort, mixte…) est une colonne du CSV
  }
  avertissements.sort((a, b) => a.numero - b.numero);

  return {
    ok: true, type, separateur, colonnesIgnorees,
    lignesLues: lignes.length, ajoutees, misesAJour, identiques, remplacentBase,
    rejets, avertissements, fiches
  };
}

const deux = (n) => String(n).padStart(2, "0");
const jourFichier = (d) => d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate());

/* M5 : un fichier CSV par type présent dans mes listes (point-virgule, BOM pour Excel).
   Les fiches gardent l'ordre de leur enregistrement. */
export function exporterListes(fichesPerso, date = new Date()) {
  const fichiers = [];
  for (const type of ["mot", "verbe"]) {
    const def = TYPES_FICHE[type];
    const fiches = fichesPerso.filter((f) => f.nature === type);
    if (fiches.length === 0) continue;
    fichiers.push({
      type,
      nombre: fiches.length,
      nom: "gru-mes-" + def.nom + "-" + jourFichier(date) + ".csv",
      texte: ecrireCsv(def.champs, fiches, { separateur: ";", bom: true })
    });
  }
  return fichiers;
}

/* Règle M4 : fiches jouables d'un type. Une fiche perso de même id remplace la fiche base (remplaceBase),
   les autres fiches perso s'ajoutent à la fin ; la fiche base reste intacte. */
export function fusionnerFiches(fichesBase, persoDuType, nature) {
  if (persoDuType.length === 0) return fichesBase;
  const idDe = (f) => f.id || (nature === "verbe" ? idVerbe(f.inf) : f.id);
  const parId = new Map(persoDuType.map((f) => [idDe(f), { ...f, id: idDe(f), pack: "perso" }]));
  const resultat = fichesBase.map((f) => (parId.has(f.id) ? { ...parId.get(f.id), remplaceBase: true } : f));
  const ids = new Set(fichesBase.map((f) => f.id));
  for (const [id, f] of parId) if (!ids.has(id)) resultat.push(f);
  return resultat;
}
