/* Gru : démarrage de l'app et navigation entre les écrans. */
import { ouvrirBase, lireDivers, ecrireDivers, quandBaseFermee } from "./stockage/db.js";
import { lireReglages, suivreReglages } from "./stockage/reglages.js";
import { jourLocal } from "./logique/dates.js";
import { initialiserMiseAJour, signalerNouvelleVersion } from "./mise-a-jour.js";
import { afficherAccueil } from "./ecrans/accueil.js";
import { afficherReglages } from "./ecrans/reglages.js";
import { afficherAVenir } from "./ecrans/a-venir.js";
import { afficherJouer } from "./ecrans/jouer.js";
import { afficherVerbes } from "./ecrans/verbes.js";
import { afficherCartes } from "./ecrans/cartes.js";
import { afficherTrous } from "./ecrans/trous.js";
import { afficherMixte } from "./ecrans/mixte.js";
import { afficherFamilles, noterEcranPrecedent } from "./ecrans/familles.js";
import { afficherBibliotheque } from "./ecrans/bibliotheque.js";
import { purgerJournal } from "./stockage/progression.js";

const ECRANS = {
  accueil: { onglet: "accueil", afficher: afficherAccueil },
  jouer: { onglet: "jouer", afficher: afficherJouer },
  verbes: { onglet: "jouer", afficher: afficherVerbes },
  cartes: { onglet: "jouer", afficher: afficherCartes },
  trous: { onglet: "jouer", afficher: afficherTrous },
  mixte: { onglet: "jouer", afficher: afficherMixte },
  familles: { onglet: "jouer", afficher: afficherFamilles },
  bibliotheque: { onglet: "bibliotheque", afficher: afficherBibliotheque },
  stats: { onglet: "stats", afficher: (e) => afficherAVenir(e, "stats") },
  reglages: { onglet: "accueil", afficher: afficherReglages }
};

function appliquerTheme({ theme }) {
  const racine = document.documentElement;
  if (theme === "clair" || theme === "sombre") racine.dataset.theme = theme;
  else delete racine.dataset.theme;
}

let ecranAffiche = null;
let familleDepuisBiblio = false;
let quitterEcran = null; // fonction rendue par un écran de jeu, appelée quand on le quitte

async function naviguer() {
  // Adresse « #ecran/paramètre » (ex. #familles/fahren) : le paramètre est passé à l'écran.
  const [nom, ...reste] = location.hash.replace(/^#/, "").split("/");
  const parametre = reste.join("/");
  const cible = ECRANS[nom] ? nom : "accueil";
  const ecran = document.getElementById("ecran");
  // Écran d'où l'on arrive aux familles : depuis la Bibliothèque, le bouton retour et l'onglet y renvoient.
  if (cible === "familles" && ecranAffiche !== "familles") {
    familleDepuisBiblio = ecranAffiche === "bibliotheque";
    noterEcranPrecedent(ecranAffiche || "");
  }
  const onglet = cible === "familles" && familleDepuisBiblio ? "bibliotheque" : ECRANS[cible].onglet;
  for (const o of document.querySelectorAll(".onglet")) {
    if (o.dataset.onglet === onglet) o.setAttribute("aria-current", "page");
    else o.removeAttribute("aria-current");
  }
  const change = ecranAffiche !== cible;
  ecranAffiche = cible;
  if (quitterEcran) { const q = quitterEcran; quitterEcran = null; q(); }
  const resultat = await ECRANS[cible].afficher(ecran, parametre);
  if (typeof resultat === "function") quitterEcran = resultat;
  if (change) {
    window.scrollTo(0, 0);
    ecran.focus({ preventScroll: true });
  }
}

/* Premier lancement : date notée (rappel de sauvegarde) et demande de stockage persistant. */
async function premierLancement() {
  if (await lireDivers("premierLancement")) return;
  await ecrireDivers("premierLancement", jourLocal());
  // Sans attendre la réponse : certains navigateurs posent la question au joueur et ne répondent qu'ensuite.
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) { /* sans importance : l'app fonctionne sans */ }
}

async function demarrer() {
  appliquerTheme(lireReglages());
  suivreReglages(appliquerTheme);
  quandBaseFermee(signalerNouvelleVersion);
  try {
    await ouvrirBase();
    await premierLancement();
    purgerJournal(jourLocal()).catch(() => {});
  } catch (e) {
    console.warn("Stockage indisponible :", e);
  }
  window.addEventListener("hashchange", naviguer);
  await naviguer();
  initialiserMiseAJour();
}

demarrer();
