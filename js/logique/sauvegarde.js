/* F9. Sauvegarde : construction du fichier JSON, lecture et contrôle d'un fichier importé,
   fusion de deux appareils, rappel d'export (F1). Module pur : aucun accès à la page ni au stockage. */
import { normaliserReglages } from "./reglages.js";
import { ecartJours, estJour } from "./dates.js";

export const FORMAT = "gru-sauvegarde";
export const VERSION_FORMAT = 1;

/* Magasins IndexedDB et leur clé. */
export const MAGASINS = Object.freeze({
  fichesPerso: "cle",   // "mot:<id>" ou "verbe:<id>"
  etats: "cle",         // statut des fiches base, nombre de « J'avais juste »
  progression: "cle",   // "<mode>:<type>:<id>", mode = carte, verbe ou trou
  reponses: "id",       // journal des réponses (quotas du jour, statistiques)
  sessions: "id",       // sessions terminées (série)
  divers: "cle"         // premier lancement, dernier export, meilleur score…
});

export function donneesVides() {
  const d = {};
  for (const m of Object.keys(MAGASINS)) d[m] = [];
  return d;
}

const deux = (n) => String(n).padStart(2, "0");
function horodatageLocal(d) {
  return d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate()) +
    "T" + deux(d.getHours()) + ":" + deux(d.getMinutes()) + ":" + deux(d.getSeconds());
}

export function construireSauvegarde({ donnees, reglages, versionApp, date }) {
  const copie = {};
  for (const m of Object.keys(MAGASINS)) copie[m] = JSON.parse(JSON.stringify(donnees[m] || []));
  return {
    format: FORMAT,
    versionFormat: VERSION_FORMAT,
    versionApp,
    date: horodatageLocal(date),
    reglages: normaliserReglages(reglages),
    donnees: copie
  };
}

export function nomFichierSauvegarde(date) {
  return "gru-sauvegarde-" + horodatageLocal(date).slice(0, 10) + ".json";
}

/* Lit le texte d'un fichier importé. Renvoie { ok: true, sauvegarde } ou { ok: false, erreur }.
   Ne modifie rien : c'est à l'appelant d'appliquer la sauvegarde, et seulement si ok. */
export function lireSauvegarde(texte) {
  const refus = (erreur) => ({ ok: false, erreur });
  let s;
  try {
    s = JSON.parse(String(texte).replace(/^\uFEFF/, ""));
  } catch (e) {
    return refus("Ce fichier n'est pas un fichier JSON lisible. Rien n'a été modifié.");
  }
  if (!s || typeof s !== "object" || Array.isArray(s) || s.format !== FORMAT) {
    return refus("Ce fichier n'est pas une sauvegarde de Gru. Rien n'a été modifié.");
  }
  if (!Number.isInteger(s.versionFormat) || s.versionFormat < 1) {
    return refus("La version de cette sauvegarde est illisible. Rien n'a été modifié.");
  }
  if (s.versionFormat > VERSION_FORMAT) {
    return refus("Cette sauvegarde vient d'une version plus récente de Gru. Mettez l'app à jour, puis réessayez. Rien n'a été modifié.");
  }
  if (!s.donnees || typeof s.donnees !== "object" || Array.isArray(s.donnees)) {
    return refus("Cette sauvegarde est incomplète (données absentes). Rien n'a été modifié.");
  }
  const donnees = {};
  for (const [m, cle] of Object.entries(MAGASINS)) {
    const liste = s.donnees[m] === undefined ? [] : s.donnees[m];
    if (!Array.isArray(liste)) return refus("Cette sauvegarde est abîmée (" + m + "). Rien n'a été modifié.");
    for (const el of liste) {
      if (!el || typeof el !== "object" || typeof el[cle] !== "string" || el[cle] === "") {
        return refus("Cette sauvegarde est abîmée (" + m + " : élément sans clé). Rien n'a été modifié.");
      }
    }
    donnees[m] = JSON.parse(JSON.stringify(liste));
  }
  return {
    ok: true,
    sauvegarde: {
      format: FORMAT,
      versionFormat: s.versionFormat,
      versionApp: s.versionApp,
      date: typeof s.date === "string" ? s.date : "",
      reglages: normaliserReglages(s.reglages),
      donnees
    }
  };
}

/* Chiffres affichés avant la confirmation d'un import. */
export function resumerSauvegarde(s) {
  const fiches = new Set(s.donnees.progression.map((p) => p.cle.slice(p.cle.indexOf(":") + 1)));
  return {
    jour: (s.date || "").slice(0, 10),
    versionApp: s.versionApp,
    fichesPerso: s.donnees.fichesPerso.length,
    progressions: s.donnees.progression.length,
    fichesSuivies: fiches.size,
    sessions: s.donnees.sessions.length
  };
}

/* Fusion de deux appareils : pour une même clé, l'élément modifié le plus récemment l'emporte
   (à égalité, celui de cet appareil). Réponses et sessions : réunion sans doublon. */
export function fusionner(ici, importe) {
  const r = {};
  for (const [m, cle] of Object.entries(MAGASINS)) {
    const parCle = new Map();
    for (const el of ici[m] || []) parCle.set(el[cle], el);
    for (const el of importe[m] || []) {
      const actuel = parCle.get(el[cle]);
      if (!actuel) { parCle.set(el[cle], el); continue; }
      if (m === "divers") parCle.set(el[cle], fusionnerDivers(actuel, el));
      else if ((el.majLe || 0) > (actuel.majLe || 0)) parCle.set(el[cle], el);
    }
    r[m] = JSON.parse(JSON.stringify([...parCle.values()]));
  }
  return r;
}

function fusionnerDivers(ici, la) {
  const a = ici.valeur, b = la.valeur;
  switch (ici.cle) {
    case "premierLancement": return estJour(a) && estJour(b) && b < a ? la : ici;
    case "dernierExport": return estJour(a) && estJour(b) && b > a ? la : ici;
    case "meilleurScoreMixte": return Number(b) > Number(a) ? la : ici;
    default: return ici;
  }
}

/* F1 : rappel si aucun export depuis 14 jours (ou jamais, après 14 jours d'utilisation). */
export function doitRappelerSauvegarde(aujourdhui, premierLancement, dernierExport) {
  if (estJour(dernierExport)) return ecartJours(dernierExport, aujourdhui) >= 14;
  if (estJour(premierLancement)) return ecartJours(premierLancement, aujourdhui) >= 14;
  return false;
}
