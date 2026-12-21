/* F10. Mode mixte : le joueur coche les types de questions, puis joue une série de 20 questions avec score.
   Pas d'autoévaluation : chaque réponse met à jour la progression du mode d'origine (voir logique/mixte.js).
   Toujours disponible, même quand les quotas du jour sont atteints. */
import { definirEntete } from "../ui/entete.js";
import { brancherTouches } from "../ui/touches.js";
import { afficherMessage } from "../ui/message.js";
import { echapper, retourJouer, carteVide } from "./session-commune.js";
import { cleVerbe } from "./verbes.js";
import { debutSession, finSession } from "../mise-a-jour.js";
import { lireReglages } from "../stockage/reglages.js";
import { lireDivers, ecrireDivers } from "../stockage/db.js";
import { chargerMots, chargerVerbes, lireFichesPerso } from "../stockage/fiches.js";
import {
  lireProgressions, lireReponsesDuJour, enregistrerReponse, enregistrerSession, nouvelleSession, compterJavaisJuste
} from "../stockage/progression.js";
import { jourLocal } from "../logique/dates.js";
import { noter } from "../logique/leitner.js";
import { contenuSession } from "../logique/sessions.js";
import { fichesCartes, indexDesSens, allemandCourt } from "../logique/cartes.js";
import { fichesTrous, decouperPhrase, corrigerTrou, propositionsTrou } from "../logique/trous.js";
import { corrigerVerbe, propositionsForme, LIBELLES_FORMES } from "../logique/entraineur.js";
import { FORMES, infinitifAffiche } from "../logique/verbes.js";
import {
  TAILLE_SERIE, TYPES_MIXTE, LIBELLES_MIXTE, MODE_DU_TYPE, pointsPour, calculerScore, effetReponse,
  reserveDuMode, typeJouable, tirerSerie, corrigerDeFr, corrigerFrDe, propositionsDeFr, propositionsFrDe
} from "../logique/mixte.js";

const CLE_RECORD = "meilleurScoreMixte";
const CLE_TYPES = "typesMixte";
const MODES = ["carte", "verbe", "trou"];

export async function afficherMixte(ecran) {
  const reglages = lireReglages();
  const qcm = reglages.modeReponse.mixte === "qcm";
  const options = { tolerance: reglages.toleranceUmlaut, articleObligatoire: reglages.articleObligatoire };
  const jour = jourLocal();

  let elements, verbes, index, progressions, reponsesDuJour, record, coches;
  try {
    const perso = await lireFichesPerso();
    const [mots, lesVerbes] = await Promise.all([chargerMots(perso), chargerVerbes(perso)]);
    verbes = lesVerbes;
    const cartes = fichesCartes(mots, verbes);
    index = indexDesSens(cartes);
    elements = {
      carte: cartes,
      verbe: verbes.map((v) => ({ type: "verbe", fiche: v, cle: cleVerbe(v) })),
      trou: fichesTrous(mots, verbes)
    };
    const p = await Promise.all(MODES.map((m) => lireProgressions(m)));
    const r = await Promise.all(MODES.map((m) => lireReponsesDuJour(m, jour)));
    progressions = Object.fromEntries(MODES.map((m, i) => [m, p[i]]));
    reponsesDuJour = Object.fromEntries(MODES.map((m, i) => [m, r[i]]));
    record = Number(await lireDivers(CLE_RECORD)) || 0;
    const lus = await lireDivers(CLE_TYPES);
    coches = Array.isArray(lus) ? lus.filter((t) => TYPES_MIXTE.includes(t)) : [...TYPES_MIXTE];
  } catch (e) {
    definirEntete({ titre: "Mode mixte", gauche: retourJouer() });
    ecran.replaceChildren(carteVide("Impossible de charger les fiches.", String(e.message || e)));
    return;
  }

  /* Réserves du jour, recalculées avant chaque série (les quotas avancent pendant le jeu). */
  const calculerReserves = () => Object.fromEntries(MODES.map((m) => {
    const contenu = contenuSession({ fiches: elements[m], cleDe: (e) => e.cle, progressions: progressions[m], reponsesDuJour: reponsesDuJour[m], jour, reglages });
    return [m, reserveDuMode({ elements: elements[m], contenu, progressions: progressions[m] })];
  }));

  let terminerCourant = () => {};

  /* ---------- Choix des types de questions ---------- */

  function afficherChoix() {
    definirEntete({ titre: "Mode mixte", gauche: retourJouer() });
    const reserves = calculerReserves();
    const colonne = document.createElement("div");
    colonne.className = "colonne";
    const detail = (r) => {
      const morceaux = [];
      if (r.echues.length) morceaux.push(r.echues.length + " à réviser");
      if (r.nouvelles.length) morceaux.push(r.nouvelles.length + " nouvelle" + (r.nouvelles.length > 1 ? "s" : ""));
      if (r.vues.length) morceaux.push(r.vues.length + " déjà vue" + (r.vues.length > 1 ? "s" : ""));
      return morceaux.join(" · ");
    };
    colonne.innerHTML = `
      <div class="carte intro-mixte">
        <p>${TAILLE_SERIE} questions tirées au hasard parmi les types cochés. 10 points par bonne réponse, et un bonus à partir de 3 bonnes réponses d'affilée.</p>
        <p class="discret petit">${record > 0 ? `Record : <strong>${record}</strong> points` : "Pas encore de record."} Réponses ${qcm ? "parmi 4 propositions" : "au clavier"} (Réglages → Mode mixte).</p>
      </div>
      <fieldset class="groupe types-mixte">
        <legend>Types de questions</legend>
        ${TYPES_MIXTE.map((t) => {
          const jouable = typeJouable(t, reserves);
          return `<label class="ligne type-mixte${jouable ? "" : " inactif"}">
            <input type="checkbox" value="${t}"${jouable && coches.includes(t) ? " checked" : ""}${jouable ? "" : " disabled"}>
            <span class="ligne-texte">${LIBELLES_MIXTE[t]}<small>${jouable ? detail(reserves[MODE_DU_TYPE[t]]) : "Aucune fiche pour l'instant"}</small></span>
          </label>`;
        }).join("")}
      </fieldset>
      <button type="button" class="bouton bouton-principal bouton-large" id="lancer">Lancer la série</button>`;
    const lancer = colonne.querySelector("#lancer");
    const choisis = () => [...colonne.querySelectorAll(".types-mixte input:checked")].map((c) => c.value);
    const maj = () => { lancer.disabled = choisis().length === 0; };
    colonne.querySelector(".types-mixte").addEventListener("change", () => {
      maj();
      coches = choisis();
      ecrireDivers(CLE_TYPES, coches).catch(() => {});
    });
    maj();
    lancer.addEventListener("click", () => {
      const serie = tirerSerie({ types: choisis(), reserves });
      if (serie.length) terminerCourant = jouer(serie);
    });
    ecran.replaceChildren(colonne);
    window.scrollTo(0, 0);
  }

  /* ---------- Série de 20 questions ---------- */

  function jouer(serie) {
    const idSession = nouvelleSession();
    const debut = Date.now();
    const resultats = [];
    const erreurs = [];
    let position = 0;
    let termine = false;
    let retirerTouches = () => {};
    debutSession();

    const sauverSession = () => enregistrerSession({
      id: idSession, mode: "mixte", jour, debut, reponses: resultats.length, justes: resultats.filter(Boolean).length,
      score: calculerScore(resultats).score, complete: resultats.length === serie.length
    }).catch(() => {});

    const terminer = () => {
      if (termine) return;
      termine = true;
      retirerTouches();
      finSession();
      if (resultats.length > 0) sauverSession();
    };

    definirEntete({
      titre: "Mode mixte",
      gauche: { icone: "retour", libelle: "Quitter la série", texte: "Jouer", action: () => { location.hash = "#jouer"; } }
    });

    function afficherQuestion() {
      const q = serie[position];
      const el = q.element;
      const f = el.fiche;
      retirerTouches();
      const { score, serie: enCours } = calculerScore(resultats);
      const p = progressions[MODE_DU_TYPE[q.type]].get(el.cle);
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      colonne.innerHTML = `
        <div class="barre-score" aria-live="polite">
          <span>Question <strong>${position + 1}</strong>/${serie.length}</span>
          <span>Score <strong>${score}</strong></span>
          <span>${enCours >= 2 ? `Série <strong>${enCours}</strong>` : "&nbsp;"}</span>
        </div>
        <div class="carte question">
          <div class="etiquettes">
            <span class="etiquette">${LIBELLES_MIXTE[q.type]}</span>
            <span class="etiquette">${echapper(f.level)}</span>
            ${!p ? '<span class="etiquette etiquette-nouveau">nouvelle</span>' : ""}
          </div>
          ${enonce(q)}
        </div>
        <form class="reponse-mixte" novalidate>${champsReponse(q)}
          <div class="boutons-reponse">
            ${q.type === "verbe" || !qcm ? `<button type="submit" class="bouton bouton-principal bouton-large" id="verifier"${qcm ? " disabled" : ""}>Vérifier</button>` : ""}
            <button type="button" class="bouton bouton-petit" id="passer">Je ne sais pas</button>
          </div>
        </form>
        <div class="resultat" id="resultat"></div>`;
      ecran.replaceChildren(colonne);
      window.scrollTo(0, 0);

      const form = colonne.querySelector("form");
      const textes = [...form.querySelectorAll('input[type="text"]')];
      const allemand = textes.filter((c) => c.lang === "de");
      if (allemand.length) retirerTouches = brancherTouches(allemand);
      textes.forEach((c, i) => c.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && i < textes.length - 1) { e.preventDefault(); textes[i + 1].focus(); }
      }));
      if (textes[0]) textes[0].focus({ preventScroll: true });

      const lireReponse = () => {
        if (q.type === "verbe") {
          return Object.fromEntries(FORMES.map((x) => [x, qcm ? (form.querySelector(`input[name="q-${x}"]:checked`) || {}).value || "" : form.querySelector("#f-" + x).value]));
        }
        return qcm ? (form.querySelector('input[name="q"]:checked') || {}).value || "" : form.querySelector("#saisie").value;
      };
      if (qcm && q.type !== "verbe") {
        form.addEventListener("change", () => corriger(q, lireReponse(), colonne), { once: true });
      } else if (qcm) {
        form.addEventListener("change", () => {
          form.querySelector("#verifier").disabled = !FORMES.every((x) => form.querySelector(`input[name="q-${x}"]:checked`));
        });
      }
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const r = lireReponse();
        const vide = q.type === "verbe" ? FORMES.every((x) => !r[x].trim()) : !r.trim();
        if (vide) { if (textes[0]) textes[0].focus(); return; }
        corriger(q, r, colonne);
      });
      form.querySelector("#passer").addEventListener("click", () => corriger(q, q.type === "verbe" ? { pres3: "", pret3: "", part2: "" } : "", colonne, true));
    }

    function enonce(q) {
      const f = q.element.fiche;
      if (q.type === "de-fr") return `<p class="infinitif" lang="de">${echapper(allemandCourt(q.element))}</p>`;
      if (q.type === "fr-de") return `<p class="question-fr">${echapper(f.fr)}</p>`;
      if (q.type === "verbe") return `<p class="infinitif" lang="de">${echapper(infinitifAffiche(f.inf))}</p><p class="traduction">${echapper(f.fr)}</p>`;
      const [avant, apres] = decouperPhrase(f);
      return `<p class="phrase-trou" lang="de">${echapper(avant)}<span class="trou" aria-label="mot manquant">&nbsp;</span>${echapper(apres)}</p>`
        + `<p class="traduction-phrase">${echapper(f.example_fr || f.fr)}</p>`;
    }

    function propositions(q) {
      const el = q.element;
      if (q.type === "de-fr") return propositionsDeFr(el, elements.carte);
      if (q.type === "fr-de") return propositionsFrDe(el, elements.carte, index, options);
      return propositionsTrou(el, elements.trou);
    }

    function champsReponse(q) {
      const el = q.element;
      if (q.type === "verbe") {
        return `<div class="formes">${FORMES.map((x) => qcm
          ? `<fieldset class="forme forme-qcm" data-forme="${x}"><legend>${LIBELLES_FORMES[x]}</legend>
              <div class="propositions">${propositionsForme(el.fiche, x, verbes).map((p, i) => `<input type="radio" name="q-${x}" id="q-${x}-${i}" value="${echapper(p)}"><label for="q-${x}-${i}" lang="de">${echapper(p)}</label>`).join("")}</div>
            </fieldset>`
          : `<div class="forme" data-forme="${x}">
              <label for="f-${x}">${LIBELLES_FORMES[x]}</label>
              <input id="f-${x}" type="text" lang="de" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="${x === "part2" ? "done" : "next"}">
            </div>`).join("")}
          ${qcm ? "" : '<p class="aide discret petit">Participe II : ajoute <strong>*</strong> si l\'auxiliaire est <em lang="de">sein</em>.</p>'}</div>`;
      }
      const enFrancais = q.type === "de-fr";
      const titre = enFrancais ? "En français" : q.type === "trou" ? "Le mot manquant" : "En allemand";
      const aide = q.type === "fr-de" && el.type === "mot" && el.fiche.pos === "n" && options.articleObligatoire ? "<small> avec l'article</small>" : "";
      if (qcm) {
        return `<fieldset class="forme forme-qcm"><legend>${titre}</legend>
          <div class="propositions">${propositions(q).map((p, i) => `<input type="radio" name="q" id="q-${i}" value="${echapper(p)}"><label for="q-${i}"${enFrancais ? "" : ' lang="de"'}>${echapper(p)}</label>`).join("")}</div>
        </fieldset>`;
      }
      return `<div class="forme">
        <label for="saisie">${titre}${aide}</label>
        <input id="saisie" type="text" lang="${enFrancais ? "fr" : "de"}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done">
      </div>`;
    }

    /* Correction : { juste, ancienne, attendue (texte), donnee (texte), formes (verbe) }. */
    function corrigerQuestion(q, reponse) {
      const el = q.element;
      if (q.type === "de-fr") return { ...corrigerDeFr(el, reponse), donnee: reponse };
      if (q.type === "fr-de") return { ...corrigerFrDe(el, reponse, index, options), donnee: reponse };
      if (q.type === "trou") return { ...corrigerTrou(el, reponse, options), donnee: reponse };
      const c = corrigerVerbe(el.fiche, reponse, options);
      return {
        juste: c.toutesJustes, ancienne: FORMES.some((x) => c.formes[x].ancienne), formes: c.formes,
        attendue: FORMES.map((x) => el.fiche[x]).join(", "),
        donnee: FORMES.map((x) => reponse[x].trim() || "—").join(", ")
      };
    }

    function corriger(q, reponse, colonne, passe = false) {
      retirerTouches();
      let correction = corrigerQuestion(q, reponse);
      if (passe) correction = { ...correction, juste: false, donnee: "" };
      const form = colonne.querySelector("form");
      for (const el of form.querySelectorAll("input")) {
        if (el.type === "text") el.readOnly = true; else el.disabled = true;
      }
      form.querySelector(".boutons-reponse").remove();
      const aide = form.querySelector(".aide");
      if (aide) aide.remove();
      const tapee = !qcm && !passe;

      function afficherCorrection() {
        // Propositions : la bonne en vert, le choix faux barré.
        for (const label of form.querySelectorAll(".propositions label")) {
          const input = form.querySelector("#" + label.htmlFor);
          const forme = input.name.startsWith("q-") ? input.name.slice(2) : null;
          const bonne = forme ? input.value === q.element.fiche[forme] : estLaBonne(q, input.value);
          label.classList.toggle("bonne", bonne);
          label.classList.toggle("choisie-fausse", input.checked && !bonne);
        }
        if (q.type === "verbe") {
          for (const x of FORMES) {
            const bloc = form.querySelector(`[data-forme="${x}"]`);
            bloc.classList.toggle("juste", correction.juste || correction.formes[x].juste);
            bloc.classList.toggle("fausse", !(correction.juste || correction.formes[x].juste));
          }
        }
        if (q.type === "trou") {
          const t = colonne.querySelector(".trou");
          t.textContent = q.element.fiche.cloze;
          t.classList.toggle("juste", correction.juste);
          t.classList.toggle("fausse", !correction.juste);
        }
        const serieApres = correction.juste ? calculerScore(resultats).serie + 1 : 0;
        const derniere = position === serie.length - 1;
        const resultat = colonne.querySelector("#resultat");
        resultat.innerHTML = `
          ${correction.juste
            ? `<p class="verdict-trou juste"><span class="signe" aria-hidden="true">✓</span> Juste${correction.ancienne ? " (ancienne graphie)" : ""} <span class="points-gagnes">+${pointsPour(serieApres)}</span></p>`
            : `<p class="verdict-trou fausse"><span class="signe" aria-hidden="true">✗</span> ${passe ? "Pas de réponse" : "Faux"}
               ${tapee ? '<button type="button" class="bouton bouton-petit javais-juste">J\'avais juste</button>' : ""}</p>`}
          <div class="carte explications">${bonneReponse(q)}</div>
          <button type="button" class="bouton bouton-principal bouton-large" id="suivant">${derniere ? "Voir le résultat" : "Question suivante"}</button>`;
        const javais = resultat.querySelector(".javais-juste");
        if (javais) javais.addEventListener("click", () => {
          correction = { ...correction, juste: true, ancienne: false };
          afficherCorrection();
          compterJavaisJuste(q.element.type, q.element.fiche.id).catch(() => {});
        });
        const suivant = resultat.querySelector("#suivant");
        suivant.addEventListener("click", () => valider(q, correction), { once: true });
        suivant.focus({ preventScroll: true });
        suivant.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      afficherCorrection();
    }

    function estLaBonne(q, valeur) {
      const f = q.element.fiche;
      if (q.type === "de-fr") return valeur === f.fr;
      if (q.type === "fr-de") return valeur === allemandCourt(q.element);
      return valeur === f.cloze;
    }

    function bonneReponse(q) {
      const el = q.element;
      const f = el.fiche;
      if (q.type === "verbe") {
        return `<p><strong lang="de">${echapper(infinitifAffiche(f.inf))}</strong> : ${FORMES.map((x) => `<strong lang="de">${echapper(f[x])}</strong>`).join(", ")}</p>`;
      }
      return `<p><strong lang="de">${echapper(allemandCourt(el))}</strong> : ${echapper(f.fr)}</p>`;
    }

    async function valider(q, correction) {
      const mode = MODE_DU_TYPE[q.type];
      const el = q.element;
      const avant = progressions[mode].get(el.cle) || null;
      const note = effetReponse(avant, correction.juste, jour);
      if (note) {
        const progression = noter(avant, note, { cle: el.cle, jour, intervalles: reglages.intervalles });
        try {
          await enregistrerReponse({ mode, progression, resultat: note, nouvelle: !avant, jour });
        } catch (e) {
          afficherMessage("Réponse non enregistrée : stockage indisponible.");
        }
        progressions[mode].set(el.cle, progression);
        reponsesDuJour[mode].push({ cle: el.cle, nouvelle: !avant, heure: Date.now() });
      }
      resultats.push(correction.juste);
      if (!correction.juste) {
        const f = el.fiche;
        const question = q.type === "de-fr" ? allemandCourt(el)
          : q.type === "fr-de" ? f.fr
          : q.type === "verbe" ? infinitifAffiche(f.inf)
          : f.example_de.replace(f.cloze, "…");
        erreurs.push({ type: q.type, question, donnee: correction.donnee, attendue: correction.attendue });
      }
      sauverSession();
      position++;
      if (position < serie.length) afficherQuestion();
      else afficherFin();
    }

    async function afficherFin() {
      terminer();
      const { score, meilleureSerie } = calculerScore(resultats);
      const justes = resultats.filter(Boolean).length;
      const nouveauRecord = score > record;
      if (nouveauRecord) {
        record = score;
        try { await ecrireDivers(CLE_RECORD, score); } catch (e) { /* non bloquant */ }
      }
      definirEntete({ titre: "Mode mixte", gauche: retourJouer() });
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      colonne.innerHTML = `
        <div class="carte fin">
          <h2>Série terminée</h2>
          <p class="score-final"><strong>${score}</strong> points</p>
          <p>${nouveauRecord ? "Nouveau record !" : `Record : ${record} points`}</p>
          <p class="discret">${justes} bonne${justes > 1 ? "s" : ""} réponse${justes > 1 ? "s" : ""} sur ${resultats.length} · meilleure série : ${meilleureSerie}</p>
          ${erreurs.length ? `<h3>Erreurs</h3>
            <ul class="liste-erreurs">${erreurs.map((e) => `<li>
              <span${e.type === "de-fr" ? "" : ' lang="de"'}>${echapper(e.question)}</span><br>
              <span class="discret">ta réponse :</span> ${e.donnee ? `<span class="barre">${echapper(e.donnee)}</span>` : "—"}
              · <span class="discret">bonne réponse :</span> <strong${e.type === "de-fr" ? "" : ' lang="de"'}>${echapper(e.attendue)}</strong>
            </li>`).join("")}</ul>` : "<p>Aucune erreur, bravo !</p>"}
        </div>
        <div class="boutons-fin">
          <button type="button" class="bouton bouton-principal" id="rejouer">Rejouer</button>
          <a class="bouton" href="#accueil">Accueil</a>
        </div>`;
      // Rejouer : nouvelle série avec les mêmes types (le choix des types reste accessible depuis Jouer).
      colonne.querySelector("#rejouer").addEventListener("click", () => {
        const nouvelle = tirerSerie({ types: coches, reserves: calculerReserves() });
        if (nouvelle.length) terminerCourant = jouer(nouvelle);
        else afficherChoix();
      });
      ecran.replaceChildren(colonne);
      window.scrollTo(0, 0);
    }

    afficherQuestion();
    return terminer;
  }

  afficherChoix();
  return () => terminerCourant(); // appelé si le joueur quitte l'écran en cours de série
}
