/* F10. Mode mixte (tests du cahier des charges) et questions de traduction à saisie. */
import { test, egal, egalProfond, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { validerVerbe } from "../js/logique/verbes.js";
import { validerMot } from "../js/logique/mots.js";
import { noter } from "../js/logique/leitner.js";
import { contenuSession } from "../js/logique/sessions.js";
import { fichesCartes, indexDesSens, allemandCourt } from "../js/logique/cartes.js";
import { fichesTrous } from "../js/logique/trous.js";
import {
  TAILLE_SERIE, TYPES_MIXTE, MODE_DU_TYPE, identite, pointsPour, calculerScore, effetReponse, reserveDuMode, typeJouable,
  tirerSerie, corrigerDeFr, corrigerFrDe, propositionsDeFr, propositionsFrDe
} from "../js/logique/mixte.js";

const charger = (chemin, valider) => lireTableau(lireFichier(chemin)).lignes.map((l) => {
  const r = valider(l.valeurs);
  return { ...r.fiche, id: r.id, pack: "base" };
});
const verbes = charger("data/verbes.csv", validerVerbe);
const mots = charger("data/mots.csv", validerMot);
const cartes = fichesCartes(mots, verbes);
const index = indexDesSens(cartes);
const lesVerbes = verbes.map((v) => ({ type: "verbe", fiche: v, cle: "verbe:verbe:" + v.id }));
const trous = fichesTrous(mots, verbes);
const carte = (type, id) => cartes.find((c) => c.type === type && c.fiche.id === id);
let graine = 11;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
const JOUR = "2026-03-10";
const reglages = { nouvellesParJour: 10, intervalles: [1, 2, 4, 8, 16] };

/* Réserves des trois modes, à partir de progressions données (Map par mode). */
function reserves(progressions = {}) {
  const r = {};
  for (const [mode, elements] of [["carte", cartes], ["verbe", lesVerbes], ["trou", trous]]) {
    const p = progressions[mode] || new Map();
    const contenu = contenuSession({ fiches: elements, cleDe: (e) => e.cle, progressions: p, reponsesDuJour: [], jour: JOUR, reglages });
    r[mode] = reserveDuMode({ elements, contenu, progressions: p });
  }
  return r;
}

const jamaisDeuxFoisDeSuite = (serie) => serie.every((q, i) => i === 0 || identite(q.element) !== identite(serie[i - 1].element));

test("Une série contient exactement 20 questions, toutes d'un type coché", () => {
  const r = reserves();
  for (const types of [TYPES_MIXTE, ["verbe"], ["de-fr", "trou"], ["fr-de"]]) {
    for (let essai = 0; essai < 20; essai++) {
      const serie = tirerSerie({ types, reserves: r, hasard });
      egal(serie.length, TAILLE_SERIE, types.join(","));
      verifier(serie.every((q) => types.includes(q.type)), "type non coché dans " + types.join(","));
    }
  }
});

test("La même fiche n'apparaît jamais deux fois de suite, même avec très peu de fiches", () => {
  const r = reserves();
  for (let essai = 0; essai < 50; essai++) {
    verifier(jamaisDeuxFoisDeSuite(tirerSerie({ types: TYPES_MIXTE, reserves: r, hasard })), "série complète");
  }
  // Deux verbes seulement : ils alternent pour remplir les 20 questions.
  const deux = { verbe: { echues: [], nouvelles: lesVerbes.slice(0, 2), vues: [] } };
  for (let essai = 0; essai < 20; essai++) {
    const serie = tirerSerie({ types: ["verbe"], reserves: deux, hasard });
    egal(serie.length, 20);
    verifier(jamaisDeuxFoisDeSuite(serie), "deux verbes");
  }
  // Une carte et sa phrase à trous sont la même fiche : jamais l'une juste après l'autre.
  const schl = carte("mot", "schlüssel|n|der");
  const trouSchl = trous.find((t) => t.fiche.id === "schlüssel|n|der");
  const autre = carte("mot", "erkältung|n|die");
  const petite = {
    carte: { echues: [schl, autre], nouvelles: [], vues: [] },
    trou: { echues: [trouSchl], nouvelles: [], vues: [] }
  };
  for (let essai = 0; essai < 30; essai++) {
    verifier(jamaisDeuxFoisDeSuite(tirerSerie({ types: ["de-fr", "trou"], reserves: petite, hasard })), "carte et trou de la même fiche");
  }
});

test("Fiches choisies dans l'ordre : échues, puis nouvelles du quota, puis déjà vues", () => {
  // 3 verbes échus, 4 vus non échus : les 3 échus d'abord, puis les 10 nouveaux, puis les vus.
  const p = new Map();
  lesVerbes.slice(0, 3).forEach((v) => p.set(v.cle, { cle: v.cle, boite: 2, echeance: "2026-03-09" }));
  lesVerbes.slice(3, 7).forEach((v) => p.set(v.cle, { cle: v.cle, boite: 3, echeance: "2026-03-20" }));
  const r = reserves({ verbe: p });
  egal(r.verbe.echues.length, 3);
  egal(r.verbe.nouvelles.length, 10, "quota de 10 nouvelles");
  egal(r.verbe.vues.length, 4);
  const serie = tirerSerie({ types: ["verbe"], reserves: r, hasard });
  const statut = (q) => (r.verbe.echues.includes(q.element) ? "e" : r.verbe.nouvelles.includes(q.element) ? "n" : "v");
  egal(serie.slice(0, 17).map(statut).join(""), "eee" + "n".repeat(10) + "vvvv");
  // Les nouvelles au-delà du quota n'entrent jamais dans la série.
  const permises = new Set([...r.verbe.echues, ...r.verbe.nouvelles, ...r.verbe.vues]);
  verifier(serie.every((q) => permises.has(q.element)), "pas de nouvelle hors quota");
});

test("Un type sans fiche jouable est grisé et jamais tiré", () => {
  const r = reserves();
  r.trou = { echues: [], nouvelles: [], vues: [] };
  egal(typeJouable("trou", r), false);
  egal(typeJouable("verbe", r), true);
  const serie = tirerSerie({ types: ["trou", "verbe"], reserves: r, hasard });
  verifier(serie.length === 20 && serie.every((q) => q.type === "verbe"), "seuls les verbes");
  egalProfond(tirerSerie({ types: ["trou"], reserves: r, hasard }), []);
});

test("Score : 5 bonnes réponses d'affilée = 62 points, la 7e et les suivantes valent 20", () => {
  egal(calculerScore([true, true, true, true, true]).score, 62);
  egalProfond(calculerScore([true, true, true, true, true]).points, [10, 10, 12, 14, 16]);
  egal(pointsPour(6), 18);
  egal(pointsPour(7), 20);
  egal(pointsPour(12), 20);
  egalProfond(calculerScore(Array(9).fill(true)).points.slice(6), [20, 20, 20]);
});

test("Une erreur après 4 bonnes réponses remet le bonus à zéro", () => {
  const r = calculerScore([true, true, true, true, false, true, true, true]);
  egalProfond(r.points, [10, 10, 12, 14, 0, 10, 10, 12]);
  egal(r.score, 78);
  egal(r.meilleureSerie, 4);
  egal(r.serie, 3);
});

test("Effet sur la progression : une bonne réponse sur une fiche pas encore échue ne change ni sa boîte ni sa date", () => {
  const pasEchue = { cle: "carte:mot:x", boite: 3, echeance: "2026-03-14" };
  egal(effetReponse(pasEchue, true, JOUR), null, "juste, pas échue : rien");
  egal(effetReponse(pasEchue, false, JOUR), "encore", "fausse : Encore");
  egal(effetReponse({ ...pasEchue, echeance: JOUR }, true, JOUR), "bien", "échue : Bien");
  egal(effetReponse(null, true, JOUR), "bien", "nouvelle : Bien");
  egal(effetReponse(null, false, JOUR), "encore");
  // « Encore » ne la fait pas revenir dans la série : la fiche n'est plus échue (boîte 1, demain).
  const apres = noter(pasEchue, "encore", { cle: pasEchue.cle, jour: JOUR, intervalles: reglages.intervalles });
  egal(apres.boite, 1);
  egal(effetReponse(apres, true, JOUR), null, "revue juste plus tard dans la série : pas d'avance");
});

test("Traduction français → allemand : « commencer » accepte beginnen et anfangen", () => {
  const b = carte("verbe", "beginnen");
  const a = carte("verbe", "an|fangen");
  egal(corrigerFrDe(b, "beginnen", index).juste, true);
  egal(corrigerFrDe(b, "anfangen", index).juste, true);
  egal(corrigerFrDe(a, "beginnen", index).juste, true);
  egal(corrigerFrDe(b, "an|fangen", index).juste, false, "le « | » ne s'écrit pas");
  egal(corrigerFrDe(b, "aufhören", index).juste, false);
  egal(corrigerFrDe(a, "x", index).attendue, "anfangen");
});

test("Traduction français → allemand : l'article est exigé pour un nom quand le réglage est activé", () => {
  const s = carte("mot", "schlüssel|n|der");
  egal(corrigerFrDe(s, "Schlüssel", index, { articleObligatoire: true }).juste, false, "sans article, exigé");
  egal(corrigerFrDe(s, "Schlüssel", index, { articleObligatoire: false }).juste, true, "sans article, non exigé");
  egal(corrigerFrDe(s, "der Schlüssel", index, { articleObligatoire: true }).juste, true);
  egal(corrigerFrDe(s, "der Schlüssel", index, { articleObligatoire: false }).juste, true);
  egal(corrigerFrDe(s, "die Schlüssel", index).juste, false, "mauvais article");
  egal(corrigerFrDe(s, "der Schluessel", index, { tolerance: true }).juste, true);
  // Variante du champ alt : « der Burnout » pour « der Burn-out ».
  const burn = cartes.find((c) => c.fiche.de === "der Burn-out");
  egal(corrigerFrDe(burn, "der Burnout", index).juste, true);
  egal(corrigerFrDe(burn, "Burnout", index, { articleObligatoire: false }).juste, true);
});

test("Traduction allemand → français : tout sens de fr est accepté", () => {
  const b = carte("verbe", "beginnen");
  egal(corrigerDeFr(b, "commencer").juste, true);
  egal(corrigerDeFr(b, "Commencer ").juste, true);
  egal(corrigerDeFr(b, "finir").juste, false);
  const plusieurs = cartes.find((c) => c.fiche.fr.includes(";"));
  for (const s of plusieurs.fiche.fr.split(";")) egal(corrigerDeFr(plusieurs, s.trim()).juste, true, s);
});

test("QCM de traduction : 4 propositions distinctes, une seule juste, de même catégorie", () => {
  for (const c of cartes) {
    const de = propositionsDeFr(c, cartes, hasard);
    egal(new Set(de).size, 4, "de-fr distinctes : " + c.cle);
    egal(de.filter((p) => corrigerDeFr(c, p).juste || p === c.fiche.fr).length, 1, "de-fr une seule juste : " + c.cle);
    const fr = propositionsFrDe(c, cartes, index, { articleObligatoire: true }, hasard);
    egal(new Set(fr).size, 4, "fr-de distinctes : " + c.cle);
    egal(fr.filter((p) => corrigerFrDe(c, p, index, { tolerance: false }).juste).length, 1, "fr-de une seule juste : " + c.cle);
    verifier(fr.includes(allemandCourt(c)), "la bonne réponse est proposée");
  }
  // « commencer » : anfangen n'est jamais une fausse proposition pour beginnen.
  for (let i = 0; i < 30; i++) {
    verifier(!propositionsFrDe(carte("verbe", "beginnen"), cartes, index, {}, hasard).includes("anfangen"), "anfangen est aussi juste");
  }
  // Même catégorie quand elle compte au moins 4 fiches.
  const s = carte("mot", "schlüssel|n|der");
  for (let i = 0; i < 20; i++) {
    const props = propositionsFrDe(s, cartes, index, {}, hasard);
    verifier(props.every((p) => /^(der|die|das) /.test(p)), "que des noms : " + props.join(", "));
  }
});

test("Chaque type de question met à jour la progression de son mode d'origine", () => {
  egalProfond(MODE_DU_TYPE, { "de-fr": "carte", "fr-de": "carte", verbe: "verbe", trou: "trou" });
});

lancer("Mode mixte et score (F10)");
