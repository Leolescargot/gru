/* Service worker et bandeau « Nouvelle version disponible : Recharger ».

   Fonctionnement : le service worker d'une nouvelle version s'installe en arrière-plan, puis
   devient actif aussitôt (skipWaiting). L'écran ouvert garde l'ancien code en mémoire : rien n'est
   coupé. Le bandeau propose de recharger, mais attend la fin d'une session de jeu. L'app ne se
   recharge jamais d'elle-même ; au lancement suivant, la nouvelle version est utilisée. */

let sessionEnCours = false;
let nouvelleVersionPrete = false;

function afficherBandeau() {
  if (!nouvelleVersionPrete || sessionEnCours) return;
  document.getElementById("bandeau").hidden = false;
}

/* À appeler au début et à la fin de chaque session de jeu (étapes suivantes). */
export function debutSession() {
  sessionEnCours = true;
  document.getElementById("bandeau").hidden = true;
}

export function finSession() {
  sessionEnCours = false;
  afficherBandeau();
}

export function signalerNouvelleVersion() {
  nouvelleVersionPrete = true;
  afficherBandeau();
}

export async function initialiserMiseAJour() {
  document.getElementById("bandeau-recharger").addEventListener("click", () => location.reload());
  if (!("serviceWorker" in navigator)) return;

  // Une page déjà contrôlée par un service worker qui en reçoit un nouveau = nouvelle version.
  const avaitUneVersion = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (avaitUneVersion) signalerNouvelleVersion();
  });

  let inscription;
  try {
    inscription = await navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" });
  } catch (e) {
    return; // hors ligne au tout premier lancement, ou navigateur sans service worker
  }

  // Sur iPhone, l'app revient souvent du fond sans être relancée : on vérifie alors s'il y a du nouveau.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") inscription.update().catch(() => {});
  });
}
