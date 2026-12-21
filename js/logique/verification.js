/* F6. Vérification des fiches. Module pur : aucun accès à la page ni au stockage.
   - Statut d'une fiche : celui de l'état enregistré sur l'appareil (bouton OK ou Faux), sinon celui du fichier.
   - Une fiche ne passe en ok que par le bouton OK, par une correction ou par un import.
   - Une correction d'une fiche base devient une fiche perso de même id (règle M4), source manuel, statut ok :
     la fiche base reste intacte et la progression, liée à l'id, est conservée. */
import { ecrireCsv } from "./csv.js";
import { NIVEAUX, CHAMPS_VERBE, validerVerbe } from "./verbes.js";
import { CHAMPS_MOT, validerMot } from "./mots.js";

export const MARQUES = { non_verifie: "?", signale: "!" };

export function statutEffectif(fiche, etat) {
  return (etat && etat.statut) || fiche.status;
}

/* Nouvel état après « OK » : statut ok, remarque effacée. Le reste (J'avais juste…) est gardé. */
export function etatVerifie(etat, cle, maintenant = Date.now()) {
  const e = { ...(etat || {}), cle, statut: "ok", majLe: maintenant };
  delete e.remarque;
  return e;
}

/* Nouvel état après « Faux » sans correction : statut signale, avec une remarque facultative. */
export function etatSignale(etat, cle, remarque = "", maintenant = Date.now()) {
  const e = { ...(etat || {}), cle, statut: "signale", majLe: maintenant };
  const texte = String(remarque || "").trim();
  if (texte) e.remarque = texte; else delete e.remarque;
  return e;
}

/* Champs proposés à la correction, dans l'ordre d'affichage. L'id ne change jamais : l'infinitif d'un verbe
   n'est pas modifiable, et le mot d'un nom doit garder son article (sinon c'est une autre fiche). */
export const CHAMPS_CORRIGEABLES = {
  mot: ["de", "plural", "fr", "example_de", "example_fr", "cloze", "alt", "note"],
  verbe: ["pres3", "pret3", "part2", "aux_info", "fr", "example_de", "example_fr", "cloze", "alt", "note"]
};

/* Fiche corrigée, prête à être enregistrée comme fiche perso. modifs : champs modifiés (texte).
   Renvoie { fiche, modifiee, erreurs, avertissements }. */
export function corrigerFiche({ type, fiche, modifs, maintenant = Date.now() }) {
  const champs = type === "verbe" ? CHAMPS_VERBE : CHAMPS_MOT;
  const valider = type === "verbe" ? validerVerbe : validerMot;
  const valeurs = {};
  for (const c of champs) valeurs[c] = String(c in modifs ? modifs[c] : fiche[c] ?? "").trim();
  if (type === "mot") valeurs.id = fiche.id;
  const modifiee = CHAMPS_CORRIGEABLES[type].some((c) => valeurs[c] !== String(fiche[c] ?? "").trim());
  valeurs.source = fiche.pack === "perso" ? fiche.source || "manuel" : "manuel";
  valeurs.status = "ok";
  const r = valider(valeurs);
  const erreurs = [...r.erreurs];
  if (r.id !== fiche.id) erreurs.push("l'id de la fiche changerait (" + fiche.id + " → " + r.id + ") : signale plutôt la fiche");
  return {
    fiche: { ...r.fiche, cle: type + ":" + fiche.id, nature: type, id: fiche.id, majLe: maintenant },
    modifiee,
    erreurs,
    avertissements: r.avertissements
  };
}

const passages = (entree) => Object.values(entree.progression || {}).reduce((n, p) => n + (p.passages || 0), 0);

/* Écran « À vérifier » : fiches signalées puis non vérifiées, par niveau, puis par nombre de révisions décroissant. */
export function aVerifier(entrees) {
  const rangStatut = { signale: 0, non_verifie: 1 };
  const rangNiveau = (e) => (NIVEAUX.includes(e.niveau) ? NIVEAUX.indexOf(e.niveau) : NIVEAUX.length);
  return entrees
    .filter((e) => e.statut in rangStatut)
    .map((e) => ({ e, n: passages(e) }))
    .sort((a, b) => rangStatut[a.e.statut] - rangStatut[b.e.statut] || rangNiveau(a.e) - rangNiveau(b.e)
      || b.n - a.n || (a.e.tri < b.e.tri ? -1 : a.e.tri > b.e.tri ? 1 : 0))
    .map((x) => x.e);
}

const deux = (n) => String(n).padStart(2, "0");
const jourFichier = (d) => d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate());

/* « Exporter les fiches signalées (CSV) » : un fichier par type, colonnes de l'import plus « remarque »
   (colonne ignorée si le fichier est réimporté). */
export function exporterSignalees(entrees, date = new Date()) {
  const fichiers = [];
  for (const [type, champs, nom] of [["mot", CHAMPS_MOT, "mots"], ["verbe", CHAMPS_VERBE, "verbes"]]) {
    const signalees = entrees.filter((e) => e.type === type && e.statut === "signale");
    if (signalees.length === 0) continue;
    const lignes = signalees.map((e) => ({ ...e.fiche, status: "signale", remarque: e.remarque || "" }));
    fichiers.push({
      type,
      nombre: signalees.length,
      nom: "gru-signalees-" + nom + "-" + jourFichier(date) + ".csv",
      texte: ecrireCsv([...champs, "remarque"], lignes, { separateur: ";", bom: true })
    });
  }
  return fichiers;
}
