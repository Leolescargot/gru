/* Règle de comparaison des réponses (tests du cahier des charges). */
import { test, egal, verifier, lancer } from "./outils-test.js";
import { comparerAllemand, comparerFrancais, normaliserAllemand } from "../js/logique/comparaison.js";

test("« floss » et « floß » acceptés pour floss ; floß signalé comme ancienne graphie", () => {
  egal(comparerAllemand("floss", ["floss"]).juste, true);
  const r = comparerAllemand("floß", ["floss"]);
  egal(r.juste, true);
  egal(r.ancienne, true);
});

test("« Fuss » accepté pour Fuß, sans mention", () => {
  const r = comparerAllemand("Fuss", ["Fuß"]);
  egal(r.juste, true);
  egal(r.ancienne, false);
});

test("« fuer » accepté pour für avec la tolérance, refusé sans", () => {
  egal(comparerAllemand("fuer", ["für"], { tolerance: true }).juste, true);
  egal(comparerAllemand("fuer", ["für"], { tolerance: false }).juste, false);
  egal(comparerAllemand("für", ["für"], { tolerance: false }).juste, true);
});

test("Casse, espaces et apostrophe typographique ignorées", () => {
  egal(comparerAllemand("  FÄHRT   ab ", ["fährt ab"]).juste, true);
  egal(normaliserAllemand("geht’s"), "geht's");
  egal(comparerAllemand("", ["war"]).juste, false, "réponse vide refusée");
});

test("Variantes : acceptées ; une variante marquée « (ancienne) » est signalée", () => {
  egal(comparerAllemand("buk", ["backte", { valeur: "buk", ancienne: false }]).juste, true);
  const r = comparerAllemand("buk", ["backte", { valeur: "buk", ancienne: true }]);
  egal(r.juste, true);
  egal(r.ancienne, true);
});

test("« l’école » accepte « l'école » et « ecole »", () => {
  egal(comparerFrancais("l'école", ["l’école"]).juste, true);
  egal(comparerFrancais("ecole", ["l’école"]).juste, true);
  egal(comparerFrancais("école", ["l’école"]).juste, true);
});

test("« se souvenir » et « se souvenir de » acceptés pour « se souvenir (de) »", () => {
  egal(comparerFrancais("se souvenir", ["se souvenir (de)"]).juste, true);
  egal(comparerFrancais("se souvenir de", ["se souvenir (de)"]).juste, true);
  egal(comparerFrancais("souvenir", ["se souvenir (de)"]).juste, false);
});

test("Français : accents, cédilles, article initial facultatif", () => {
  egal(comparerFrancais("etre", ["être"]).juste, true);
  egal(comparerFrancais("lecon", ["la leçon"]).juste, true);
  egal(comparerFrancais("une maison", ["maison"]).juste, true);
  verifier(!comparerFrancais("voiture", ["maison", "foyer"]).juste);
});

lancer("Comparaison des réponses");
