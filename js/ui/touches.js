/* Rangée de touches ä ö ü ß * au-dessus du clavier iOS, pour les champs de saisie allemande.
   Elle reste collée au-dessus du clavier grâce à visualViewport, et ne retire pas le focus du champ. */

let rangee = null;
let champActif = null;

function placer() {
  if (!rangee) return;
  const vv = window.visualViewport;
  const basClavier = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
  rangee.style.bottom = basClavier + "px";
}

function inserer(texte) {
  const c = champActif;
  if (!c) return;
  const debut = c.selectionStart ?? c.value.length;
  const fin = c.selectionEnd ?? c.value.length;
  c.value = c.value.slice(0, debut) + texte + c.value.slice(fin);
  c.setSelectionRange(debut + texte.length, debut + texte.length);
  c.dispatchEvent(new Event("input", { bubbles: true }));
}

function creer(touches) {
  const r = document.createElement("div");
  r.className = "touches";
  r.setAttribute("role", "toolbar");
  r.setAttribute("aria-label", "Caractères allemands");
  r.hidden = true;
  for (const t of touches) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "touche";
    b.textContent = t;
    b.setAttribute("aria-label", t === "*" ? "étoile (auxiliaire sein)" : t);
    // pointerdown + preventDefault : le champ garde le focus, le clavier reste ouvert.
    b.addEventListener("pointerdown", (e) => e.preventDefault());
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => inserer(t));
    r.append(b);
  }
  document.body.append(r);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", placer);
    window.visualViewport.addEventListener("scroll", placer);
  }
  return r;
}

/* Branche la rangée sur des champs. Renvoie une fonction qui la retire. */
export function brancherTouches(champs, touches = ["ä", "ö", "ü", "ß", "*"]) {
  if (rangee) rangee.remove();
  rangee = creer(touches);
  const afficher = (champ) => {
    champActif = champ;
    rangee.hidden = false;
    placer();
    // Laisse au clavier le temps de s'ouvrir, puis garde le champ visible au-dessus.
    setTimeout(() => { placer(); champ.scrollIntoView({ block: "center", behavior: "smooth" }); }, 320);
  };
  const masquer = () => {
    setTimeout(() => {
      if (!champs.includes(document.activeElement)) { rangee && (rangee.hidden = true); champActif = null; }
    }, 60);
  };
  for (const c of champs) {
    c.addEventListener("focus", () => afficher(c));
    c.addEventListener("blur", masquer);
  }
  return () => {
    if (rangee) rangee.remove();
    rangee = null;
    champActif = null;
  };
}
