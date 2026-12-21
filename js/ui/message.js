/* Court message en bas de l'écran (lu par VoiceOver grâce à role="status"). */
let minuteur = null;

export function afficherMessage(texte, duree = 3500) {
  const el = document.getElementById("message");
  el.textContent = texte;
  el.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { el.hidden = true; }, duree);
}
