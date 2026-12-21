/* F9. Exporter et importer la sauvegarde (partie interface : fichiers, dialogues, stockage). */
import { construireSauvegarde, lireSauvegarde, fusionner, resumerSauvegarde, nomFichierSauvegarde } from "../logique/sauvegarde.js";
import { jourLocal } from "../logique/dates.js";
import { lireToutesDonnees, remplacerToutesDonnees, ecrireDivers } from "../stockage/db.js";
import { lireReglages, ecrireReglages } from "../stockage/reglages.js";
import { demander, informer } from "./dialogue.js";
import { afficherMessage } from "./message.js";
import { VERSION } from "../version.js";

/* Exporte un fichier JSON. Sur iPhone et iPad : feuille de partage (Enregistrer dans Fichiers…) ;
   sur ordinateur : téléchargement. Renvoie true si l'export a eu lieu. */
export async function exporterSauvegarde() {
  let texte, nom;
  try {
    const maintenant = new Date();
    const s = construireSauvegarde({ donnees: await lireToutesDonnees(), reglages: lireReglages(), versionApp: VERSION, date: maintenant });
    texte = JSON.stringify(s, null, 1);
    nom = nomFichierSauvegarde(maintenant);
  } catch (e) {
    await informer("Export impossible", "Les données n'ont pas pu être lues sur cet appareil.", String(e && e.message || e));
    return false;
  }

  const fichier = new File([texte], nom, { type: "application/json" });
  const ecranTactile = navigator.maxTouchPoints > 0;
  let fait = false;

  if (ecranTactile && navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: "Sauvegarde Gru" });
      fait = true;
    } catch (e) {
      if (e && e.name === "AbortError") return false; // le joueur a fermé la feuille de partage
    }
  }
  if (!fait) {
    const url = URL.createObjectURL(fichier);
    const a = document.createElement("a");
    a.href = url;
    a.download = nom;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    fait = true;
  }
  await ecrireDivers("dernierExport", jourLocal());
  afficherMessage("Sauvegarde exportée : " + nom);
  return true;
}

/* Branche le sélecteur de fichier de la page (<input type="file" id="choix-fichier">).
   Le bouton « Importer » est une étiquette <label for="choix-fichier"> : c'est le navigateur lui-même
   qui ouvre le choix de fichier (Safari ignore un clic simulé par script sur un champ caché).
   apres() est appelée si des données ont changé. */
export function brancherImport(apres) {
  const champ = document.getElementById("choix-fichier");
  champ.onchange = async () => {
    const f = champ.files && champ.files[0];
    champ.value = ""; // pour pouvoir rechoisir le même fichier ensuite
    if (f && await importerFichier(f)) apres();
  };
}

function dateLisible(jour) {
  const [a, m, j] = jour.split("-");
  return a && m && j ? j + "/" + m + "/" + a : "date inconnue";
}

async function importerFichier(fichier) {
  let texte;
  try {
    texte = await fichier.text();
  } catch (e) {
    await informer("Fichier illisible", "Ce fichier n'a pas pu être lu. Rien n'a été modifié.");
    return false;
  }
  const lu = lireSauvegarde(texte);
  if (!lu.ok) {
    await informer("Sauvegarde refusée", lu.erreur);
    return false;
  }

  const r = resumerSauvegarde(lu.sauvegarde);
  const choix = await demander({
    titre: "Importer cette sauvegarde ?",
    paragraphes: ["Sauvegarde du " + dateLisible(r.jour) + " (version " + (r.versionApp ?? "?") + " de Gru) :"],
    liste: [
      r.fichesSuivies + " fiche(s) en cours d'apprentissage",
      r.fichesPerso + " fiche(s) de vos listes",
      r.sessions + " session(s) terminée(s)"
    ],
    boutons: [
      { libelle: "Remplacer mes données", valeur: "remplacer", style: "principal" },
      { libelle: "Fusionner avec mes données", valeur: "fusionner" },
      { libelle: "Annuler", valeur: null }
    ]
  });
  if (!choix) return false;

  const confirme = await demander(choix === "remplacer"
    ? {
        titre: "Remplacer toutes vos données ?",
        paragraphes: [
          "La progression, les fiches de vos listes, les corrections, la série, les statistiques et les réglages de cet appareil seront remplacés par ceux de la sauvegarde.",
          "Les données actuelles de cet appareil seront perdues. Pensez à les exporter d'abord si vous voulez les garder."
        ],
        boutons: [
          { libelle: "Remplacer", valeur: true, style: "danger" },
          { libelle: "Annuler", valeur: false, style: "principal" }
        ]
      }
    : {
        titre: "Fusionner les données ?",
        paragraphes: [
          "Les données de la sauvegarde s'ajoutent à celles de cet appareil. Pour une même fiche et un même mode, la progression la plus récente est gardée.",
          "Vos réglages actuels ne changent pas."
        ],
        boutons: [
          { libelle: "Fusionner", valeur: true, style: "principal" },
          { libelle: "Annuler", valeur: false }
        ]
      });
  if (!confirme) return false;

  try {
    if (choix === "remplacer") {
      await remplacerToutesDonnees(lu.sauvegarde.donnees);
      ecrireReglages(lu.sauvegarde.reglages);
    } else {
      await remplacerToutesDonnees(fusionner(await lireToutesDonnees(), lu.sauvegarde.donnees));
    }
  } catch (e) {
    await informer("Import impossible", "L'enregistrement a échoué. Rien n'a été modifié.", String(e && e.message || e));
    return false;
  }
  afficherMessage(choix === "remplacer" ? "Sauvegarde importée : données remplacées." : "Sauvegarde fusionnée avec vos données.");
  return true;
}
