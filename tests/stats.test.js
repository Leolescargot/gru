/* F7. Série de jours et statistiques (tests du cahier des charges) ; F8. intervalles saisis. */
import { test, egal, egalProfond, verifier, lancer } from "./outils-test.js";
import {
  jourDeSession, joursJoues, serieActuelle, meilleureSerie, septDerniersJours, reussiteSurSeptJours, statsDuMode, bilanSessions
} from "../js/logique/stats.js";
import { lireIntervalles } from "../js/logique/reglages.js";

const heure = (a, m, j, h, min) => new Date(a, m - 1, j, h, min).getTime();
const session = (fin, reponses = 3, mode = "carte") => ({ id: String(fin), mode, debut: fin - 60000, fin, reponses, justes: reponses - 1 });

test("Deux sessions le même jour comptent pour une journée", () => {
  const jours = joursJoues([session(heure(2026, 3, 10, 9, 0)), session(heure(2026, 3, 10, 21, 30))]);
  egal(jours.size, 1);
  egal(serieActuelle(jours, "2026-03-10"), 1);
});

test("Un jour sans session remet la série à zéro", () => {
  const jours = joursJoues([8, 9, 11, 12].map((j) => session(heure(2026, 3, j, 18, 0))));
  egal(serieActuelle(jours, "2026-03-12"), 2);
  egal(serieActuelle(jours, "2026-03-14"), 0, "ni aujourd'hui ni hier");
  egal(meilleureSerie(jours), 2);
});

test("Une session terminée à 23 h 59 et une autre à 0 h 01 comptent pour deux jours", () => {
  const jours = joursJoues([session(heure(2026, 3, 10, 23, 59)), session(heure(2026, 3, 11, 0, 1))]);
  egalProfond([...jours].sort(), ["2026-03-10", "2026-03-11"]);
  egal(serieActuelle(jours, "2026-03-11"), 2);
});

test("C'est l'heure de fin qui compte : commencée à 23 h 58, finie à 0 h 02", () => {
  const s = { mode: "verbe", debut: heure(2026, 3, 10, 23, 58), fin: heure(2026, 3, 11, 0, 2), reponses: 4, justes: 4, jour: "2026-03-10" };
  egal(jourDeSession(s), "2026-03-11");
});

test("Série : pas encore joué aujourd'hui, la série d'hier tient ; une session sans réponse ne compte pas", () => {
  const jours = joursJoues([9, 10, 11].map((j) => session(heure(2026, 3, j, 8, 0))).concat(session(heure(2026, 3, 12, 8, 0), 0)));
  egal(serieActuelle(jours, "2026-03-12"), 3, "hier compte encore");
  verifier(!jours.has("2026-03-12"), "session vide");
  egal(serieActuelle(new Set(), "2026-03-12"), 0);
});

test("Série à travers un changement de mois et d'heure (fin mars)", () => {
  const jours = joursJoues([29, 30, 31].map((j) => session(heure(2026, 3, j, 12, 0))).concat(session(heure(2026, 4, 1, 12, 0))));
  egal(serieActuelle(jours, "2026-04-01"), 4);
  egal(meilleureSerie(jours), 4);
});

test("Les 7 derniers jours, du plus ancien à aujourd'hui", () => {
  const jours = new Set(["2026-03-05", "2026-03-10"]);
  const s = septDerniersJours(jours, "2026-03-10");
  egal(s.length, 7);
  egal(s[0].jour, "2026-03-04");
  egal(s[6].jour, "2026-03-10");
  egalProfond(s.map((x) => x.joue), [false, true, false, false, false, false, true]);
});

test("Réussite sur 7 jours : « Encore » est un échec, les réponses plus anciennes sont ignorées", () => {
  const r = [
    { jour: "2026-03-10", resultat: "bien" }, { jour: "2026-03-09", resultat: "encore" },
    { jour: "2026-03-04", resultat: "dur" }, { jour: "2026-03-03", resultat: "encore" }, { jour: "2026-03-10", resultat: "facile" }
  ];
  egalProfond(reussiteSurSeptJours(r, "2026-03-10"), { reponses: 4, reussies: 3, taux: 75 });
  egal(reussiteSurSeptJours([], "2026-03-10").taux, null);
});

test("Stats d'un mode : fiches vues, répartition par boîte, à réviser", () => {
  const progressions = [
    { cle: "a", boite: 1, echeance: "2026-03-10" }, { cle: "b", boite: 1, echeance: "2026-03-12" },
    { cle: "c", boite: 3, echeance: "2026-03-09" }, { cle: "d", boite: 5, echeance: "2026-04-01" }
  ];
  const s = statsDuMode({ progressions, reponses: [{ jour: "2026-03-10", resultat: "dur" }], aujourdhui: "2026-03-10" });
  egal(s.vues, 4);
  egalProfond(s.boites, [2, 0, 1, 0, 1]);
  egal(s.aReviser, 2);
  egal(s.reussite.taux, 100);
});

test("Bilan des sessions sans boîtes (mode mixte, familles) sur 7 jours", () => {
  const sessions = [
    session(heure(2026, 3, 10, 9, 0), 20, "mixte"), session(heure(2026, 3, 8, 9, 0), 10, "mixte"),
    session(heure(2026, 2, 20, 9, 0), 20, "mixte"), session(heure(2026, 3, 10, 9, 0), 4, "famille")
  ];
  egalProfond(bilanSessions(sessions, "mixte", "2026-03-10"), { sessions: 2, reponses: 30, justes: 28, taux: 93 });
  egal(bilanSessions(sessions, "famille", "2026-03-10").sessions, 1);
});

test("Intervalles saisis : 5 entiers de 1 à 365, sans diminuer", () => {
  egalProfond(lireIntervalles(["1", "2", "4", "8", "16"]).intervalles, [1, 2, 4, 8, 16]);
  egalProfond(lireIntervalles([" 1", "1", "3", "7 ", "30"]).intervalles, [1, 1, 3, 7, 30]);
  verifier(lireIntervalles(["1", "2", "4", "8", ""]).erreur.includes("Boîte 5"));
  verifier(lireIntervalles(["0", "2", "4", "8", "16"]).erreur.includes("entre 1 et 365"));
  verifier(lireIntervalles(["1", "2", "4", "8", "400"]).erreur.includes("entre 1 et 365"));
  verifier(lireIntervalles(["1", "2,5", "4", "8", "16"]).erreur.includes("entier"));
  verifier(lireIntervalles(["1", "4", "2", "8", "16"]).erreur.includes("pas moins que la boîte 2"));
});

lancer("Série et statistiques (F7), intervalles (F8)");
