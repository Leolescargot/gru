/* Règle de comparaison des réponses (toutes les saisies).
   Pour l'allemand : casse ignorée, espaces nettoyées, apostrophe typographique remplacée,
   ß et ss équivalents, ae/oe/ue acceptés pour ä/ö/ü si la tolérance est activée, variantes acceptées.
   Une ancienne graphie acceptée (ß là où l'orthographe actuelle a ss, ou variante marquée « (ancienne) ») est signalée.
   Pour le français : en plus, accents ignorés, article initial facultatif, texte entre parenthèses facultatif. */

export function normaliserBase(texte) {
  return String(texte ?? "").replace(/[’‘ʼ]/g, "'").trim().replace(/\s+/g, " ").toLowerCase();
}

export function normaliserAllemand(texte, { tolerance = true } = {}) {
  let t = normaliserBase(texte).replace(/ß/g, "ss");
  if (tolerance) t = t.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");
  return t;
}

const nombreDeEszett = (t) => (normaliserBase(t).match(/ß/g) || []).length;

/* attendues : liste de chaînes ou de { valeur, ancienne }. La première est la forme actuelle.
   Renvoie { juste, ancienne }. Une correspondance en graphie actuelle l'emporte sur une ancienne. */
export function comparerAllemand(reponse, attendues, options = {}) {
  const r = normaliserAllemand(reponse, options);
  if (!r) return { juste: false, ancienne: false };
  let trouveAncienne = false;
  for (const a of attendues) {
    const { valeur, ancienne = false } = typeof a === "string" ? { valeur: a } : a;
    if (normaliserAllemand(valeur, options) !== r) continue;
    const graphieAncienne = ancienne || nombreDeEszett(reponse) > nombreDeEszett(valeur);
    if (!graphieAncienne) return { juste: true, ancienne: false };
    trouveAncienne = true;
  }
  return { juste: trouveAncienne, ancienne: trouveAncienne };
}

/* Français : accents et cédilles ignorés, parenthèses ôtées, article initial retiré. */
export function normaliserFrancais(texte) {
  return normaliserBase(texte)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[()]/g, "")
    .replace(/\s+/g, " ").trim()
    .replace(/^(le|la|les|un|une) /, "")
    .replace(/^l'\s*/, "");
}

/* « se souvenir (de) » donne deux réponses acceptées : « se souvenir » et « se souvenir de ». */
export function formesDuSens(sens) {
  const sans = String(sens).replace(/\s*\([^)]*\)\s*/g, " ");
  const avec = String(sens).replace(/[()]/g, "");
  return [...new Set([normaliserFrancais(sans), normaliserFrancais(avec)])].filter(Boolean);
}

export function comparerFrancais(reponse, listeDeSens) {
  const r = normaliserFrancais(reponse);
  if (!r) return { juste: false };
  return { juste: listeDeSens.some((s) => formesDuSens(s).includes(r)) };
}
