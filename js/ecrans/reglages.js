/* F8. Réglages (étape 2 : thème, mode de réponse des verbes, sauvegarde, numéro de version). */
import { definirEntete } from "../ui/entete.js";
import { lireReglages, modifierReglages } from "../stockage/reglages.js";
import { lireDivers } from "../stockage/db.js";
import { exporterSauvegarde, brancherImport } from "../ui/sauvegarde.js";
import { VERSION } from "../version.js";

const THEMES = [["auto", "Automatique"], ["clair", "Clair"], ["sombre", "Sombre"]];
const MODES = [["clavier", "Clavier"], ["qcm", "QCM"]];

function dateLisible(jour) {
  if (!jour) return "jamais";
  const [a, m, j] = jour.split("-");
  return "le " + j + "/" + m + "/" + a;
}

export async function afficherReglages(ecran) {
  definirEntete({
    titre: "Réglages",
    gauche: { icone: "retour", libelle: "Retour à l'accueil", texte: "Accueil", action: () => { location.hash = "#accueil"; } }
  });

  const r = lireReglages();
  let dernierExport = null;
  let persistant = null;
  try { dernierExport = await lireDivers("dernierExport"); } catch (e) { /* stockage indisponible */ }
  try { persistant = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (e) { /* inconnu */ }

  const colonne = document.createElement("div");
  colonne.className = "colonne";
  colonne.innerHTML = `
    <h3 id="titre-apparence">Apparence</h3>
    <div class="groupe">
      <div class="ligne">
        <span class="ligne-texte" id="libelle-theme">Thème</span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-theme">
          ${THEMES.map(([v, l]) => `<input type="radio" name="theme" id="theme-${v}" value="${v}"${r.theme === v ? " checked" : ""}><label for="theme-${v}">${l}</label>`).join("")}
        </div>
      </div>
    </div>

    <h3>Révisions</h3>
    <div class="groupe">
      <div class="ligne">
        <span class="ligne-texte" id="libelle-mode-verbe">Verbes irréguliers<small>Saisie au clavier ou 4 propositions</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-mode-verbe">
          ${MODES.map(([v, l]) => `<input type="radio" name="mode-verbe" id="mode-verbe-${v}" value="${v}"${r.modeReponse.verbe === v ? " checked" : ""}><label for="mode-verbe-${v}">${l}</label>`).join("")}
        </div>
      </div>
    </div>
    <p class="discret petit">Les autres réglages (quotas par jour, intervalles des boîtes, tolérance ae/oe/ue…) arriveront à l'étape 8. Valeurs actuelles : ${r.nouvellesParJour} nouvelles fiches et ${r.revisionsMaxParJour} révisions au plus par jour et par mode ; boîtes à ${r.intervalles.join(", ")} jours.</p>

    <h3>Sauvegarde</h3>
    <div class="groupe">
      <div class="ligne">
        <span class="ligne-texte">Exporter ma sauvegarde<small id="dernier-export">Dernier export : ${dateLisible(dernierExport)}</small></span>
        <button type="button" class="bouton bouton-principal" id="exporter">Exporter</button>
      </div>
      <div class="ligne">
        <span class="ligne-texte">Importer une sauvegarde<small>Remplacer ou fusionner, avec confirmation</small></span>
        <label for="choix-fichier" class="bouton" id="importer" role="button" tabindex="0">Importer</label>
      </div>
    </div>
    <p class="discret petit">La sauvegarde est un fichier JSON : progression, statuts, corrections, fiches de vos listes, série, statistiques et réglages. Elle sert aussi à passer d'un appareil à l'autre. Les données restent sur cet appareil et peuvent être effacées par iOS : exportez régulièrement.</p>

    <h3>À propos</h3>
    <div class="groupe">
      <div class="ligne"><span>Version de l'app</span><strong aria-label="Version ${VERSION}">${VERSION}</strong></div>
      <div class="ligne"><span>Stockage persistant</span><span class="discret">${persistant === true ? "accordé" : persistant === false ? "non accordé" : "inconnu"}</span></div>
    </div>`;

  colonne.querySelectorAll('input[name="theme"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ theme: el.value }));
  });
  colonne.querySelectorAll('input[name="mode-verbe"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ modeReponse: { ...lireReglages().modeReponse, verbe: el.value } }));
  });
  colonne.querySelector("#exporter").addEventListener("click", async () => {
    if (await exporterSauvegarde()) afficherReglages(ecran);
  });
  // Le bouton « Importer » est une étiquette du sélecteur de fichier : le toucher ouvre le choix du fichier.
  brancherImport(() => afficherReglages(ecran));
  colonne.querySelector("#importer").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.getElementById("choix-fichier").click(); }
  });

  ecran.replaceChildren(colonne);
}
