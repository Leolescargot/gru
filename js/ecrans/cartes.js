/* F2. Cartes de traduction : carte à retourner, dans les deux sens, autoévaluation (Encore, Dur, Bien, Facile).
   Une session propose les cartes échues, puis les nouvelles (mots et verbes, par niveau croissant).
   Ensuite, la révision libre repropose à volonté les cartes déjà vues, sans changer leurs boîtes. */
import { definirEntete } from "../ui/entete.js";
import { afficherMessage } from "../ui/message.js";
import { debutSession, finSession } from "../mise-a-jour.js";
import { lireReglages } from "../stockage/reglages.js";
import { chargerMots, chargerVerbes, lireFichesPerso } from "../stockage/fiches.js";
import { lireProgressions, lireReponsesDuJour, enregistrerReponse, enregistrerSession, nouvelleSession } from "../stockage/progression.js";
import { lireEtats, marquerVerifiee, signalerFiche } from "../stockage/verification.js";
import { jourLocal } from "../logique/dates.js";
import { noter, delaisParNote } from "../logique/leitner.js";
import { contenuSession, remettreDansLaFile, fichesLibres } from "../logique/sessions.js";
import {
  MODE_CARTE, SENS, fichesCartes, tirerSens, allemandCourt, allemandComplet, indexDesSens, autresMotsAllemands, decouperExemple
} from "../logique/cartes.js";
import { statutEffectif } from "../logique/verification.js";
import { sens as lesSens, FORMES } from "../logique/verbes.js";

const echapper = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const jours = (n) => (n === 1 ? "demain" : "dans " + n + " j");

async function chargerCartes() {
  const perso = await lireFichesPerso();
  const [mots, verbes] = await Promise.all([chargerMots(perso), chargerVerbes(perso)]);
  return fichesCartes(mots, verbes);
}

/* Nombre de cartes à réviser et de nouvelles cartes proposées aujourd'hui (accueil, Jouer). */
export async function compterCartesDuJour() {
  const jour = jourLocal();
  const [cartes, progressions, reponsesDuJour] = await Promise.all([chargerCartes(), lireProgressions(MODE_CARTE), lireReponsesDuJour(MODE_CARTE, jour)]);
  return contenuSession({ fiches: cartes, cleDe: (c) => c.cle, progressions, reponsesDuJour, jour, reglages: lireReglages() });
}

export async function afficherCartes(ecran) {
  const reglages = lireReglages();
  const jour = jourLocal();

  let cartes, progressions, etats, contenu;
  try {
    cartes = await chargerCartes();
    [progressions, etats] = await Promise.all([lireProgressions(MODE_CARTE), lireEtats()]);
    contenu = contenuSession({ fiches: cartes, cleDe: (c) => c.cle, progressions, reponsesDuJour: await lireReponsesDuJour(MODE_CARTE, jour), jour, reglages });
  } catch (e) {
    definirEntete({ titre: "Cartes", gauche: retourJouer() });
    ecran.replaceChildren(carteVide("Impossible de charger les cartes.", String(e.message || e)));
    return;
  }

  const index = indexDesSens(cartes);
  let terminerCourant = () => {};
  const libres = () => fichesLibres({ fiches: cartes, cleDe: (c) => c.cle, progressions });

  /* Session normale (échues puis nouvelles), ou tour de révision libre (20 cartes déjà vues). */
  function lancer(libre) {
    const file = libre
      ? libres().fiches.map((c) => ({ carte: c, nouvelle: false }))
      : contenu.echues.map((c) => ({ carte: c, nouvelle: false })).concat(contenu.nouvelles.map((c) => ({ carte: c, nouvelle: true })));
    if (file.length === 0) {
      definirEntete({ titre: "Cartes", gauche: retourJouer() });
      ecran.replaceChildren(rienAProposer(contenu, libres().total, () => lancer(true)));
      return;
    }
    terminerCourant = session(file, libre);
  }

  function session(depart, libre) {
    let file = depart;
    const titre = libre ? "Révision libre" : "Cartes";
    const debut = Date.now();
    const idSession = nouvelleSession();
    const bilan = { reponses: 0, reussies: 0, cartes: new Set(), aRevoir: [] };
    let termine = false;
    let retirerClavier = () => {};
    debutSession();

    const terminer = async () => {
      if (termine) return;
      termine = true;
      retirerClavier();
      finSession();
      if (bilan.reponses > 0) await sauverSession();
    };

    async function sauverSession() {
      try { await enregistrerSession({ id: idSession, mode: MODE_CARTE, jour, debut, reponses: bilan.reponses, justes: bilan.reussies, libre }); } catch (e) { /* non bloquant */ }
    }

    const entete = () => definirEntete({
      titre,
      gauche: { icone: "retour", libelle: "Quitter la session", texte: "Jouer", action: () => { location.hash = "#jouer"; } },
      droite: bilan.reponses > 0 ? { libelle: "Terminer la session", texte: "Terminer", action: () => afficherFin() } : null
    });

    /* Raccourcis clavier (iPad avec clavier, Mac) : Espace ou Entrée retourne la carte ; 1 à 4 notent. */
    function clavier(actions) {
      retirerClavier();
      const surTouche = (e) => {
        if (e.target.closest && e.target.closest("input, textarea, select, dialog")) return;
        const action = actions[e.key];
        if (action) { e.preventDefault(); action(); }
      };
      document.addEventListener("keydown", surTouche);
      retirerClavier = () => document.removeEventListener("keydown", surTouche);
    }

    function afficherFin() {
      terminer();
      definirEntete({ titre, gauche: retourJouer() });
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      const restantes = file.length;
      const n = bilan.cartes.size;
      colonne.innerHTML = `
        <div class="carte fin">
          <h2>Session terminée</h2>
          <p><strong>${n}</strong> carte${n > 1 ? "s" : ""} révisée${n > 1 ? "s" : ""}, <strong>${bilan.reussies}</strong> réussie${bilan.reussies > 1 ? "s" : ""} sur ${bilan.reponses} réponse${bilan.reponses > 1 ? "s" : ""}.</p>
          ${!libre && restantes > 0 ? `<p class="discret">${restantes} carte${restantes > 1 ? "s" : ""} restai${restantes > 1 ? "ent" : "t"} dans la session : elle${restantes > 1 ? "s" : ""} reviendr${restantes > 1 ? "ont" : "a"} à la prochaine.</p>` : ""}
          ${bilan.aRevoir.length ? `<h3>À revoir</h3><ul class="liste-erreurs">${[...new Set(bilan.aRevoir)].map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}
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
      afficherRecto(element);
    }

    function marques(carte) {
      const statut = statutEffectif(carte.fiche, etats.get(carte.type + ":" + carte.fiche.id));
      if (statut === "non_verifie") return '<span class="marque-verif" title="Fiche non vérifiée" aria-label="non vérifiée">?</span>';
      if (statut === "signale") return '<span class="marque-signale" title="Fiche signalée" aria-label="signalée">!</span>';
      return "";
    }

    function afficherRecto(element) {
      const { carte } = element;
      element.sens = element.sens || tirerSens(reglages.sens);
      entete();
      const colonne = document.createElement("div");
      colonne.className = "colonne";
      const restant = file.length;
      const versAllemand = element.sens === "fr-de";
      colonne.innerHTML = `
        <p class="progression-session discret petit" aria-live="polite">${restant === 0 ? "Dernière carte" : restant + " autre" + (restant > 1 ? "s" : "") + " ensuite"}</p>
        <div class="carte question carte-recto">
          <div class="etiquettes">
            <span class="etiquette">${echapper(carte.fiche.level)}</span>
            ${element.nouvelle ? '<span class="etiquette etiquette-nouveau">nouvelle</span>' : ""}
            ${libre ? '<span class="etiquette">libre</span>' : ""}
            ${carte.fiche.pack === "perso" ? '<span class="etiquette">perso</span>' : ""}
            <span class="sens-carte discret petit">${SENS[element.sens]}</span>
            ${marques(carte)}
          </div>
          ${versAllemand
            ? `<p class="carte-mot carte-francais">${echapper(lesSens(carte.fiche.fr).join(" ; "))}</p>
               <p class="discret petit">${carte.type === "verbe" ? "Verbe irrégulier" : carte.fiche.pos === "n" ? "Nom : avec son article" : "Cherche le mot allemand"}</p>`
            : `<p class="carte-mot" lang="de">${echapper(allemandCourt(carte))}</p>`}
        </div>
        <button type="button" class="bouton bouton-principal bouton-large" id="retourner">Voir la réponse</button>
        <p class="discret petit centre">Cherche la réponse dans ta tête, puis retourne la carte.</p>`;
      ecran.replaceChildren(colonne);
      window.scrollTo(0, 0);
      const bouton = colonne.querySelector("#retourner");
      bouton.focus({ preventScroll: true });
      const retourner = () => afficherVerso(element);
      bouton.addEventListener("click", retourner, { once: true });
      clavier({ " ": retourner, Enter: retourner });
    }

    function afficherVerso(element) {
      const { carte } = element;
      const f = carte.fiche;
      const colonne = ecran.querySelector(".colonne");
      colonne.querySelector("#retourner").remove();
      colonne.querySelector(".centre").remove();

      const morceaux = decouperExemple(f.example_de, f.cloze);
      const autres = element.sens === "fr-de" ? autresMotsAllemands(carte, index) : [];
      const formes = carte.type === "verbe" ? FORMES.map((x) => f[x]).join(" · ") : "";
      const verso = document.createElement("div");
      verso.className = "carte carte-verso";
      verso.innerHTML = `
        <p class="carte-mot" lang="de">${echapper(allemandComplet(carte))}</p>
        ${formes ? `<p class="formes-verbe" lang="de">${echapper(formes)}</p>` : ""}
        ${carte.type === "mot" && f.alt ? `<p class="discret petit">Aussi : <span lang="de">${echapper(f.alt)}</span></p>` : ""}
        ${lesSens(f.fr).length > 1 ? `<ol class="sens">${lesSens(f.fr).map((s) => `<li>${echapper(s)}</li>`).join("")}</ol>` : `<p class="sens-unique">${echapper(f.fr)}</p>`}
        ${morceaux ? `<p class="exemple" lang="de">${echapper(morceaux[0])}<strong>${echapper(morceaux[1])}</strong>${echapper(morceaux[2])}</p>` : ""}
        ${f.note ? `<p class="discret petit">${echapper(f.note)}</p>` : ""}
        ${autres.length ? `<p class="petit">Autres mots pour ce sens : <span lang="de">${autres.map(echapper).join(", ")}</span></p>` : ""}
        <div class="verif-carte"></div>`;
      colonne.append(verso);
      brancherVerification(verso.querySelector(".verif-carte"), carte);

      const p = progressions.get(carte.cle) || null;
      const d = delaisParNote(p, reglages.intervalles);
      const notation = document.createElement("div");
      notation.innerHTML = libre ? `
        <p class="consigne">Révision libre : les boîtes ne changent pas.</p>
        <div class="notation notation-2">
          <button type="button" class="bouton" data-note="encore">Encore<small>tout à l'heure</small></button>
          <button type="button" class="bouton" data-note="bien">Je savais<small>carte suivante</small></button>
        </div>` : `
        <p class="consigne">Comment était-ce ?</p>
        <div class="notation notation-4">
          <button type="button" class="bouton" data-note="encore">Encore<small>tout à l'heure</small></button>
          <button type="button" class="bouton" data-note="dur">Dur<small>${jours(d.dur)}</small></button>
          <button type="button" class="bouton" data-note="bien">Bien<small>${jours(d.bien)}</small></button>
          <button type="button" class="bouton" data-note="facile">Facile<small>${jours(d.facile)}</small></button>
        </div>`;
      colonne.append(notation);
      let fait = false;
      const choisir = (note) => { if (!fait) { fait = true; valider(element, note); } };
      for (const b of notation.querySelectorAll("[data-note]")) b.addEventListener("click", () => choisir(b.dataset.note));
      clavier(libre
        ? { 1: () => choisir("encore"), 2: () => choisir("bien") }
        : { 1: () => choisir("encore"), 2: () => choisir("dur"), 3: () => choisir("bien"), 4: () => choisir("facile") });
      const defaut = notation.querySelector('[data-note="bien"]');
      defaut.focus({ preventScroll: true });
      verso.scrollIntoView({ block: "start", behavior: "smooth" });
    }

    /* Fiche non vérifiée : « OK » ou « Signaler », sans quitter la session. La correction se fait dans la bibliothèque. */
    function brancherVerification(zone, carte) {
      const cle = carte.type + ":" + carte.fiche.id;
      const statut = statutEffectif(carte.fiche, etats.get(cle));
      if (statut === "ok") return;
      if (statut === "signale") {
        zone.innerHTML = '<p class="discret petit"><span class="marque-signale" aria-hidden="true">!</span> Fiche signalée : corrige-la depuis Bibliothèque › À vérifier.</p>';
        return;
      }
      zone.innerHTML = `
        <p class="discret petit"><span class="marque-verif" aria-hidden="true">?</span> Fiche non vérifiée. Elle est juste ?</p>
        <div class="boutons-verif">
          <button type="button" class="bouton bouton-petit" data-verif="ok">OK</button>
          <button type="button" class="bouton bouton-petit" data-verif="faux">Faux</button>
        </div>`;
      zone.querySelector('[data-verif="ok"]').addEventListener("click", async () => {
        try {
          etats.set(cle, await marquerVerifiee(carte.type, carte.fiche));
          zone.innerHTML = '<p class="discret petit">✓ Fiche vérifiée.</p>';
          for (const m of ecran.querySelectorAll(".carte-recto .marque-verif")) m.remove();
        } catch (e) { afficherMessage("Statut non enregistré : stockage indisponible."); }
      });
      zone.querySelector('[data-verif="faux"]').addEventListener("click", async () => {
        try {
          etats.set(cle, await signalerFiche(carte.type, carte.fiche));
          zone.innerHTML = '<p class="discret petit"><span class="marque-signale" aria-hidden="true">!</span> Fiche signalée. Tu pourras la corriger depuis Bibliothèque › À vérifier.</p>';
        } catch (e) { afficherMessage("Signalement non enregistré : stockage indisponible."); }
      });
    }

    async function valider(element, note) {
      const { carte } = element;
      retirerClavier();
      if (!libre) {
        const progression = noter(progressions.get(carte.cle) || null, note, { cle: carte.cle, jour, intervalles: reglages.intervalles });
        try {
          await enregistrerReponse({ mode: MODE_CARTE, progression, resultat: note, nouvelle: element.nouvelle, jour });
        } catch (e) {
          afficherMessage("Réponse non enregistrée : stockage indisponible.");
        }
        progressions.set(carte.cle, progression);
      }
      bilan.reponses++;
      bilan.cartes.add(carte.cle);
      if (note === "encore") {
        bilan.aRevoir.push(`<span lang="de">${echapper(allemandComplet(carte))}</span> : ${echapper(carte.fiche.fr)}`);
        file = remettreDansLaFile(file, { carte, nouvelle: false });
      } else {
        bilan.reussies++;
      }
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
  return `<button type="button" class="bouton bouton-large${dejaLibre ? "" : " bouton-principal"}" id="revision-libre">${dejaLibre ? "Encore un tour" : "Révision libre"}<small>${total} carte${total > 1 ? "s" : ""} déjà vue${total > 1 ? "s" : ""}, sans changer les boîtes</small></button>`;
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
    texte = "Tu as vu tes nouvelles cartes du jour, et aucune n'est à réviser. Les suivantes arrivent demain.";
  } else if (restantes.nouvelles === 0 && restantes.echues === 0) {
    texte = "Aucune carte n'est à réviser pour l'instant. Les prochaines reviendront à leur date.";
  } else {
    texte = "Aucune carte à proposer pour l'instant. Reviens demain.";
  }
  const colonne = carteVide("Rien à réviser pour l'instant", texte);
  if (total > 0) {
    colonne.querySelector(".boutons-fin").insertAdjacentHTML("beforebegin", boutonLibre(total, false));
    colonne.querySelector("#revision-libre").addEventListener("click", lancerLibre);
    colonne.querySelector(".boutons-fin .bouton-principal").classList.remove("bouton-principal");
  }
  return colonne;
}
