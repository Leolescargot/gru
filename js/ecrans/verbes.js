/* F3. Entraîneur de verbes : session de révision (verbes échus, puis nouveaux), saisie au clavier ou QCM.
   Ensuite, la révision libre repropose à volonté les verbes déjà vus, sans changer leurs boîtes. */
import { definirEntete } from "../ui/entete.js";
import { brancherTouches } from "../ui/touches.js";
import { afficherMessage } from "../ui/message.js";
import { debutSession, finSession } from "../mise-a-jour.js";
import { lireReglages } from "../stockage/reglages.js";
import { chargerVerbes } from "../stockage/fiches.js";
import {
  lireProgressions, lireReponsesDuJour, enregistrerReponse, enregistrerSession, nouvelleSession, compterJavaisJuste, cleProgression
} from "../stockage/progression.js";
import { jourLocal } from "../logique/dates.js";
import { noter, delaisParNote } from "../logique/leitner.js";
import { contenuSession, remettreDansLaFile, fichesLibres } from "../logique/sessions.js";
import { corrigerVerbe, propositionsForme, LIBELLES_FORMES } from "../logique/entraineur.js";
import { FORMES, infinitifAffiche, marqueAuxiliaire } from "../logique/verbes.js";
import { lireEtats } from "../stockage/verification.js";
import { statutEffectif } from "../logique/verification.js";

const MODE = "verbe";
export const cleVerbe = (v) => cleProgression(MODE, "verbe", v.id);

/* Nombre de verbes à réviser et de nouveaux verbes proposés aujourd'hui (accueil, Jouer). */
export async function compterVerbesDuJour() {
  const jour = jourLocal();
  const [verbes, progressions, reponsesDuJour] = await Promise.all([chargerVerbes(), lireProgressions(MODE), lireReponsesDuJour(MODE, jour)]);
  return contenuSession({ fiches: verbes, cleDe: cleVerbe, progressions, reponsesDuJour, jour, reglages: lireReglages() });
}

const echapper = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const jours = (n) => (n === 1 ? "demain" : "dans " + n + " j");

export async function afficherVerbes(ecran) {
  const reglages = lireReglages();
  const qcm = reglages.modeReponse.verbe === "qcm";
  const options = { tolerance: reglages.toleranceUmlaut };
  const jour = jourLocal();

  let verbes, progressions, contenu, etats;
  try {
    verbes = await chargerVerbes();
    progressions = await lireProgressions(MODE);
    etats = await lireEtats();
    contenu = contenuSession({ fiches: verbes, cleDe: cleVerbe, progressions, reponsesDuJour: await lireReponsesDuJour(MODE, jour), jour, reglages });
  } catch (e) {
    definirEntete({ titre: "Verbes", gauche: retourJouer() });
    ecran.replaceChildren(carteVide("Impossible de charger les verbes.", String(e.message || e)));
    return;
  }

  let terminerCourant = () => {};
  const libres = () => fichesLibres({ fiches: verbes, cleDe: cleVerbe, progressions });

  /* Session normale (file : échus d'abord, puis nouveaux), ou tour de révision libre (20 verbes déjà vus). */
  function lancer(libre) {
    const file = libre
      ? libres().fiches.map((v) => ({ verbe: v, nouvelle: false }))
      : contenu.echues.map((v) => ({ verbe: v, nouvelle: false })).concat(contenu.nouvelles.map((v) => ({ verbe: v, nouvelle: true })));
    if (file.length === 0) {
      definirEntete({ titre: "Verbes", gauche: retourJouer() });
      ecran.replaceChildren(rienAProposer(contenu, libres().total, () => lancer(true)));
      return;
    }
    terminerCourant = session(file, libre);
  }

  function session(depart, libre) {
    let file = depart;
    const titre = libre ? "Révision libre" : "Verbes";
    const debut = Date.now();
    const idSession = nouvelleSession();
    const bilan = { reponses: 0, justes: 0, verbes: new Set(), erreurs: [] };
    let termine = false;
    let retirerTouches = () => {};
    debutSession();

    const terminer = async () => {
      if (termine) return;
      termine = true;
      retirerTouches();
      finSession();
      if (bilan.reponses > 0) await sauverSession();
    };

    async function sauverSession() {
      try { await enregistrerSession({ id: idSession, mode: MODE, jour, debut, reponses: bilan.reponses, justes: bilan.justes, libre }); } catch (e) { /* non bloquant */ }
    }

    const entete = () => definirEntete({
      titre,
      gauche: { icone: "retour", libelle: "Quitter la session", texte: "Jouer", action: () => { location.hash = "#jouer"; } },
      droite: bilan.reponses > 0 ? { libelle: "Terminer la session", texte: "Terminer", action: () => afficherFin() } : null
    });

    function afficherFin() {
      terminer();
      definirEntete({ titre, gauche: retourJouer() });
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      const restants = file.length;
      colonne.innerHTML = `
        <div class="carte fin">
          <h2>Session terminée</h2>
          <p><strong>${bilan.verbes.size}</strong> verbe${bilan.verbes.size > 1 ? "s" : ""} révisé${bilan.verbes.size > 1 ? "s" : ""}, <strong>${bilan.justes}</strong> réponse${bilan.justes > 1 ? "s" : ""} juste${bilan.justes > 1 ? "s" : ""} sur ${bilan.reponses}.</p>
          ${!libre && restants > 0 ? `<p class="discret">${restants} verbe${restants > 1 ? "s" : ""} restai${restants > 1 ? "ent" : "t"} dans la session : ils reviendront à la prochaine.</p>` : ""}
          ${bilan.erreurs.length ? `<h3>À revoir</h3><ul class="liste-erreurs">${[...new Set(bilan.erreurs)].map((t) => `<li lang="de">${echapper(t)}</li>`).join("")}</ul>` : ""}
        </div>
        ${boutonLibre(libres().total, libre)}
        <div class="boutons-fin">
          <a class="bouton bouton-principal" href="#accueil">Accueil</a>
          <a class="bouton" href="#jouer">Jouer</a>
        </div>`;
      const b = colonne.querySelector("#revision-libre");
      if (b) b.addEventListener("click", () => lancer(true));
      ecran.replaceChildren(colonne);
      ecran.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }

    function suivant() {
      if (file.length === 0) { afficherFin(); return; }
      const [element, ...reste] = file;
      file = reste;
      afficherQuestion(element);
    }

    function afficherQuestion(element) {
      const { verbe } = element;
      entete();
      retirerTouches();
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      const restant = file.length;
      colonne.innerHTML = `
        <p class="progression-session discret petit" aria-live="polite">${restant === 0 ? "Dernier verbe" : restant + " autre" + (restant > 1 ? "s" : "") + " ensuite"}</p>
        <div class="carte question">
          <div class="etiquettes">
            <span class="etiquette">${echapper(verbe.level)}</span>
            ${element.nouvelle ? '<span class="etiquette etiquette-nouveau">nouveau</span>' : ""}
            ${libre ? '<span class="etiquette">libre</span>' : ""}
            ${verbe.separable === "oui" ? '<span class="etiquette">séparable</span>' : ""}
            ${marqueStatut(statutEffectif(verbe, etats.get("verbe:" + verbe.id)))}
          </div>
          <p class="infinitif" lang="de">${echapper(infinitifAffiche(verbe.inf))}</p>
          <p class="traduction">${echapper(verbe.fr)}</p>
        </div>
        <form class="formes" novalidate>
          ${FORMES.map((f) => champForme(verbe, f)).join("")}
          <p class="aide discret petit">Participe II : ajoute <strong>*</strong> si l'auxiliaire est <em lang="de">sein</em>.</p>
          <button type="submit" class="bouton bouton-principal bouton-large" id="verifier"${qcm ? " disabled" : ""}>Vérifier</button>
        </form>
        <div class="resultat" id="resultat"></div>`;
      ecran.replaceChildren(colonne);
      window.scrollTo(0, 0);

      const form = colonne.querySelector("form");
      const champs = qcm ? [] : FORMES.map((f) => form.querySelector("#f-" + f));
      if (!qcm) {
        retirerTouches = brancherTouches(champs);
        champs.forEach((c, i) => c.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && i < champs.length - 1) { e.preventDefault(); champs[i + 1].focus(); }
        }));
        champs[0].focus({ preventScroll: true });
      } else {
        form.addEventListener("change", () => {
          form.querySelector("#verifier").disabled = !FORMES.every((f) => form.querySelector(`input[name="q-${f}"]:checked`));
        });
      }
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const reponses = {};
        for (const f of FORMES) {
          reponses[f] = qcm ? (form.querySelector(`input[name="q-${f}"]:checked`) || {}).value || "" : form.querySelector("#f-" + f).value;
        }
        corriger(element, reponses, form, colonne);
      });
    }

    function champForme(verbe, f) {
      const titre = LIBELLES_FORMES[f];
      if (!qcm) {
        return `<div class="forme" data-forme="${f}">
          <label for="f-${f}">${titre}</label>
          <input id="f-${f}" type="text" lang="de" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="${f === "part2" ? "done" : "next"}">
          <div class="verdict" aria-live="polite"></div>
        </div>`;
      }
      const props = propositionsForme(verbe, f, verbes);
      return `<fieldset class="forme forme-qcm" data-forme="${f}">
        <legend>${titre}</legend>
        <div class="propositions">
          ${props.map((p, i) => `<input type="radio" name="q-${f}" id="q-${f}-${i}" value="${echapper(p)}"><label for="q-${f}-${i}" lang="de">${echapper(p)}</label>`).join("")}
        </div>
        <div class="verdict" aria-live="polite"></div>
      </fieldset>`;
    }

    function corriger(element, reponses, form, colonne) {
      const { verbe } = element;
      retirerTouches();
      const correction = corrigerVerbe(verbe, reponses, options);
      form.querySelector("#verifier").remove();
      form.querySelector(".aide").remove();
      for (const el of form.querySelectorAll("input")) {
        if (el.type === "text") el.readOnly = true; else el.disabled = true;
      }

      const majVerdict = (f) => {
        const c = correction.formes[f];
        const bloc = form.querySelector(`[data-forme="${f}"]`);
        bloc.classList.toggle("juste", c.juste);
        bloc.classList.toggle("fausse", !c.juste);
        const v = bloc.querySelector(".verdict");
        if (c.juste) {
          v.innerHTML = `<span class="signe" aria-hidden="true">✓</span> <span>Juste${c.ancienne ? " (ancienne graphie)" : ""}</span>
            ${reponses[f].trim() !== c.attendue ? ` · <strong lang="de">${echapper(c.attendue)}</strong>` : ""}`;
        } else {
          v.innerHTML = `<span class="signe" aria-hidden="true">✗</span> <strong lang="de">${echapper(c.attendue)}</strong>
            ${c.etoileFausse ? `<span class="discret"> (${verbe.part2.endsWith("*") ? "l'auxiliaire est sein : ajoute *" : "l'auxiliaire est haben : pas d'étoile"})</span>` : ""}
            ${!qcm && reponses[f].trim() && !c.etoileFausse ? '<button type="button" class="bouton bouton-petit javais-juste">J\'avais juste</button>' : ""}`;
          const b = v.querySelector(".javais-juste");
          if (b) b.addEventListener("click", async () => {
            correction.formes[f] = { ...c, juste: true, ancienne: false };
            correction.toutesJustes = FORMES.every((x) => correction.formes[x].juste);
            majVerdict(f);
            afficherNotation();
            try { await compterJavaisJuste("verbe", verbe.id); } catch (e) { /* non bloquant */ }
          });
        }
        if (qcm) {
          for (const label of bloc.querySelectorAll("label")) {
            const input = bloc.querySelector("#" + label.htmlFor);
            label.classList.toggle("bonne", input.value === c.attendue);
            label.classList.toggle("choisie-fausse", input.checked && !c.juste);
          }
        }
      };
      FORMES.forEach(majVerdict);

      const resultat = colonne.querySelector("#resultat");
      const explications = [];
      if (marqueAuxiliaire(verbe.part2) === "(*)") {
        explications.push(`<p><strong>haben ou sein selon le sens.</strong> ${echapper(verbe.aux_info || "")}</p>`);
      }
      if (verbe.note) explications.push(`<p>${echapper(verbe.note)}</p>`);
      if (verbe.example_de) explications.push(`<p class="exemple" lang="de">${echapper(verbe.example_de)}</p>`);

      function afficherNotation() {
        const p = progressions.get(cleVerbe(verbe)) || null;
        const delais = delaisParNote(p, reglages.intervalles);
        resultat.innerHTML = `
          ${explications.length ? `<div class="carte explications">${explications.join("")}</div>` : ""}
          ${libre
            ? (correction.toutesJustes
              ? `<p class="consigne">Les trois formes sont justes. Révision libre : la boîte ne change pas.</p>
                 <button type="button" class="bouton bouton-principal bouton-large" data-note="bien">Suivant</button>`
              : `<p class="consigne">Au moins une forme est fausse : le verbe revient plus loin dans ce tour. Révision libre : la boîte ne change pas.</p>
                 <button type="button" class="bouton bouton-principal bouton-large" data-note="encore">Continuer</button>`)
            : correction.toutesJustes
            ? `<p class="consigne">Les trois formes sont justes. Comment était-ce ?</p>
               <div class="notation">
                 <button type="button" class="bouton" data-note="dur">Dur<small>${jours(delais.dur)}</small></button>
                 <button type="button" class="bouton" data-note="bien">Bien<small>${jours(delais.bien)}</small></button>
                 <button type="button" class="bouton" data-note="facile">Facile<small>${jours(delais.facile)}</small></button>
               </div>`
            : `<p class="consigne">Au moins une forme est fausse : le verbe repart en boîte 1 et revient plus tard dans la session.</p>
               <button type="button" class="bouton bouton-principal bouton-large" data-note="encore">Continuer</button>`}`;
        for (const b of resultat.querySelectorAll("[data-note]")) b.addEventListener("click", () => valider(element, b.dataset.note, correction), { once: true });
        // Bouton proposé par défaut : « Bien » si tout est juste, sinon « Continuer ».
        const defaut = resultat.querySelector('[data-note="bien"]') || resultat.querySelector('[data-note="encore"]');
        if (defaut) {
          defaut.focus({ preventScroll: true });
          defaut.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }
      afficherNotation();
    }

    async function valider(element, note, correction) {
      const { verbe } = element;
      const cle = cleVerbe(verbe);
      if (!libre) {
        const progression = noter(progressions.get(cle) || null, note, { cle, jour, intervalles: reglages.intervalles });
        try {
          await enregistrerReponse({ mode: MODE, progression, resultat: note, nouvelle: element.nouvelle, jour });
        } catch (e) {
          afficherMessage("Réponse non enregistrée : stockage indisponible.");
        }
        progressions.set(cle, progression);
      }
      bilan.reponses++;
      bilan.verbes.add(cle);
      if (correction.toutesJustes) bilan.justes++;
      else bilan.erreurs.push(infinitifAffiche(verbe.inf) + " : " + FORMES.map((f) => verbe[f]).join(", "));
      if (note === "encore") file = remettreDansLaFile(file, { verbe, nouvelle: false });
      sauverSession();
      suivant();
    }

    suivant();
    return terminer;
  }

  lancer(false);
  return () => terminerCourant(); // appelé si le joueur quitte l'écran en cours de session
}

/* Bouton de révision libre (fin de session, rien à réviser). */
function boutonLibre(total, dejaLibre) {
  if (total === 0) return "";
  return `<button type="button" class="bouton bouton-large${dejaLibre ? "" : " bouton-principal"}" id="revision-libre">${dejaLibre ? "Encore un tour" : "Révision libre"}<small>${total} verbe${total > 1 ? "s" : ""} déjà vu${total > 1 ? "s" : ""}, sans changer les boîtes</small></button>`;
}

/* « ? » : fiche non vérifiée ; « ! » : fiche signalée. OK et Faux se trouvent sur la fiche, dans la bibliothèque. */
function marqueStatut(statut) {
  if (statut === "non_verifie") return '<span class="marque-verif" title="Fiche non vérifiée : à vérifier depuis la Bibliothèque" aria-label="non vérifiée">?</span>';
  if (statut === "signale") return '<span class="marque-signale" title="Fiche signalée" aria-label="signalée">!</span>';
  return "";
}

function retourJouer() {
  return { icone: "retour", libelle: "Retour à Jouer", texte: "Jouer", action: () => { location.hash = "#jouer"; } };
}

function carteVide(titre, texte) {
  const colonne = document.createElement("div");
  colonne.className = "colonne";
  colonne.innerHTML = '<div class="carte vide"><p><strong></strong></p><p></p></div><div class="boutons-fin"><a class="bouton bouton-principal" href="#accueil">Accueil</a></div>';
  colonne.querySelector("strong").textContent = titre;
  colonne.querySelectorAll("p")[1].textContent = texte;
  return colonne;
}

function rienAProposer(contenu, total, lancerLibre) {
  const { quotaNouvellesAtteint, restantes } = contenu;
  let texte;
  if (quotaNouvellesAtteint) {
    texte = "Tu as vu tes nouveaux verbes du jour, et aucun n'est à réviser. Les suivants arrivent demain.";
  } else if (restantes.nouvelles === 0 && restantes.echues === 0) {
    texte = "Aucun verbe n'est à réviser pour l'instant. Les prochains reviendront à leur date.";
  } else {
    texte = "Aucun verbe à proposer pour l'instant. Reviens demain.";
  }
  const colonne = carteVide("Rien à réviser pour l'instant", texte);
  if (total > 0) {
    colonne.querySelector(".boutons-fin").insertAdjacentHTML("beforebegin", boutonLibre(total, false));
    colonne.querySelector("#revision-libre").addEventListener("click", lancerLibre);
    colonne.querySelector(".boutons-fin .bouton-principal").classList.remove("bouton-principal");
  }
  return colonne;
}
