/* F8. Réglages : thème, sens des cartes, nouvelles fiches par jour, modes de réponse, article obligatoire,
   tolérance ae/oe/ue, intervalles des 5 boîtes, sauvegarde (F9), numéro de version. */
import { definirEntete } from "../ui/entete.js";
import { lireReglages, modifierReglages } from "../stockage/reglages.js";
import { lireDivers } from "../stockage/db.js";
import { exporterSauvegarde, brancherImport } from "../ui/sauvegarde.js";
import { VERSION } from "../version.js";
import { CHOIX_NOUVELLES, REGLAGES_DEFAUT, lireIntervalles } from "../logique/reglages.js";

const THEMES = [["auto", "Automatique"], ["clair", "Clair"], ["sombre", "Sombre"]];
const MODES = [["clavier", "Clavier"], ["qcm", "QCM"]];
const SENS = [["aleatoire", "Aléatoire"], ["de-fr", "DE → FR"], ["fr-de", "FR → DE"]];

/* 5, 10, 15 ou 20 ; une autre valeur venue d'une sauvegarde (par exemple 12) est ajoutée à sa place. */
function choixNouvelles(actuelle) {
  return [...new Set([...CHOIX_NOUVELLES, actuelle])].sort((a, b) => a - b);
}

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
        <span class="ligne-texte" id="libelle-sens">Sens des cartes<small>Aléatoire : tiré au sort pour chaque carte</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-sens">
          ${SENS.map(([v, l]) => `<input type="radio" name="sens" id="sens-${v}" value="${v}"${r.sens === v ? " checked" : ""}><label for="sens-${v}">${l}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-nouvelles">Nouvelles fiches par jour<small>Par mode (cartes, verbes, phrases à trous). Les révisions sont sans limite.</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-nouvelles">
          ${choixNouvelles(r.nouvellesParJour).map((n) => `<input type="radio" name="nouvelles" id="nouvelles-${n}" value="${n}"${r.nouvellesParJour === n ? " checked" : ""}><label for="nouvelles-${n}">${n}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-mode-verbe">Verbes irréguliers<small>Saisie au clavier ou 4 propositions</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-mode-verbe">
          ${MODES.map(([v, l]) => `<input type="radio" name="mode-verbe" id="mode-verbe-${v}" value="${v}"${r.modeReponse.verbe === v ? " checked" : ""}><label for="mode-verbe-${v}">${l}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-mode-trou">Phrases à trous<small>Saisie au clavier ou 4 propositions</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-mode-trou">
          ${MODES.map(([v, l]) => `<input type="radio" name="mode-trou" id="mode-trou-${v}" value="${v}"${r.modeReponse.trou === v ? " checked" : ""}><label for="mode-trou-${v}">${l}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-mode-mixte">Mode mixte<small>Saisie au clavier ou 4 propositions, pour toutes ses questions</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-mode-mixte">
          ${MODES.map(([v, l]) => `<input type="radio" name="mode-mixte" id="mode-mixte-${v}" value="${v}"${r.modeReponse.mixte === v ? " checked" : ""}><label for="mode-mixte-${v}">${l}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-article">Article obligatoire<small>Pour un nom en français → allemand (mode mixte) : « der Schlüssel », pas « Schlüssel »</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-article">
          ${[["oui", "Oui"], ["non", "Non"]].map(([v, l]) => `<input type="radio" name="article" id="article-${v}" value="${v}"${(r.articleObligatoire ? "oui" : "non") === v ? " checked" : ""}><label for="article-${v}">${l}</label>`).join("")}
        </div>
      </div>
      <div class="ligne">
        <span class="ligne-texte" id="libelle-tolerance">Tolérance ae, oe, ue<small>« Schluessel » accepté pour « Schlüssel » (ss pour ß est toujours accepté)</small></span>
        <div class="segments" role="radiogroup" aria-labelledby="libelle-tolerance">
          ${[["oui", "Oui"], ["non", "Non"]].map(([v, l]) => `<input type="radio" name="tolerance" id="tolerance-${v}" value="${v}"${(r.toleranceUmlaut ? "oui" : "non") === v ? " checked" : ""}><label for="tolerance-${v}">${l}</label>`).join("")}
        </div>
      </div>
    </div>
    <p class="discret petit">Après les révisions du jour, « Révision libre » repropose autant que tu veux les fiches déjà vues, sans changer leurs boîtes.</p>

    <h3 id="titre-intervalles">Intervalles des boîtes, en jours</h3>
    <div class="groupe">
      <form class="ligne intervalles" id="form-intervalles" novalidate aria-labelledby="titre-intervalles">
        ${r.intervalles.map((n, i) => `<label class="intervalle" for="intervalle-${i}">Boîte ${i + 1}
          <span><input id="intervalle-${i}" aria-label="Boîte ${i + 1}, en jours" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${n}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done"></span>
        </label>`).join("")}
      </form>
      <div class="ligne ligne-intervalles">
        <span class="ligne-texte"><span id="etat-intervalles" role="status" aria-live="polite">${r.intervalles.join(" · ") === REGLAGES_DEFAUT.intervalles.join(" · ") ? "Valeurs par défaut : 1, 2, 4, 8, 16 jours" : "Valeurs personnalisées"}</span><small>Une fiche revient après ce nombre de jours dans sa boîte. Un changement s'applique aux réponses suivantes.</small></span>
        <button type="button" class="bouton" id="intervalles-defaut"${r.intervalles.join() === REGLAGES_DEFAUT.intervalles.join() ? " disabled" : ""} aria-label="Rétablir les intervalles par défaut">Rétablir</button>
      </div>
    </div>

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
  colonne.querySelectorAll('input[name="nouvelles"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ nouvellesParJour: Number(el.value) }));
  });
  colonne.querySelectorAll('input[name="sens"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ sens: el.value }));
  });
  colonne.querySelectorAll('input[name="mode-mixte"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ modeReponse: { ...lireReglages().modeReponse, mixte: el.value } }));
  });
  colonne.querySelectorAll('input[name="article"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ articleObligatoire: el.value === "oui" }));
  });
  colonne.querySelectorAll('input[name="mode-trou"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ modeReponse: { ...lireReglages().modeReponse, trou: el.value } }));
  });
  colonne.querySelectorAll('input[name="mode-verbe"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ modeReponse: { ...lireReglages().modeReponse, verbe: el.value } }));
  });
  colonne.querySelectorAll('input[name="tolerance"]').forEach((el) => {
    el.addEventListener("change", () => modifierReglages({ toleranceUmlaut: el.value === "oui" }));
  });

  // Intervalles : enregistrés dès que les 5 valeurs sont valides ; sinon le message dit quoi corriger.
  const champsIntervalles = [...colonne.querySelectorAll(".intervalle input")];
  const etatIntervalles = colonne.querySelector("#etat-intervalles");
  const boutonDefaut = colonne.querySelector("#intervalles-defaut");
  const estDefaut = (liste) => liste.join() === REGLAGES_DEFAUT.intervalles.join();
  function enregistrerIntervalles() {
    const lu = lireIntervalles(champsIntervalles.map((c) => c.value));
    champsIntervalles.forEach((c) => c.removeAttribute("aria-invalid"));
    if (lu.erreur) {
      const i = Number((/Boîte (\d)/.exec(lu.erreur) || [])[1]) - 1;
      if (champsIntervalles[i]) champsIntervalles[i].setAttribute("aria-invalid", "true");
      etatIntervalles.textContent = lu.erreur;
      etatIntervalles.classList.add("erreur-intervalles");
      return;
    }
    modifierReglages({ intervalles: lu.intervalles });
    etatIntervalles.classList.remove("erreur-intervalles");
    etatIntervalles.textContent = estDefaut(lu.intervalles) ? "Valeurs par défaut : 1, 2, 4, 8, 16 jours" : "Enregistré : " + lu.intervalles.join(", ") + " jours";
    boutonDefaut.disabled = estDefaut(lu.intervalles);
  }
  champsIntervalles.forEach((c) => c.addEventListener("input", enregistrerIntervalles));
  colonne.querySelector("#form-intervalles").addEventListener("submit", (e) => {
    e.preventDefault();
    document.activeElement.blur();
  });
  boutonDefaut.addEventListener("click", () => {
    champsIntervalles.forEach((c, i) => { c.value = REGLAGES_DEFAUT.intervalles[i]; });
    enregistrerIntervalles();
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
