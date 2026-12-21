/* Bibliothèque : recherche (allemand ou français) et filtres combinables. */
import { test, egal, egalProfond, verifier, lancer } from "./outils-test.js";
import { entreesBibliotheque, filtrer, normaliserRecherche, FILTRES_VIDES, filtresActifs } from "../js/logique/bibliotheque.js";

const mots = [
  { id: "hund|n|der", de: "der Hund", pos: "n", plural: "-e", fr: "chien", level: "A2", status: "ok", pack: "base" },
  { id: "überforderung|n|die", de: "die Überforderung", pos: "n", fr: "surmenage", level: "C1", status: "non_verifie", pack: "perso" },
  { id: "schnell|adj", de: "schnell", pos: "adj", fr: "rapide", level: "A2", status: "ok", pack: "perso", remplaceBase: true }
];
const verbes = [
  { id: "ab|fahren", inf: "ab|fahren", pres3: "fährt ab", pret3: "fuhr ab", part2: "abgefahren*", fr: "partir (en véhicule)", level: "A2", status: "non_verifie", pack: "base" },
  { id: "fließen", inf: "fließen", pres3: "fließt", pret3: "floss", part2: "geflossen*", fr: "couler", level: "B1", status: "ok", pack: "base" }
];
const progressions = new Map([
  ["verbe:verbe:fließen", { cle: "verbe:verbe:fließen", boite: 3, derniers: ["encore", "bien", "encore", "encore"] }],
  ["carte:mot:hund|n|der", { cle: "carte:mot:hund|n|der", boite: 2, derniers: ["bien"] }]
]);
const etats = new Map([["verbe:ab|fahren", { cle: "verbe:ab|fahren", javaisJuste: 2 }], ["mot:hund|n|der", { cle: "mot:hund|n|der", statut: "signale" }]]);
const entrees = entreesBibliotheque({ mots, verbes, progressions, etats });
const ids = (liste) => liste.map((e) => e.id);
const avec = (f) => filtrer(entrees, { ...FILTRES_VIDES, ...f });

test("Toutes les fiches, triées par mot allemand (sans l'article, sans le « | »)", () => {
  egalProfond(ids(entrees), ["ab|fahren", "fließen", "hund|n|der", "schnell|adj", "überforderung|n|die"]);
  egal(entrees[0].allemand, "abfahren");
  egal(entrees[2].allemand, "der Hund (-e)");
});

test("Statut, boîtes, « J'avais juste », difficile", () => {
  const e = Object.fromEntries(entrees.map((x) => [x.id, x]));
  egal(e["hund|n|der"].statut, "signale", "le statut enregistré dans l'app l'emporte sur celui du fichier");
  egal(e["hund|n|der"].progression.carte.boite, 2);
  egal(e["ab|fahren"].javaisJuste, 2);
  egal(e["fließen"].difficile, true);
  egal(e["hund|n|der"].difficile, false);
  egal(e["schnell|adj"].remplaceBase, true);
});

test("Recherche en allemand ou en français, sans tenir compte des accents ni de la casse", () => {
  egalProfond(ids(avec({ recherche: "HUND" })), ["hund|n|der"]);
  egalProfond(ids(avec({ recherche: "uberforderung" })), ["überforderung|n|die"]);
  egalProfond(ids(avec({ recherche: "vehicule" })), ["ab|fahren"]);
  egalProfond(ids(avec({ recherche: "fuhr ab" })), ["ab|fahren"], "les formes des verbes sont cherchées");
  egalProfond(ids(avec({ recherche: "fliessen" })), ["fließen"], "ß = ss");
  egalProfond(ids(avec({ recherche: "zzz" })), []);
});

test("Filtres combinables : pack, niveau, catégorie, statut, difficiles", () => {
  egalProfond(ids(avec({ pack: "perso" })), ["schnell|adj", "überforderung|n|die"]);
  egalProfond(ids(avec({ niveau: "A2" })), ["ab|fahren", "hund|n|der", "schnell|adj"]);
  egalProfond(ids(avec({ niveau: "A2", categorie: "irr" })), ["ab|fahren"]);
  egalProfond(ids(avec({ categorie: "n", statut: "non_verifie" })), ["überforderung|n|die"]);
  egalProfond(ids(avec({ difficiles: true })), ["fließen"]);
  egalProfond(ids(avec({ pack: "base", recherche: "rapide" })), []);
  egal(filtresActifs({ ...FILTRES_VIDES, niveau: "A2", difficiles: true, recherche: "x" }), 2);
});

test("Normalisation de la recherche", () => {
  egal(normaliserRecherche("  Die  Straße "), "die strasse");
  egal(normaliserRecherche("l’école"), "l'ecole");
});

lancer("Bibliothèque");
