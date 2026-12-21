/* Contrôle des fiches de verbes : ligne par ligne (import) et pack complet (pack base). */
import { test, egal, verifier, lancer } from "./outils-test.js";
import {
  validerVerbe, controlerPackVerbes, formesDepuisRacine, idVerbe, infinitifAffiche, marqueAuxiliaire, sansMarque, lireVariantes
} from "../js/logique/verbes.js";

const fahren = {
  inf: "fahren", pres3: "fährt", pret3: "fuhr", part2: "gefahren(*)", fr: "aller ; conduire", level: "A2", type: "fort",
  aux_info: "sein : se déplacer (Ich bin nach Berlin gefahren.) ; haben : conduire (Ich habe das Auto gefahren.)",
  source: "claude", status: "non_verifie"
};
const abfahren = { inf: "ab|fahren", pres3: "fährt ab", pret3: "fuhr ab", part2: "abgefahren*", fr: "partir", level: "A2", type: "fort",
  root: "fahren", prefix: "ab", separable: "oui", source: "claude", status: "non_verifie" };
const stehen = { inf: "stehen", pres3: "steht", pret3: "stand", part2: "gestanden", fr: "être debout", level: "A2", type: "fort", source: "claude", status: "non_verifie" };
const verstehen = { inf: "verstehen", pres3: "versteht", pret3: "verstand", part2: "verstanden", fr: "comprendre", level: "A2", type: "fort",
  root: "stehen", prefix: "ver", separable: "non", source: "claude", status: "non_verifie" };
const lignes = (...fiches) => fiches.map((valeurs, i) => ({ numero: i + 2, valeurs }));

test("Une fiche complète passe sans erreur ni avertissement", () => {
  const r = validerVerbe(fahren);
  egal(r.erreurs.length, 0, r.erreurs.join(" | "));
  egal(r.avertissements.length, 0, r.avertissements.join(" | "));
  egal(r.id, "fahren");
});

test("Ligne sans fr : rejetée", () => {
  const r = validerVerbe({ ...fahren, fr: "" });
  verifier(r.erreurs.some((e) => e.includes("fr")), r.erreurs.join(" | "));
});

test("Niveau, type et statut hors liste : rejetés", () => {
  egal(validerVerbe({ ...fahren, level: "B3" }).erreurs.length, 1);
  egal(validerVerbe({ ...fahren, type: "faible" }).erreurs.length, 1);
  egal(validerVerbe({ ...fahren, status: "valide" }).erreurs.length, 1);
  egal(validerVerbe({ ...fahren, level: "b1" }).fiche.level, "B1", "minuscules acceptées");
});

test("Marque du participe II : seulement « * » ou « (*) » à la fin", () => {
  egal(marqueAuxiliaire("gegangen*"), "*");
  egal(marqueAuxiliaire("gefahren(*)"), "(*)");
  egal(marqueAuxiliaire("gesehen"), "");
  egal(sansMarque("gefahren(*)"), "gefahren");
  verifier(validerVerbe({ ...fahren, part2: "ge*fahren" }).erreurs.length > 0);
  verifier(validerVerbe({ ...fahren, part2: "gefahren**" }).erreurs.length > 0);
});

test("aux_info : avertissement s'il manque pour « (*) » ou s'il est en trop", () => {
  const sans = validerVerbe({ ...fahren, aux_info: "" });
  egal(sans.erreurs.length, 0, "pas de rejet à l'import");
  egal(sans.avertissements.length, 1);
  egal(validerVerbe({ ...stehen, aux_info: "texte" }).avertissements.length, 1);
});

test("Plus de 3 sens : les suivants sont ignorés avec un avertissement", () => {
  const r = validerVerbe({ ...fahren, fr: "a ; b ; c ; d" });
  egal(r.fiche.fr, "a ; b ; c");
  egal(r.avertissements.length, 1);
});

test("cloze absent de l'exemple : avertissement", () => {
  egal(validerVerbe({ ...stehen, example_de: "Er stand vor der Tür.", cloze: "stand" }).avertissements.length, 0);
  egal(validerVerbe({ ...stehen, example_de: "Er stand vor der Tür.", cloze: "steht" }).avertissements.length, 1);
});

test("Variantes : pres3=…, pret3=…, part2=…, avec « (ancienne) » possible", () => {
  const { variantes, invalides } = lireVariantes("pres3=backt ; pret3=buk (ancienne) ; bäckt");
  egal(variantes.length, 2);
  egal(variantes[1].valeur, "buk");
  egal(variantes[1].ancienne, true);
  egal(invalides[0], "bäckt");
});

test("id et affichage : le « | » distingue um|fahren et umfahren", () => {
  egal(idVerbe("Um|fahren"), "um|fahren");
  verifier(idVerbe("um|fahren") !== idVerbe("umfahren"));
  egal(infinitifAffiche("ab|fahren"), "abfahren");
});

test("Formes d'un préfixé calculées depuis la racine (séparable et inséparable sans ge-)", () => {
  const a = formesDepuisRacine(abfahren, fahren);
  egal(a.pres3, "fährt ab"); egal(a.pret3, "fuhr ab"); egal(a.part2, "abgefahren");
  const v = formesDepuisRacine(verstehen, stehen);
  egal(v.part2, "verstanden");
});

test("Pack : correct → aucun problème", () => {
  const { problemes } = controlerPackVerbes(lignes(fahren, abfahren, stehen, verstehen));
  egal(problemes.length, 0, problemes.map((p) => p.message).join(" | "));
});

test("Pack : racine absente, doublon d'id, forme incohérente avec la racine", () => {
  const { problemes } = controlerPackVerbes(lignes(abfahren, verstehen, stehen, { ...stehen }, { ...verstehen, inf: "bestehen", prefix: "be", pret3: "bestund", part2: "bestanden" }));
  const messages = problemes.map((p) => p.message).join(" | ");
  verifier(messages.includes("racine « fahren » absente"), messages);
  verifier(messages.includes("id en double"), messages);
  verifier(messages.includes("bestund"), messages);
  egal(problemes.find((p) => p.message.includes("double")).numero, 5);
});

test("Pack : « abfährt » ou un séparable sans root sont refusés", () => {
  const { problemes } = controlerPackVerbes(lignes(fahren, { ...abfahren, pres3: "abfährt" }, { ...abfahren, inf: "an|fahren", root: "", prefix: "an" }));
  const messages = problemes.map((p) => p.message).join(" | ");
  verifier(messages.includes("« abfährt » au lieu de « fährt ab »"), messages);
  verifier(messages.includes("root doit valoir « fahren »"), messages);
});

test("Pack : en contrôle strict, un aux_info manquant est une erreur", () => {
  const { problemes } = controlerPackVerbes(lignes({ ...fahren, aux_info: "" }));
  egal(problemes.length, 1);
});

lancer("Fiches de verbes");
