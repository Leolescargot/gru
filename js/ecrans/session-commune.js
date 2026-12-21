/* Éléments communs aux écrans de jeu (cartes, verbes, phrases à trous) : retour à Jouer, écran vide,
   « Rien à réviser » avec la révision libre, marques et boutons de vérification des fiches (F6). */
import { afficherMessage } from "../ui/message.js";
import { marquerVerifiee, signalerFiche } from "../stockage/verification.js";
import { statutEffectif } from "../logique/verification.js";

export const echapper = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const jours = (n) => (n === 1 ? "demain" : "dans " + n + " j");

export function retourJouer() {
  return { icone: "retour", libelle: "Retour à Jouer", texte: "Jouer", action: () => { location.hash = "#jouer"; } };
}

export function carteVide(titre, texte) {
  const colonne = document.createElement("div");
  colonne.className = "colonne";
  colonne.innerHTML = '<div class="carte vide"><p><strong></strong></p><p></p></div><div class="boutons-fin"><a class="bouton bouton-principal" href="#accueil">Accueil</a></div>';
  colonne.querySelector("strong").textContent = titre;
  colonne.querySelectorAll("p")[1].textContent = texte;
  return colonne;
}

/* Bouton de révision libre (fin de session, rien à réviser). unite : ["carte déjà vue", "cartes déjà vues"]. */
export function boutonLibre(total, dejaLibre, unite) {
  if (total === 0) return "";
  return `<button type="button" class="bouton bouton-large${dejaLibre ? "" : " bouton-principal"}" id="revision-libre">${dejaLibre ? "Encore un tour" : "Révision libre"}<small>${total} ${unite[total > 1 ? 1 : 0]}, sans changer les boîtes</small></button>`;
}

/* Écran « Rien à réviser » d'un mode. textes : { quota, aucune, autre, unite }. */
export function rienAProposer(contenu, total, lancerLibre, textes) {
  const { quotaNouvellesAtteint, restantes } = contenu;
  const texte = quotaNouvellesAtteint ? textes.quota
    : restantes.nouvelles === 0 && restantes.echues === 0 ? textes.aucune
    : textes.autre;
  const colonne = carteVide("Rien à réviser pour l'instant", texte);
  if (total > 0) {
    colonne.querySelector(".boutons-fin").insertAdjacentHTML("beforebegin", boutonLibre(total, false, textes.unite));
    colonne.querySelector("#revision-libre").addEventListener("click", lancerLibre);
    colonne.querySelector(".boutons-fin .bouton-principal").classList.remove("bouton-principal");
  }
  return colonne;
}

/* « ? » : fiche non vérifiée ; « ! » : fiche signalée. */
export function marqueStatut(statut) {
  if (statut === "non_verifie") return '<span class="marque-verif" title="Fiche non vérifiée" aria-label="non vérifiée">?</span>';
  if (statut === "signale") return '<span class="marque-signale" title="Fiche signalée" aria-label="signalée">!</span>';
  return "";
}

/* Après la réponse, une fiche non vérifiée propose OK ou Faux, sans quitter la session.
   La correction se fait dans la bibliothèque. etats : Map « type:id » → état, mise à jour ici. */
export function brancherVerification(zone, type, fiche, etats, surVerifiee = () => {}) {
  const cle = type + ":" + fiche.id;
  const statut = statutEffectif(fiche, etats.get(cle));
  if (statut === "ok") return;
  if (statut === "signale") {
    zone.innerHTML = '<p class="discret petit"><span class="marque-signale" aria-hidden="true">!</span> Fiche signalée : corrige-la depuis Bibliothèque › À vérifier.</p>';
    return;
  }
  zone.innerHTML = `
    <p class="discret petit"><span class="marque-verif" aria-hidden="true">?</span> Fiche non vérifiée. Elle est juste ?</p>
    <div class="boutons-verif">
      <button type="button" class="bouton bouton-petit" data-verif="ok">OK</button>
      <button type="button" class="bouton bouton-petit" data-verif="faux">Faux</button>
    </div>`;
  zone.querySelector('[data-verif="ok"]').addEventListener("click", async () => {
    try {
      etats.set(cle, await marquerVerifiee(type, fiche));
      zone.innerHTML = '<p class="discret petit">✓ Fiche vérifiée.</p>';
      surVerifiee();
    } catch (e) { afficherMessage("Statut non enregistré : stockage indisponible."); }
  });
  zone.querySelector('[data-verif="faux"]').addEventListener("click", async () => {
    try {
      etats.set(cle, await signalerFiche(type, fiche));
      zone.innerHTML = '<p class="discret petit"><span class="marque-signale" aria-hidden="true">!</span> Fiche signalée. Tu pourras la corriger depuis Bibliothèque › À vérifier.</p>';
    } catch (e) { afficherMessage("Signalement non enregistré : stockage indisponible."); }
  });
}
