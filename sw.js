/* Gru : service worker.
   Met en cache tous les fichiers de l'app à l'installation, puis sert le cache en priorité.
   AVANT CHAQUE PUBLICATION : augmenter VERSION de 1, ici ET dans js/version.js (un test le vérifie).
   La progression (IndexedDB) et les réglages (localStorage) ne sont jamais touchés par une mise à jour. */
const VERSION = 10;
const PREFIXE = "gru-v";
const CACHE = PREFIXE + VERSION;

const FICHIERS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/app.css",
  "./js/app.js",
  "./js/version.js",
  "./js/mise-a-jour.js",
  "./js/logique/dates.js",
  "./js/logique/reglages.js",
  "./js/logique/sauvegarde.js",
  "./js/logique/csv.js",
  "./js/logique/verbes.js",
  "./js/logique/comparaison.js",
  "./js/logique/leitner.js",
  "./js/logique/sessions.js",
  "./js/logique/entraineur.js",
  "./js/logique/mots.js",
  "./js/logique/import.js",
  "./js/logique/bibliotheque.js",
  "./js/logique/cartes.js",
  "./js/logique/verification.js",
  "./js/logique/trous.js",
  "./js/logique/mixte.js",
  "./js/logique/familles.js",
  "./js/logique/stats.js",
  "./js/stockage/db.js",
  "./js/stockage/reglages.js",
  "./js/stockage/progression.js",
  "./js/stockage/fiches.js",
  "./js/stockage/verification.js",
  "./js/ui/dialogue.js",
  "./js/ui/entete.js",
  "./js/ui/message.js",
  "./js/ui/sauvegarde.js",
  "./js/ui/touches.js",
  "./js/ui/fichiers.js",
  "./js/ecrans/accueil.js",
  "./js/ecrans/stats.js",
  "./js/ecrans/reglages.js",
  "./js/ecrans/jouer.js",
  "./js/ecrans/verbes.js",
  "./js/ecrans/cartes.js",
  "./js/ecrans/trous.js",
  "./js/ecrans/mixte.js",
  "./js/ecrans/familles.js",
  "./js/ecrans/session-commune.js",
  "./js/ecrans/bibliotheque.js",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./data/mots.csv",
  "./data/verbes.csv"
];

/* Installation : tout télécharger d'un coup, en contournant le cache HTTP du navigateur.
   Si un seul fichier manque, l'installation échoue et l'ancienne version reste en place.
   Puis activation immédiate (skipWaiting) : l'écran déjà ouvert garde son code en mémoire,
   la page affiche le bandeau « Recharger », et le lancement suivant utilise la nouvelle version. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

/* Activation : supprimer les caches des anciennes versions. */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/* Essais sur l'ordinateur (serveur local « localhost ») : le réseau d'abord, pour voir chaque
   modification sans changer de version ; le cache sert seulement si le serveur est arrêté.
   Partout ailleurs (GitHub Pages, et 127.0.0.1 pour la vérification automatique) : le cache d'abord. */
const ESSAI_LOCAL = self.location.hostname === "localhost";

/* Le cache d'abord, le réseau en secours. */
self.addEventListener("fetch", (event) => {
  const requete = event.request;
  if (requete.method !== "GET" || new URL(requete.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const depuisCache = () => requete.mode === "navigate"
        ? cache.match("./")
        : cache.match(requete, { ignoreSearch: true });
      if (ESSAI_LOCAL) {
        try {
          return await fetch(requete, { cache: "no-store" });
        } catch (e) {
          return (await depuisCache()) || Response.error();
        }
      }
      return (await depuisCache()) || fetch(requete);
    })
  );
});
