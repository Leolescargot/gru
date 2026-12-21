/* Fiches du pack base (data/*.csv, mis en cache par le service worker) et du pack perso (IndexedDB).
   Règle M4 : une fiche perso de même id remplace la fiche base à l'affichage et au jeu. */
import { lireTableau } from "../logique/csv.js";
import { validerVerbe, idVerbe } from "../logique/verbes.js";
import { lireTout } from "./db.js";

let verbesBase = null;

async function chargerVerbesBase() {
  if (verbesBase) return verbesBase;
  const reponse = await fetch("data/verbes.csv");
  if (!reponse.ok) throw new Error("data/verbes.csv introuvable (" + reponse.status + ")");
  const { lignes } = lireTableau(await reponse.text());
  verbesBase = [];
  for (const { valeurs } of lignes) {
    const r = validerVerbe(valeurs);
    if (r.erreurs.length === 0) verbesBase.push({ ...r.fiche, id: r.id, pack: "base" });
  }
  return verbesBase;
}

/* Tous les verbes jouables, dans l'ordre du fichier ; les fiches perso remplacent ou complètent. */
export async function chargerVerbes() {
  const base = await chargerVerbesBase();
  let perso = [];
  try {
    perso = (await lireTout("fichesPerso")).filter((f) => f.type === "verbe");
  } catch (e) { /* stockage indisponible : pack base seul */ }
  if (perso.length === 0) return base;
  const parId = new Map(perso.map((f) => [f.id || idVerbe(f.inf), { ...f, id: f.id || idVerbe(f.inf), pack: "perso" }]));
  const resultat = base.map((f) => parId.get(f.id) || f);
  const ids = new Set(base.map((f) => f.id));
  for (const [id, f] of parId) if (!ids.has(id)) resultat.push(f);
  return resultat;
}
