/* F1. Accueil : fiches à réviser aujourd'hui par mode (cartes, verbes, phrases à trous), rappel de sauvegarde. */
import { definirEntete } from "../ui/entete.js";
import { lireDivers } from "../stockage/db.js";
import { jourLocal } from "../logique/dates.js";
import { doitRappelerSauvegarde } from "../logique/sauvegarde.js";
import { exporterSauvegarde } from "../ui/sauvegarde.js";
import { MODES, carteMode, carteMixte } from "./jouer.js";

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

  const modes = MODES.map((m) => carteMode(m, { detail: false }));
  colonne.append(...modes.map((m) => m.element));
  colonne.append(carteMixte({ detail: false }));
  await Promise.all(modes.map((m) => m.pret));

  const suite = document.createElement("p");
  suite.className = "discret petit";
  suite.textContent = "Vos listes de mots et de verbes s'importent depuis la Bibliothèque. Les familles de verbes sont dans Jouer. La série de jours arrivera à la prochaine étape.";
  colonne.append(suite);

  ecran.replaceChildren(colonne);
}
