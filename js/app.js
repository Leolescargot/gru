/* Gru : démarrage de l'app et navigation entre les écrans. */
import { ouvrirBase, lireDivers, ecrireDivers, quandBaseFermee } from "./stockage/db.js";
import { lireReglages, suivreReglages } from "./stockage/reglages.js";
import { jourLocal } from "./logique/dates.js";
import { initialiserMiseAJour, signalerNouvelleVersion } from "./mise-a-jour.js";
import { afficherAccueil } from "./ecrans/accueil.js";
import { afficherReglages } from "./ecrans/reglages.js";
import { afficherAVenir } from "./ecrans/a-venir.js";

const ECRANS = {
  accueil: { onglet: "accueil", afficher: afficherAccueil },
  jouer: { onglet: "jouer", afficher: (e) => afficherAVenir(e, "jouer") },
  bibliotheque: { onglet: "bibliotheque", afficher: (e) => afficherAVenir(e, "bibliotheque") },
  stats: { onglet: "stats", afficher: (e) => afficherAVenir(e, "stats") },
  reglages: { onglet: "accueil", afficher: afficherReglages }
};

function appliquerTheme({ theme }) {
  const racine = document.documentElement;
  if (theme === "clair" || theme === "sombre") racine.dataset.theme = theme;
  else delete racine.dataset.theme;
}

let ecranAffiche = null;

async function naviguer() {
  const nom = location.hash.replace(/^#/, "");
  const cible = ECRANS[nom] ? nom : "accueil";
  const ecran = document.getElementById("ecran");
  for (const o of document.querySelectorAll(".onglet")) {
    if (o.dataset.onglet === ECRANS[cible].onglet) o.setAttribute("aria-current", "page");
    else o.removeAttribute("aria-current");
  }
  const change = ecranAffiche !== cible;
  ecranAffiche = cible;
  await ECRANS[cible].afficher(ecran);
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
  } catch (e) {
    console.warn("Stockage indisponible :", e);
  }
  window.addEventListener("hashchange", naviguer);
  await naviguer();
  initialiserMiseAJour();
}

demarrer();
