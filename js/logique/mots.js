/* Fiches de vocabulaire (mots) : lecture d'une ligne CSV et contrôle.
   Format (cahier des charges, section « Fiche vocabulaire ») :
   id;de;pos;plural;fr;example_de;example_fr;cloze;alt;level;theme;source;status;note
   (example_fr : traduction française de la phrase d'exemple, facultative) */
import { NIVEAUX, STATUTS, MAX_SENS, sens } from "./verbes.js";

export const CHAMPS_MOT = ["id", "de", "pos", "plural", "fr", "example_de", "example_fr", "cloze", "alt",
  "level", "theme", "source", "status", "note"];
export const OBLIGATOIRES_MOT = ["id", "de", "pos", "fr", "level", "source", "status"];
export const POS = ["n", "v", "adj", "adv", "prep", "conj", "expr"];
export const ARTICLES = ["der", "die", "das"];

/* Article et lemme d'un nom : « die Überforderung » → { article: "die", lemme: "Überforderung" }. */
export function decouperNom(de) {
  const m = /^(der|die|das)\s+(.+)$/i.exec(String(de || "").trim());
  return m ? { article: m[1].toLowerCase(), lemme: m[2].trim() } : null;
}

/* Id attendu d'après de et pos : « überforderung|n|die », « schnell|adj ». */
export function idAttendu(de, pos) {
  if (pos === "n") {
    const nom = decouperNom(de);
    return nom ? nom.lemme.toLowerCase() + "|n|" + nom.article : null;
  }
  return String(de || "").trim().toLowerCase() + "|" + pos;
}

/* Contrôle une ligne. Renvoie la fiche (champs nettoyés), son id, les erreurs (ligne rejetée)
   et les avertissements (ligne gardée). */
export function validerMot(valeurs) {
  const fiche = {};
  for (const c of CHAMPS_MOT) fiche[c] = String(valeurs[c] ?? "").trim();
  const erreurs = [];
  const avertissements = [];

  for (const c of OBLIGATOIRES_MOT) if (!fiche[c]) erreurs.push("champ « " + c + " » vide");
  fiche.id = fiche.id.toLowerCase();
  fiche.pos = fiche.pos.toLowerCase();
  if (fiche.pos && !POS.includes(fiche.pos)) erreurs.push("pos « " + fiche.pos + " » inconnu (" + POS.join(", ") + ")");
  if (fiche.level && !NIVEAUX.includes(fiche.level.toUpperCase())) erreurs.push("level « " + fiche.level + " » inconnu (A2, B1, B2 ou C1)");
  else fiche.level = fiche.level.toUpperCase();
  if (fiche.status && !STATUTS.includes(fiche.status.toLowerCase())) erreurs.push("status « " + fiche.status + " » inconnu (" + STATUTS.join(", ") + ")");
  else fiche.status = fiche.status.toLowerCase();

  // Nom : article obligatoire dans de, et id de la forme « lemme|n|article ».
  if (fiche.pos === "n" && fiche.de) {
    const nom = decouperNom(fiche.de);
    if (!nom) erreurs.push("nom sans article : « " + fiche.de + " » (der, die ou das)");
    else {
      fiche.de = nom.article + " " + nom.lemme;
      const m = /^(.+)\|n\|(der|die|das)$/.exec(fiche.id);
      if (fiche.id && !m) erreurs.push("id « " + fiche.id + " » : pour un nom, écrire lemme|n|article (ex. " + idAttendu(fiche.de, "n") + ")");
      else if (m && m[2] !== nom.article) erreurs.push("id « " + fiche.id + " » : l'article ne correspond pas à « " + fiche.de + " »");
      else if (m && m[1] !== nom.lemme.toLowerCase()) avertissements.push("id « " + fiche.id + " » différent du mot « " + fiche.de + " »");
    }
  } else if (fiche.pos && POS.includes(fiche.pos) && fiche.id) {
    const m = /^(.+)\|([a-z]+)$/.exec(fiche.id);
    if (!m || m[2] !== fiche.pos || m[1].includes("|")) erreurs.push("id « " + fiche.id + " » : écrire lemme|" + fiche.pos + " (ex. " + idAttendu(fiche.de, fiche.pos) + ")");
    else if (fiche.de && m[1] !== fiche.de.toLowerCase()) avertissements.push("id « " + fiche.id + " » différent du mot « " + fiche.de + " »");
  }
  if (fiche.plural && fiche.pos && fiche.pos !== "n") avertissements.push("plural rempli pour un mot qui n'est pas un nom");

  const lesSens = sens(fiche.fr);
  if (fiche.fr && lesSens.length === 0) erreurs.push("champ « fr » vide");
  if (lesSens.length > MAX_SENS) {
    avertissements.push(lesSens.length + " sens dans fr : seuls les " + MAX_SENS + " premiers sont gardés");
    fiche.fr = lesSens.slice(0, MAX_SENS).join(" ; ");
  }
  if (fiche.cloze && !fiche.example_de) avertissements.push("cloze sans example_de");
  else if (fiche.cloze && !fiche.example_de.includes(fiche.cloze)) avertissements.push("cloze « " + fiche.cloze + " » absent de example_de");

  return { fiche, id: fiche.id, erreurs, avertissements };
}

/* Forme allemande affichée : « der Hund (-e) » pour un nom avec pluriel. */
export function allemandAffiche(fiche) {
  return fiche.plural ? fiche.de + " (" + fiche.plural + ")" : fiche.de;
}

/* ---------- Contrôles du pack base des mots (avant publication) ---------- */

export const THEMES_BASE = ["vie courante", "travail"];

/* Verbes réguliers qui se terminent par l'infinitif d'un verbe irrégulier sans en dériver
   (beantragen vient de der Antrag, heiraten n'a rien à voir avec raten). */
export const REGULIERS_TROMPEURS = ["beantragen", "beauftragen", "heiraten", "bereiten", "vorbereiten",
  "verbreiten", "veranlassen"];

/* Infinitif nu d'un verbe de mots.csv : sans « sich », en minuscules. */
function infinitifNu(de) {
  return String(de || "").trim().toLowerCase().replace(/^sich\s+/, "");
}

/* Préfixes verbaux : un verbe formé d'une suite de ces préfixes et d'un verbe irrégulier
   est lui-même irrégulier (vorbekommen = vor + be + kommen). */
const PREFIXES_VERBAUX = ["ab", "an", "auf", "aus", "be", "bei", "dar", "durch", "ein", "ent", "emp", "er",
  "fest", "fort", "frei", "ge", "her", "hin", "hinter", "los", "miss", "mit", "nach", "über", "um", "unter",
  "ver", "voll", "vor", "weg", "weiter", "wider", "wieder", "zer", "zu", "zurück", "zusammen", "heraus",
  "herein", "herunter", "hinaus", "hinein", "statt", "teil"];

function suiteDePrefixes(debut) {
  if (debut === "") return true;
  return PREFIXES_VERBAUX.some((p) => debut.startsWith(p) && suiteDePrefixes(debut.slice(p.length)));
}

/* Verbe irrégulier du pack dont le mot est formé, préfixes compris : « herkommen » → « kommen »,
   « bekommen » → « bekommen » (déjà dans le pack). Renvoie null pour un verbe régulier :
   « trennen » ne vient pas de « rennen », ni « verschwenden » de « wenden ». */
export function racineIrreguliere(de, irreguliers) {
  const inf = infinitifNu(de);
  if (REGULIERS_TROMPEURS.includes(inf)) return null;
  let trouve = null;
  for (const v of irreguliers) {
    if (inf.endsWith(v) && suiteDePrefixes(inf.slice(0, inf.length - v.length)) && (!trouve || v.length > trouve.length)) trouve = v;
  }
  return trouve;
}

/* Contrôles du pack base : plus stricts que l'import, tout avertissement est une erreur.
   irreguliers : infinitifs des verbes de verbes.csv, sans « | ». */
export function controlerPackMots(lignes, entetes, irreguliers) {
  const problemes = [];
  const ajouter = (numero, id, message) => problemes.push({ numero, id, message });
  if (entetes) for (const c of CHAMPS_MOT) if (!entetes.includes(c)) ajouter(1, "", "colonne « " + c + " » absente");

  const fiches = new Map();
  for (const { numero, valeurs } of lignes) {
    const r = validerMot(valeurs);
    for (const m of r.erreurs.concat(r.avertissements)) ajouter(numero, r.id, m);
    const f = r.fiche;
    if (f.theme && !THEMES_BASE.includes(f.theme)) ajouter(numero, r.id, "theme « " + f.theme + " » hors liste (" + THEMES_BASE.join(", ") + ")");
    if (!f.theme) ajouter(numero, r.id, "theme vide");
    if (f.pos === "v") {
      const racine = racineIrreguliere(f.de, irreguliers);
      if (racine) ajouter(numero, r.id, "verbe irrégulier (formé sur « " + racine + " ») : sa place est dans verbes.csv");
    }
    if (f.example_de && !f.cloze) ajouter(numero, r.id, "example_de sans cloze");
    if (f.example_de && !/[.!?]$/.test(f.example_de)) ajouter(numero, r.id, "example_de sans ponctuation finale");
    if (/\s{2,}/.test(f.de + " " + f.fr + " " + f.example_de)) ajouter(numero, r.id, "espaces en double");
    if (fiches.has(r.id)) ajouter(numero, r.id, "id en double (déjà ligne " + fiches.get(r.id).numero + ")");
    else fiches.set(r.id, { numero, fiche: f });
  }
  return { problemes, fiches: [...fiches.values()].map((x) => x.fiche) };
}
