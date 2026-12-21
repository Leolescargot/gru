/* Bibliothèque : toutes les fiches (base et perso), recherche, filtres de consultation,
   fiche détaillée, import CSV avec rapport (M1 à M4), export de mes listes (M5),
   vérification des fiches (F6) : OK, Faux (signalement ou correction), écran « À vérifier », export des signalées.
   iPhone : la liste, puis la fiche en plein écran. iPad (768 px et plus) : liste à gauche, fiche à droite. */
import { definirEntete } from "../ui/entete.js";
import { demander, informer } from "../ui/dialogue.js";
import { afficherMessage } from "../ui/message.js";
import { partagerFichiers } from "../ui/fichiers.js";
import { lireTout } from "../stockage/db.js";
import { chargerMots, chargerVerbes, lireFichesPerso, idsBase, enregistrerFichesPerso, supprimerFichePerso } from "../stockage/fiches.js";
import {
  entreesBibliotheque, filtrer, filtresActifs, valeursPresentes, FILTRES_VIDES,
  CATEGORIES, LIBELLES_STATUT, LIBELLES_MODE, MODES_DU_TYPE
} from "../logique/bibliotheque.js";
import { analyserImport, exporterListes } from "../logique/import.js";
import { aVerifier, exporterSignalees, corrigerFiche, CHAMPS_CORRIGEABLES } from "../logique/verification.js";
import { marquerVerifiee, signalerFiche, enregistrerCorrection } from "../stockage/verification.js";
import { brancherTouches } from "../ui/touches.js";
import { idVerbe, infinitifAffiche, marqueAuxiliaire, sens, lireVariantes } from "../logique/verbes.js";
import { NIVEAUX } from "../logique/verbes.js";
import { LIBELLES_FORMES } from "../logique/entraineur.js";
import { familles as calculerFamilles, familleDuVerbe } from "../logique/familles.js";

const PAS = 100;              // fiches affichées à la fois (puis « Afficher plus »)
const TAILLE_MAX = 5e6;       // 5 Mo : au-delà, ce n'est pas une liste de fiches
const grandEcran = window.matchMedia("(min-width: 768px)");

/* L'état survit au changement d'onglet (recherche et filtres conservés pendant l'utilisation). */
const etat = { filtres: { ...FILTRES_VIDES }, selection: null, limite: PAS, filtresOuverts: false, rapport: null, aVerifier: false, edition: null };
let entrees = [];
let fichesPerso = [];
let lesFamilles = []; // familles de verbes (F5), pour le lien « Voir la famille » d'une fiche de verbe
let ecranCourant = null;
let retirerTouches = () => {}; // rangée ä ö ü ß du formulaire de correction

const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
const echapper = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function dateLisible(jour) {
  if (!jour) return "";
  const [a, m, j] = jour.split("-");
  return j + "/" + m + "/" + a;
}

async function lireSur(magasin) {
  try { return await lireTout(magasin); } catch (e) { return []; }
}

async function charger() {
  fichesPerso = await lireFichesPerso();
  const [mots, verbes, progressions, etats] = await Promise.all([
    chargerMots(fichesPerso), chargerVerbes(fichesPerso), lireSur("progression"), lireSur("etats")
  ]);
  lesFamilles = calculerFamilles(verbes);
  entrees = entreesBibliotheque({
    mots, verbes,
    progressions: new Map(progressions.map((p) => [p.cle, p])),
    etats: new Map(etats.map((e) => [e.cle, e]))
  });
}

/* Fiche ouverte quand on est parti vers sa famille ; « #bibliotheque/fiche » la rouvre au retour. */
let ficheAvantFamille = null;

export async function afficherBibliotheque(ecran, parametre = "") {
  ecranCourant = ecran;
  etat.selection = parametre === "fiche" ? ficheAvantFamille : null;
  ficheAvantFamille = null;
  etat.rapport = null;
  etat.edition = null;
  etat.aVerifier = false;
  try {
    await charger();
  } catch (e) {
    definirEntete({ titre: "Bibliothèque" });
    const carte = document.createElement("div");
    carte.className = "colonne";
    carte.innerHTML = '<div class="carte vide"><p><strong>Fiches indisponibles</strong></p><p></p></div>';
    carte.querySelectorAll("p")[1].textContent = String(e && e.message || e);
    ecran.replaceChildren(carte);
    return;
  }
  dessiner();
  const surChangement = () => { if (ecranCourant === ecran && document.body.contains(ecran.firstChild)) entete(); };
  grandEcran.addEventListener("change", surChangement);
  return () => { grandEcran.removeEventListener("change", surChangement); retirerTouches(); };
}

function entete() {
  if (etat.rapport) {
    definirEntete({
      titre: "Import",
      gauche: { icone: "retour", libelle: "Retour à la bibliothèque", texte: "Bibliothèque", action: fermerRapport }
    });
  } else if (etat.selection && !grandEcran.matches) {
    definirEntete({
      titre: "Fiche",
      gauche: { icone: "retour", libelle: "Retour à la liste", texte: etat.aVerifier ? "À vérifier" : "Bibliothèque", action: () => choisir(null) }
    });
  } else if (etat.aVerifier) {
    definirEntete({
      titre: "À vérifier",
      gauche: { icone: "retour", libelle: "Retour à la bibliothèque", texte: "Bibliothèque", action: () => ouvrirAVerifier(false) }
    });
  } else {
    definirEntete({ titre: "Bibliothèque" });
  }
}

/* ---------- Écran principal : liste et fiche ---------- */

function aVerifierResume() {
  const signalees = entrees.filter((e) => e.statut === "signale").length;
  const nonVerifiees = entrees.filter((e) => e.statut === "non_verifie").length;
  if (signalees + nonVerifiees === 0) return "Toutes les fiches sont vérifiées";
  return [signalees ? pluriel(signalees, "signalée") : "", nonVerifiees ? pluriel(nonVerifiees, "non vérifiée") : ""].filter(Boolean).join(" · ");
}

function ouvrirAVerifier(ouvrir) {
  etat.aVerifier = ouvrir;
  etat.selection = null;
  etat.edition = null;
  etat.limite = PAS;
  dessiner();
  window.scrollTo(0, 0);
}

/* Écran « À vérifier » : signalées puis non vérifiées, par niveau puis par nombre de révisions décroissant. */
function dessinerAVerifier() {
  const signalees = entrees.filter((e) => e.statut === "signale").length;
  const conteneur = document.createElement("div");
  conteneur.className = "biblio deux-colonnes" + (etat.selection ? " vue-detail" : "");
  conteneur.innerHTML = `
    <section class="biblio-liste" aria-label="Fiches à vérifier">
      <div class="carte mes-listes">
        <div class="ligne-texte">
          <strong>${aVerifierResume()}</strong>
          <small>Signalées d'abord, puis par niveau et par nombre de révisions. Ouvre une fiche pour la marquer OK ou Faux.</small>
        </div>
        <div class="boutons-listes">
          <button type="button" class="bouton bouton-principal" id="exporter-signalees"${signalees ? "" : " disabled"}>Exporter les fiches signalées (CSV)</button>
        </div>
      </div>
      <p class="compte discret petit" id="compte" aria-live="polite"></p>
      <ul class="liste-fiches" id="liste-fiches"></ul>
      <button type="button" class="bouton bouton-large" id="plus" hidden>Afficher plus</button>
    </section>
    <section class="biblio-detail" id="detail" aria-label="Fiche détaillée"></section>`;
  ecranCourant.replaceChildren(conteneur);
  conteneur.querySelector("#exporter-signalees").addEventListener("click", exporterLesSignalees);
  conteneur.querySelector("#plus").addEventListener("click", () => { etat.limite += PAS; dessinerListe(); });
  conteneur.querySelector("#liste-fiches").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cle]");
    if (b) choisir(b.dataset.cle);
  });
  dessinerListe();
  dessinerDetail();
}

async function exporterLesSignalees() {
  const fichiers = exporterSignalees(entrees);
  if (fichiers.length === 0) {
    await informer("Rien à exporter", "Aucune fiche n'est signalée.");
    return;
  }
  const ok = await partagerFichiers(fichiers.map((f) => ({ nom: f.nom, texte: f.texte, type: "text/csv" })), "Fiches signalées Gru");
  if (ok) afficherMessage(fichiers.map((f) => f.nombre + " " + (f.type === "mot" ? "mot(s)" : "verbe(s)")).join(" et ") + " exporté(s).");
}

function dessiner() {
  entete();
  if (etat.rapport) return dessinerRapport();
  if (etat.aVerifier) return dessinerAVerifier();
  const nbPerso = fichesPerso.length;
  const presentes = valeursPresentes(entrees);
  const option = (valeur, libelle, choisie) => `<option value="${echapper(valeur)}"${choisie === valeur ? " selected" : ""}>${echapper(libelle)}</option>`;
  const f = etat.filtres;

  const conteneur = document.createElement("div");
  conteneur.className = "biblio deux-colonnes" + (etat.selection ? " vue-detail" : "");
  conteneur.innerHTML = `
    <section class="biblio-liste" aria-label="Liste des fiches">
      <div class="carte mes-listes">
        <div class="ligne-texte">
          <strong>Mes listes</strong>
          <small>${nbPerso === 0 ? "Aucune fiche importée" : nbPerso + " fiche" + (nbPerso > 1 ? "s" : "") + " importée" + (nbPerso > 1 ? "s" : "")}</small>
        </div>
        <div class="boutons-listes">
          <label for="choix-fichier" class="bouton bouton-principal" id="importer-csv" role="button" tabindex="0">Importer un CSV</label>
          <button type="button" class="bouton" id="exporter-listes"${nbPerso === 0 ? " disabled" : ""}>Exporter mes listes</button>
        </div>
      </div>

      <div class="carte mes-listes">
        <div class="ligne-texte">
          <strong>À vérifier</strong>
          <small>${aVerifierResume()}</small>
        </div>
        <div class="boutons-listes">
          <button type="button" class="bouton" id="ouvrir-a-verifier">Voir les fiches à vérifier</button>
        </div>
      </div>

      <div class="barre-recherche">
        <input type="search" id="recherche" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Allemand ou français"
          aria-label="Chercher une fiche, en allemand ou en français" value="${echapper(f.recherche)}">
        <button type="button" class="bouton" id="ouvrir-filtres" aria-expanded="${etat.filtresOuverts}" aria-controls="filtres">
          Filtres<span class="pastille" id="nb-filtres"></span>
        </button>
      </div>

      <div class="filtres carte" id="filtres"${etat.filtresOuverts ? "" : " hidden"}>
        <label>Pack
          <select data-filtre="pack">
            ${option("", "Tous", f.pack)}${option("base", "Pack base", f.pack)}${option("perso", "Mes listes", f.pack)}
          </select>
        </label>
        <label>Niveau
          <select data-filtre="niveau">
            ${option("", "Tous", f.niveau)}${NIVEAUX.map((n) => option(n, n, f.niveau)).join("")}
          </select>
        </label>
        <label>Catégorie
          <select data-filtre="categorie">
            ${option("", "Toutes", f.categorie)}${Object.entries(CATEGORIES).filter(([c]) => presentes.categorie.has(c) || f.categorie === c).map(([c, l]) => option(c, l, f.categorie)).join("")}
          </select>
        </label>
        <label>Statut
          <select data-filtre="statut">
            ${option("", "Tous", f.statut)}${Object.entries(LIBELLES_STATUT).map(([s, l]) => option(s, l, f.statut)).join("")}
          </select>
        </label>
        <label class="case">
          <input type="checkbox" data-filtre="difficiles"${f.difficiles ? " checked" : ""}>
          <span>Seulement les fiches difficiles<small>Au moins 3 « Encore » sur les 7 derniers passages</small></span>
        </label>
        <button type="button" class="bouton" id="effacer-filtres">Effacer les filtres</button>
      </div>

      <p class="compte discret petit" id="compte" aria-live="polite"></p>
      <ul class="liste-fiches" id="liste-fiches"></ul>
      <button type="button" class="bouton bouton-large" id="plus" hidden>Afficher plus</button>
    </section>
    <section class="biblio-detail" id="detail" aria-label="Fiche détaillée"></section>`;

  ecranCourant.replaceChildren(conteneur);
  brancherListe(conteneur);
  dessinerListe();
  dessinerDetail();
}

function brancherListe(conteneur) {
  let attente = null;
  conteneur.querySelector("#recherche").addEventListener("input", (e) => {
    clearTimeout(attente);
    attente = setTimeout(() => {
      etat.filtres.recherche = e.target.value;
      etat.limite = PAS;
      dessinerListe();
    }, 150);
  });
  conteneur.querySelector("#recherche").addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.target.blur(); // ferme le clavier pour voir les résultats
  });
  conteneur.querySelector("#ouvrir-filtres").addEventListener("click", (e) => {
    etat.filtresOuverts = !etat.filtresOuverts;
    conteneur.querySelector("#filtres").hidden = !etat.filtresOuverts;
    e.currentTarget.setAttribute("aria-expanded", String(etat.filtresOuverts));
  });
  conteneur.querySelectorAll("[data-filtre]").forEach((el) => {
    el.addEventListener("change", () => {
      etat.filtres[el.dataset.filtre] = el.type === "checkbox" ? el.checked : el.value;
      etat.limite = PAS;
      dessinerListe();
    });
  });
  conteneur.querySelector("#effacer-filtres").addEventListener("click", () => {
    etat.filtres = { ...FILTRES_VIDES, recherche: etat.filtres.recherche };
    etat.limite = PAS;
    dessiner();
  });
  conteneur.querySelector("#plus").addEventListener("click", () => {
    etat.limite += PAS;
    dessinerListe();
  });
  conteneur.querySelector("#liste-fiches").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cle]");
    if (b) choisir(b.dataset.cle);
  });
  conteneur.querySelector("#exporter-listes").addEventListener("click", exporterMesListes);
  conteneur.querySelector("#ouvrir-a-verifier").addEventListener("click", () => ouvrirAVerifier(true));
  conteneur.querySelector("#importer-csv").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.getElementById("choix-fichier").click(); }
  });
  // Le bouton « Importer un CSV » est une étiquette du sélecteur de fichier : le toucher ouvre le choix.
  const champ = document.getElementById("choix-fichier");
  champ.onchange = () => {
    const fichier = champ.files && champ.files[0];
    champ.value = "";
    if (fichier) importerCsv(fichier);
  };
}

function resumeBoites(entree) {
  return MODES_DU_TYPE[entree.type]
    .filter((m) => entree.progression[m])
    .map((m) => (m === "carte" ? "Cartes" : m === "verbe" ? "Formes" : "Trous") + " : boîte " + entree.progression[m].boite)
    .join(" · ");
}

function marquesStatut(entree) {
  let m = "";
  if (entree.statut === "non_verifie") m += '<span class="marque-verif" title="Fiche non vérifiée" aria-label="non vérifiée">?</span>';
  if (entree.statut === "signale") m += '<span class="marque-signale" title="Fiche signalée" aria-label="signalée">!</span>';
  return m;
}

function dessinerListe() {
  const liste = document.getElementById("liste-fiches");
  if (!liste) return;
  const resultats = etat.aVerifier ? aVerifier(entrees) : filtrer(entrees, etat.filtres);
  const visibles = resultats.slice(0, etat.limite);
  const pastille = document.getElementById("nb-filtres");
  if (pastille) {
    const nb = filtresActifs(etat.filtres);
    pastille.textContent = nb ? String(nb) : "";
    pastille.setAttribute("aria-label", nb ? nb + " filtre(s) actif(s)" : "");
  }

  const total = etat.aVerifier ? resultats.length : entrees.length;
  document.getElementById("compte").textContent = resultats.length === total
    ? total + " fiche" + (total > 1 ? "s" : "")
    : resultats.length + " fiche" + (resultats.length > 1 ? "s" : "") + " sur " + total;

  liste.innerHTML = visibles.map((e) => {
    const boites = resumeBoites(e);
    return `<li><button type="button" class="fiche-ligne${e.cle === etat.selection ? " choisie" : ""}" data-cle="${echapper(e.cle)}"${e.cle === etat.selection ? ' aria-current="true"' : ""}>
      <span class="fiche-textes">
        <span class="fiche-de" lang="de">${echapper(e.allemand)}${marquesStatut(e)}</span>
        <span class="fiche-fr">${echapper(e.francais)}</span>
        ${boites || e.difficile ? `<span class="fiche-boites">${e.difficile ? '<span class="difficile">difficile</span> ' : ""}${echapper(boites)}</span>` : ""}
      </span>
      <span class="fiche-infos">
        <span class="etiquette">${echapper(e.niveau)}</span>
        ${e.pack === "perso" ? '<span class="etiquette etiquette-perso">perso</span>' : ""}
      </span>
    </button></li>`;
  }).join("");
  if (resultats.length === 0) {
    liste.innerHTML = `<li class="carte vide"><p>${etat.aVerifier ? "Aucune fiche à vérifier." : total === 0 ? "Aucune fiche." : "Aucune fiche ne correspond à la recherche ou aux filtres."}</p></li>`;
  }
  const plus = document.getElementById("plus");
  plus.hidden = resultats.length <= visibles.length;
  plus.textContent = "Afficher plus (" + (resultats.length - visibles.length) + " restantes)";
}

function choisir(cle) {
  etat.selection = cle;
  etat.edition = null;
  retirerTouches();
  const conteneur = ecranCourant.querySelector(".biblio");
  if (!conteneur) return;
  conteneur.classList.toggle("vue-detail", Boolean(cle));
  for (const b of conteneur.querySelectorAll(".fiche-ligne")) {
    const choisie = b.dataset.cle === cle;
    b.classList.toggle("choisie", choisie);
    if (choisie) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  }
  entete();
  dessinerDetail();
  if (!grandEcran.matches) {
    window.scrollTo(0, 0);
    if (!cle) {
      const ligne = conteneur.querySelector(".fiche-ligne.choisie, #recherche");
      if (ligne) ligne.focus({ preventScroll: true });
    }
  }
}

/* ---------- Fiche détaillée ---------- */

function detailProgression(entree) {
  const jour = (p) => (p.echeance ? "prochaine révision le " + dateLisible(p.echeance) : "");
  return MODES_DU_TYPE[entree.type].map((mode) => {
    const p = entree.progression[mode];
    let texte;
    if (mode === "trou" && !entree.fiche.cloze) texte = "Pas de phrase à trous (pas de cloze)";
    else if (!p) texte = "Pas encore vue";
    else texte = "Boîte " + p.boite + " · " + jour(p) + " · " + (p.passages || 0) + " passage" + ((p.passages || 0) > 1 ? "s" : "");
    return `<div class="ligne"><span>${LIBELLES_MODE[mode]}</span><span class="discret petit texte-droite">${echapper(texte)}</span></div>`;
  }).join("");
}

function exempleHtml(fiche) {
  if (!fiche.example_de) return "";
  let html = echapper(fiche.example_de);
  if (fiche.cloze && fiche.example_de.includes(fiche.cloze)) {
    const i = fiche.example_de.indexOf(fiche.cloze);
    html = echapper(fiche.example_de.slice(0, i)) + "<strong>" + echapper(fiche.cloze) + "</strong>" + echapper(fiche.example_de.slice(i + fiche.cloze.length));
  }
  return `<p class="exemple" lang="de">${html}</p>` + (fiche.example_fr ? `<p class="traduction-phrase">${echapper(fiche.example_fr)}</p>` : "");
}

function auxiliaire(fiche) {
  const marque = marqueAuxiliaire(fiche.part2);
  if (marque === "*") return "Auxiliaire sein (le participe est suivi de *).";
  if (marque === "(*)") return "Auxiliaire haben ou sein selon le sens" + (fiche.aux_info ? " :\n" + fiche.aux_info.split(/\s*;\s*/).join("\n") : ".");
  return "Auxiliaire haben.";
}

/* Lien vers la famille d'un verbe (racine ou verbe préfixé), s'il en a une. */
function lienFamille(f) {
  const id = familleDuVerbe(lesFamilles, f.id);
  if (!id) return "";
  const g = lesFamilles.find((x) => x.id === id);
  const racine = infinitifAffiche(g.racine.inf);
  return `<a class="bouton bouton-large lien-famille" href="#familles/${encodeURIComponent(id)}">Famille de <span lang="de">${echapper(racine)}</span><small>${g.membres.length} verbe${g.membres.length > 1 ? "s" : ""} préfixé${g.membres.length > 1 ? "s" : ""}</small></a>`;
}

function dessinerDetail() {
  const zone = document.getElementById("detail");
  if (!zone) return;
  const e = entrees.find((x) => x.cle === etat.selection);
  if (!e) {
    zone.innerHTML = grandEcran.matches && entrees.length ? '<div class="carte vide"><p>Touchez une fiche pour la voir ici.</p></div>' : "";
    return;
  }
  const f = e.fiche;
  const etiquettes = [
    `<span class="etiquette" title="Niveau indicatif">${echapper(e.niveau)} · niveau indicatif</span>`,
    `<span class="etiquette">${echapper(CATEGORIES[e.categorie] || e.categorie)}</span>`,
    `<span class="etiquette${e.pack === "perso" ? " etiquette-perso" : ""}">${e.pack === "perso" ? "Mes listes" : "Pack base"}</span>`,
    `<span class="etiquette etiquette-statut-${echapper(e.statut)}">${e.statut === "non_verifie" ? "? " : ""}${echapper(LIBELLES_STATUT[e.statut] || e.statut)}</span>`
  ];
  if (e.difficile) etiquettes.push('<span class="etiquette difficile">difficile</span>');

  let allemand = "";
  if (e.type === "verbe") {
    const variantes = lireVariantes(f.alt).variantes;
    allemand = `
      <div class="groupe formes-fiche">
        ${["pres3", "pret3", "part2"].map((forme) => {
          const autres = variantes.filter((v) => v.forme === forme).map((v) => v.valeur + (v.ancienne ? " (ancienne)" : ""));
          return `<div class="ligne"><span>${echapper(LIBELLES_FORMES[forme])}</span><strong lang="de" class="texte-droite">${echapper(f[forme])}${autres.length ? `<small class="discret"> ou ${echapper(autres.join(", "))}</small>` : ""}</strong></div>`;
        }).join("")}
      </div>
      <p class="petit auxiliaire">${echapper(auxiliaire(f))}</p>
      ${lienFamille(f)}`;
  } else {
    const lignes = [];
    if (f.plural) lignes.push("Pluriel : " + f.plural);
    if (f.alt) lignes.push("Autres graphies acceptées : " + f.alt);
    allemand = lignes.map((l) => `<p class="petit" lang="de">${echapper(l)}</p>`).join("");
  }

  zone.innerHTML = `
    <article class="carte fiche-detail">
      <div class="etiquettes etiquettes-gauche">${etiquettes.join("")}</div>
      <h2 class="fiche-titre" lang="de">${echapper(e.type === "verbe" ? infinitifAffiche(f.inf) : f.de)}</h2>
      ${allemand}
      <h3>Sens</h3>
      <ol class="sens">${sens(f.fr).map((s) => `<li>${echapper(s)}</li>`).join("")}</ol>
      ${f.example_de ? "<h3>Exemple</h3>" + exempleHtml(f) : ""}
      ${f.note ? `<h3>Note</h3><p>${echapper(f.note)}</p>` : ""}
      <h3>Vérification</h3>
      <div id="verification"></div>
      <h3>Progression</h3>
      <div class="groupe">${detailProgression(e)}</div>
      ${e.javaisJuste ? `<p class="petit discret">« J'avais juste » : ${e.javaisJuste} fois. Les sens de cette fiche sont peut-être incomplets.</p>` : ""}
      ${e.remplaceBase ? '<p class="petit discret">Votre fiche remplace celle du pack base, qui reste intacte dans l\'app.</p>' : ""}
      <p class="petit discret">Source : ${echapper(f.source)} · id : <span lang="de">${echapper(e.id)}</span></p>
      ${e.pack === "perso" ? '<button type="button" class="bouton bouton-danger bouton-large" id="supprimer-fiche">Retirer de mes listes</button>' : ""}
    </article>`;
  const supprimer = zone.querySelector("#supprimer-fiche");
  if (supprimer) supprimer.addEventListener("click", () => retirer(e));
  dessinerVerification(zone.querySelector("#verification"), e);
  const versFamille = zone.querySelector(".lien-famille");
  if (versFamille) versFamille.addEventListener("click", () => { ficheAvantFamille = e.cle; });
}

/* ---------- Vérification d'une fiche (F6) ---------- */

const LIBELLES_CHAMPS = {
  de: "Mot allemand (avec l'article pour un nom)", plural: "Pluriel (ex. -e, ¨e, -n, -)", fr: "Sens français (séparés par « ; »)",
  example_de: "Phrase d'exemple", example_fr: "Traduction de la phrase d'exemple", cloze: "Mot à trouver dans la phrase (cloze)", alt: "Autres graphies ou variantes acceptées",
  note: "Note", pres3: "Présent (3e pers.)", pret3: "Prétérit (3e pers.)", part2: "Participe II (* si sein)", aux_info: "haben ou sein selon le sens"
};

function dessinerVerification(zone, e) {
  if (!zone) return;
  if (etat.edition === e.cle) return dessinerCorrection(zone, e);
  const textes = {
    ok: "Fiche vérifiée.",
    non_verifie: "Cette fiche n'a pas encore été vérifiée. Si tout est juste, touche OK ; sinon, Faux.",
    signale: "Fiche signalée comme fausse."
  };
  zone.innerHTML = `
    <p class="petit">${echapper(textes[e.statut] || "")}</p>
    ${e.statut === "signale" && e.remarque ? `<p class="remarque">« ${echapper(e.remarque)} »</p>` : ""}
    <div class="boutons-ligne">
      ${e.statut !== "ok" ? '<button type="button" class="bouton bouton-principal" id="verif-ok">OK</button>' : ""}
      <button type="button" class="bouton" id="verif-faux">${e.statut === "ok" ? "Signaler une erreur" : e.statut === "signale" ? "Corriger" : "Faux"}</button>
    </div>`;
  const ok = zone.querySelector("#verif-ok");
  if (ok) ok.addEventListener("click", async () => {
    try {
      await marquerVerifiee(e.type, e.fiche);
    } catch (err) {
      await informer("Statut non enregistré", String(err && err.message || err));
      return;
    }
    afficherMessage("« " + e.allemand + " » : fiche vérifiée.");
    await rafraichir(e.cle);
  });
  zone.querySelector("#verif-faux").addEventListener("click", () => {
    etat.edition = e.cle;
    dessinerCorrection(zone, e);
  });
}

/* « Faux » : une remarque facultative et les champs de la fiche, modifiables.
   Sans modification, la fiche est signalée ; avec, la correction devient une fiche de mes listes (même id). */
function dessinerCorrection(zone, e) {
  const champs = CHAMPS_CORRIGEABLES[e.type].filter((c) => !(e.type === "mot" && c === "plural" && e.fiche.pos !== "n"));
  const allemand = (c) => !["fr", "note"].includes(c);
  zone.innerHTML = `
    <form class="correction" novalidate>
      <p class="petit">Corrige les champs faux, ou décris simplement l'erreur. Sans correction, la fiche est signalée et apparaît dans « À vérifier ».</p>
      <div class="groupe">
        <div class="correction-champ">
          <label for="remarque">Remarque (facultative)</label>
          <textarea id="remarque" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false">${echapper(e.remarque || "")}</textarea>
        </div>
      </div>
      <h3>Correction (facultative)</h3>
      <div class="groupe">
        ${champs.map((c) => `<div class="correction-champ">
          <label for="champ-${c}">${echapper(LIBELLES_CHAMPS[c] || c)}</label>
          ${c === "example_de" || c === "example_fr" || c === "fr" || c === "note"
            ? `<textarea id="champ-${c}" data-champ="${c}"${allemand(c) ? ' lang="de"' : ""} autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false">${echapper(e.fiche[c] || "")}</textarea>`
            : `<input id="champ-${c}" data-champ="${c}" type="text"${allemand(c) ? ' lang="de"' : ""} autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" value="${echapper(e.fiche[c] || "")}">`}
        </div>`).join("")}
      </div>
      <div class="erreurs-correction" id="erreurs-correction" role="alert"></div>
      <div class="boutons-ligne">
        <button type="submit" class="bouton bouton-principal">Enregistrer</button>
        <button type="button" class="bouton" id="annuler-correction">Annuler</button>
      </div>
    </form>`;
  const form = zone.querySelector("form");
  retirerTouches();
  retirerTouches = brancherTouches([...form.querySelectorAll('[lang="de"]')]);
  const fermer = () => { retirerTouches(); etat.edition = null; dessinerVerification(zone, e); };
  form.querySelector("#annuler-correction").addEventListener("click", fermer);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const modifs = {};
    for (const el of form.querySelectorAll("[data-champ]")) modifs[el.dataset.champ] = el.value;
    const remarque = form.querySelector("#remarque").value;
    const r = corrigerFiche({ type: e.type, fiche: e.fiche, modifs });
    try {
      if (!r.modifiee) {
        await signalerFiche(e.type, e.fiche, remarque);
        retirerTouches();
        etat.edition = null;
        afficherMessage("« " + e.allemand + " » : fiche signalée.");
      } else {
        if (r.erreurs.length) {
          form.querySelector("#erreurs-correction").innerHTML = "<p>Correction impossible :</p><ul>" + r.erreurs.map((x) => `<li>${echapper(x)}</li>`).join("") + "</ul>";
          return;
        }
        await enregistrerCorrection(r.fiche);
        retirerTouches();
        etat.edition = null;
        afficherMessage("« " + e.allemand + " » : correction enregistrée" + (e.pack === "base" ? " dans mes listes." : "."));
      }
    } catch (err) {
      await informer("Enregistrement impossible", String(err && err.message || err));
      return;
    }
    await rafraichir(e.cle);
  });
  const premier = form.querySelector("#remarque");
  if (premier && grandEcran.matches) premier.focus({ preventScroll: true });
}

/* Recharge les fiches et garde la fiche ouverte (en « À vérifier », une fiche vérifiée reste affichée). */
async function rafraichir(cle) {
  await charger();
  etat.selection = cle;
  dessiner();
}

async function retirer(entree) {
  const nom = entree.allemand;
  const ok = await demander({
    titre: "Retirer cette fiche ?",
    paragraphes: [
      "« " + nom + " » sera retirée de vos listes sur cet appareil.",
      entree.remplaceBase ? "La fiche du pack base reprendra sa place." : "Sa progression est gardée : si vous la réimportez, elle reprendra où elle en était."
    ],
    boutons: [
      { libelle: "Retirer", valeur: true, style: "danger" },
      { libelle: "Annuler", valeur: false, style: "principal" }
    ]
  });
  if (!ok) return;
  try {
    await supprimerFichePerso(entree.cle);
  } catch (e) {
    await informer("Suppression impossible", String(e && e.message || e));
    return;
  }
  afficherMessage("« " + nom + " » retirée de vos listes.");
  await charger();
  etat.selection = entree.remplaceBase ? entree.cle : null;
  dessiner();
}

/* ---------- Export de mes listes (M5) ---------- */

async function exporterMesListes() {
  const fichiers = exporterListes(await lireFichesPerso());
  if (fichiers.length === 0) {
    await informer("Rien à exporter", "Vos listes sont vides : importez d'abord un fichier CSV.");
    return;
  }
  const ok = await partagerFichiers(fichiers.map((f) => ({ nom: f.nom, texte: f.texte, type: "text/csv" })), "Mes listes Gru");
  if (ok) afficherMessage(fichiers.map((f) => f.nombre + " " + (f.type === "mot" ? "mot(s)" : "verbe(s)")).join(" et ") + " exporté(s).");
}

/* ---------- Import CSV (M1 à M4) ---------- */

/* Le fichier doit être en UTF-8. Un fichier enregistré dans un autre codage (ancien « CSV » d'Excel)
   est lu en Windows-1252, avec un avertissement sur les accents. */
async function lireTexte(fichier) {
  const octets = new Uint8Array(await fichier.arrayBuffer());
  try {
    return { texte: new TextDecoder("utf-8", { fatal: true }).decode(octets), utf8: true };
  } catch (e) {
    return { texte: new TextDecoder("windows-1252").decode(octets), utf8: false };
  }
}

async function importerCsv(fichier) {
  if (fichier.size > TAILLE_MAX) {
    await informer("Fichier refusé", "Ce fichier est trop gros pour une liste de fiches (plus de 5 Mo). Rien n'a été importé.");
    return;
  }
  let lu;
  try {
    lu = await lireTexte(fichier);
  } catch (e) {
    await informer("Fichier illisible", "Ce fichier n'a pas pu être lu. Rien n'a été importé.");
    return;
  }
  const persoExistants = new Map(fichesPerso.map((f) => [f.cle, f]));
  const verbesConnus = new Set(entrees.filter((e) => e.type === "verbe").map((e) => idVerbe(e.id)));
  const resultat = analyserImport(lu.texte, { persoExistants, idsBase: await idsBase(), verbesConnus });
  if (!resultat.ok) {
    await informer("Fichier refusé", resultat.erreur);
    return;
  }
  etat.rapport = { ...resultat, nomFichier: fichier.name, utf8: lu.utf8, fait: false };
  dessiner();
  window.scrollTo(0, 0);
}

function fermerRapport() {
  etat.rapport = null;
  dessiner();
}

function dessinerRapport() {
  const r = etat.rapport;
  const nature = r.type === "mot" ? "mots" : "verbes";
  const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const resume = [
    [r.ajoutees, pluriel(r.ajoutees, "nouvelle fiche").replace("nouvelle fiches", "nouvelles fiches")],
    [r.misesAJour, pluriel(r.misesAJour, "fiche mise") + " à jour"],
    [r.identiques, pluriel(r.identiques, "fiche") + " déjà à jour"],
    [r.rejets.length, pluriel(r.rejets.length, "ligne rejetée").replace("ligne rejetées", "lignes rejetées")]
  ].filter(([n], i) => n > 0 || i === 0 || i === 3);

  const colonne = document.createElement("div");
  colonne.className = "colonne rapport";
  colonne.innerHTML = `
    <div class="carte">
      <h2>${r.fait ? "Import terminé" : "Vérification du fichier"}</h2>
      <p class="discret petit">« ${echapper(r.nomFichier)} » : liste de ${nature}, ${r.lignesLues} ligne${r.lignesLues > 1 ? "s" : ""} de fiches.</p>
      <ul class="resume-import">${resume.map(([n, t]) => `<li${n > 0 && t.includes("rejet") ? ' class="rejet"' : ""}>${echapper(t)}</li>`).join("")}</ul>
      ${!r.utf8 ? '<p class="avertissement">Ce fichier n\'est pas en UTF-8 : vérifiez les accents et les ß ci-dessous. Dans Excel, choisissez « CSV UTF-8 » à l\'enregistrement.</p>' : ""}
      ${r.colonnesIgnorees.length ? `<p class="petit discret">Colonnes ignorées : ${echapper(r.colonnesIgnorees.join(", "))}.</p>` : ""}
      ${r.fait
        ? `<p>${r.type === "mot" ? "Vos mots apparaissent dans la bibliothèque. Ils serviront aux cartes et aux phrases à trous, qui arrivent à l'étape 4." : "Vos verbes apparaissent dans la bibliothèque et dans l'entraîneur de verbes."}</p>`
        : r.fiches.length
          ? "<p>Les lignes rejetées seront ignorées. La progression des fiches mises à jour est conservée, et aucune fiche n'est supprimée.</p>"
          : "<p>Aucune fiche à importer.</p>"}
      <div class="boutons-fin">
        ${r.fait
          ? '<button type="button" class="bouton bouton-principal" id="voir-fiches">Voir mes fiches</button><button type="button" class="bouton" id="fermer">Fermer</button>'
          : r.fiches.length
            ? `<button type="button" class="bouton bouton-principal" id="confirmer">Importer ${pluriel(r.fiches.length, "fiche")}</button><button type="button" class="bouton" id="fermer">Annuler</button>`
            : '<button type="button" class="bouton bouton-principal" id="fermer">Fermer</button>'}
      </div>
    </div>
    ${r.rejets.length ? `
      <h3>Lignes rejetées (${r.rejets.length})</h3>
      <ul class="carte liste-rapport">${r.rejets.map((x) => `<li><strong>Ligne ${x.numero}</strong>${x.id ? ` <span class="discret" lang="de">(${echapper(x.id)})</span>` : ""} : ${echapper(x.raisons.join(" ; "))}</li>`).join("")}</ul>` : ""}
    ${r.avertissements.length ? `
      <h3>Avertissements (${r.avertissements.length})</h3>
      <p class="petit discret">Ces fiches sont importées quand même.</p>
      <ul class="carte liste-rapport">${r.avertissements.map((x) => `<li><strong>Ligne ${x.numero}</strong> <span class="discret" lang="de">(${echapper(x.id)})</span> : ${echapper(x.message)}</li>`).join("")}</ul>` : ""}`;

  ecranCourant.replaceChildren(colonne);
  colonne.querySelector("#fermer").addEventListener("click", fermerRapport);
  const confirmer = colonne.querySelector("#confirmer");
  if (confirmer) confirmer.addEventListener("click", async () => {
    confirmer.disabled = true;
    try {
      await enregistrerFichesPerso(r.fiches);
    } catch (e) {
      confirmer.disabled = false;
      await informer("Import impossible", "L'enregistrement a échoué. Rien n'a été importé.", String(e && e.message || e));
      return;
    }
    await charger();
    r.fait = true;
    afficherMessage(pluriel(r.fiches.length, "fiche") + " importée" + (r.fiches.length > 1 ? "s" : "") + ".");
    dessinerRapport();
    window.scrollTo(0, 0);
  });
  const voir = colonne.querySelector("#voir-fiches");
  if (voir) voir.addEventListener("click", () => {
    etat.filtres = { ...FILTRES_VIDES, pack: "perso" };
    etat.filtresOuverts = false;
    etat.limite = PAS;
    fermerRapport();
  });
}
