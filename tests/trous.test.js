/* F4. Phrases à trous (tests du cahier des charges et règles de correction). */
import { test, egal, egalProfond, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { validerVerbe } from "../js/logique/verbes.js";
import { validerMot } from "../js/logique/mots.js";
import { noter } from "../js/logique/leitner.js";
import { contenuSession } from "../js/logique/sessions.js";
import {
  fichesTrous, decouperPhrase, categorieTrou, reponsesAcceptees, corrigerTrou, propositionsTrou, aUnTrou, cleTrou
} from "../js/logique/trous.js";

const charger = (chemin, valider) => lireTableau(lireFichier(chemin)).lignes.map((l) => {
  const r = valider(l.valeurs);
  return { ...r.fiche, id: r.id, pack: "base" };
});
const verbes = charger("data/verbes.csv", validerVerbe);
const mots = charger("data/mots.csv", validerMot);
const trous = fichesTrous(mots, verbes);
const trou = (type, id) => trous.find((t) => t.type === type && t.fiche.id === id);
let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

test("Une fiche sans cloze n'apparaît jamais", () => {
  const sansCloze = mots.filter((m) => !m.cloze);
  verifier(sansCloze.length > 0, "le pack contient des mots sans cloze");
  verifier(sansCloze.every((m) => !trous.some((t) => t.type === "mot" && t.fiche.id === m.id)), "aucun mot sans cloze");
  egal(trous.length, mots.filter(aUnTrou).length + verbes.filter(aUnTrou).length);
  egal(aUnTrou({ example_de: "Er kommt.", cloze: "geht" }), false, "cloze absent de la phrase");
  egal(aUnTrou({ example_de: "", cloze: "geht" }), false);
});

test("Nouvelles phrases : niveau croissant, clés « trou:type:id »", () => {
  egalProfond([...new Set(trous.map((t) => t.fiche.level))], ["A2", "B1", "B2", "C1"]);
  egal(trou("verbe", "fahren").cle, "trou:verbe:fahren");
  egal(cleTrou("mot", "hund|n|der"), "trou:mot:hund|n|der");
  const s = contenuSession({ fiches: trous, cleDe: (t) => t.cle, progressions: new Map(), reponsesDuJour: [], jour: "2026-12-21", reglages: { nouvellesParJour: 10 } });
  egal(s.nouvelles.length, 10);
  verifier(new Set(s.nouvelles.map((t) => t.type)).size === 2, "mots et verbes");
});

test("La phrase est coupée au cloze", () => {
  egalProfond(decouperPhrase({ example_de: "Ich habe meinen Schlüssel im Büro vergessen.", cloze: "Schlüssel" }), ["Ich habe meinen ", " im Büro vergessen."]);
});

test("Correction : casse, ß/ss et ae/oe/ue selon la tolérance", () => {
  const t = trou("mot", "schlüssel|n|der");
  egal(corrigerTrou(t, "schlüssel").juste, true);
  egal(corrigerTrou(t, "  SCHLÜSSEL ").juste, true);
  egal(corrigerTrou(t, "Schluessel", { tolerance: true }).juste, true);
  egal(corrigerTrou(t, "Schluessel", { tolerance: false }).juste, false);
  egal(corrigerTrou(t, "Schlüsel").juste, false);
  egal(corrigerTrou(t, "Schlusel").attendue, "Schlüssel");
});

test("Variantes acceptées : alt d'un nom sans son article, alt d'un verbe pour la forme du cloze", () => {
  const burn = trou("mot", "burn-out|n|der");
  egalProfond(reponsesAcceptees(burn).map((a) => a.valeur), ["Burn-out", "Burnout"]);
  egal(corrigerTrou(burn, "Burnout").juste, true);
  const v = { type: "verbe", fiche: { pres3: "backt", pret3: "backte", part2: "gebacken", cloze: "backte", alt: "pres3=bäckt ; pret3=buk" } };
  egalProfond(reponsesAcceptees(v).map((a) => a.valeur), ["backte", "buk"]);
  const w = { type: "verbe", fiche: { pres3: "wird", pret3: "wurde", part2: "geworden*", cloze: "geworden", alt: "pret3=ward (ancienne)" } };
  egalProfond(reponsesAcceptees(w).map((a) => a.valeur), ["geworden"], "variante d'une autre forme ignorée");
});

test("QCM : 4 propositions distinctes, une seule juste, toutes de la même catégorie, pour chaque phrase du pack", () => {
  const parCategorie = new Map();
  for (const t of trous) parCategorie.set(categorieTrou(t), (parCategorie.get(categorieTrou(t)) || 0) + 1);
  for (const t of trous) {
    const p = propositionsTrou(t, trous, hasard);
    egal(p.length, 4, t.cle);
    egal(new Set(p.map((x) => x.toLowerCase())).size, 4, "distinctes : " + t.cle);
    egal(p.filter((x) => corrigerTrou(t, x, { tolerance: false }).juste).length, 1, "une seule juste : " + t.cle);
    if (parCategorie.get(categorieTrou(t)) >= 4) {
      const cats = p.map((x) => (x === t.fiche.cloze ? categorieTrou(t) : categorieTrou(trous.find((u) => u.fiche.cloze === x && categorieTrou(u) === categorieTrou(t)) || { type: "?", fiche: {} })));
      verifier(cats.every((c) => c === categorieTrou(t)), "même catégorie : " + t.cle + " " + p.join(", "));
    }
  }
});

test("QCM : même niveau d'abord (et même article pour un nom)", () => {
  const t = trou("mot", "schlüssel|n|der");
  for (let i = 0; i < 20; i++) {
    const p = propositionsTrou(t, trous, hasard).filter((x) => x !== t.fiche.cloze);
    for (const x of p) {
      const u = trous.find((v) => v.fiche.cloze === x && v.type === "mot" && v.fiche.pos === "n" && v.fiche.level === "A2" && v.fiche.de.startsWith("der "));
      verifier(u, "fausse proposition « " + x + " » : nom masculin A2");
    }
  }
  const v = trou("verbe", "fahren");
  const p = propositionsTrou(v, trous, hasard).filter((x) => x !== v.fiche.cloze);
  verifier(p.every((x) => trous.some((u) => u.fiche.cloze === x && categorieTrou(u) === "v" && u.fiche.level === v.fiche.level)), "verbes du même niveau");
});

test("Progression propre au mode « trou » : une phrase ratée ne change pas la carte", () => {
  const progressions = new Map([["carte:mot:schlüssel|n|der", { cle: "carte:mot:schlüssel|n|der", boite: 4 }]]);
  const t = trou("mot", "schlüssel|n|der");
  progressions.set(t.cle, noter(null, "encore", { cle: t.cle, jour: "2026-12-21", intervalles: [1, 2, 4, 8, 16] }));
  egal(progressions.get("carte:mot:schlüssel|n|der").boite, 4);
  egal(progressions.get("trou:mot:schlüssel|n|der").boite, 1);
});

lancer("Phrases à trous (F4)");
