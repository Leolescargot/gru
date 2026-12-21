/* Import et export CSV des listes perso (M1 à M5) et fiches de mots.
   Cas du cahier des charges (section « Import et export CSV ») et cas complémentaires. */
import { test, egal, egalProfond, verifier, lireFichier, lancer } from "./outils-test.js";
import { analyserImport, detecterType, exporterListes, cleFiche } from "../js/logique/import.js";
import { validerMot, idAttendu, decouperNom } from "../js/logique/mots.js";
import { cleProgression } from "../js/stockage/progression.js";

const ENTETE_MOTS = "id;de;pos;plural;fr;example_de;cloze;alt;level;theme;source;status;note";
const mot = (id, de, pos, fr, extra = {}) => ({ id, de, pos, plural: "", fr, example_de: "", cloze: "", alt: "",
  level: "A2", theme: "", source: "manuel", status: "ok", note: "", ...extra });

/* Applique un import à un faux stockage (fiches perso et progression), comme le fait l'app. */
function appliquer(stock, resultat) {
  for (const f of resultat.fiches) stock.perso.set(f.cle, f);
}

// ---------- Fiches de mots ----------

test("Mot : id d'un nom « lemme|n|article », d'un autre mot « lemme|pos »", () => {
  egal(idAttendu("die Überforderung", "n"), "überforderung|n|die");
  egal(idAttendu("schnell", "adj"), "schnell|adj");
  egalProfond(decouperNom("Der Hund"), { article: "der", lemme: "Hund" });
  egal(decouperNom("Hund"), null);
});

test("Mot : der See et die See sont deux fiches distinctes", () => {
  const a = validerMot(mot("see|n|der", "der See", "n", "lac"));
  const b = validerMot(mot("see|n|die", "die See", "n", "mer"));
  egal(a.erreurs.length + b.erreurs.length, 0);
  verifier(a.id !== b.id);
});

test("Mot : nom sans article rejeté ; article de l'id différent de celui de de rejeté", () => {
  egal(validerMot(mot("hund|n|der", "Hund", "n", "chien")).erreurs[0], "nom sans article : « Hund » (der, die ou das)");
  verifier(validerMot(mot("hund|n|die", "der Hund", "n", "chien")).erreurs[0].includes("l'article ne correspond pas"));
  verifier(validerMot(mot("hund", "der Hund", "n", "chien")).erreurs[0].includes("lemme|n|article"));
});

test("Mot : pos, level et status hors liste rejetés ; casse corrigée", () => {
  verifier(validerMot(mot("x|nom", "x", "nom", "x")).erreurs.some((e) => e.startsWith("pos « nom »")));
  verifier(validerMot(mot("x|adj", "x", "adj", "x", { level: "A1" })).erreurs.some((e) => e.startsWith("level")));
  verifier(validerMot(mot("x|adj", "x", "adj", "x", { status: "valide" })).erreurs.some((e) => e.startsWith("status")));
  const r = validerMot(mot("Schnell|ADJ", "schnell", "ADJ", "rapide", { level: "b1", status: "OK" }));
  egal(r.erreurs.length, 0);
  egal(r.id, "schnell|adj");
  egal(r.fiche.level, "B1");
});

test("Mot : avertissements (plus de 3 sens, cloze absent de l'exemple), ligne gardée", () => {
  const r = validerMot(mot("bank|n|die", "die Bank", "n", "banque ; banc ; rive ; comptoir",
    { example_de: "Ich gehe zur Bank.", cloze: "Banken" }));
  egal(r.erreurs.length, 0);
  egal(r.fiche.fr, "banque ; banc ; rive");
  egal(r.avertissements.length, 2);
});

// ---------- Import ----------

test("Type reconnu aux colonnes ; fichier sans colonnes connues refusé", () => {
  egal(detecterType(["id", "de", "pos", "fr"]), "mot");
  egal(detecterType(["inf", "pres3", "pret3", "part2", "fr"]), "verbe");
  egal(detecterType(["nom", "prenom"]), null);
  const r = analyserImport("nom;prenom\nDupont;Jean\n");
  egal(r.ok, false);
});

test("Un fichier au séparateur point-virgule avec BOM s'importe", () => {
  const r = analyserImport("\ufeff" + ENTETE_MOTS + "\nhund|n|der;der Hund;n;-e;chien;;;;A2;vie courante;manuel;ok;\n");
  egal(r.ok, true);
  egal(r.type, "mot");
  egal(r.separateur, ";");
  egal(r.ajoutees, 1);
  egal(r.fiches[0].cle, "mot:hund|n|der");
  egal(r.fiches[0].de, "der Hund");
  egal(r.fiches[0].plural, "-e");
});

test("Une ligne sans fr est rejetée avec son numéro", () => {
  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\n\nkatze|n|die;die Katze;n;;;;;;A2;;manuel;ok;\n");
  egal(r.ajoutees, 1);
  egal(r.rejets.length, 1);
  egal(r.rejets[0].numero, 4, "la ligne vide compte dans la numérotation");
  egalProfond(r.rejets[0].raisons, ["champ « fr » vide"]);
});

test("Un nom sans article est rejeté", () => {
  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;Hund;n;;chien;;;;A2;;manuel;ok;\n");
  egal(r.ajoutees, 0);
  egal(r.rejets[0].numero, 2);
  verifier(r.rejets[0].raisons[0].startsWith("nom sans article"));
});

test("Réimporter une fiche modifiée la met à jour et conserve sa boîte (M1)", () => {
  const stock = { perso: new Map(), progression: new Map() };
  appliquer(stock, analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\n"));
  const cle = cleProgression("carte", "mot", "hund|n|der");
  stock.progression.set(cle, { cle, boite: 4, echeance: "2027-01-05" });

  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;-e;\"chien ; toutou\";;;;A2;;manuel;ok;\n", { persoExistants: stock.perso });
  egal(r.ajoutees, 0);
  egal(r.misesAJour, 1);
  appliquer(stock, r);
  egal(stock.perso.get("mot:hund|n|der").fr, "chien ; toutou");
  egal(stock.progression.get(cle).boite, 4, "la progression, liée à l'id, n'est pas touchée");
});

test("Une fiche absente du second import reste présente (M2) ; une fiche identique n'est pas réécrite", () => {
  const stock = { perso: new Map() };
  appliquer(stock, analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\nkatze|n|die;die Katze;n;;chat;;;;A2;;manuel;ok;\n"));
  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\n", { persoExistants: stock.perso });
  egal(r.identiques, 1);
  egal(r.fiches.length, 0);
  appliquer(stock, r);
  verifier(stock.perso.has("mot:katze|n|die"));
  egal(stock.perso.size, 2);
});

test("Un champ entre guillemets contenant un point-virgule est lu en entier", () => {
  const r = analyserImport(ENTETE_MOTS + '\nbank|n|die;die Bank;n;;"banque ; banc";;;;A2;;manuel;ok;"Banken ; Bänke"\n');
  egal(r.fiches[0].fr, "banque ; banc");
  egal(r.fiches[0].note, "Banken ; Bänke");
});

test("Fichier à virgules, colonnes dans un autre ordre, colonne inconnue ignorée", () => {
  const r = analyserImport("de,fr,pos,id,level,source,status,remarque\nder Hund,chien,n,hund|n|der,A2,manuel,ok,à revoir\n");
  egal(r.separateur, ",");
  egal(r.ajoutees, 1);
  egalProfond(r.colonnesIgnorees, ["remarque"]);
  egal(r.fiches[0].remarque, undefined);
});

test("Deux lignes de même id : la seconde met à jour la première, avec un avertissement", () => {
  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\nhund|n|der;der Hund;n;;\"chien ; toutou\";;;;A2;;manuel;ok;\n");
  egal(r.fiches.length, 1);
  egal(r.fiches[0].fr, "chien ; toutou");
  verifier(r.avertissements.some((a) => a.numero === 3 && a.message.startsWith("même id que la ligne 2")));
});

test("Colonne obligatoire absente : fichier refusé, rien n'est importé", () => {
  const r = analyserImport("id;de;pos;fr\nhund|n|der;der Hund;n;chien\n");
  egal(r.ok, false);
  verifier(r.erreur.includes("level") && r.erreur.includes("source") && r.erreur.includes("status"));
});

test("Fiche perso de même id qu'une fiche base : importée, avec un avertissement (M4)", () => {
  const r = analyserImport(ENTETE_MOTS + "\nhund|n|der;der Hund;n;;chien;;;;A2;;manuel;ok;\n", { idsBase: { mot: new Set(["hund|n|der"]), verbe: new Set() } });
  egal(r.remplacentBase, 1);
  egal(r.fiches.length, 1);
});

const ENTETE_VERBES = "inf;pres3;pret3;part2;aux_info;fr;example_de;cloze;alt;level;type;root;prefix;separable;source;status;note";

test("Verbes : (*) sans aux_info gardé avec un avertissement ; racine inconnue signalée", () => {
  const r = analyserImport(ENTETE_VERBES +
    "\nschwimmen;schwimmt;schwamm;geschwommen(*);;nager;;;;A2;fort;;;;manuel;ok;" +
    "\nweg|schwimmen;schwimmt weg;schwamm weg;weggeschwommen*;;s'éloigner à la nage;;;;B1;fort;schwimmen;weg;oui;manuel;ok;" +
    "\nzu|bringen;bringt zu;brachte zu;zugebracht;;passer (du temps);;;;C1;mixte;bringen;zu;oui;manuel;ok;\n",
    { verbesConnus: new Set(["fahren"]) });
  egal(r.type, "verbe");
  egal(r.ajoutees, 3);
  egal(r.rejets.length, 0);
  verifier(r.avertissements.some((a) => a.numero === 2 && a.message.includes("haben ou sein selon le sens")));
  verifier(!r.avertissements.some((a) => a.id === "weg|schwimmen" && a.message.includes("racine")), "racine présente dans le fichier");
  verifier(r.avertissements.some((a) => a.id === "zu|bringen" && a.message.includes("racine « bringen » inconnue")));
  egal(r.fiches[1].cle, "verbe:weg|schwimmen");
});

test("Verbes : ligne sans part2 rejetée ; type hors liste rejeté", () => {
  const r = analyserImport(ENTETE_VERBES +
    "\nschwimmen;schwimmt;schwamm;;;nager;;;;A2;fort;;;;manuel;ok;" +
    "\nlaufen;läuft;lief;gelaufen*;;courir;;;;A2;régulier;;;;manuel;ok;\n");
  egal(r.ajoutees, 0);
  egalProfond(r.rejets.map((x) => x.numero), [2, 3]);
});

// ---------- Export (M5) ----------

test("Export de mes listes : un fichier par type, mêmes colonnes que l'import, réimportable à l'identique", () => {
  const stock = { perso: new Map() };
  appliquer(stock, analyserImport(ENTETE_MOTS + '\nbank|n|die;die Bank;n;;"banque ; banc";Ich gehe zur Bank.;Bank;;A2;vie courante;manuel;ok;"Il dit ""Bank""."\n'));
  appliquer(stock, analyserImport(ENTETE_VERBES + "\nschwimmen;schwimmt;schwamm;geschwommen(*);\"sein : se déplacer ; haben : activité\";nager;;;;A2;fort;;;;manuel;ok;\n"));
  const fichiers = exporterListes([...stock.perso.values()], new Date(2026, 11, 21));
  egalProfond(fichiers.map((f) => f.nom), ["gru-mes-mots-2026-12-21.csv", "gru-mes-verbes-2026-12-21.csv"]);
  // L'export ajoute la colonne example_fr (traduction de l'exemple) ; les fichiers sans elle restent importables.
  const avecTraduction = (entete) => entete.replace("example_de;", "example_de;example_fr;");
  verifier(fichiers[0].texte.startsWith("\ufeff" + avecTraduction(ENTETE_MOTS) + "\n"), "BOM et en-tête des mots");
  verifier(fichiers[1].texte.startsWith("\ufeff" + avecTraduction(ENTETE_VERBES) + "\n"), "BOM et en-tête des verbes");
  for (const f of fichiers) {
    const r = analyserImport(f.texte, { persoExistants: stock.perso });
    egal(r.identiques, 1, "réimport de " + f.nom);
    egal(r.fiches.length, 0);
  }
  egalProfond(exporterListes([]), []);
});

test("Clé d'une fiche perso : « type:id »", () => {
  egal(cleFiche("verbe", "ab|fahren"), "verbe:ab|fahren");
});

// ---------- Fichiers d'exemple (exemples/, pour les essais avec Numbers et Excel) ----------

test("exemples/mots-exemple.csv : 8 fiches, lignes 6, 10, 11 et 13 rejetées, 3 avertissements", () => {
  const r = analyserImport(lireFichier("exemples/mots-exemple.csv"));
  egal(r.separateur, ";");
  egal(r.ajoutees, 8);
  egalProfond(r.rejets.map((x) => x.numero), [6, 10, 11, 13]);
  egal(r.avertissements.length, 3);
});

test("exemples/verbes-exemple.csv (virgules, sans BOM) : 8 fiches, lignes 9, 10 et 11 rejetées", () => {
  const r = analyserImport(lireFichier("exemples/verbes-exemple.csv"), { idsBase: { mot: new Set(), verbe: new Set(["fahren"]) }, verbesConnus: new Set(["fahren"]) });
  egal(r.separateur, ",");
  egal(r.ajoutees, 8);
  egalProfond(r.rejets.map((x) => x.numero), [9, 10, 11]);
  egal(r.remplacentBase, 1);
  egal(r.avertissements.length, 4);
  egal(r.fiches.find((f) => f.id === "schelten").example_de, "Der Vater schalt die Kinder, weil sie zu spät kamen.");
});

lancer("Import et export CSV (M1 à M5)");
