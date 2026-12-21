/* F1. Accueil (étape 1 : écran vide, rappel de sauvegarde). Les compteurs arriveront avec les modes de jeu. */
import { definirEntete } from "../ui/entete.js";
import { lireDivers } from "../stockage/db.js";
import { jourLocal } from "../logique/dates.js";
import { doitRappelerSauvegarde } from "../logique/sauvegarde.js";
import { exporterSauvegarde } from "../ui/sauvegarde.js";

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

  const vide = document.createElement("div");
  vide.className = "carte vide";
  vide.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h4v18H4zM10 3h4v18h-4zM16.2 3.6l3.8-1 4 17.4-3.9 1z"/></svg>' +
    '<p><strong lang="de">Willkommen!</strong></p>' +
    "<p>Les révisions arriveront ici au fil des prochaines étapes : fiches à réviser aujourd'hui, série de jours et accès direct à chaque mode.</p>";
  colonne.append(vide);

  ecran.replaceChildren(colonne);
}
