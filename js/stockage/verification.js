/* F6. Statut des fiches sur l'appareil (boutons OK et Faux) et corrections, dans IndexedDB.
   Le statut est gardé dans le magasin « etats » (clé « type:id ») : il s'applique aux fiches base comme perso.
   Une correction est une fiche perso de même id (règle M4) : la fiche base reste intacte. */
import { lire, lireTout, ecrirePlusieurs } from "./db.js";
import { etatVerifie, etatSignale } from "../logique/verification.js";

/* Tous les états : Map « type:id » → état. */
export async function lireEtats() {
  try {
    return new Map((await lireTout("etats")).map((e) => [e.cle, e]));
  } catch (e) {
    return new Map();
  }
}

/* « OK » : statut ok. Pour une fiche perso, son propre statut passe aussi à ok (export de mes listes). */
export async function marquerVerifiee(type, fiche) {
  const cle = type + ":" + fiche.id;
  const etat = etatVerifie(await lire("etats", cle), cle);
  const ecritures = [{ magasin: "etats", valeur: etat }];
  if (fiche.pack === "perso") {
    const perso = await lire("fichesPerso", cle);
    if (perso) ecritures.push({ magasin: "fichesPerso", valeur: { ...perso, status: "ok", majLe: Date.now() } });
  }
  await ecrirePlusieurs(ecritures);
  return etat;
}

/* « Faux » sans correction : statut signale, avec une remarque facultative. */
export async function signalerFiche(type, fiche, remarque = "") {
  const cle = type + ":" + fiche.id;
  const etat = etatSignale(await lire("etats", cle), cle, remarque);
  await ecrirePlusieurs([{ magasin: "etats", valeur: etat }]);
  return etat;
}

/* Correction : la fiche perso (statut ok) et l'état, sans statut ni remarque, en une seule transaction. */
export async function enregistrerCorrection(fichePerso) {
  const ancien = (await lire("etats", fichePerso.cle)) || { cle: fichePerso.cle };
  const etat = { ...ancien, majLe: Date.now() };
  delete etat.statut;
  delete etat.remarque;
  await ecrirePlusieurs([
    { magasin: "fichesPerso", valeur: fichePerso },
    { magasin: "etats", valeur: etat }
  ]);
}
