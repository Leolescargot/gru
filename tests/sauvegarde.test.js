/* F9. Sauvegarde : export, import (Remplacer ou Fusionner), refus des fichiers invalides, rappel de F1. */
import { test, egal, egalProfond, verifier, lancer } from "./outils-test.js";
import {
  construireSauvegarde, lireSauvegarde, fusionner, resumerSauvegarde, donneesVides, doitRappelerSauvegarde, nomFichierSauvegarde
} from "../js/logique/sauvegarde.js";
import { normaliserReglages } from "../js/logique/reglages.js";

/* Un appareil simulé : le contenu de ses magasins IndexedDB et ses réglages. */
function appareilExemple() {
  return {
    donnees: {
      fichesPerso: [{ cle: "mot:hund|n|der", type: "mot", id: "hund|n|der", de: "der Hund", pos: "n", fr: "chien", level: "A2", source: "manuel", status: "ok", majLe: 1000 }],
      etats: [{ cle: "mot:see|n|die", status: "ok", javaisJuste: 2, majLe: 1100 }],
      progression: [
        { cle: "carte:mot:hund|n|der", boite: 3, echeance: "2026-12-25", passages: 4, derniers: ["bien", "encore", "bien", "facile"], consecutives: 1, premiereVue: "2026-12-10", majLe: 1200 },
        { cle: "verbe:verbe:ab|fahren", boite: 1, echeance: "2026-12-22", passages: 1, derniers: ["encore"], consecutives: 0, premiereVue: "2026-12-21", majLe: 1300 }
      ],
      reponses: [{ id: "r1", jour: "2026-12-21", mode: "carte", cle: "carte:mot:hund|n|der", resultat: "bien", nouvelle: false }],
      sessions: [{ id: "s1", jour: "2026-12-21", mode: "carte", debut: 1, fin: 2, reponses: 5, justes: 4 }],
      divers: [{ cle: "premierLancement", valeur: "2026-12-01" }, { cle: "meilleurScoreMixte", valeur: 180 }]
    },
    reglages: normaliserReglages({ theme: "sombre", nouvellesParJour: 15 })
  };
}

test("Exporter, vider, réimporter en mode Remplacer : tout est identique", () => {
  const app = appareilExemple();
  const texte = JSON.stringify(construireSauvegarde({ ...app, versionApp: 1, date: new Date(2026, 11, 21, 18, 0) }));
  const avant = JSON.parse(JSON.stringify(app));
  // On vide l'appareil.
  app.donnees = donneesVides();
  app.reglages = normaliserReglages({});
  // On réimporte.
  const lu = lireSauvegarde(texte);
  verifier(lu.ok, "la sauvegarde devrait être acceptée : " + lu.erreur);
  egalProfond(lu.sauvegarde.donnees, avant.donnees, "données");
  egalProfond(lu.sauvegarde.reglages, avant.reglages, "réglages");
});

test("La sauvegarde contient la version du format et la date", () => {
  const s = construireSauvegarde({ ...appareilExemple(), versionApp: 7, date: new Date(2026, 11, 21, 18, 5) });
  egal(s.format, "gru-sauvegarde");
  egal(s.versionFormat, 1);
  egal(s.versionApp, 7);
  verifier(typeof s.date === "string" && s.date.startsWith("2026-12-21"), "date absente");
});

test("Un fichier JSON invalide est refusé avec un message, sans rien modifier", () => {
  const app = appareilExemple();
  const copie = JSON.stringify(app);
  for (const texte of ["{pas du json", "", "[]", "42", '{"format":"autre-app"}', '{"format":"gru-sauvegarde","versionFormat":99,"donnees":{}}']) {
    const lu = lireSauvegarde(texte);
    egal(lu.ok, false, "accepté à tort : " + texte);
    verifier(typeof lu.erreur === "string" && lu.erreur.length > 10, "message d'erreur absent pour : " + texte);
  }
  egal(JSON.stringify(app), copie, "l'appareil a été modifié");
});

test("Une sauvegarde aux magasins abîmés est refusée", () => {
  const s = construireSauvegarde({ ...appareilExemple(), versionApp: 1, date: new Date() });
  s.donnees.progression = [{ boite: 2 }]; // pas de clé
  egal(lireSauvegarde(JSON.stringify(s)).ok, false);
  const t = construireSauvegarde({ ...appareilExemple(), versionApp: 1, date: new Date() });
  t.donnees.reponses = "rien";
  egal(lireSauvegarde(JSON.stringify(t)).ok, false);
});

test("Un BOM en tête de fichier est accepté et les réglages abîmés sont corrigés", () => {
  const s = construireSauvegarde({ ...appareilExemple(), versionApp: 1, date: new Date() });
  s.reglages.theme = "rose";
  const lu = lireSauvegarde("\uFEFF" + JSON.stringify(s));
  verifier(lu.ok, lu.erreur);
  egal(lu.sauvegarde.reglages.theme, "auto");
});

test("Fusion : pour une même fiche et un même mode, la progression la plus récente l'emporte", () => {
  const ici = appareilExemple().donnees;
  const autre = appareilExemple().donnees;
  autre.progression[0] = { ...autre.progression[0], boite: 5, majLe: 5000 }; // plus récente là-bas
  autre.progression[1] = { ...autre.progression[1], boite: 4, majLe: 10 };   // plus ancienne là-bas
  autre.progression.push({ cle: "trou:mot:hund|n|der", boite: 2, echeance: "2026-12-23", passages: 1, derniers: ["bien"], consecutives: 1, premiereVue: "2026-12-21", majLe: 1 });
  const f = fusionner(ici, autre);
  const parCle = Object.fromEntries(f.progression.map((p) => [p.cle, p]));
  egal(parCle["carte:mot:hund|n|der"].boite, 5);
  egal(parCle["verbe:verbe:ab|fahren"].boite, 1);
  egal(parCle["trou:mot:hund|n|der"].boite, 2);
  egal(f.progression.length, 3);
});

test("Fusion : réponses et sessions réunies sans doublon, fiches perso les plus récentes", () => {
  const ici = appareilExemple().donnees;
  const autre = appareilExemple().donnees;
  autre.reponses.push({ id: "r2", jour: "2026-12-20", mode: "verbe", cle: "verbe:verbe:ab|fahren", resultat: "encore", nouvelle: true });
  autre.sessions.push({ id: "s2", jour: "2026-12-20", mode: "verbe", debut: 1, fin: 2, reponses: 1, justes: 0 });
  autre.fichesPerso[0] = { ...autre.fichesPerso[0], fr: "chien ; toutou", majLe: 2000 };
  const f = fusionner(ici, autre);
  egal(f.reponses.length, 2);
  egal(f.sessions.length, 2);
  egal(f.fichesPerso[0].fr, "chien ; toutou");
});

test("Fusion : premier lancement le plus ancien, dernier export le plus récent", () => {
  const ici = appareilExemple().donnees;
  ici.divers.push({ cle: "dernierExport", valeur: "2026-12-10" });
  const autre = appareilExemple().donnees;
  autre.divers = [{ cle: "premierLancement", valeur: "2026-11-15" }, { cle: "dernierExport", valeur: "2026-12-18" }, { cle: "meilleurScoreMixte", valeur: 240 }];
  const d = Object.fromEntries(fusionner(ici, autre).divers.map((x) => [x.cle, x.valeur]));
  egal(d.premierLancement, "2026-11-15");
  egal(d.dernierExport, "2026-12-18");
  egal(d.meilleurScoreMixte, 240);
});

test("La fusion ne modifie pas les objets reçus", () => {
  const ici = appareilExemple().donnees;
  const autre = appareilExemple().donnees;
  autre.progression[0].majLe = 9999;
  const avant = JSON.stringify(ici);
  fusionner(ici, autre);
  egal(JSON.stringify(ici), avant);
});

test("Résumé affiché avant confirmation", () => {
  const s = construireSauvegarde({ ...appareilExemple(), versionApp: 3, date: new Date(2026, 11, 21, 9, 0) });
  const r = resumerSauvegarde(s);
  egal(r.fichesPerso, 1);
  egal(r.fichesSuivies, 2); // der Hund (carte) et ab|fahren (verbe)
  egal(r.progressions, 2);
  egal(r.jour, "2026-12-21");
});

test("Nom du fichier de sauvegarde", () => {
  egal(nomFichierSauvegarde(new Date(2026, 11, 21, 9, 0)), "gru-sauvegarde-2026-12-21.json");
});

test("Rappel de sauvegarde après 14 jours sans export (F1)", () => {
  egal(doitRappelerSauvegarde("2026-12-14", "2026-12-01", null), false);
  egal(doitRappelerSauvegarde("2026-12-15", "2026-12-01", null), true);
  egal(doitRappelerSauvegarde("2026-12-15", "2026-11-01", "2026-12-10"), false);
  egal(doitRappelerSauvegarde("2026-12-24", "2026-11-01", "2026-12-10"), true);
  egal(doitRappelerSauvegarde("2026-12-24", null, null), false);
});

lancer("Sauvegarde (F9)");
