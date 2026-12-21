/* F7. Stats : série de jours (et les 7 derniers jours), puis pour chaque mode à boîtes (cartes, verbes,
   phrases à trous) : fiches vues, à réviser, taux de réussite des 7 derniers jours, répartition par boîte.
   Le mode mixte et les familles (sans boîtes) ont un bilan de leurs sessions sur 7 jours. */
import { definirEntete } from "../ui/entete.js";
import { echapper, carteVide } from "./session-commune.js";
import { lireTout, lireDivers } from "../stockage/db.js";
import { lireReglages } from "../stockage/reglages.js";
import { jourLocal } from "../logique/dates.js";
import {
  joursJoues, serieActuelle, meilleureSerie, septDerniersJours, statsDuMode, bilanSessions
} from "../logique/stats.js";

const MODES_A_BOITES = [
  { mode: "carte", titre: "Cartes" },
  { mode: "verbe", titre: "Verbes irréguliers" },
  { mode: "trou", titre: "Phrases à trous" }
];
const JOURS_COURTS = ["D", "L", "M", "M", "J", "V", "S"];
const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const pluriel = (n, [un, plusieurs]) => n + " " + (n > 1 ? plusieurs : un);
const jours = (n) => pluriel(n, ["jour", "jours"]);
const jourSemaine = (jour) => new Date(jour + "T12:00:00").getDay();

/* Série en jours (pour l'accueil). */
export async function lireSerie() {
  return serieActuelle(joursJoues(await lireTout("sessions")), jourLocal());
}

function serieHtml(lesJours, aujourdhui) {
  const actuelle = serieActuelle(lesJours, aujourdhui);
  const meilleure = meilleureSerie(lesJours);
  const semaine = septDerniersJours(lesJours, aujourdhui);
  const message = actuelle === 0
    ? "Termine une session aujourd'hui pour commencer une série."
    : lesJours.has(aujourdhui) ? "Journée comptée. À demain !" : "Termine une session aujourd'hui pour garder ta série.";
  return `
    <div class="carte serie-stats">
      <p class="serie-chiffre"><strong>${actuelle}</strong> ${actuelle > 1 ? "jours" : "jour"} de série</p>
      <p class="discret">${echapper(message)}${meilleure > 0 ? " Meilleure série : " + jours(meilleure) + "." : ""}</p>
      <ol class="semaine" aria-label="Les 7 derniers jours">
        ${semaine.map((j) => {
          const d = jourSemaine(j.jour);
          const nom = j.jour === aujourdhui ? "aujourd'hui" : JOURS_LONGS[d];
          return `<li class="${j.joue ? "joue" : ""}${j.jour === aujourdhui ? " aujourdhui" : ""}" aria-label="${nom} : ${j.joue ? "session terminée" : "aucune session"}">
            <span class="rond-jour" aria-hidden="true">${j.joue ? "✓" : ""}</span>
            <span class="jour-court" aria-hidden="true">${JOURS_COURTS[d]}</span>
          </li>`;
        }).join("")}
      </ol>
    </div>`;
}

function modeHtml({ titre }, s, intervalles) {
  const max = Math.max(1, ...s.boites);
  const r = s.reussite;
  return `
    <section class="carte stats-mode">
      <h2>${titre}</h2>
      ${s.vues === 0 ? '<p class="discret">Aucune fiche vue pour l\'instant.</p>' : `
      <div class="chiffres">
        <p><strong>${s.vues}</strong><span>${s.vues > 1 ? "fiches vues" : "fiche vue"}</span></p>
        <p><strong>${s.aReviser}</strong><span>à réviser</span></p>
        <p><strong>${r.taux === null ? "—" : r.taux + " %"}</strong><span>réussite sur 7 jours</span></p>
      </div>
      <p class="discret petit">${r.reponses ? pluriel(r.reponses, ["réponse", "réponses"]) + " notées ces 7 derniers jours, dont " + r.reussies + " sans « Encore »." : "Aucune réponse ces 7 derniers jours."}</p>
      <h3>Fiches par boîte</h3>
      <ul class="boites" aria-label="Répartition des fiches par boîte">
        ${s.boites.map((n, i) => `<li aria-label="Boîte ${i + 1} (révision tous les ${intervalles[i]} j) : ${n}">
          <span class="boite-nom" aria-hidden="true">Boîte ${i + 1}<small>${intervalles[i]} j</small></span>
          <span class="boite-piste" aria-hidden="true"><span class="boite-barre" style="width:${n ? Math.max(2, Math.round((100 * n) / max)) : 0}%"></span></span>
          <span class="boite-nombre" aria-hidden="true">${n}</span>
        </li>`).join("")}
      </ul>`}
    </section>`;
}

function autresHtml(mixte, familles, record) {
  const ligne = (b, unite) => b.sessions
    ? pluriel(b.sessions, unite) + " · " + (b.taux === null ? "—" : b.taux + " % de bonnes réponses")
    : "Aucune ces 7 derniers jours";
  return `
    <section class="carte stats-mode">
      <h2>Mode mixte et familles</h2>
      <p class="discret petit">Sans boîtes : bilan des 7 derniers jours.</p>
      <div class="groupe">
        <div class="ligne"><span class="ligne-texte">Mode mixte<small>${echapper(ligne(mixte, ["série", "séries"]))}</small></span><strong>${record > 0 ? "Record : " + record + " pts" : ""}</strong></div>
        <div class="ligne"><span class="ligne-texte">Familles de verbes<small>${echapper(ligne(familles, ["exercice", "exercices"]))}</small></span></div>
      </div>
    </section>`;
}

export async function afficherStats(ecran) {
  definirEntete({ titre: "Stats" });
  const aujourdhui = jourLocal();
  let progressions, reponses, sessions, record = 0;
  try {
    [progressions, reponses, sessions] = await Promise.all([lireTout("progression"), lireTout("reponses"), lireTout("sessions")]);
    record = Number(await lireDivers("meilleurScoreMixte")) || 0;
  } catch (e) {
    ecran.replaceChildren(carteVide("Statistiques indisponibles.", String(e.message || e)));
    return;
  }
  const intervalles = lireReglages().intervalles;
  const lesJours = joursJoues(sessions);
  const colonne = document.createElement("div");
  colonne.className = "colonne stats";
  colonne.innerHTML = serieHtml(lesJours, aujourdhui)
    + MODES_A_BOITES.map((m) => modeHtml(m, statsDuMode({
      progressions: progressions.filter((p) => p.cle.startsWith(m.mode + ":")),
      reponses: reponses.filter((r) => r.mode === m.mode),
      aujourdhui
    }), intervalles)).join("")
    + autresHtml(bilanSessions(sessions, "mixte", aujourdhui), bilanSessions(sessions, "famille", aujourdhui), record);
  ecran.replaceChildren(colonne);
}
