/* F5. Familles de verbes : liste des racines, détail d'une famille (préfixe, séparable ou inséparable),
   et exercice libre : à partir du participe II de la racine, donner celui d'un verbe préfixé.
   L'exercice ne touche à aucune boîte ; la session terminée compte pour la série de jours (F7).
   Adresses : #familles (liste), #familles/<racine> (détail), #familles/<racine>/exercice, #familles//exercice (toutes).
   iPhone : la liste, puis la famille en plein écran. iPad (768 px et plus) : liste à gauche, famille à droite. */
import { definirEntete } from "../ui/entete.js";
import { brancherTouches } from "../ui/touches.js";
import { echapper, retourJouer, carteVide } from "./session-commune.js";
import { debutSession, finSession } from "../mise-a-jour.js";
import { lireReglages } from "../stockage/reglages.js";
import { chargerVerbes } from "../stockage/fiches.js";
import { enregistrerSession, nouvelleSession } from "../stockage/progression.js";
import { jourLocal } from "../logique/dates.js";
import { infinitifAffiche, sens } from "../logique/verbes.js";
import {
  familles, participeAvecAuxiliaire, mentionSeparable, corrigerParticipe, serieExercice, explication
} from "../logique/familles.js";

export const MODE_FAMILLE = "famille";
const grandEcran = window.matchMedia("(min-width: 768px)");
const lien = (id, exercice = false) => "#familles/" + encodeURIComponent(id || "") + (exercice ? "/exercice" : "");

/* Infinitif avec le préfixe mis en valeur : <strong>ab</strong>fahren. */
function infinitifPrefixe(verbe) {
  const inf = infinitifAffiche(verbe.inf);
  if (verbe.prefix && inf.toLowerCase().startsWith(verbe.prefix.toLowerCase())) {
    return `<strong>${echapper(inf.slice(0, verbe.prefix.length))}</strong>${echapper(inf.slice(verbe.prefix.length))}`;
  }
  return echapper(inf);
}

const premierSens = (verbe) => sens(verbe.fr)[0] || "";
const pluriel = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);

/* Nombre de familles (carte de Jouer). */
export async function compterFamilles() {
  return familles(await chargerVerbes()).length;
}

let precedent = "";
/* Appelée par le routeur : l'écran d'où l'on vient (pour le bouton retour d'une famille ouverte depuis la Bibliothèque). */
export function noterEcranPrecedent(nom) { precedent = nom; }

export async function afficherFamilles(ecran, parametre = "") {
  const [idBrut = "", action = ""] = parametre.split("/");
  const id = decodeURIComponent(idBrut);
  let liste;
  try {
    liste = familles(await chargerVerbes());
  } catch (e) {
    definirEntete({ titre: "Familles", gauche: retourJouer() });
    ecran.replaceChildren(carteVide("Impossible de charger les verbes.", String(e.message || e)));
    return;
  }
  if (action === "exercice") return exercice(ecran, liste, id || null);
  afficherListe(ecran, liste, liste.some((g) => g.id === id) ? id : "");
}

/* ---------- Liste et détail ---------- */

function afficherListe(ecran, liste, choisie) {
  const depuisBiblio = precedent === "bibliotheque";
  if (choisie && !grandEcran.matches) {
    definirEntete({
      titre: "Famille de " + infinitifAffiche(liste.find((g) => g.id === choisie).racine.inf),
      gauche: depuisBiblio
        ? { icone: "retour", libelle: "Retour à la Bibliothèque", texte: "Bibliothèque", action: () => { location.hash = "#bibliotheque/fiche"; } }
        : { icone: "retour", libelle: "Retour aux familles", texte: "Familles", action: () => { location.hash = "#familles"; } }
    });
  } else {
    definirEntete({ titre: "Familles de verbes", gauche: retourJouer() });
  }

  const conteneur = document.createElement("div");
  conteneur.className = "familles deux-colonnes" + (choisie ? " vue-detail" : "");
  const total = liste.reduce((n, g) => n + g.membres.length, 0);
  conteneur.innerHTML = `
    <div class="familles-liste">
      <div class="carte intro-familles">
        <p>${pluriel(liste.length, "famille", "familles")}, ${pluriel(total, "verbe préfixé", "verbes préfixés")}.</p>
        <p class="discret petit">L'exercice : à partir du participe II de la racine, trouver celui du verbe préfixé. Entraînement libre, sans boîtes.</p>
        <a class="bouton bouton-principal bouton-large" href="${lien("", true)}">S'entraîner sur toutes les familles<small>10 verbes au hasard</small></a>
      </div>
      <ul class="liste-fiches">
        ${liste.map((g) => `<li><a class="fiche-ligne${g.id === choisie ? " choisie" : ""}" href="${lien(g.id)}"${g.id === choisie ? ' aria-current="true"' : ""}>
          <span class="fiche-textes">
            <span class="fiche-de" lang="de">${echapper(infinitifAffiche(g.racine.inf))}</span>
            <span class="fiche-fr" lang="de">${echapper(g.membres.map((m) => infinitifAffiche(m.inf)).join(", "))}</span>
          </span>
          <span class="fiche-infos"><span class="etiquette">${g.membres.length}</span></span>
        </a></li>`).join("")}
      </ul>
    </div>
    <div class="familles-detail" id="detail-famille"></div>`;

  const zone = conteneur.querySelector("#detail-famille");
  const g = liste.find((x) => x.id === choisie);
  if (g) zone.innerHTML = detailHtml(g);
  else if (grandEcran.matches) zone.innerHTML = '<div class="carte vide"><p>Touchez une famille pour la voir ici.</p></div>';

  ecran.replaceChildren(conteneur);
  if (g && !grandEcran.matches) window.scrollTo(0, 0);
}

function detailHtml(g) {
  const r = g.racine;
  return `
    <article class="carte famille-detail">
      <h2 class="fiche-titre" lang="de">${echapper(infinitifAffiche(r.inf))}</h2>
      <p class="racine-participe"><span lang="de">${echapper(participeAvecAuxiliaire(r.part2))}</span> · ${echapper(premierSens(r))}</p>
      <h3>${pluriel(g.membres.length, "verbe préfixé", "verbes préfixés")}</h3>
      <ul class="membres-famille">
        ${g.membres.map((m) => `<li>
          <span class="membre-haut">
            <span class="membre-inf" lang="de">${infinitifPrefixe(m)}</span>
            <span class="etiquette ${m.separable === "oui" ? "etiquette-separable" : "etiquette-inseparable"}">${mentionSeparable(m)}</span>
          </span>
          <span class="membre-participe" lang="de">${echapper(participeAvecAuxiliaire(m.part2))}</span>
          <span class="membre-sens">${echapper(sens(m.fr).join(" ; "))}</span>
        </li>`).join("")}
      </ul>
    </article>
    <a class="bouton bouton-principal bouton-large" href="${lien(g.id, true)}">S'entraîner sur cette famille<small>${pluriel(g.membres.length, "verbe", "verbes")}, sans changer les boîtes</small></a>`;
}

/* ---------- Exercice libre ---------- */

function exercice(ecran, liste, famille) {
  const options = { tolerance: lireReglages().toleranceUmlaut };
  const g = famille ? liste.find((x) => x.id === famille) : null;
  if (famille && !g) { location.hash = "#familles"; return; }
  const titre = g ? "Famille de " + infinitifAffiche(g.racine.inf) : "Familles";
  const retour = g ? lien(g.id) : "#familles";

  let serie = serieExercice(liste, { famille });
  let position = 0;
  let justes = 0;
  let erreurs = [];
  let idSession, debut, termine;
  let retirerTouches = () => {};

  function commencer() {
    idSession = nouvelleSession();
    debut = Date.now();
    termine = false;
    position = 0;
    justes = 0;
    erreurs = [];
    debutSession();
    afficherQuestion();
  }

  // Quitter en cours de route : rien n'est enregistré (une session ne compte que si elle est terminée).
  const quitter = () => {
    retirerTouches();
    if (!termine) { termine = true; finSession(); }
  };

  function afficherQuestion() {
    definirEntete({
      titre,
      gauche: { icone: "retour", libelle: "Quitter l'exercice", texte: g ? "Famille" : "Familles", action: () => { location.hash = retour; } }
    });
    retirerTouches();
    const { racine, verbe } = serie[position];
    const colonne = document.createElement("div");
    colonne.className = "colonne";
    colonne.innerHTML = `
      <p class="progression-session discret petit" aria-live="polite">Verbe ${position + 1} sur ${serie.length}</p>
      <div class="carte question question-famille">
        <div class="etiquettes"><span class="etiquette">libre</span></div>
        <p class="modele-famille" lang="de"><span>${echapper(infinitifAffiche(racine.inf))}</span> → <strong>${echapper(participeAvecAuxiliaire(racine.part2))}</strong></p>
        <p class="cible-famille" lang="de">${infinitifPrefixe(verbe)} → ?</p>
        <p class="discret">${echapper(sens(verbe.fr).join(" ; "))}</p>
      </div>
      <form class="reponse-famille" novalidate>
        <div class="forme">
          <label for="saisie-famille">Participe II, avec haben ou sein</label>
          <input id="saisie-famille" type="text" lang="de" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done">
          <p class="aide discret petit">Par exemple « ist gekommen » ou « hat genommen ».</p>
        </div>
        <button type="submit" class="bouton bouton-principal bouton-large" id="verifier">Vérifier</button>
      </form>
      <div class="resultat" id="resultat"></div>`;
    ecran.replaceChildren(colonne);
    window.scrollTo(0, 0);

    const form = colonne.querySelector("form");
    const champ = form.querySelector("#saisie-famille");
    retirerTouches = brancherTouches([champ]);
    champ.focus({ preventScroll: true });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!champ.value.trim()) { champ.focus(); return; }
      corriger(verbe, champ.value, colonne);
    });
  }

  function corriger(verbe, reponse, colonne) {
    retirerTouches();
    const c = corrigerParticipe(verbe, reponse, options);
    const champ = colonne.querySelector("#saisie-famille");
    champ.readOnly = true;
    champ.closest(".forme").classList.add(c.juste ? "juste" : "fausse");
    colonne.querySelector("#verifier").remove();
    const propre = reponse.trim().replace(/\s+/g, " ");
    if (c.juste) justes++;
    else erreurs.push({ verbe, donnee: propre, attendue: c.attendue });

    const derniere = position === serie.length - 1;
    const auxiliaire = c.etoileFausse
      ? `<p>${verbe.part2.trim().endsWith("*") ? "L'auxiliaire est <strong lang=\"de\">sein</strong> (ist)." : "L'auxiliaire est <strong lang=\"de\">haben</strong> (hat)."}</p>`
      : "";
    colonne.querySelector("#resultat").innerHTML = `
      <p class="verdict-trou ${c.juste ? "juste" : "fausse"}">
        <span class="signe" aria-hidden="true">${c.juste ? "✓" : "✗"}</span>
        ${c.juste ? "Juste" : `<span lang="de" class="barre">${echapper(propre)}</span> →`}
        ${c.juste && c.ancienne ? " (ancienne graphie)" : ""}
        ${c.juste && propre === c.attendue ? "" : `<strong lang="de">${echapper(c.attendue)}</strong>`}
      </p>
      <div class="carte explication-famille">
        ${auxiliaire}
        <p>${echapper(explication(verbe))}</p>
        ${verbe.aux_info && verbe.part2.trim().endsWith("(*)") ? `<p class="discret petit">${echapper(verbe.aux_info)}</p>` : ""}
      </div>
      <button type="button" class="bouton bouton-principal bouton-large" id="suivant">${derniere ? "Voir le résultat" : "Verbe suivant"}</button>`;
    const suivant = colonne.querySelector("#suivant");
    suivant.addEventListener("click", () => {
      position++;
      if (position < serie.length) afficherQuestion();
      else afficherFin();
    });
    suivant.focus({ preventScroll: true });
  }

  async function afficherFin() {
    termine = true;
    retirerTouches();
    finSession();
    enregistrerSession({ id: idSession, mode: MODE_FAMILLE, jour: jourLocal(), debut, reponses: serie.length, justes, complete: true }).catch(() => {});
    definirEntete({ titre, gauche: { icone: "retour", libelle: "Retour", texte: g ? "Famille" : "Familles", action: () => { location.hash = retour; } } });
    const colonne = document.createElement("div");
    colonne.className = "colonne";
    colonne.innerHTML = `
      <div class="carte fin">
        <h2>Exercice terminé</h2>
        <p class="score-final"><strong>${justes}</strong> sur ${serie.length}</p>
        <p class="discret">Entraînement libre : les boîtes ne changent pas.</p>
        ${erreurs.length ? `<h3>À revoir</h3>
          <ul class="liste-erreurs">${erreurs.map((e) => `<li>
            <span lang="de">${echapper(infinitifAffiche(e.verbe.inf))}</span> (${mentionSeparable(e.verbe)})<br>
            <span class="discret">ta réponse :</span> <span class="barre" lang="de">${echapper(e.donnee)}</span>
            · <span class="discret">bonne réponse :</span> <strong lang="de">${echapper(e.attendue)}</strong>
          </li>`).join("")}</ul>` : "<p>Aucune erreur, bravo !</p>"}
      </div>
      <div class="boutons-fin">
        <button type="button" class="bouton bouton-principal" id="recommencer">Recommencer</button>
        <a class="bouton" href="${retour}">${g ? "La famille" : "Les familles"}</a>
      </div>`;
    colonne.querySelector("#recommencer").addEventListener("click", () => {
      serie = serieExercice(liste, { famille });
      commencer();
    });
    ecran.replaceChildren(colonne);
    window.scrollTo(0, 0);
  }

  commencer();
  return quitter;
}
