/* Lecture et écriture CSV (cahier des charges : import M1 à M5, tests de la section « Import et export CSV »). */
import { test, egal, egalProfond, lancer } from "./outils-test.js";
import { lireCsv, lireTableau, ecrireCsv, detecterSeparateur } from "../js/logique/csv.js";

test("Point-virgule avec BOM : lu, BOM retiré", () => {
  const t = lireTableau("\ufeffinf;fr\nfahren;aller\n");
  egal(t.separateur, ";");
  egalProfond(t.entetes, ["inf", "fr"]);
  egalProfond(t.lignes[0].valeurs, { inf: "fahren", fr: "aller" });
});

test("Séparateur détecté : virgule, tabulation, point-virgule par défaut", () => {
  egal(detecterSeparateur("a,b,c\n1;2"), ",");
  egal(detecterSeparateur("a\tb\tc"), "\t");
  egal(detecterSeparateur("seul"), ";");
  egal(detecterSeparateur('"a;b",c\n'), ",", "le point-virgule entre guillemets ne compte pas");
});

test("Champ entre guillemets contenant un point-virgule : lu en entier", () => {
  const t = lireTableau('inf;fr\nfahren;"aller ; conduire"\n');
  egal(t.lignes[0].valeurs.fr, "aller ; conduire");
});

test("Guillemets doublés et retour à la ligne dans un champ", () => {
  const t = lireTableau('inf;note\nsein;"Il dit ""ja"".\nDeuxième ligne"\nhaben;x\n');
  egal(t.lignes[0].valeurs.note, 'Il dit "ja".\nDeuxième ligne');
  egal(t.lignes[1].numero, 4, "la ligne suivante garde son vrai numéro de ligne");
});

test("Numéros de ligne, lignes vides sautées, fins de ligne Windows et anciennes Mac", () => {
  const r = lireCsv("a;b\r\n1;2\r\n\r\n3;4\r5;6");
  egalProfond(r.enregistrements.map((e) => e.numero), [1, 2, 4, 5]);
  egalProfond(r.enregistrements[3].champs, ["5", "6"]);
});

test("En-têtes en minuscules, espaces retirées, colonnes manquantes vides", () => {
  const t = lireTableau(" Inf ; FR ;extra\nfahren;aller\n");
  egalProfond(t.entetes, ["inf", "fr", "extra"]);
  egalProfond(t.lignes[0].valeurs, { inf: "fahren", fr: "aller", extra: "" });
});

test("Écrire puis relire : identique, y compris guillemets, séparateur et accents", () => {
  const objets = [{ inf: "ab|fahren", fr: "partir ; démarrer", note: 'dit "ja"' }, { inf: "fließen", fr: "couler", note: "" }];
  const texte = ecrireCsv(["inf", "fr", "note"], objets, { bom: true });
  egal(texte.charCodeAt(0), 0xfeff);
  const t = lireTableau(texte);
  egalProfond(t.lignes.map((l) => l.valeurs), objets);
});

lancer("CSV");
