/* F1. Accueil : fiches à réviser aujourd'hui par mode (étape 2 : verbes), rappel de sauvegarde. */
import { definirEntete } from "../ui/entete.js";
import { lireDivers } from "../stockage/db.js";
import { jourLocal } from "../logique/dates.js";
import { doitRappelerSauvegarde } from "../logique/sauvegarde.js";
import { exporterSauvegarde } from "../ui/sauvegarde.js";
import { compterVerbesDuJour } from "./verbes.js";
import { resumeDuJour } from "./jouer.js";

export async function afficherAccueil(ecran) {
  definirEntete({
    titre: "Gru",
    droite: { icone: "reglages", libelle: "Réglages", action: () => { location.hash = "#reglages"; } }
  });

  const colonne = document.createElement("div");
  colonne.className = "colonne";

  let rappel = false;
  try {
    rappel = doitRappelerSauvegarde(jourLocal(), await lireDivers("premierLancement"), await lireDivers("dernierExport"));
  } catch (e) { /* stockage indisponible : pas de rappel */ }
  if (rappel) {
    const carte = document.createElement("div");
    carte.className = "carte rappel";
    carte.innerHTML = '<span>Aucune sauvegarde depuis 14 jours.</span><button type="button" class="bouton bouton-principal">Exporter</button>';
    carte.querySelector("button").addEventListener("click", async () => {
      if (await exporterSauvegarde()) carte.remove();
    });
    colonne.append(carte);
  }

  const titre = document.createElement("h2");
  titre.className = "titre-accueil";
  titre.innerHTML = '<span lang="de">Willkommen!</span>';
  colonne.append(titre);

  const verbes = document.createElement("a");
  verbes.className = "carte mode";
  verbes.href = "#verbes";
  verbes.innerHTML = `
    <span class="mode-texte">
      <strong>Verbes irréguliers</strong>
      <span class="mode-compteur" aria-live="polite">…</span>
    </span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 4.6 16 12l-7.4 7.4 1.4 1.4L18.8 12 10 3.2z"/></svg>`;
  colonne.append(verbes);
  try {
    const contenu = await compterVerbesDuJour();
    verbes.querySelector(".mode-compteur").textContent = resumeDuJour(contenu);
    if (contenu.echues.length + contenu.nouvelles.length === 0) verbes.classList.add("mode-calme");
  } catch (e) {
    verbes.querySelector(".mode-compteur").textContent = "Verbes indisponibles";
  }

  const suite = document.createElement("p");
  suite.className = "discret petit";
  suite.textContent = "Vos listes de mots et de verbes s'importent depuis la Bibliothèque. Les cartes de vocabulaire, les phrases à trous, le mode mixte et la série de jours arriveront aux prochaines étapes.";
  colonne.append(suite);

  ecran.replaceChildren(colonne);
}
