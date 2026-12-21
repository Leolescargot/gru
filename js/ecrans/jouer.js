/* Jouer : accès à chaque mode. Étape 2 : entraîneur de verbes ; les autres modes arrivent ensuite. */
import { definirEntete } from "../ui/entete.js";
import { compterVerbesDuJour } from "./verbes.js";

const A_VENIR = [
  ["Cartes", "Traduction des mots et des verbes, dans les deux sens."],
  ["Phrases à trous", "Retrouver le mot manquant d'une phrase."],
  ["Familles de verbes", "Les verbes préfixés d'une même racine."],
  ["Mode mixte", "20 questions de tous les types, avec score."]
];

/* Texte « N à réviser · M nouveaux » d'un mode. */
export function resumeDuJour(contenu, nouveau = "nouveaux") {
  const n = contenu.echues.length;
  const m = contenu.nouvelles.length;
  if (n === 0 && m === 0) {
    return contenu.quotaRevisionsAtteint || contenu.quotaNouvellesAtteint ? "Quotas du jour atteints" : "Rien à réviser aujourd'hui";
  }
  return n + " à réviser · " + m + " " + nouveau;
}

export async function afficherJouer(ecran) {
  definirEntete({ titre: "Jouer" });
  let resume = "";
  let actif = false;
  try {
    const contenu = await compterVerbesDuJour();
    resume = resumeDuJour(contenu);
    actif = contenu.echues.length + contenu.nouvelles.length > 0;
  } catch (e) {
    resume = "Verbes indisponibles";
  }
  const colonne = document.createElement("div");
  colonne.className = "colonne";
  colonne.innerHTML = `
    <a class="carte mode${actif ? "" : " mode-calme"}" href="#verbes">
      <span class="mode-texte">
        <strong>Verbes irréguliers</strong>
        <span class="discret petit">Présent, prétérit, participe II</span>
        <span class="mode-compteur" aria-live="polite"></span>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 4.6 16 12l-7.4 7.4 1.4 1.4L18.8 12 10 3.2z"/></svg>
    </a>
    <h3>Bientôt</h3>
    ${A_VENIR.map(([t, d]) => `<div class="carte mode mode-inactif" aria-disabled="true"><span class="mode-texte"><strong>${t}</strong><span class="discret petit">${d}</span></span></div>`).join("")}`;
  colonne.querySelector(".mode-compteur").textContent = resume;
  ecran.replaceChildren(colonne);
}
