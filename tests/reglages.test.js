/* Réglages : valeurs par défaut et nettoyage des valeurs lues (localStorage ou sauvegarde). */
import { test, egal, egalProfond, lancer } from "./outils-test.js";
import { REGLAGES_DEFAUT, normaliserReglages } from "../js/logique/reglages.js";

test("Valeurs par défaut du cahier des charges", () => {
  const r = normaliserReglages(undefined);
  egal(r.theme, "auto");
  egal(r.sens, "aleatoire");
  egal(r.articleObligatoire, true);
  egal(r.toleranceUmlaut, true);
  egalProfond(r.modeReponse, { verbe: "clavier", trou: "clavier", mixte: "clavier" });
  egal(r.nouvellesParJour, 10);
  egal(r.revisionsMaxParJour, undefined, "pas de limite de révisions");
  egalProfond(r.intervalles, [1, 2, 4, 8, 16]);
});

test("Nouvelles fiches par jour : 20 au plus (une ancienne valeur plus grande est ramenée à 20)", () => {
  egal(normaliserReglages({ nouvellesParJour: 20 }).nouvellesParJour, 20);
  egal(normaliserReglages({ nouvellesParJour: 15 }).nouvellesParJour, 15);
  egal(normaliserReglages({ nouvellesParJour: 50 }).nouvellesParJour, 20);
  egal(normaliserReglages({ nouvellesParJour: 0 }).nouvellesParJour, 0);
});

test("Une valeur valide est conservée", () => {
  const r = normaliserReglages({ theme: "sombre", nouvellesParJour: 15, intervalles: [1, 3, 7, 14, 30], modeReponse: { verbe: "qcm" } });
  egal(r.theme, "sombre");
  egal(r.nouvellesParJour, 15);
  egalProfond(r.intervalles, [1, 3, 7, 14, 30]);
  egal(r.modeReponse.verbe, "qcm");
  egal(r.modeReponse.trou, "clavier");
});

test("Une valeur invalide reprend la valeur par défaut", () => {
  const r = normaliserReglages({ theme: "rose", nouvellesParJour: -3, revisionsMaxParJour: "beaucoup", intervalles: [1, 2, 3], articleObligatoire: "oui" });
  egal(r.theme, "auto");
  egal(r.nouvellesParJour, 10);
  egalProfond(r.intervalles, [1, 2, 4, 8, 16]);
  egal(r.articleObligatoire, true);
});

test("Les clés inconnues sont ignorées et l'objet par défaut n'est jamais modifié", () => {
  const r = normaliserReglages({ inconnu: 1 });
  egal(r.inconnu, undefined);
  r.intervalles[0] = 99;
  r.modeReponse.verbe = "qcm";
  egal(REGLAGES_DEFAUT.intervalles[0], 1);
  egal(REGLAGES_DEFAUT.modeReponse.verbe, "clavier");
});

lancer("Réglages");
