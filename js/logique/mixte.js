/* F10. Mode mixte : séries de 20 questions de plusieurs types, avec score. Module pur : aucun accès à la page ni au stockage.
   Types : allemand → français et français → allemand (progression des cartes), verbe (3 formes, progression de
   l'entraîneur), phrase à trous (progression des phrases à trous).
   - Fiches choisies dans cet ordre : échues, puis nouvelles (dans la limite du quota du jour), puis déjà vues au hasard.
     Une fiche peut revenir dans la série s'il en manque, mais jamais deux fois de suite.
   - Pas d'autoévaluation : fiche échue ou nouvelle, juste = « Bien », fausse = « Encore » ;
     fiche déjà vue et pas encore échue, juste = aucun changement, fausse = « Encore ».
   - Score : 10 points par bonne réponse, + 2 × (série − 2) à partir de la 3e bonne réponse d'affilée, bonus plafonné à 10. */
import { NIVEAUX, sens as lesSens, infinitifAffiche } from "./verbes.js";
import { decouperNom } from "./mots.js";
import { comparerAllemand, comparerFrancais, formesDuSens, normaliserAllemand, normaliserFrancais } from "./comparaison.js";
import { allemandCourt } from "./cartes.js";

export const TAILLE_SERIE = 20;
export const TYPES_MIXTE = ["de-fr", "fr-de", "verbe", "trou"];
export const LIBELLES_MIXTE = {
  "de-fr": "Allemand → français",
  "fr-de": "Français → allemand",
  verbe: "Verbe (3 formes)",
  trou: "Phrase à trous"
};
export const MODE_DU_TYPE = { "de-fr": "carte", "fr-de": "carte", verbe: "verbe", trou: "trou" };

/* Une fiche est la même quel que soit le mode : « mot:schlüssel|n|der », « verbe:fahren ». */
export const identite = (element) => element.type + ":" + element.fiche.id;

/* ---------- Score ---------- */

export const pointsPour = (serie) => 10 + Math.min(10, Math.max(0, 2 * (serie - 2)));

/* resultats : liste de booléens (juste ou non), dans l'ordre. */
export function calculerScore(resultats) {
  let score = 0, serie = 0, meilleureSerie = 0;
  const points = [];
  for (const juste of resultats) {
    if (juste) {
      serie++;
      meilleureSerie = Math.max(meilleureSerie, serie);
      points.push(pointsPour(serie));
      score += pointsPour(serie);
    } else {
      serie = 0;
      points.push(0);
    }
  }
  return { score, serie, meilleureSerie, points };
}

/* ---------- Effet d'une réponse sur la progression du mode d'origine ---------- */

/* Note à appliquer (« bien », « encore ») ou null si rien ne change. */
export function effetReponse(progression, juste, jour) {
  const aTravailler = !progression || progression.echeance <= jour; // nouvelle ou échue
  if (!juste) return "encore";
  return aTravailler ? "bien" : null;
}

/* ---------- Tirage de la série ---------- */

function melanger(liste, hasard) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* Réserve d'un mode, d'après le contenu de session du jour (échues, nouvelles dans le quota)
   et les fiches déjà vues qui ne sont pas échues. elements : toutes les fiches du mode ({ type, fiche, cle }). */
export function reserveDuMode({ elements, contenu, progressions }) {
  const prises = new Set([...contenu.echues, ...contenu.nouvelles].map((e) => e.cle));
  return {
    echues: contenu.echues,
    nouvelles: contenu.nouvelles,
    vues: elements.filter((e) => progressions.has(e.cle) && !prises.has(e.cle))
  };
}

const tailleReserve = (r) => (r ? r.echues.length + r.nouvelles.length + r.vues.length : 0);

/* Types jouables : ceux dont la réserve n'est pas vide. */
export const typeJouable = (type, reserves) => tailleReserve(reserves[MODE_DU_TYPE[type]]) > 0;

/* 20 questions : pour chacune, un type tiré au hasard parmi les types cochés jouables, puis la fiche suivante
   de son mode (échues, nouvelles, puis déjà vues au hasard). Quand la réserve d'un mode est épuisée, ses fiches
   reviennent au hasard. Jamais la même fiche deux fois de suite. Question : { type, element }. */
export function tirerSerie({ types, reserves, taille = TAILLE_SERIE, hasard = Math.random }) {
  const jouables = types.filter((t) => typeJouable(t, reserves));
  if (jouables.length === 0) return [];
  const files = {};
  for (const t of jouables) {
    const mode = MODE_DU_TYPE[t];
    if (files[mode]) continue;
    const r = reserves[mode];
    files[mode] = { file: [...r.echues, ...r.nouvelles, ...melanger(r.vues, hasard)], tous: [...r.echues, ...r.nouvelles, ...r.vues] };
  }
  const serie = [];
  let precedente = null;
  // Premier passage : une fiche pas encore tirée ; second passage : une fiche déjà tirée, au hasard.
  const prendre = (type, recycler) => {
    const f = files[MODE_DU_TYPE[type]];
    if (!recycler) {
      const i = f.file.findIndex((e) => identite(e) !== precedente);
      return i >= 0 ? f.file.splice(i, 1)[0] : null;
    }
    const autres = f.tous.filter((e) => identite(e) !== precedente);
    return autres.length ? autres[Math.floor(hasard() * autres.length)] : null;
  };
  for (let n = 0; n < taille; n++) {
    let question = null;
    const ordre = melanger(jouables, hasard);
    for (const recycler of [false, true]) {
      for (const type of ordre) {
        const element = prendre(type, recycler);
        if (element) { question = { type, element }; break; }
      }
      if (question) break;
    }
    if (!question) { // une seule fiche jouable en tout : elle revient quand même
      const type = jouables[0];
      question = { type, element: files[MODE_DU_TYPE[type]].tous[0] };
    }
    serie.push(question);
    precedente = identite(question.element);
  }
  return serie;
}

/* ---------- Questions de traduction ---------- */

const categorie = (element) => (element.type === "verbe" ? "v" : element.fiche.pos);
const sensNormalises = (fiche) => new Set(lesSens(fiche.fr).flatMap(formesDuSens));

/* Allemand → français : tout sens de fr est accepté. */
export function corrigerDeFr(element, reponse) {
  return { juste: comparerFrancais(reponse, lesSens(element.fiche.fr)).juste, ancienne: false, attendue: element.fiche.fr };
}

/* Fiches qui partagent au moins un sens avec la fiche (elle comprise), d'après indexDesSens (cartes.js). */
function fichesDuMemeSens(element, index) {
  const vues = new Map([[element.cle, element]]);
  for (const s of lesSens(element.fiche.fr)) {
    const cle = normaliserFrancais(s.replace(/\s*\([^)]*\)\s*/g, " "));
    for (const autre of index.get(cle) || []) vues.set(autre.cle, autre);
  }
  return [...vues.values()];
}

/* Formes allemandes acceptées pour une fiche : « der Hund » (et « Hund » si l'article n'est pas exigé),
   variantes du champ alt pour un mot, infinitif sans « | » pour un verbe. */
function formesAllemandes(element, { articleObligatoire = true } = {}) {
  const f = element.fiche;
  if (element.type === "verbe") return [{ valeur: infinitifAffiche(f.inf) }];
  const liste = [{ valeur: f.de }];
  for (const brut of String(f.alt || "").split(";").map((s) => s.trim()).filter(Boolean)) {
    const m = /^(.+?)\s*(\(ancienne\))?$/.exec(brut);
    liste.push({ valeur: m[1], ancienne: Boolean(m[2]) });
  }
  if (f.pos !== "n") return liste;
  const nom = decouperNom(f.de);
  const avecArticle = liste.map((v) => (decouperNom(v.valeur) || !nom ? v : { ...v, valeur: nom.article + " " + v.valeur }));
  if (articleObligatoire) return avecArticle;
  return avecArticle.concat(avecArticle.map((v) => ({ ...v, valeur: (decouperNom(v.valeur) || { lemme: v.valeur }).lemme })));
}

/* Français → allemand : les mots allemands de toutes les fiches qui partagent un sens avec la fiche affichée.
   La forme actuelle de la fiche passe en premier. */
export function reponsesFrDe(element, index, options = {}) {
  return fichesDuMemeSens(element, index).flatMap((e) => formesAllemandes(e, options));
}

export function corrigerFrDe(element, reponse, index, options = {}) {
  const r = comparerAllemand(reponse, reponsesFrDe(element, index, options), options);
  return { juste: r.juste, ancienne: r.ancienne, attendue: allemandCourt(element) };
}

/* 3 fausses propositions de même catégorie, du même niveau si possible, jamais une bonne réponse. */
function fausses(element, tous, { valeur, estJuste, cleDeValeur }, hasard) {
  const cat = categorie(element);
  const niv = NIVEAUX.indexOf(element.fiche.level);
  const distance = (e) => Math.abs(NIVEAUX.indexOf(e.fiche.level) - niv);
  const candidats = tous.filter((e) => e.cle !== element.cle && categorie(e) === cat);
  const paliers = [
    candidats.filter((e) => distance(e) === 0),
    candidats.filter((e) => distance(e) === 1),
    candidats,
    tous.filter((e) => e.cle !== element.cle) // secours : catégorie de moins de 4 fiches
  ];
  const vues = new Set([cleDeValeur(valeur(element))]);
  const resultat = [];
  for (const palier of paliers) {
    for (const e of melanger(palier, hasard)) {
      if (resultat.length >= 3) return resultat;
      const v = valeur(e);
      const c = cleDeValeur(v);
      if (vues.has(c) || estJuste(e, v)) continue;
      vues.add(c);
      resultat.push(v);
    }
  }
  return resultat;
}

/* QCM allemand → français : la traduction de la fiche et 3 traductions d'autres fiches qui n'ont aucun sens commun. */
export function propositionsDeFr(element, tous, hasard = Math.random) {
  const siens = sensNormalises(element.fiche);
  const faux = fausses(element, tous, {
    valeur: (e) => e.fiche.fr,
    cleDeValeur: (v) => normaliserFrancais(v),
    estJuste: (e) => [...sensNormalises(e.fiche)].some((s) => siens.has(s))
  }, hasard);
  return melanger([element.fiche.fr, ...faux], hasard);
}

/* QCM français → allemand : le mot de la fiche et 3 mots allemands d'autres fiches qui ne sont pas acceptés. */
export function propositionsFrDe(element, tous, index, options = {}, hasard = Math.random) {
  const acceptees = reponsesFrDe(element, index, options);
  const faux = fausses(element, tous, {
    valeur: allemandCourt,
    cleDeValeur: (v) => normaliserAllemand(v, { tolerance: false }),
    estJuste: (e, v) => comparerAllemand(v, acceptees, { tolerance: false }).juste
  }, hasard);
  return melanger([allemandCourt(element), ...faux], hasard);
}
