/* F2. Cartes de traduction et F6. Vérification des fiches (tests du cahier des charges). */
import { test, egal, egalProfond, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { validerVerbe } from "../js/logique/verbes.js";
import { validerMot } from "../js/logique/mots.js";
import { noter, estDifficile } from "../js/logique/leitner.js";
import { contenuSession, remettreDansLaFile } from "../js/logique/sessions.js";
import {
  fichesCartes, entrelacer, tirerSens, allemandCourt, allemandComplet, indexDesSens, autresMotsAllemands, decouperExemple, cleCarte
} from "../js/logique/cartes.js";
import {
  statutEffectif, etatVerifie, etatSignale, corrigerFiche, aVerifier, exporterSignalees
} from "../js/logique/verification.js";
import { entreesBibliotheque } from "../js/logique/bibliotheque.js";
import { fusionnerFiches, analyserImport } from "../js/logique/import.js";

const charger = (chemin, valider) => lireTableau(lireFichier(chemin)).lignes.map((l) => {
  const r = valider(l.valeurs);
  return { ...r.fiche, id: r.id, pack: "base" };
});
const verbes = charger("data/verbes.csv", validerVerbe);
const mots = charger("data/mots.csv", validerMot);
const cartes = fichesCartes(mots, verbes);
const carte = (type, id) => cartes.find((c) => c.type === type && c.fiche.id === id);
const INTERVALLES = [1, 2, 4, 8, 16];
const REGLAGES = { nouvellesParJour: 10, intervalles: INTERVALLES };

/* ----- F2 : contenu et ordre des cartes ----- */

test("Les cartes contiennent tous les mots et tous les verbes, une clé « carte:type:id » chacune", () => {
  egal(cartes.length, mots.length + verbes.length);
  egal(new Set(cartes.map((c) => c.cle)).size, cartes.length, "clés uniques");
  egal(carte("verbe", "fahren").cle, "carte:verbe:fahren");
  egal(carte("mot", "schlüssel|n|der").cle, "carte:mot:schlüssel|n|der");
});

test("Nouvelles cartes : niveau croissant, mots et verbes entrelacés dans chaque niveau", () => {
  const contenu = contenuSession({ fiches: cartes, cleDe: (c) => c.cle, progressions: new Map(), reponsesDuJour: [], jour: "2026-12-21", reglages: REGLAGES });
  egal(contenu.nouvelles.length, 10);
  verifier(contenu.nouvelles.every((c) => c.fiche.level === "A2"), "10 premières en A2");
  const types = new Set(contenu.nouvelles.map((c) => c.type));
  verifier(types.has("mot") && types.has("verbe"), "mots et verbes dès la première session");
  const niveaux = cartes.map((c) => c.fiche.level);
  egalProfond([...new Set(niveaux)], ["A2", "B1", "B2", "C1"], "niveaux dans l'ordre");
  const premiersMots = cartes.filter((c) => c.type === "mot").slice(0, 3).map((c) => c.fiche.id);
  egalProfond(premiersMots, mots.slice(0, 3).map((m) => m.id), "ordre du fichier gardé");
});

test("Entrelacement régulier : 4 et 2 éléments donnent a b a a b a", () => {
  egalProfond(entrelacer(["a1", "a2", "a3", "a4"], ["b1", "b2"]), ["a1", "b1", "a2", "a3", "b2", "a4"]);
  egalProfond(entrelacer([], ["b1"]), ["b1"]);
});

test("Sens : aléatoire tiré au sort pour chaque carte, ou imposé par le réglage", () => {
  egal(tirerSens("aleatoire", () => 0.2), "de-fr");
  egal(tirerSens("aleatoire", () => 0.8), "fr-de");
  egal(tirerSens("de-fr", () => 0.8), "de-fr");
  egal(tirerSens("fr-de", () => 0.2), "fr-de");
});

test("Recto et verso : infinitif sans « | », nom avec article, et pluriel au verso", () => {
  egal(allemandCourt(carte("verbe", "ab|fahren")), "abfahren");
  egal(allemandCourt(carte("mot", "rechnung|n|die")), "die Rechnung");
  egal(allemandComplet(carte("mot", "rechnung|n|die")), "die Rechnung (-en)");
  egal(allemandComplet(carte("mot", "gemütlich|adj")), "gemütlich");
});

test("Français → allemand : le verso de beginnen rappelle anfangen (même sens « commencer »)", () => {
  const index = indexDesSens(cartes);
  verifier(autresMotsAllemands(carte("verbe", "beginnen"), index).includes("anfangen"), "anfangen");
  verifier(autresMotsAllemands(carte("verbe", "an|fangen"), index).includes("beginnen"), "beginnen");
  verifier(!autresMotsAllemands(carte("verbe", "beginnen"), index).includes("beginnen"), "pas la carte elle-même");
});

test("Exemple découpé autour du cloze (mis en valeur au verso)", () => {
  egalProfond(decouperExemple("Kann ich bitte die Rechnung haben?", "Rechnung"), ["Kann ich bitte die ", "Rechnung", " haben?"]);
  egalProfond(decouperExemple("Sans trou.", ""), ["Sans trou.", "", ""]);
  egal(decouperExemple("", "x"), null);
});

/* ----- F2 : notes (tests du cahier des charges) ----- */

test("Carte « Facile » depuis la boîte 1 : boîte 3, revient dans 4 jours ; depuis la boîte 4 : boîte 5", () => {
  const p = noter(null, "facile", { cle: cleCarte("mot", "x|adj"), jour: "2026-12-21", intervalles: INTERVALLES });
  egal(p.boite, 3);
  egal(p.echeance, "2026-12-25");
  egal(noter({ ...p, boite: 4 }, "facile", { cle: p.cle, jour: "2026-12-21", intervalles: INTERVALLES }).boite, 5);
});

test("Carte « Dur » : même boîte ; « Encore » : boîte 1 et retour dans la même session", () => {
  const p = noter({ cle: "c", boite: 3, passages: 2, derniers: [], consecutives: 2 }, "dur", { cle: "c", jour: "2026-12-21", intervalles: INTERVALLES });
  egal(p.boite, 3);
  egal(noter(p, "encore", { cle: "c", jour: "2026-12-21", intervalles: INTERVALLES }).boite, 1);
  egalProfond(remettreDansLaFile(["a", "b", "c", "d"], "x"), ["a", "b", "c", "x", "d"]);
});

test("Un verbe noté en carte ne change pas sa boîte dans l'entraîneur (progressions distinctes)", () => {
  const progressions = new Map([["verbe:verbe:fahren", { cle: "verbe:verbe:fahren", boite: 4, echeance: "2027-01-01" }]]);
  const c = carte("verbe", "fahren");
  const p = noter(progressions.get(c.cle) || null, "encore", { cle: c.cle, jour: "2026-12-21", intervalles: INTERVALLES });
  progressions.set(c.cle, p);
  egal(progressions.get("verbe:verbe:fahren").boite, 4);
  egal(progressions.get("carte:verbe:fahren").boite, 1);
});

test("Fiche difficile : 3 « Encore » sur les 7 derniers passages oui, 2 non", () => {
  egal(estDifficile({ derniers: ["encore", "bien", "encore", "dur", "encore"] }), true);
  egal(estDifficile({ derniers: ["encore", "bien", "encore", "dur", "bien"] }), false);
});

/* ----- F6 : vérification des fiches ----- */

const schluessel = mots.find((m) => m.id === "schlüssel|n|der");
const progressionSchluessel = new Map([["carte:mot:schlüssel|n|der", { cle: "carte:mot:schlüssel|n|der", boite: 3, derniers: [] }]]);
const entree = (etats, lesMots = [schluessel]) => entreesBibliotheque({ mots: lesMots, progressions: progressionSchluessel, etats })[0];

test("OK retire le « ? » et conserve la boîte", () => {
  egal(entree(new Map()).statut, "non_verifie");
  const etat = etatVerifie(null, "mot:schlüssel|n|der", 1);
  const e = entree(new Map([[etat.cle, etat]]));
  egal(e.statut, "ok");
  egal(e.progression.carte.boite, 3);
  egal(statutEffectif(schluessel, etat), "ok");
  egal(statutEffectif(schluessel, null), "non_verifie");
});

test("Un signalement apparaît dans « À vérifier » (en premier) et dans l'export", () => {
  const etat = etatSignale(null, "mot:schlüssel|n|der", "  Le pluriel est faux  ", 1);
  egal(etat.remarque, "Le pluriel est faux");
  const rechnung = mots.find((m) => m.id === "rechnung|n|die");
  const entrees = entreesBibliotheque({ mots: [rechnung, schluessel], etats: new Map([[etat.cle, etat]]) });
  const liste = aVerifier(entrees);
  egal(liste[0].id, "schlüssel|n|der", "signalée avant les non vérifiées");
  egal(liste.length, 2);
  const fichiers = exporterSignalees(entrees, new Date(2026, 11, 21));
  egal(fichiers.length, 1);
  egal(fichiers[0].nom, "gru-signalees-mots-2026-12-21.csv");
  egal(fichiers[0].nombre, 1);
  verifier(fichiers[0].texte.includes("Le pluriel est faux"), "remarque exportée");
  const relu = analyserImport(fichiers[0].texte);
  egal(relu.ok, true);
  egal(relu.fiches.length, 1, "l'export se réimporte (colonne remarque ignorée)");
});

test("« À vérifier » : par niveau, puis par nombre de révisions décroissant ; les fiches ok n'y sont pas", () => {
  const e = (id, niveau, statut, n) => ({ id, niveau, statut, tri: id, progression: { carte: { passages: n } } });
  const liste = aVerifier([e("a", "B1", "non_verifie", 1), e("b", "A2", "non_verifie", 0), e("c", "B1", "non_verifie", 5), e("d", "A2", "ok", 9), e("f", "C1", "signale", 0)]);
  egalProfond(liste.map((x) => x.id), ["f", "b", "c", "a"]);
});

test("Une correction d'une fiche base s'affiche à la place de l'originale, qui reste intacte", () => {
  const r = corrigerFiche({ type: "mot", fiche: schluessel, modifs: { fr: "clé ; clef" }, maintenant: 1 });
  egal(r.erreurs.length, 0, r.erreurs.join(", "));
  egal(r.modifiee, true);
  egal(r.fiche.id, "schlüssel|n|der");
  egal(r.fiche.cle, "mot:schlüssel|n|der");
  egal(r.fiche.source, "manuel");
  egal(r.fiche.status, "ok");
  egal(r.fiche.nature, "mot");
  const affichees = fusionnerFiches(mots, [r.fiche], "mot");
  const corrigee = affichees.find((m) => m.id === "schlüssel|n|der");
  egal(corrigee.fr, "clé ; clef");
  egal(corrigee.remplaceBase, true);
  egal(affichees.length, mots.length, "remplace, n'ajoute pas");
  egal(schluessel.fr, "clé", "la fiche base est intacte");
  const e = entree(new Map(), [corrigee]);
  egal(e.progression.carte.boite, 3, "la progression est conservée (même id)");
  egal(e.statut, "ok");
});

test("Correction refusée si elle change l'id (article d'un nom) ; verbe corrigé sans toucher l'infinitif", () => {
  const r = corrigerFiche({ type: "mot", fiche: schluessel, modifs: { de: "das Schlüssel" } });
  verifier(r.erreurs.length > 0, "article changé : refusé");
  const fahren = verbes.find((v) => v.id === "fahren");
  const rv = corrigerFiche({ type: "verbe", fiche: fahren, modifs: { fr: "aller (en véhicule) ; conduire" } });
  egal(rv.erreurs.length, 0, rv.erreurs.join(", "));
  egal(rv.fiche.id, "fahren");
  egal(rv.fiche.cle, "verbe:fahren");
  egal(rv.fiche.pret3, "fuhr");
  egal(corrigerFiche({ type: "verbe", fiche: fahren, modifs: {} }).modifiee, false);
});

lancer("Cartes et vérification des fiches (F2, F6)");
