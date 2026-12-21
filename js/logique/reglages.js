/* Réglages de l'app : valeurs par défaut et nettoyage de valeurs lues (localStorage, sauvegarde). */

export const NOUVELLES_MAX = 20;
export const CHOIX_NOUVELLES = [5, 10, 15, 20];

export const REGLAGES_DEFAUT = Object.freeze({
  theme: "auto",                 // auto, clair, sombre
  sens: "aleatoire",             // aleatoire, de-fr, fr-de
  articleObligatoire: true,
  toleranceUmlaut: true,         // ae, oe, ue acceptés pour ä, ö, ü
  modeReponse: Object.freeze({ verbe: "clavier", trou: "clavier", mixte: "clavier" }),
  nouvellesParJour: 10,           // 0 à 20 ; les révisions, elles, sont sans limite
  intervalles: Object.freeze([1, 2, 4, 8, 16])
});

const CHOIX = {
  theme: ["auto", "clair", "sombre"],
  sens: ["aleatoire", "de-fr", "fr-de"],
  mode: ["clavier", "qcm"]
};

const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export function normaliserReglages(brut) {
  const b = brut && typeof brut === "object" ? brut : {};
  const d = REGLAGES_DEFAUT;
  const mr = b.modeReponse && typeof b.modeReponse === "object" ? b.modeReponse : {};
  const intervallesValides = Array.isArray(b.intervalles) && b.intervalles.length === 5 && b.intervalles.every((n) => entier(n, 1, 365));
  return {
    theme: CHOIX.theme.includes(b.theme) ? b.theme : d.theme,
    sens: CHOIX.sens.includes(b.sens) ? b.sens : d.sens,
    articleObligatoire: typeof b.articleObligatoire === "boolean" ? b.articleObligatoire : d.articleObligatoire,
    toleranceUmlaut: typeof b.toleranceUmlaut === "boolean" ? b.toleranceUmlaut : d.toleranceUmlaut,
    modeReponse: {
      verbe: CHOIX.mode.includes(mr.verbe) ? mr.verbe : d.modeReponse.verbe,
      trou: CHOIX.mode.includes(mr.trou) ? mr.trou : d.modeReponse.trou,
      mixte: CHOIX.mode.includes(mr.mixte) ? mr.mixte : d.modeReponse.mixte
    },
    nouvellesParJour: entier(b.nouvellesParJour, 0, 200) ? Math.min(b.nouvellesParJour, NOUVELLES_MAX) : d.nouvellesParJour,
    intervalles: intervallesValides ? [...b.intervalles] : [...d.intervalles]
  };
}
