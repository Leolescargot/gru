/* Petit outil de test sans dépendance, pour le moteur JavaScript intégré à macOS
   (JavaScriptCore, commande `jsc`). Lancer tous les tests : sh tests/lancer-tests.sh
   L'écriture des tests imite node:test (test("nom", () => { ... })), pour pouvoir passer à Node plus tard. */

const afficher = typeof print === "function" ? print : (s) => console.log(s);
const tests = [];

export function test(nom, fn) {
  tests.push({ nom, fn });
}

export function verifier(condition, message) {
  if (!condition) throw new Error(message || "condition fausse");
}

export function egal(obtenu, attendu, message) {
  if (obtenu !== attendu) {
    throw new Error((message ? message + " " : "") + "(obtenu : " + JSON.stringify(obtenu) + ", attendu : " + JSON.stringify(attendu) + ")");
  }
}

/* Égalité profonde (objets, tableaux, valeurs simples). */
export function egalProfond(obtenu, attendu, message) {
  const a = JSON.stringify(trier(obtenu));
  const b = JSON.stringify(trier(attendu));
  if (a !== b) throw new Error((message ? message + "\n        " : "") + "obtenu : " + a + "\n        attendu : " + b);
}

function trier(v) {
  if (Array.isArray(v)) return v.map(trier);
  if (v && typeof v === "object") {
    const r = {};
    for (const k of Object.keys(v).sort()) r[k] = trier(v[k]);
    return r;
  }
  return v;
}

/* Lecture d'un fichier du projet (chemin relatif au dossier du projet). */
export function lireFichier(chemin) {
  return readFile(chemin);
}

export function fichierExiste(chemin) {
  try { readFile(chemin, "binary"); return true; } catch (e) { return false; }
}

/* Générateur pseudo-aléatoire reproductible (mulberry32), pour les tirages au sort. */
export function aleaGraine(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lancer(titre) {
  afficher("\n" + titre);
  let echecs = 0;
  for (const t of tests) {
    try {
      t.fn();
      afficher("  ok    " + t.nom);
    } catch (e) {
      echecs++;
      afficher("  ÉCHEC " + t.nom + "\n        " + e.message);
    }
  }
  afficher("  → " + (tests.length - echecs) + " réussi(s), " + echecs + " échec(s)");
  if (echecs > 0) throw new Error(echecs + " test(s) en échec");
}
