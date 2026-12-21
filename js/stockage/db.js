/* Stockage IndexedDB : progression, statuts, fiches perso, journal, sessions, divers.
   La liste des magasins vient de logique/sauvegarde.js (MAGASINS), pour que la sauvegarde les couvre tous. */
import { MAGASINS } from "../logique/sauvegarde.js";

const NOM_BASE = "gru";
const VERSION_BASE = 1;

let base = null;
let surFermeture = null;

/* Appelé quand une nouvelle version de l'app (ouverte ailleurs) doit modifier la base. */
export function quandBaseFermee(fn) { surFermeture = fn; }

const promesse = (requete) => new Promise((ok, ko) => {
  requete.onsuccess = () => ok(requete.result);
  requete.onerror = () => ko(requete.error);
});

const finTransaction = (tx) => new Promise((ok, ko) => {
  tx.oncomplete = () => ok();
  tx.onerror = () => ko(tx.error);
  tx.onabort = () => ko(tx.error || new Error("transaction annulée"));
});

export function ouvrirBase() {
  if (base) return Promise.resolve(base);
  if (!("indexedDB" in self)) return Promise.reject(new Error("IndexedDB indisponible"));
  return new Promise((ok, ko) => {
    const requete = indexedDB.open(NOM_BASE, VERSION_BASE);
    requete.onupgradeneeded = () => {
      const db = requete.result;
      for (const [nom, cle] of Object.entries(MAGASINS)) {
        if (!db.objectStoreNames.contains(nom)) db.createObjectStore(nom, { keyPath: cle });
      }
    };
    requete.onsuccess = () => {
      base = requete.result;
      base.onversionchange = () => {
        base.close();
        base = null;
        if (surFermeture) surFermeture();
      };
      ok(base);
    };
    requete.onerror = () => ko(requete.error);
    requete.onblocked = () => ko(new Error("Base bloquée par un autre onglet"));
  });
}

export async function lireTout(magasin) {
  const db = await ouvrirBase();
  return promesse(db.transaction(magasin, "readonly").objectStore(magasin).getAll());
}

export async function lire(magasin, cle) {
  const db = await ouvrirBase();
  return promesse(db.transaction(magasin, "readonly").objectStore(magasin).get(cle));
}

export async function ecrire(magasin, valeur) {
  const db = await ouvrirBase();
  const tx = db.transaction(magasin, "readwrite");
  tx.objectStore(magasin).put(valeur);
  return finTransaction(tx);
}

/* Toutes les données, magasin par magasin (pour la sauvegarde). */
export async function lireToutesDonnees() {
  const db = await ouvrirBase();
  const noms = Object.keys(MAGASINS);
  const tx = db.transaction(noms, "readonly");
  const resultats = await Promise.all(noms.map((n) => promesse(tx.objectStore(n).getAll())));
  return Object.fromEntries(noms.map((n, i) => [n, resultats[i]]));
}

/* Remplace tout le contenu de la base, en une seule transaction : tout ou rien. */
export async function remplacerToutesDonnees(donnees) {
  const db = await ouvrirBase();
  const noms = Object.keys(MAGASINS);
  const tx = db.transaction(noms, "readwrite");
  for (const n of noms) {
    const magasin = tx.objectStore(n);
    magasin.clear();
    for (const el of donnees[n] || []) magasin.put(el);
  }
  return finTransaction(tx);
}

/* Magasin « divers » : petites valeurs isolées. */
export async function lireDivers(cle) {
  const el = await lire("divers", cle);
  return el ? el.valeur : undefined;
}

export function ecrireDivers(cle, valeur) {
  return ecrire("divers", { cle, valeur });
}

/* Plusieurs écritures en une seule transaction (tout ou rien) : [{ magasin, valeur }]. */
export async function ecrirePlusieurs(ecritures) {
  const db = await ouvrirBase();
  const noms = [...new Set(ecritures.map((e) => e.magasin))];
  const tx = db.transaction(noms, "readwrite");
  for (const { magasin, valeur } of ecritures) tx.objectStore(magasin).put(valeur);
  return finTransaction(tx);
}

/* Supprime les éléments d'un magasin qui vérifient une condition. */
export async function supprimerSi(magasin, condition) {
  const db = await ouvrirBase();
  const tx = db.transaction(magasin, "readwrite");
  const requete = tx.objectStore(magasin).openCursor();
  requete.onsuccess = () => {
    const curseur = requete.result;
    if (!curseur) return;
    if (condition(curseur.value)) curseur.delete();
    curseur.continue();
  };
  return finTransaction(tx);
}
