/* Dialogue de confirmation dans l'app (jamais de fenêtre système alert/confirm/prompt).
   demander({ titre, paragraphes, liste, boutons: [{ libelle, valeur, style }] }) → Promise(valeur ou null). */

const dialogue = () => document.getElementById("dialogue");

export function demander({ titre, paragraphes = [], liste = [], boutons }) {
  const d = dialogue();
  document.getElementById("dialogue-titre").textContent = titre;

  const texte = document.getElementById("dialogue-texte");
  texte.replaceChildren();
  for (const p of paragraphes) {
    const el = document.createElement("p");
    el.textContent = p;
    texte.append(el);
  }
  if (liste.length) {
    const ul = document.createElement("ul");
    for (const l of liste) {
      const li = document.createElement("li");
      li.textContent = l;
      ul.append(li);
    }
    texte.append(ul);
  }

  return new Promise((resoudre) => {
    const zone = document.getElementById("dialogue-boutons");
    zone.replaceChildren();
    const fermer = (valeur) => {
      d.removeEventListener("cancel", surAnnulation);
      if (d.open) d.close();
      resoudre(valeur);
    };
    const surAnnulation = (e) => { e.preventDefault(); fermer(null); };
    d.addEventListener("cancel", surAnnulation);
    for (const b of boutons) {
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "bouton bouton-large" + (b.style ? " bouton-" + b.style : "");
      bouton.textContent = b.libelle;
      bouton.addEventListener("click", () => fermer(b.valeur));
      zone.append(bouton);
    }
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    const premier = zone.querySelector(".bouton-principal") || zone.querySelector("button");
    if (premier) premier.focus();
  });
}

/* Simple information, avec un bouton OK. */
export function informer(titre, ...paragraphes) {
  return demander({ titre, paragraphes, boutons: [{ libelle: "OK", valeur: true, style: "principal" }] });
}
