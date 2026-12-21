/* Fiches de verbes irréguliers : lecture d'une ligne CSV, contrôle, et contrôle du pack base.
   Format (cahier des charges, section « Verbe irrégulier ») :
   inf;pres3;pret3;part2;aux_info;fr;example_de;example_fr;cloze;alt;level;type;root;prefix;separable;source;status;note
   (example_fr : traduction française de la phrase d'exemple, facultative) */

export const CHAMPS_VERBE = ["inf", "pres3", "pret3", "part2", "aux_info", "fr", "example_de", "example_fr", "cloze", "alt",
  "level", "type", "root", "prefix", "separable", "source", "status", "note"];
export const OBLIGATOIRES_VERBE = ["inf", "pres3", "pret3", "part2", "fr", "level", "type", "source", "status"];
export const NIVEAUX = ["A2", "B1", "B2", "C1"];
export const TYPES_VERBE = ["fort", "mixte", "modal", "irregulier"];
export const STATUTS = ["ok", "non_verifie", "signale"];
export const FORMES = ["pres3", "pret3", "part2"];
export const MAX_SENS = 3;

/* L'id d'un verbe est son infinitif en minuscules, « | » compris (ab|fahren ≠ abfahren). */
export function idVerbe(inf) {
  return String(inf || "").trim().toLowerCase();
}

/* Infinitif affiché : sans le « | ». */
export function infinitifAffiche(inf) {
  return String(inf || "").replace("|", "");
}

/* Marque d'auxiliaire du participe II : "" (haben), "*" (sein) ou "(*)" (selon le sens). */
export function marqueAuxiliaire(part2) {
  const p = String(part2 || "").trim();
  if (p.endsWith("(*)")) return "(*)";
  if (p.endsWith("*")) return "*";
  return "";
}

export function sansMarque(part2) {
  return String(part2 || "").trim().replace(/\s*(\(\*\)|\*)$/, "");
}

/* Sens français : séparés par « ; », vides retirés. */
export function sens(fr) {
  return String(fr || "").split(";").map((s) => s.trim()).filter(Boolean);
}

/* Variantes du champ alt : « pres3=backt ; pret3=buk ». Une variante peut finir par « (ancienne) ». */
export function lireVariantes(alt) {
  const variantes = [];
  const invalides = [];
  for (const brut of String(alt || "").split(";").map((s) => s.trim()).filter(Boolean)) {
    const m = /^(pres3|pret3|part2)\s*=\s*(.+?)\s*(\(ancienne\))?$/.exec(brut);
    if (m) variantes.push({ forme: m[1], valeur: m[2], ancienne: Boolean(m[3]) });
    else invalides.push(brut);
  }
  return { variantes, invalides };
}

/* Contrôle une ligne. Renvoie la fiche (champs nettoyés), les erreurs (la ligne est rejetée)
   et les avertissements (la ligne est gardée). */
export function validerVerbe(valeurs) {
  const fiche = {};
  for (const c of CHAMPS_VERBE) fiche[c] = String(valeurs[c] ?? "").trim();
  const erreurs = [];
  const avertissements = [];

  for (const c of OBLIGATOIRES_VERBE) if (!fiche[c]) erreurs.push("champ « " + c + " » vide");
  if (fiche.level && !NIVEAUX.includes(fiche.level.toUpperCase())) erreurs.push("level « " + fiche.level + " » inconnu (A2, B1, B2 ou C1)");
  else fiche.level = fiche.level.toUpperCase();
  if (fiche.type && !TYPES_VERBE.includes(fiche.type.toLowerCase())) erreurs.push("type « " + fiche.type + " » inconnu (" + TYPES_VERBE.join(", ") + ")");
  else fiche.type = fiche.type.toLowerCase();
  if (fiche.status && !STATUTS.includes(fiche.status.toLowerCase())) erreurs.push("status « " + fiche.status + " » inconnu (" + STATUTS.join(", ") + ")");
  else fiche.status = fiche.status.toLowerCase();

  // Infinitif : au plus un « | », avec du texte des deux côtés.
  const morceaux = fiche.inf.split("|");
  if (fiche.inf && (morceaux.length > 2 || morceaux.some((m) => !m.trim()))) erreurs.push("infinitif « " + fiche.inf + " » mal formé");
  if (/\s/.test(fiche.inf)) erreurs.push("infinitif « " + fiche.inf + " » avec une espace");

  // Participe II : seule marque finale permise, « * » ou « (*) ».
  if (fiche.part2 && /[*()]/.test(sansMarque(fiche.part2))) erreurs.push("part2 « " + fiche.part2 + " » : seule une marque finale « * » ou « (*) » est permise");

  const marque = marqueAuxiliaire(fiche.part2);
  if (marque === "(*)" && !fiche.aux_info) avertissements.push("verbe en « (*) » sans aux_info : l'app affichera « haben ou sein selon le sens »");
  if (marque !== "(*)" && fiche.aux_info) avertissements.push("aux_info rempli alors que part2 ne finit pas par « (*) »");

  const lesSens = sens(fiche.fr);
  if (fiche.fr && lesSens.length === 0) erreurs.push("champ « fr » vide");
  if (lesSens.length > MAX_SENS) {
    avertissements.push(lesSens.length + " sens dans fr : seuls les " + MAX_SENS + " premiers sont gardés");
    fiche.fr = lesSens.slice(0, MAX_SENS).join(" ; ");
  }

  if (fiche.cloze && !fiche.example_de.includes(fiche.cloze)) avertissements.push("cloze « " + fiche.cloze + " » absent de example_de");
  if (fiche.cloze && !fiche.example_de) avertissements.push("cloze sans example_de");

  const { invalides } = lireVariantes(fiche.alt);
  for (const v of invalides) avertissements.push("variante « " + v + " » à écrire sous la forme pres3=…, pret3=… ou part2=…");

  // Préfixe et séparabilité.
  const sep = fiche.separable.toLowerCase();
  if (sep && sep !== "oui" && sep !== "non") erreurs.push("separable « " + fiche.separable + " » : oui, non ou vide");
  fiche.separable = sep;
  const aBarre = morceaux.length === 2;
  if (aBarre && sep === "non") avertissements.push("infinitif avec « | » mais separable = non");
  if (!aBarre && sep === "oui") avertissements.push("separable = oui mais l'infinitif n'a pas de « | »");
  if (aBarre && fiche.prefix && fiche.prefix.toLowerCase() !== morceaux[0].toLowerCase()) avertissements.push("prefix « " + fiche.prefix + " » différent de la partie avant « | »");
  if (fiche.root && !fiche.prefix) avertissements.push("root renseigné sans prefix");

  return { fiche, id: idVerbe(fiche.inf), erreurs, avertissements };
}

/* Formes attendues d'un verbe préfixé, calculées depuis sa racine.
   Séparable : fährt ab, fuhr ab, abgefahren. Inséparable : versteht, verstand, verstanden (sans ge-). */
export function formesDepuisRacine(verbe, racine) {
  const prefixe = verbe.prefix;
  const p2 = sansMarque(racine.part2);
  if (verbe.separable === "oui") {
    return { pres3: racine.pres3 + " " + prefixe, pret3: racine.pret3 + " " + prefixe, part2: prefixe + p2 };
  }
  return { pres3: prefixe + racine.pres3, pret3: prefixe + racine.pret3, part2: prefixe + p2.replace(/^ge/, "") };
}

/* Contrôles du pack base (avant publication). Plus stricts que l'import : tout avertissement est une erreur.
   lignes : [{ numero, valeurs }] (sortie de lireTableau). Renvoie la liste des problèmes et les fiches. */
export function controlerPackVerbes(lignes, entetes) {
  const problemes = [];
  const ajouter = (numero, id, message) => problemes.push({ numero, id, message });
  if (entetes) for (const c of CHAMPS_VERBE) if (!entetes.includes(c)) ajouter(1, "", "colonne « " + c + " » absente");

  const fiches = new Map();
  for (const { numero, valeurs } of lignes) {
    const r = validerVerbe(valeurs);
    for (const m of r.erreurs.concat(r.avertissements)) ajouter(numero, r.id, m);
    if (fiches.has(r.id)) ajouter(numero, r.id, "id en double (déjà ligne " + fiches.get(r.id).numero + ")");
    else fiches.set(r.id, { numero, fiche: r.fiche });
  }

  for (const [id, { numero, fiche }] of fiches) {
    const morceaux = fiche.inf.split("|");
    if (morceaux.length === 2) {
      if (fiche.separable !== "oui") ajouter(numero, id, "verbe séparable : separable doit valoir oui");
      if (fiche.prefix !== morceaux[0]) ajouter(numero, id, "prefix doit valoir « " + morceaux[0] + " »");
      if (fiche.root !== morceaux[1]) ajouter(numero, id, "root doit valoir « " + morceaux[1] + " »");
    }
    if (fiche.prefix && fiche.separable === "non" && fiche.root && fiche.inf !== fiche.prefix + fiche.root) {
      ajouter(numero, id, "inf doit être prefix + root (« " + fiche.prefix + fiche.root + " »)");
    }
    if (fiche.prefix && !fiche.separable) ajouter(numero, id, "prefix renseigné sans separable");
    if (!fiche.root) continue;
    const racine = fiches.get(idVerbe(fiche.root));
    if (!racine) { ajouter(numero, id, "racine « " + fiche.root + " » absente du pack"); continue; }
    if (racine.fiche.root) ajouter(numero, id, "la racine « " + fiche.root + " » est elle-même un verbe préfixé");
    const attendu = formesDepuisRacine(fiche, racine.fiche);
    if (fiche.pres3 !== attendu.pres3) ajouter(numero, id, "pres3 « " + fiche.pres3 + " » au lieu de « " + attendu.pres3 + " » (d'après " + fiche.root + ")");
    if (fiche.pret3 !== attendu.pret3) ajouter(numero, id, "pret3 « " + fiche.pret3 + " » au lieu de « " + attendu.pret3 + " » (d'après " + fiche.root + ")");
    if (sansMarque(fiche.part2) !== attendu.part2) ajouter(numero, id, "part2 « " + fiche.part2 + " » au lieu de « " + attendu.part2 + " » (d'après " + fiche.root + ")");
  }
  return { problemes, fiches: [...fiches.values()].map((f) => f.fiche) };
}
