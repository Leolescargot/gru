/* Fiches du pack base (data/*.csv, mis en cache par le service worker) et du pack perso (IndexedDB).
   Règle M4 : une fiche perso de même id remplace la fiche base à l'affichage et au jeu ;
   la fiche base reste intacte dans les données. Les fiches perso portent « nature » (mot ou verbe). */
import { lireTableau } from "../logique/csv.js";
import { validerVerbe, idVerbe } from "../logique/verbes.js";
import { validerMot } from "../logique/mots.js";
import { lireTout, ecrirePlusieurs, ouvrirBase } from "./db.js";

const base = { mot: null, verbe: null };
const FICHIER = { mot: "data/mots.csv", verbe: "data/verbes.csv" };
const VALIDER = { mot: validerMot, verbe: validerVerbe };

/* Pack base d'un type. data/mots.csv n'existe qu'à partir de l'étape 4 : son absence donne une liste vide. */
async function chargerBase(nature) {
  if (base[nature]) return base[nature];
  let texte = null;
  try {
    const reponse = await fetch(FICHIER[nature]);
    if (reponse.ok) texte = await reponse.text();
    else if (nature === "verbe") throw new Error(FICHIER[nature] + " introuvable (" + reponse.status + ")");
  } catch (e) {
    if (nature === "verbe") throw e;
  }
  const fiches = [];
  if (texte) {
    for (const { valeurs } of lireTableau(texte).lignes) {
      const r = VALIDER[nature](valeurs);
      if (r.erreurs.length === 0) fiches.push({ ...r.fiche, id: r.id, pack: "base" });
    }
  }
  base[nature] = fiches;
  return fiches;
}

/* Toutes les fiches perso enregistrées sur l'appareil. */
export async function lireFichesPerso() {
  try {
    return await lireTout("fichesPerso");
  } catch (e) {
    return []; // stockage indisponible : pack base seul
  }
}

/* Fiches jouables d'un type, dans l'ordre du fichier ; les fiches perso remplacent ou complètent. */
async function chargerFiches(nature, perso) {
  const fichesBase = await chargerBase(nature);
  const miennes = (perso || await lireFichesPerso()).filter((f) => f.nature === nature);
  if (miennes.length === 0) return fichesBase;
  const idDe = (f) => f.id || (nature === "verbe" ? idVerbe(f.inf) : f.id);
  const parId = new Map(miennes.map((f) => [idDe(f), { ...f, id: idDe(f), pack: "perso" }]));
  const resultat = fichesBase.map((f) => (parId.has(f.id) ? { ...parId.get(f.id), remplaceBase: true } : f));
  const ids = new Set(fichesBase.map((f) => f.id));
  for (const [id, f] of parId) if (!ids.has(id)) resultat.push(f);
  return resultat;
}

export const chargerVerbes = (perso) => chargerFiches("verbe", perso);
export const chargerMots = (perso) => chargerFiches("mot", perso);

/* Id du pack base, par type (pour signaler qu'une fiche importée en remplace une). */
export async function idsBase() {
  return {
    mot: new Set((await chargerBase("mot")).map((f) => f.id)),
    verbe: new Set((await chargerBase("verbe")).map((f) => f.id))
  };
}

/* Enregistre des fiches perso en une seule transaction (tout ou rien). */
export function enregistrerFichesPerso(fiches) {
  return ecrirePlusieurs(fiches.map((valeur) => ({ magasin: "fichesPerso", valeur })));
}

/* Retire une fiche de mes listes. Sa progression (liée à l'id) est gardée. */
export async function supprimerFichePerso(cle) {
  const db = await ouvrirBase();
  return new Promise((ok, ko) => {
    const tx = db.transaction("fichesPerso", "readwrite");
    tx.objectStore("fichesPerso").delete(cle);
    tx.oncomplete = () => ok();
    tx.onerror = () => ko(tx.error);
  });
}
