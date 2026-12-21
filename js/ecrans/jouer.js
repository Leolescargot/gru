/* Jouer : accès à chaque mode : cartes, entraîneur de verbes, phrases à trous, mode mixte et familles de verbes. */
import { definirEntete } from "../ui/entete.js";
import { compterVerbesDuJour } from "./verbes.js";
import { compterCartesDuJour } from "./cartes.js";
import { compterTrousDuJour } from "./trous.js";
import { compterFamilles } from "./familles.js";
import { lireDivers } from "../stockage/db.js";

/* Modes jouables : titre, sous-titre, lien, compteur du jour, mot pour « nouveaux ». */
export const MODES = [
  { titre: "Cartes", detail: "Mots et verbes, dans les deux sens", lien: "#cartes", compter: compterCartesDuJour, nouveau: "nouvelles", indispo: "Cartes indisponibles" },
  { titre: "Verbes irréguliers", detail: "Présent, prétérit, participe II", lien: "#verbes", compter: compterVerbesDuJour, nouveau: "nouveaux", indispo: "Verbes indisponibles" },
  { titre: "Phrases à trous", detail: "Retrouver le mot manquant d'une phrase", lien: "#trous", compter: compterTrousDuJour, nouveau: "nouvelles", indispo: "Phrases indisponibles" }
];

/* Texte « N à réviser · M nouveaux » d'un mode. */
export function resumeDuJour(contenu, nouveau = "nouveaux") {
  const n = contenu.echues.length;
  const m = contenu.nouvelles.length;
  if (n === 0 && m === 0) {
    return contenu.quotaNouvellesAtteint ? "Nouveautés du jour vues · révision libre possible" : "Rien à réviser aujourd'hui";
  }
  return n + " à réviser · " + m + " " + nouveau;
}

const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 4.6 16 12l-7.4 7.4 1.4 1.4L18.8 12 10 3.2z"/></svg>';

/* Carte d'un mode avec son compteur, remplie dès que le compte est prêt. */
export function carteMode(mode, { detail = true } = {}) {
  const a = document.createElement("a");
  a.className = "carte mode";
  a.href = mode.lien;
  a.innerHTML = `<span class="mode-texte"><strong></strong>${detail ? '<span class="discret petit"></span>' : ""}<span class="mode-compteur" aria-live="polite">…</span></span>${FLECHE}`;
  a.querySelector("strong").textContent = mode.titre;
  if (detail) a.querySelector(".discret").textContent = mode.detail;
  const remplir = mode.compter().then((contenu) => {
    a.querySelector(".mode-compteur").textContent = resumeDuJour(contenu, mode.nouveau);
    if (contenu.echues.length + contenu.nouvelles.length === 0) a.classList.add("mode-calme");
  }).catch(() => {
    a.querySelector(".mode-compteur").textContent = mode.indispo;
  });
  return { element: a, pret: remplir };
}

/* Mode mixte : toujours disponible ; affiche le record. */
export function carteMixte({ detail = true } = {}) {
  const a = document.createElement("a");
  a.className = "carte mode";
  a.href = "#mixte";
  a.innerHTML = `<span class="mode-texte"><strong>Mode mixte</strong>${detail ? '<span class="discret petit">20 questions de tous les types, avec score</span>' : ""}<span class="mode-compteur">Toujours disponible</span></span>${FLECHE}`;
  lireDivers("meilleurScoreMixte").then((r) => {
    if (Number(r) > 0) a.querySelector(".mode-compteur").textContent = "Record : " + r + " points";
  }).catch(() => {});
  return a;
}

/* Familles de verbes : entraînement libre, toujours disponible ; affiche le nombre de familles. */
export function carteFamilles() {
  const a = document.createElement("a");
  a.className = "carte mode";
  a.href = "#familles";
  a.innerHTML = `<span class="mode-texte"><strong>Familles de verbes</strong><span class="discret petit">Les verbes préfixés d'une même racine</span><span class="mode-compteur">Entraînement libre</span></span>${FLECHE}`;
  compterFamilles().then((n) => {
    if (n > 0) a.querySelector(".mode-compteur").textContent = n + " familles · entraînement libre";
  }).catch(() => {});
  return a;
}

export async function afficherJouer(ecran) {
  definirEntete({ titre: "Jouer" });
  const colonne = document.createElement("div");
  colonne.className = "colonne";
  const cartes = MODES.map((m) => carteMode(m));
  colonne.append(...cartes.map((c) => c.element));
  colonne.append(carteMixte(), carteFamilles());
  await Promise.all(cartes.map((c) => c.pret));
  ecran.replaceChildren(colonne);
}
