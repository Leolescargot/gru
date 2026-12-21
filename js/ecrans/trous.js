/* F4. Phrases à trous : la phrase d'exemple avec un trou à la place du cloze ; saisie au clavier ou 4 propositions.
   Réponse fausse = « Encore » ; réponse juste = Dur, Bien ou Facile. Progression propre au mode « trou ».
   Ensuite, la révision libre repropose à volonté les phrases déjà vues, sans changer leurs boîtes. */
import { definirEntete } from "../ui/entete.js";
import { brancherTouches } from "../ui/touches.js";
import { afficherMessage } from "../ui/message.js";
import { echapper, jours, retourJouer, carteVide, boutonLibre, rienAProposer, marqueStatut, brancherVerification } from "./session-commune.js";
import { debutSession, finSession } from "../mise-a-jour.js";
import { lireReglages } from "../stockage/reglages.js";
import { chargerMots, chargerVerbes, lireFichesPerso } from "../stockage/fiches.js";
import {
  lireProgressions, lireReponsesDuJour, enregistrerReponse, enregistrerSession, nouvelleSession, compterJavaisJuste
} from "../stockage/progression.js";
import { lireEtats } from "../stockage/verification.js";
import { jourLocal } from "../logique/dates.js";
import { noter, delaisParNote } from "../logique/leitner.js";
import { contenuSession, remettreDansLaFile, fichesLibres } from "../logique/sessions.js";
import { MODE_TROU, fichesTrous, decouperPhrase, corrigerTrou, propositionsTrou } from "../logique/trous.js";
import { allemandComplet } from "../logique/cartes.js";
import { statutEffectif } from "../logique/verification.js";
import { CATEGORIES } from "../logique/bibliotheque.js";

async function chargerTrous() {
  const perso = await lireFichesPerso();
  const [mots, verbes] = await Promise.all([chargerMots(perso), chargerVerbes(perso)]);
  return fichesTrous(mots, verbes);
}

/* Nombre de phrases à réviser et de nouvelles phrases proposées aujourd'hui (accueil, Jouer). */
export async function compterTrousDuJour() {
  const jour = jourLocal();
  const [trous, progressions, reponsesDuJour] = await Promise.all([chargerTrous(), lireProgressions(MODE_TROU), lireReponsesDuJour(MODE_TROU, jour)]);
  return contenuSession({ fiches: trous, cleDe: (t) => t.cle, progressions, reponsesDuJour, jour, reglages: lireReglages() });
}

export async function afficherTrous(ecran) {
  const reglages = lireReglages();
  const qcm = reglages.modeReponse.trou === "qcm";
  const options = { tolerance: reglages.toleranceUmlaut };
  const jour = jourLocal();

  let trous, progressions, etats, contenu;
  try {
    trous = await chargerTrous();
    [progressions, etats] = await Promise.all([lireProgressions(MODE_TROU), lireEtats()]);
    contenu = contenuSession({ fiches: trous, cleDe: (t) => t.cle, progressions, reponsesDuJour: await lireReponsesDuJour(MODE_TROU, jour), jour, reglages });
  } catch (e) {
    definirEntete({ titre: "Phrases à trous", gauche: retourJouer() });
    ecran.replaceChildren(carteVide("Impossible de charger les phrases.", String(e.message || e)));
    return;
  }

  let terminerCourant = () => {};
  const libres = () => fichesLibres({ fiches: trous, cleDe: (t) => t.cle, progressions });

  /* Session normale (échues puis nouvelles), ou tour de révision libre (20 phrases déjà vues). */
  function lancer(libre) {
    const file = libre
      ? libres().fiches.map((t) => ({ trou: t, nouvelle: false }))
      : contenu.echues.map((t) => ({ trou: t, nouvelle: false })).concat(contenu.nouvelles.map((t) => ({ trou: t, nouvelle: true })));
    if (file.length === 0) {
      definirEntete({ titre: "Phrases à trous", gauche: retourJouer() });
      ecran.replaceChildren(rienAProposer(contenu, libres().total, () => lancer(true), TEXTES));
      return;
    }
    terminerCourant = session(file, libre);
  }

  function session(depart, libre) {
    let file = depart;
    const titre = libre ? "Révision libre" : "Phrases à trous";
    const debut = Date.now();
    const idSession = nouvelleSession();
    const bilan = { reponses: 0, justes: 0, phrases: new Set(), aRevoir: [] };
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
      try { await enregistrerSession({ id: idSession, mode: MODE_TROU, jour, debut, reponses: bilan.reponses, justes: bilan.justes, libre }); } catch (e) { /* non bloquant */ }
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
      const restantes = file.length;
      const n = bilan.phrases.size;
      colonne.innerHTML = `
        <div class="carte fin">
          <h2>Session terminée</h2>
          <p><strong>${n}</strong> phrase${n > 1 ? "s" : ""} révisée${n > 1 ? "s" : ""}, <strong>${bilan.justes}</strong> réponse${bilan.justes > 1 ? "s" : ""} juste${bilan.justes > 1 ? "s" : ""} sur ${bilan.reponses}.</p>
          ${!libre && restantes > 0 ? `<p class="discret">${restantes} phrase${restantes > 1 ? "s" : ""} restai${restantes > 1 ? "ent" : "t"} dans la session : elle${restantes > 1 ? "s" : ""} reviendr${restantes > 1 ? "ont" : "a"} à la prochaine.</p>` : ""}
          ${bilan.aRevoir.length ? `<h3>À revoir</h3><ul class="liste-erreurs">${[...new Set(bilan.aRevoir)].map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}
        </div>
        ${boutonLibre(libres().total, libre, TEXTES.unite)}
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
      const { trou } = element;
      const f = trou.fiche;
      const [avant, apres] = decouperPhrase(f);
      entete();
      retirerTouches();
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      const restant = file.length;
      const categorie = trou.type === "verbe" ? "verbe irrégulier" : CATEGORIES[f.pos] || f.pos;
      const propositions = qcm ? propositionsTrou(trou, trous) : [];
      colonne.innerHTML = `
        <p class="progression-session discret petit" aria-live="polite">${restant === 0 ? "Dernière phrase" : restant + " autre" + (restant > 1 ? "s" : "") + " ensuite"}</p>
        <div class="carte question">
          <div class="etiquettes">
            <span class="etiquette">${echapper(f.level)}</span>
            <span class="etiquette">${echapper(categorie)}</span>
            ${element.nouvelle ? '<span class="etiquette etiquette-nouveau">nouvelle</span>' : ""}
            ${libre ? '<span class="etiquette">libre</span>' : ""}
            ${marqueStatut(statutEffectif(f, etats.get(trou.type + ":" + f.id)))}
          </div>
          <p class="phrase-trou" lang="de">${echapper(avant)}<span class="trou" aria-label="mot manquant">&nbsp;</span>${echapper(apres)}</p>
          ${f.example_fr
            ? `<p class="traduction-phrase">${echapper(f.example_fr)}</p>`
            : `<button type="button" class="bouton bouton-petit bouton-indice" id="indice" aria-expanded="false">Indice</button>
               <p class="indice" id="texte-indice" hidden></p>`}
        </div>
        <form class="reponse-trou" novalidate>
          ${qcm
            ? `<fieldset class="forme forme-qcm"><legend>Le mot manquant</legend>
                 <div class="propositions">
                   ${propositions.map((p, i) => `<input type="radio" name="q-trou" id="q-trou-${i}" value="${echapper(p)}"><label for="q-trou-${i}" lang="de">${echapper(p)}</label>`).join("")}
                 </div>
               </fieldset>`
            : `<div class="forme">
                 <label for="saisie-trou">Le mot manquant</label>
                 <input id="saisie-trou" type="text" lang="de" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done">
               </div>
               <button type="submit" class="bouton bouton-principal bouton-large" id="verifier">Vérifier</button>`}
        </form>
        <div class="resultat" id="resultat"></div>`;
      ecran.replaceChildren(colonne);
      window.scrollTo(0, 0);

      // Sans traduction de la phrase (fiche perso), le bouton « Indice » affiche le sens du mot.
      const indice = colonne.querySelector("#indice");
      if (indice) indice.addEventListener("click", () => {
        const texte = colonne.querySelector("#texte-indice");
        texte.textContent = f.fr;
        texte.hidden = false;
        indice.remove();
      }, { once: true });

      const form = colonne.querySelector("form");
      if (qcm) {
        form.addEventListener("change", () => {
          const choisie = form.querySelector('input[name="q-trou"]:checked');
          if (choisie) corriger(element, choisie.value, colonne);
        }, { once: true });
      } else {
        const champ = form.querySelector("#saisie-trou");
        retirerTouches = brancherTouches([champ]);
        champ.focus({ preventScroll: true });
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          if (!champ.value.trim()) { champ.focus(); return; }
          corriger(element, champ.value, colonne);
        });
      }
    }

    function corriger(element, reponse, colonne) {
      const { trou } = element;
      const f = trou.fiche;
      retirerTouches();
      let correction = corrigerTrou(trou, reponse, options);
      const form = colonne.querySelector("form");
      const champ = form.querySelector("#saisie-trou");
      if (champ) champ.readOnly = true;
      const verifier = form.querySelector("#verifier");
      if (verifier) verifier.remove();
      for (const el of form.querySelectorAll('input[type="radio"]')) {
        el.disabled = true;
        const label = form.querySelector(`label[for="${el.id}"]`);
        label.classList.toggle("bonne", corrigerTrou(trou, el.value, { tolerance: false }).juste);
        label.classList.toggle("choisie-fausse", el.checked && !correction.juste);
      }
      const indice = colonne.querySelector("#indice");
      if (indice) indice.remove();

      const resultat = colonne.querySelector("#resultat");
      const majTrou = () => {
        const t = colonne.querySelector(".trou");
        t.textContent = f.cloze;
        t.classList.toggle("juste", correction.juste);
        t.classList.toggle("fausse", !correction.juste);
      };

      function afficherResultat() {
        majTrou();
        const p = progressions.get(trou.cle) || null;
        const d = delaisParNote(p, reglages.intervalles);
        const propre = String(reponse).trim();
        const verdict = correction.juste
          ? `<p class="verdict-trou juste"><span class="signe" aria-hidden="true">✓</span> Juste${correction.ancienne ? " (ancienne graphie)" : ""}${propre !== f.cloze ? ` · <strong lang="de">${echapper(f.cloze)}</strong>` : ""}</p>`
          : `<p class="verdict-trou fausse"><span class="signe" aria-hidden="true">✗</span> <span lang="de" class="barre">${echapper(propre)}</span> → <strong lang="de">${echapper(f.cloze)}</strong>
             ${!qcm && propre ? '<button type="button" class="bouton bouton-petit javais-juste">J\'avais juste</button>' : ""}</p>`;
        const notation = libre
          ? (correction.juste
            ? `<p class="consigne">Révision libre : la boîte ne change pas.</p>
               <button type="button" class="bouton bouton-principal bouton-large" data-note="bien">Suivant</button>`
            : `<p class="consigne">La phrase revient plus loin dans ce tour. Révision libre : la boîte ne change pas.</p>
               <button type="button" class="bouton bouton-principal bouton-large" data-note="encore">Continuer</button>`)
          : (correction.juste
            ? `<p class="consigne">Comment était-ce ?</p>
               <div class="notation">
                 <button type="button" class="bouton" data-note="dur">Dur<small>${jours(d.dur)}</small></button>
                 <button type="button" class="bouton" data-note="bien">Bien<small>${jours(d.bien)}</small></button>
                 <button type="button" class="bouton" data-note="facile">Facile<small>${jours(d.facile)}</small></button>
               </div>`
            : `<p class="consigne">Réponse fausse : la phrase repart en boîte 1 et revient plus tard dans la session.</p>
               <button type="button" class="bouton bouton-principal bouton-large" data-note="encore">Continuer</button>`);
        resultat.innerHTML = `
          ${verdict}
          <div class="carte explications">
            <p><strong lang="de">${echapper(allemandComplet(trou))}</strong> : ${echapper(f.fr)}</p>
            ${f.note ? `<p class="discret petit">${echapper(f.note)}</p>` : ""}
            <div class="verif-carte"></div>
          </div>
          ${notation}`;
        brancherVerification(resultat.querySelector(".verif-carte"), trou.type, f, etats, () => {
          for (const m of colonne.querySelectorAll(".question .marque-verif")) m.remove();
        });
        const javais = resultat.querySelector(".javais-juste");
        if (javais) javais.addEventListener("click", async () => {
          correction = { ...correction, juste: true, ancienne: false };
          afficherResultat();
          try { await compterJavaisJuste(trou.type, f.id); } catch (e) { /* non bloquant */ }
        });
        let fait = false;
        for (const b of resultat.querySelectorAll("[data-note]")) {
          b.addEventListener("click", () => { if (!fait) { fait = true; valider(element, b.dataset.note, correction); } });
        }
        const defaut = resultat.querySelector('[data-note="bien"]') || resultat.querySelector('[data-note="encore"]');
        if (defaut) {
          defaut.focus({ preventScroll: true });
          defaut.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }
      afficherResultat();
    }

    async function valider(element, note, correction) {
      const { trou } = element;
      if (!libre) {
        const progression = noter(progressions.get(trou.cle) || null, note, { cle: trou.cle, jour, intervalles: reglages.intervalles });
        try {
          await enregistrerReponse({ mode: MODE_TROU, progression, resultat: note, nouvelle: element.nouvelle, jour });
        } catch (e) {
          afficherMessage("Réponse non enregistrée : stockage indisponible.");
        }
        progressions.set(trou.cle, progression);
      }
      bilan.reponses++;
      bilan.phrases.add(trou.cle);
      if (correction.juste) bilan.justes++;
      else bilan.aRevoir.push(`<span lang="de">${echapper(trou.fiche.cloze)}</span> (${echapper(allemandComplet(trou))}) : ${echapper(trou.fiche.fr)}`);
      if (note === "encore") file = remettreDansLaFile(file, { trou, nouvelle: false });
      sauverSession();
      suivant();
    }

    suivant();
    return terminer;
  }

  lancer(false);
  return () => terminerCourant(); // appelé si le joueur quitte l'écran en cours de session
}

const TEXTES = {
  quota: "Tu as vu tes nouvelles phrases du jour, et aucune n'est à réviser. Les suivantes arrivent demain.",
  aucune: "Aucune phrase n'est à réviser pour l'instant. Les prochaines reviendront à leur date.",
  autre: "Aucune phrase à proposer pour l'instant. Reviens demain.",
  unite: ["phrase déjà vue", "phrases déjà vues"]
};
