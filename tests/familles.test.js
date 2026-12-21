/* F5. Familles de verbes (tests du cahier des charges) et exercice du participe II. */
import { test, egal, egalProfond, verifier, lireFichier, lancer } from "./outils-test.js";
import { lireTableau } from "../js/logique/csv.js";
import { validerVerbe, idVerbe, sansMarque } from "../js/logique/verbes.js";
import { fusionnerFiches } from "../js/logique/import.js";
import {
  familles, familleDuVerbe, participeAvecAuxiliaire, mentionSeparable, lireParticipe, corrigerParticipe, serieExercice, explication
} from "../js/logique/familles.js";

const verbes = lireTableau(lireFichier("data/verbes.csv")).lignes.map((l) => {
  const r = validerVerbe(l.valeurs);
  return { ...r.fiche, id: r.id, pack: "base" };
});
const parId = new Map(verbes.map((v) => [v.id, v]));
const liste = familles(verbes);
const famille = (id) => liste.find((g) => g.id === id);
let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

test("Pack base : toute racine (root) existe comme verbe, et n'a pas elle-même de racine", () => {
  for (const v of verbes.filter((x) => x.root)) {
    const r = parId.get(idVerbe(v.root));
    verifier(r, v.inf + " : racine " + v.root + " absente");
    egal(r.root, "", v.inf + " : la racine " + v.root + " est elle-même préfixée");
  }
});

test("Pack base : aucun verbe orphelin, chaque verbe préfixé est dans une famille", () => {
  const dansFamille = new Set(liste.flatMap((g) => g.membres.map((m) => m.id)));
  for (const v of verbes.filter((x) => x.root)) verifier(dansFamille.has(v.id), v.inf + " hors famille");
  egal(liste.reduce((n, g) => n + g.membres.length, 0), verbes.filter((x) => x.root).length);
});

test("Inséparable : verstehen → verstanden (sans ge-) ; séparable : ankommen → angekommen", () => {
  egal(sansMarque(parId.get("verstehen").part2), "verstanden");
  egal(mentionSeparable(parId.get("verstehen")), "inséparable");
  egal(mentionSeparable(parId.get("an|kommen")), "séparable");
  for (const v of verbes.filter((x) => x.root && x.separable === "non")) {
    // Exception : la racine commence elle-même par ge (vergeben, begehen), ou le préfixe est ge (gefallen).
    const racineEnGe = idVerbe(v.root).startsWith("ge");
    verifier(!sansMarque(v.part2).startsWith(v.prefix + "ge") || racineEnGe || v.prefix === "ge", v.inf + " : ge- ajouté après un préfixe inséparable");
  }
  for (const v of verbes.filter((x) => x.separable === "oui")) {
    verifier(sansMarque(v.part2).startsWith(v.prefix + "ge"), v.inf + " : participe séparable sans « préfixe + ge »");
  }
});

test("Famille de fahren : racine, membres triés, séparable avant inséparable pour un même préfixe", () => {
  const g = famille("fahren");
  verifier(g, "famille fahren");
  egal(g.racine.inf, "fahren");
  const ids = g.membres.map((m) => m.id);
  verifier(ids.includes("ab|fahren") && ids.includes("um|fahren") && ids.includes("umfahren") && ids.includes("erfahren"), ids.join(", "));
  verifier(ids.indexOf("um|fahren") === ids.indexOf("umfahren") - 1, "um|fahren juste avant umfahren");
  const prefixes = g.membres.map((m) => m.prefix);
  egalProfond(prefixes, [...prefixes].sort((a, b) => a.localeCompare(b, "de")));
});

test("Familles dans l'ordre alphabétique ; familleDuVerbe pour une racine, un préfixé, un verbe seul", () => {
  const noms = liste.map((g) => g.id);
  egalProfond(noms, [...noms].sort((a, b) => a.localeCompare(b, "de", { sensitivity: "base" })));
  egal(familleDuVerbe(liste, "kommen"), "kommen");
  egal(familleDuVerbe(liste, "an|kommen"), "kommen");
  egal(familleDuVerbe(liste, "sein"), null);
});

test("Pack perso : un verbe dont la racine est inconnue n'apparaît pas ; une racine perso crée sa famille", () => {
  const orphelin = { ...validerVerbe({ inf: "zer|blasen", pres3: "x", pret3: "x", part2: "x", fr: "x", level: "B1", type: "fort", root: "inconnu", prefix: "zer", separable: "oui", source: "manuel", status: "ok" }).fiche, id: "zer|blasen", nature: "verbe" };
  const racine = { ...validerVerbe({ inf: "glimmen", pres3: "glimmt", pret3: "glomm", part2: "geglommen", fr: "rougeoyer", level: "C1", type: "fort", source: "manuel", status: "ok" }).fiche, id: "glimmen", nature: "verbe" };
  const prefixe = { ...validerVerbe({ inf: "verglimmen", pres3: "verglimmt", pret3: "verglomm", part2: "verglommen*", fr: "s'éteindre doucement", level: "C1", type: "fort", root: "glimmen", prefix: "ver", separable: "non", source: "manuel", status: "ok" }).fiche, id: "verglimmen", nature: "verbe" };
  const lot = fusionnerFiches(verbes, [orphelin, racine, prefixe], "verbe");
  const l = familles(lot);
  verifier(!l.some((g) => g.membres.some((m) => m.id === "zer|blasen")), "orphelin absent");
  egal(familleDuVerbe(l, "zer|blasen"), null);
  egalProfond(l.find((g) => g.id === "glimmen").membres.map((m) => m.id), ["verglimmen"]);
});

test("Participe avec auxiliaire : ist, hat, hat ou ist", () => {
  egal(participeAvecAuxiliaire("gekommen*"), "ist gekommen");
  egal(participeAvecAuxiliaire("genommen"), "hat genommen");
  egal(participeAvecAuxiliaire("gefahren(*)"), "hat ou ist gefahren");
});

test("Réponse : « ist angekommen » et « angekommen* » acceptés, « hat angekommen » et « angekommen » refusés", () => {
  const v = parId.get("an|kommen");
  egal(lireParticipe("  ist   angekommen "), "angekommen*");
  egal(lireParticipe("Hat genommen"), "genommen");
  verifier(corrigerParticipe(v, "ist angekommen").juste);
  verifier(corrigerParticipe(v, "angekommen*").juste);
  const sansSein = corrigerParticipe(v, "angekommen");
  verifier(!sansSein.juste && sansSein.etoileFausse, "angekommen sans sein");
  verifier(!corrigerParticipe(v, "hat angekommen").juste);
  verifier(!corrigerParticipe(v, "ist ankommen").juste);
  egal(corrigerParticipe(v, "x").attendue, "ist angekommen");
});

test("Réponse : haben (verstanden), haben ou sein (umfahren), tolérance des umlauts", () => {
  verifier(corrigerParticipe(parId.get("verstehen"), "hat verstanden").juste);
  verifier(corrigerParticipe(parId.get("verstehen"), "verstanden").juste);
  verifier(!corrigerParticipe(parId.get("verstehen"), "verstanden*").juste);
  const bekannt = verbes.find((x) => x.root && /[äöü]/.test(sansMarque(x.part2)) && !x.part2.endsWith("*"));
  if (bekannt) {
    const sansUmlaut = sansMarque(bekannt.part2).replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");
    verifier(corrigerParticipe(bekannt, sansUmlaut, { tolerance: true }).juste, bekannt.inf + " avec tolérance");
    verifier(!corrigerParticipe(bekannt, sansUmlaut, { tolerance: false }).juste, bekannt.inf + " sans tolérance");
  }
});

test("Série : une famille entière mélangée, ou 10 verbes de toutes les familles, sans doublon", () => {
  const g = famille("nehmen");
  const s = serieExercice(liste, { famille: "nehmen", hasard });
  egal(s.length, g.membres.length);
  egalProfond(s.map((e) => e.verbe.id).sort(), g.membres.map((m) => m.id).sort());
  verifier(s.every((e) => e.racine.id === "nehmen"));
  const t = serieExercice(liste, { hasard });
  egal(t.length, 10);
  egal(new Set(t.map((e) => e.verbe.id)).size, 10);
  verifier(t.every((e) => e.verbe.root && idVerbe(e.verbe.root) === e.racine.id));
});

test("Explication selon le préfixe", () => {
  verifier(explication(parId.get("an|kommen")).includes("séparable « an »"));
  verifier(explication(parId.get("verstehen")).includes("pas de ge-"));
});

lancer("Familles de verbes (F5)");
