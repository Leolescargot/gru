/* En-tête de chaque écran : titre, bouton à gauche (retour), bouton à droite (réglages…). */

const ICONES = {
  reglages: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.2 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5A3.5 3.5 0 1 1 13 8.5a3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
  retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 4.6 8 12l7.4 7.4-1.4 1.4L5.2 12 14 3.2z"/></svg>'
};

function bouton({ icone, libelle, texte, action }) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "bouton-entete";
  b.setAttribute("aria-label", libelle);
  b.innerHTML = (ICONES[icone] || "") + (texte ? "<span></span>" : "");
  if (texte) b.querySelector("span").textContent = texte;
  b.addEventListener("click", action);
  return b;
}

export function definirEntete({ titre, gauche = null, droite = null }) {
  document.getElementById("entete-titre").textContent = titre;
  document.getElementById("entete-gauche").replaceChildren(...(gauche ? [bouton(gauche)] : []));
  document.getElementById("entete-droite").replaceChildren(...(droite ? [bouton(droite)] : []));
  document.title = titre === "Gru" ? "Gru" : titre + " · Gru";
}
