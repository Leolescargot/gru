/* Export de fichiers. Sur iPhone et iPad : feuille de partage (Enregistrer dans Fichiers, AirDrop…) ;
   sur ordinateur : téléchargement. fichiers : [{ nom, texte, type }].
   Renvoie true si l'export a eu lieu, false si le joueur a fermé la feuille de partage. */
export async function partagerFichiers(fichiers, titre) {
  const objets = fichiers.map((f) => new File([f.texte], f.nom, { type: f.type }));
  const ecranTactile = navigator.maxTouchPoints > 0;

  if (ecranTactile && navigator.canShare && navigator.canShare({ files: objets })) {
    try {
      await navigator.share({ files: objets, title: titre });
      return true;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
      // Autre refus du partage : téléchargement à la place.
    }
  }
  for (const fichier of objets) {
    const url = URL.createObjectURL(fichier);
    const a = document.createElement("a");
    a.href = url;
    a.download = fichier.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return true;
}
