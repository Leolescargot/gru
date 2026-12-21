/* Contrôles automatiques du pack base des mots (data/mots.csv), à lancer avant chaque publication. */
import { test, egal, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { NIVEAUX, idVerbe } from "../js/logique/verbes.js";
import { controlerPackMots, racineIrreguliere, CHAMPS_MOT, THEMES_BASE } from "../js/logique/mots.js";

const verbes = lireTableau(lireFichier("data/verbes.csv")).lignes.map((l) => idVerbe(l.valeurs.inf).replace("|", ""));
const tableau = lireTableau(lireFichier("data/mots.csv"));
const { problemes, fiches } = controlerPackMots(tableau.lignes, tableau.entetes, verbes);

test("Colonnes exactes, dans l'ordre du format, séparateur point-virgule", () => {
  egal(tableau.entetes.join(";"), CHAMPS_MOT.join(";"));
  egal(tableau.separateur, ";");
});

test("Aucun problème : champs, listes, articles, id, cloze, 3 sens, doublons, thème, verbes réguliers", () => {
  const liste = problemes.slice(0, 30).map((p) => "ligne " + p.numero + " (" + p.id + ") : " + p.message).join("\n        ");
  egal(problemes.length, 0, "\n        " + liste + "\n       ");
});

test("Chaque phrase d'exemple a sa traduction française (example_fr), ponctuée ; pas de traduction sans exemple", () => {
  for (const f of fiches) {
    if (f.example_de) {
      verifier(f.example_fr, f.id + " sans traduction de l'exemple");
      verifier(/[.!?]$/.test(f.example_fr), f.id + " : ponctuation finale de la traduction");
      verifier(!/[\u00C4\u00D6\u00DC\u00E4\u00F6\u00FC\u00DF]/.test(f.example_fr), f.id + " : traduction en allemand ?");
    } else egal(f.example_fr, "", f.id);
  }
});

test("800 mots, 200 par niveau, sur les deux thèmes", () => {
  egal(fiches.length, 800);
  for (const n of NIVEAUX) egal(fiches.filter((f) => f.level === n).length, 200, "niveau " + n);
  for (const t of THEMES_BASE) verifier(fiches.filter((f) => f.theme === t).length >= 200, "thème " + t);
});

test("Au moins la moitié des mots ont une phrase d'exemple avec cloze, à chaque niveau", () => {
  for (const n of NIVEAUX) {
    const duNiveau = fiches.filter((f) => f.level === n);
    const avec = duNiveau.filter((f) => f.example_de && f.cloze).length;
    verifier(avec * 2 >= duNiveau.length, n + " : " + avec + " exemples sur " + duNiveau.length);
  }
});

test("Fiches générées : source claude, statut non_verifie, ou ok si l'utilisateur l'a vérifiée", () => {
  for (const f of fiches) {
    egal(f.source, "claude", f.id);
    verifier(f.status === "non_verifie" || f.status === "ok", f.id + " : " + f.status);
  }
  egal(fiches.filter((f) => f.status === "ok").length, 42, "fiches vérifiées le 21/12/2026");
});

test("Aucun verbe irrégulier : herkommen et sich verhalten repérés, beantragen, trennen et verschwenden acceptés", () => {
  egal(racineIrreguliere("herkommen", verbes), "kommen");
  egal(racineIrreguliere("bekommen", verbes), "bekommen");
  egal(racineIrreguliere("sich verhalten", verbes), "halten");
  egal(racineIrreguliere("sich vorbekommen", verbes), "bekommen");
  for (const v of ["beantragen", "einkaufen", "trennen", "verschwenden", "heiraten", "vorbereiten"]) egal(racineIrreguliere(v, verbes), null, v);
  const ids = new Set(verbes);
  for (const f of fiches) if (f.pos === "v") verifier(!ids.has(f.de.replace(/^sich /, "")), f.de + " est dans verbes.csv");
});

test("Orthographe réformée (dass, muss, Fluss) et noms avec majuscule", () => {
  for (const f of fiches) {
    verifier(!/\b(daß|muß|mußte|Fluß|Schluß|Kuß|Paß|Streß|Prozeß|Anschluß|bißchen)\b/.test(f.de + " " + f.example_de), f.id);
    if (f.pos === "n") verifier(/^(der|die|das) [A-ZÄÖÜ]/.test(f.de), f.de);
  }
});

lancer("Données : mots (data/mots.csv)");
