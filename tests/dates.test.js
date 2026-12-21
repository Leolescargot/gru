/* Dates : jours calendaires, heure locale de l'appareil, changement de jour à minuit. */
import { test, egal, verifier, lancer } from "./outils-test.js";
import { jourLocal, ajouterJours, ecartJours, estJour } from "../js/logique/dates.js";

test("jourLocal donne la date locale AAAA-MM-JJ", () => {
  egal(jourLocal(new Date(2026, 0, 5, 10, 30)), "2026-01-05");
  egal(jourLocal(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
});

test("23 h 59 et 0 h 01 tombent sur deux jours différents", () => {
  const a = jourLocal(new Date(2026, 2, 14, 23, 59));
  const b = jourLocal(new Date(2026, 2, 15, 0, 1));
  verifier(a !== b, "les deux heures devraient donner deux jours");
  egal(ecartJours(a, b), 1);
});

test("ajouterJours traverse les fins de mois et d'année", () => {
  egal(ajouterJours("2026-01-31", 1), "2026-02-01");
  egal(ajouterJours("2026-12-31", 1), "2027-01-01");
  egal(ajouterJours("2028-02-28", 1), "2028-02-29");
  egal(ajouterJours("2026-03-01", -1), "2026-02-28");
  egal(ajouterJours("2026-01-01", 16), "2026-01-17");
});

test("ajouterJours ignore les changements d'heure (été, hiver)", () => {
  egal(ajouterJours("2026-03-28", 1), "2026-03-29");
  egal(ajouterJours("2026-03-29", 1), "2026-03-30");
  egal(ajouterJours("2026-10-24", 2), "2026-10-26");
});

test("ecartJours compte les jours calendaires", () => {
  egal(ecartJours("2026-12-21", "2026-12-21"), 0);
  egal(ecartJours("2026-12-21", "2027-01-04"), 14);
  egal(ecartJours("2026-03-25", "2026-04-02"), 8);
  egal(ecartJours("2026-12-21", "2026-12-20"), -1);
});

test("estJour reconnaît une date valide", () => {
  verifier(estJour("2026-12-21"));
  verifier(!estJour("2026-02-30"));
  verifier(!estJour("21/12/2026"));
  verifier(!estJour(20261221));
});

lancer("Dates");
