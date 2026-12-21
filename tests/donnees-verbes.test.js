/* Contrôles automatiques du pack base des verbes (data/verbes.csv), à lancer avant chaque publication. */
import { test, egal, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { controlerPackVerbes, CHAMPS_VERBE, NIVEAUX, idVerbe, sansMarque, marqueAuxiliaire } from "../js/logique/verbes.js";

const texte = lireFichier("data/verbes.csv");
const tableau = lireTableau(texte);
const { problemes, fiches } = controlerPackVerbes(tableau.lignes, tableau.entetes);
const parId = new Map(fiches.map((f) => [idVerbe(f.inf), f]));

test("Colonnes exactes, dans l'ordre du format", () => {
  egal(tableau.entetes.join(";"), CHAMPS_VERBE.join(";"));
  egal(tableau.separateur, ";");
});

test("Aucun problème : champs, listes, marques, aux_info, cloze, 3 sens, doublons, racines, formes", () => {
  const liste = problemes.slice(0, 30).map((p) => "ligne " + p.numero + " (" + p.id + ") : " + p.message).join("\n        ");
  egal(problemes.length, 0, "\n        " + liste + "\n       ");
});

test("Environ 250 verbes, répartis sur les 4 niveaux", () => {
  verifier(fiches.length >= 230 && fiches.length <= 280, fiches.length + " verbes");
  for (const n of NIVEAUX) verifier(fiches.filter((f) => f.level === n).length >= 30, "niveau " + n);
});

test("Fiches générées : source claude, statut non_verifie", () => {
  for (const f of fiches) {
    egal(f.source, "claude", f.inf);
    egal(f.status, "non_verifie", f.inf);
  }
});

test("Orthographe réformée : ss après voyelle brève (floss, ließ garde son ß)", () => {
  egal(parId.get("fließen").pret3, "floss");
  egal(parId.get("lassen").pret3, "ließ");
  for (const f of fiches) for (const c of ["pres3", "pret3", "part2"]) {
    verifier(!/(floß|schloß|goß|genoß|biß|riß|schmiß|muß|wußte|läßt|mißt|frißt)/.test(f[c]), f.inf + " : " + f[c]);
  }
});

test("Cas du cahier des charges : fahren (*) avec aux_info, gehen *, ab|fahren, verstehen", () => {
  egal(parId.get("fahren").pret3, "fuhr");
  egal(marqueAuxiliaire(parId.get("fahren").part2), "(*)");
  verifier(parId.get("fahren").aux_info.startsWith("sein : "), "aux_info de fahren");
  egal(parId.get("gehen").part2, "gegangen*");
  egal(parId.get("ab|fahren").pres3, "fährt ab");
  egal(parId.get("verstehen").part2, "verstanden");
});

test("um|fahren (séparable) et umfahren (inséparable) sont deux verbes distincts", () => {
  egal(sansMarque(parId.get("um|fahren").part2), "umgefahren");
  egal(sansMarque(parId.get("umfahren").part2), "umfahren");
});

test("Familles : tout verbe préfixé a sa racine dans le pack, et la racine n'est pas préfixée", () => {
  const prefixes = fiches.filter((f) => f.root);
  verifier(prefixes.length >= 100, prefixes.length + " verbes préfixés");
  for (const f of prefixes) {
    verifier(parId.has(idVerbe(f.root)), f.inf + " : racine " + f.root);
    egal(parId.get(idVerbe(f.root)).root, "", f.inf);
  }
});

test("Chaque verbe a une phrase d'exemple avec cloze, sans le « | » de l'infinitif", () => {
  for (const f of fiches) {
    verifier(f.example_de && f.cloze, f.inf + " sans exemple");
    verifier(!f.example_de.includes("|"), f.inf);
    verifier(/[.!?]$/.test(f.example_de), f.inf + " : ponctuation finale");
  }
});

test("Chaque phrase d'exemple a sa traduction française (example_fr), ponctuée", () => {
  for (const f of fiches) {
    verifier(f.example_fr, f.inf + " sans traduction de l'exemple");
    verifier(/[.!?]$/.test(f.example_fr), f.inf + " : ponctuation finale de la traduction");
    verifier(!/[\u00C4\u00D6\u00DC\u00E4\u00F6\u00FC\u00DF]/.test(f.example_fr), f.inf + " : traduction en allemand ?");
  }
});

lancer("Données : verbes (data/verbes.csv)");
