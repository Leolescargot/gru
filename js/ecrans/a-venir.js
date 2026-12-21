/* Écrans prévus aux étapes suivantes (Bibliothèque, Stats) : simple annonce pour l'instant. */
import { definirEntete } from "../ui/entete.js";

const TEXTES = {
  bibliotheque: ["Bibliothèque", "Toutes les fiches, la recherche, les filtres, l'import CSV et l'écran « À vérifier » arriveront ici."],
  stats: ["Stats", "La série de jours, le taux de réussite et la répartition des fiches par boîte arriveront ici."]
};

export function afficherAVenir(ecran, nom) {
  const [titre, texte] = TEXTES[nom];
  definirEntete({ titre });
  const carte = document.createElement("div");
  carte.className = "colonne";
  carte.innerHTML = '<div class="carte vide"><p><strong>Bientôt disponible</strong></p><p></p></div>';
  carte.querySelectorAll("p")[1].textContent = texte;
  ecran.replaceChildren(carte);
}
