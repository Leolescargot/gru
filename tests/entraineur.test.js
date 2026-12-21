/* F3. Entraîneur de verbes, boîtes de Leitner et sessions (tests du cahier des charges, sections F2 et F3). */
import { test, egal, egalProfond, verifier, aleaGraine, lireFichier, lancer } from "./outils-test.js";
import { corrigerForme, corrigerVerbe, propositionsForme } from "../js/logique/entraineur.js";
import { noter, estDifficile, estEchue, delaisParNote } from "../js/logique/leitner.js";
import { contenuSession, quotasUtilises, remettreDansLaFile, fichesLibres } from "../js/logique/sessions.js";
import { lireTableau } from "../js/logique/csv.js";
import { validerVerbe, FORMES } from "../js/logique/verbes.js";

const verbes = lireTableau(lireFichier("data/verbes.csv")).lignes.map((l) => validerVerbe(l.valeurs).fiche);
const v = (inf) => verbes.find((x) => x.inf === inf);
const INTERVALLES = [1, 2, 4, 8, 16];

/* ----- Correction des formes (tests F3) ----- */

test("fahren : « fuhr » accepté, « fur » refusé", () => {
  egal(corrigerForme(v("fahren"), "pret3", "fuhr").juste, true);
  egal(corrigerForme(v("fahren"), "pret3", "fur").juste, false);
});

test("gehen (sein) : « gegangen » refusé, « gegangen* » accepté", () => {
  egal(corrigerForme(v("gehen"), "part2", "gegangen").juste, false);
  egal(corrigerForme(v("gehen"), "part2", "gegangen").etoileFausse, true);
  egal(corrigerForme(v("gehen"), "part2", "gegangen*").juste, true);
  egal(corrigerForme(v("gehen"), "part2", "gegangen *").juste, true, "espace avant l'étoile tolérée");
});

test("sehen (haben) : « gesehen* » refusé", () => {
  egal(corrigerForme(v("sehen"), "part2", "gesehen").juste, true);
  egal(corrigerForme(v("sehen"), "part2", "gesehen*").juste, false);
});

test("fahren (gefahren(*)) : « gefahren » et « gefahren* » acceptés, aux_info présent", () => {
  egal(corrigerForme(v("fahren"), "part2", "gefahren").juste, true);
  egal(corrigerForme(v("fahren"), "part2", "gefahren*").juste, true);
  egal(corrigerForme(v("fahren"), "part2", "gefahren(*)").juste, true);
  verifier(v("fahren").aux_info.length > 20);
});

test("fließen : « floss » et « floß » acceptés (floß : ancienne graphie)", () => {
  egal(corrigerForme(v("fließen"), "pret3", "floss").juste, true);
  const r = corrigerForme(v("fließen"), "pret3", "floß");
  egal(r.juste, true);
  egal(r.ancienne, true);
});

test("ab|fahren : « fährt ab » accepté, « abfährt » refusé", () => {
  egal(corrigerForme(v("ab|fahren"), "pres3", "fährt ab").juste, true);
  egal(corrigerForme(v("ab|fahren"), "pres3", "faehrt ab").juste, true, "tolérance ae");
  egal(corrigerForme(v("ab|fahren"), "pres3", "abfährt").juste, false);
});

test("Variantes de alt : backen accepte bäckt et buk ; senden accepte gesendet", () => {
  egal(corrigerForme(v("backen"), "pres3", "bäckt").juste, true);
  egal(corrigerForme(v("backen"), "pret3", "buk").juste, true);
  egal(corrigerForme(v("senden"), "part2", "gesendet").juste, true);
  egal(corrigerForme(v("backen"), "pret3", "bakte").juste, false);
});

test("2 formes justes sur 3 : le verbe passe en « Encore » (boîte 1)", () => {
  const c = corrigerVerbe(v("fahren"), { pres3: "fährt", pret3: "fuhr", part2: "gefahrt" });
  egal(c.toutesJustes, false);
  egal(c.formes.pres3.juste, true);
  egal(c.formes.part2.juste, false);
  const p = noter({ cle: "verbe:verbe:fahren", boite: 3, echeance: "2026-12-20", passages: 2, derniers: ["bien", "bien"], consecutives: 2 }, c.toutesJustes ? "bien" : "encore", { jour: "2026-12-21", intervalles: INTERVALLES });
  egal(p.boite, 1);
});

/* ----- Boîtes de Leitner (tests F2, mêmes règles en F3) ----- */

test("« Facile » depuis la boîte 1 : boîte 3, revient dans 4 jours", () => {
  const p = noter(null, "facile", { cle: "c", jour: "2026-12-21", intervalles: INTERVALLES, maintenant: 5 });
  egal(p.boite, 3);
  egal(p.echeance, "2026-12-25");
  egal(p.passages, 1);
  egal(p.premiereVue, "2026-12-21");
  egal(p.majLe, 5);
});

test("« Dur » garde la boîte, « Bien » +1, « Facile » depuis 4 mène en 5, « Encore » en 1", () => {
  const base = { cle: "c", boite: 4, echeance: "2026-12-21", passages: 3, derniers: [], consecutives: 3 };
  const opts = { jour: "2026-12-21", intervalles: INTERVALLES };
  egal(noter(base, "dur", opts).boite, 4);
  egal(noter(base, "bien", opts).boite, 5);
  egal(noter(base, "facile", opts).boite, 5);
  const encore = noter(base, "encore", opts);
  egal(encore.boite, 1);
  egal(encore.echeance, "2026-12-22");
  egal(encore.consecutives, 0);
  egalProfond(delaisParNote(base, INTERVALLES), { encore: 1, dur: 8, bien: 16, facile: 16 });
});

test("Fiche difficile : 3 « Encore » sur 7 passages oui, 2 non ; on ne garde que 7 notes", () => {
  egal(estDifficile({ derniers: ["encore", "bien", "encore", "bien", "bien", "encore", "bien"] }), true);
  egal(estDifficile({ derniers: ["encore", "bien", "encore", "bien", "bien", "bien", "bien"] }), false);
  let p = null;
  for (let i = 0; i < 9; i++) p = noter(p, "bien", { cle: "c", jour: "2026-12-21", intervalles: INTERVALLES });
  egal(p.derniers.length, 7);
});

test("Une progression d'un mode n'est pas celle d'un autre (clés distinctes carte / verbe)", () => {
  const carte = noter(null, "facile", { cle: "carte:verbe:fahren", jour: "2026-12-21", intervalles: INTERVALLES });
  const progressions = new Map([[carte.cle, carte]]);
  verifier(!progressions.has("verbe:verbe:fahren"), "le verbe reste nouveau dans l'entraîneur");
});

/* ----- Sessions et quotas ----- */

const fichesTest = [
  { inf: "b1", level: "B1" }, { inf: "a2", level: "A2" }, { inf: "c1", level: "C1" }, { inf: "a2bis", level: "A2" }
];
const cleDe = (f) => "verbe:verbe:" + f.inf;
const reglages = { nouvellesParJour: 10 };

test("Nouvelles fiches : par niveau croissant, puis dans l'ordre du fichier", () => {
  const s = contenuSession({ fiches: fichesTest, cleDe, progressions: new Map(), reponsesDuJour: [], jour: "2026-12-21", reglages });
  egalProfond(s.nouvelles.map((f) => f.inf), ["a2", "a2bis", "b1", "c1"]);
});

test("10 fiches échues : 10 à réviser ; après 3 notées « Bien », 7", () => {
  const fiches = Array.from({ length: 12 }, (_, i) => ({ inf: "v" + i, level: "A2" }));
  const progressions = new Map(fiches.slice(0, 10).map((f) => [cleDe(f), { cle: cleDe(f), boite: 2, echeance: "2026-12-20" }]));
  progressions.set(cleDe(fiches[10]), { cle: cleDe(fiches[10]), boite: 2, echeance: "2026-12-30" });
  let s = contenuSession({ fiches, cleDe, progressions, reponsesDuJour: [], jour: "2026-12-21", reglages });
  egal(s.echues.length, 10);
  egal(s.nouvelles.length, 1);
  const reponses = [];
  for (const f of s.echues.slice(0, 3)) {
    progressions.set(cleDe(f), noter(progressions.get(cleDe(f)), "bien", { jour: "2026-12-21", intervalles: INTERVALLES }));
    reponses.push({ cle: cleDe(f), nouvelle: false, heure: reponses.length });
  }
  s = contenuSession({ fiches, cleDe, progressions, reponsesDuJour: reponses, jour: "2026-12-21", reglages });
  egal(s.echues.length, 7);
});

test("Quotas du jour : par fiche, toutes sessions confondues ; une fiche revue ne compte qu'une fois", () => {
  const q = quotasUtilises([
    { cle: "a", nouvelle: true, heure: 1 }, { cle: "a", nouvelle: false, heure: 2 },
    { cle: "b", nouvelle: false, heure: 3 }, { cle: "c", nouvelle: true, heure: 4 }
  ]);
  egal(q.nouvelles, 2);
  egal(q.revisions, 1);
  const fiches = Array.from({ length: 15 }, (_, i) => ({ inf: "n" + i, level: "A2" }));
  const vus = fiches.slice(0, 10).map((f, i) => ({ cle: cleDe(f), nouvelle: true, heure: i }));
  const progressions = new Map(fiches.slice(0, 10).map((f) => [cleDe(f), { cle: cleDe(f), boite: 2, echeance: "2026-12-23" }]));
  const s = contenuSession({ fiches, cleDe, progressions, reponsesDuJour: vus, jour: "2026-12-21", reglages });
  egal(s.nouvelles.length, 0, "quota de 10 nouvelles atteint");
  egal(s.quotaNouvellesAtteint, true);
});

test("Révisions sans limite : 150 fiches échues sont toutes proposées, même après 20 nouvelles", () => {
  const fiches = Array.from({ length: 180 }, (_, i) => ({ inf: "r" + i, level: "A2" }));
  const progressions = new Map(fiches.slice(0, 150).map((f) => [cleDe(f), { cle: cleDe(f), boite: 1, echeance: "2026-12-20" }]));
  const s = contenuSession({ fiches, cleDe, progressions, reponsesDuJour: [], jour: "2026-12-21", reglages: { nouvellesParJour: 20 } });
  egal(s.echues.length, 150);
  egal(s.nouvelles.length, 20);
});

test("Révision libre : seulement les fiches déjà vues, les boîtes basses d'abord, 20 par tour", () => {
  const fiches = Array.from({ length: 40 }, (_, i) => ({ inf: "l" + i, level: "A2" }));
  const progressions = new Map(fiches.slice(0, 30).map((f, i) => [cleDe(f), { cle: cleDe(f), boite: i < 5 ? 1 : 3, echeance: "2026-12-30" }]));
  const r = fichesLibres({ fiches, cleDe, progressions, hasard: () => 0.3 });
  egal(r.total, 30);
  egal(r.fiches.length, 20);
  verifier(r.fiches.every((f) => progressions.has(cleDe(f))), "jamais une fiche nouvelle");
  verifier(r.fiches.slice(0, 5).every((f) => progressions.get(cleDe(f)).boite === 1), "boîte 1 en tête");
  egal(fichesLibres({ fiches, cleDe, progressions: new Map() }).total, 0);
});

test("« Encore » : la fiche revient après 3 autres, ou à la fin s'il en reste moins", () => {
  egalProfond(remettreDansLaFile(["b", "c", "d", "e"], "a"), ["b", "c", "d", "a", "e"]);
  egalProfond(remettreDansLaFile(["b"], "a"), ["b", "a"]);
  egalProfond(remettreDansLaFile([], "a"), ["a"]);
});

test("Échéance : échue le jour même et après", () => {
  egal(estEchue({ echeance: "2026-12-21" }, "2026-12-21"), true);
  egal(estEchue({ echeance: "2026-12-22" }, "2026-12-21"), false);
  egal(estEchue(null, "2026-12-21"), false);
});

/* ----- QCM ----- */

test("QCM : 4 propositions distinctes par forme, une seule juste, pour chaque verbe du pack", () => {
  const alea = aleaGraine(42);
  for (const verbe of verbes) for (const forme of FORMES) {
    const p = propositionsForme(verbe, forme, verbes, alea);
    egal(p.length, 4, verbe.inf + " " + forme);
    egal(new Set(p.map((x) => x.toLowerCase())).size, 4, verbe.inf + " " + forme + " : " + p.join(", "));
    egal(p.filter((x) => corrigerForme(verbe, forme, x, { tolerance: false }).juste).length, 1, verbe.inf + " " + forme + " : " + p.join(", "));
    verifier(p.includes(verbe[forme]), verbe.inf);
  }
});

test("QCM : propositions plausibles (fahrte, gefahrt, étoile retirée pour gehen)", () => {
  const alea = aleaGraine(7);
  const pret = propositionsForme(v("fahren"), "pret3", verbes, alea);
  verifier(pret.includes("fahrte"), pret.join(", "));
  const part = propositionsForme(v("fahren"), "part2", verbes, alea);
  verifier(part.includes("gefahrt(*)"), part.join(", "));
  const gehen = propositionsForme(v("gehen"), "part2", verbes, alea);
  verifier(gehen.includes("gegangen"), gehen.join(", "));
  const ab = propositionsForme(v("ab|fahren"), "pret3", verbes, alea);
  verifier(ab.every((x) => x.endsWith(" ab")), "la particule reste à sa place : " + ab.join(", "));
});

lancer("Entraîneur de verbes, boîtes et sessions");
