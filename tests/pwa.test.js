/* PWA : manifeste, balises iOS, service worker (cache complet, version), chemins relatifs,
   aucune ressource externe, aucune fenêtre système, champs de saisie protégés du correcteur iOS. */
import { test, egal, verifier, lireFichier, fichierExiste, lancer } from "./outils-test.js";

const html = lireFichier("index.html");
const sw = lireFichier("sw.js");
const manifeste = JSON.parse(lireFichier("manifest.json"));

/* Liste FICHIERS du service worker. */
const listeSw = JSON.parse("[" + sw.split("const FICHIERS = [")[1].split("];")[0].replace(/,\s*$/, "") + "]");
const enCache = new Set(listeSw.map((f) => f.replace(/^\.\//, "")));

/* Modules JavaScript atteints depuis index.html, en suivant les import. */
function modulesUtilises() {
  const vus = new Set();
  const aVoir = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  while (aVoir.length) {
    const f = aVoir.pop();
    if (vus.has(f)) continue;
    vus.add(f);
    const dossier = f.includes("/") ? f.slice(0, f.lastIndexOf("/") + 1) : "";
    for (const m of lireFichier(f).matchAll(/\b(?:from|import)\s*\(?\s*"(\.\.?\/[^"]+)"/g)) aVoir.push(resoudre(dossier, m[1]));
  }
  return [...vus];
}

function resoudre(dossier, chemin) {
  const parties = (dossier + chemin).split("/");
  const r = [];
  for (const p of parties) {
    if (p === "." || p === "") continue;
    if (p === "..") r.pop(); else r.push(p);
  }
  return r.join("/");
}

const fichiersApp = () => ["index.html", "sw.js", "manifest.json"].concat([...enCache].filter((f) => /\.(js|css)$/.test(f)));

/* Taille d'une image PNG (en-tête IHDR). */
function taillePng(chemin) {
  const o = readFile(chemin, "binary");
  verifier(o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47, chemin + " n'est pas un PNG");
  const lire32 = (i) => ((o[i] << 24) | (o[i + 1] << 16) | (o[i + 2] << 8) | o[i + 3]) >>> 0;
  return [lire32(16), lire32(20)];
}

test("Manifeste : nom, langue, affichage, adresses relatives, couleurs", () => {
  egal(manifeste.name, "Gru");
  egal(manifeste.short_name, "Gru");
  egal(manifeste.lang, "fr");
  egal(manifeste.display, "standalone");
  egal(manifeste.start_url, "./");
  egal(manifeste.scope, "./");
  verifier(/^#[0-9a-f]{6}$/i.test(manifeste.background_color), "background_color");
  verifier(/^#[0-9a-f]{6}$/i.test(manifeste.theme_color), "theme_color");
});

test("Manifeste : icônes PNG 192 et 512, dont une maskable, de la bonne taille", () => {
  const tailles = new Set();
  let maskable = false;
  for (const i of manifeste.icons) {
    verifier(fichierExiste(i.src), i.src + " introuvable");
    egal(i.type, "image/png");
    const [l, h] = taillePng(i.src);
    egal(i.sizes, l + "x" + h, i.src);
    tailles.add(i.sizes);
    if ((i.purpose || "").split(" ").includes("maskable")) maskable = true;
  }
  verifier(tailles.has("192x192") && tailles.has("512x512"), "il faut les tailles 192 et 512");
  verifier(maskable, "aucune icône maskable");
});

test("index.html : balises iOS, viewport, langue, icône 180", () => {
  verifier(/<html[^>]*lang="fr"/.test(html), "lang=fr");
  verifier(/<meta name="viewport" content="[^"]*viewport-fit=cover/.test(html), "viewport-fit=cover");
  verifier(/<meta name="apple-mobile-web-app-capable" content="yes">/.test(html), "apple-mobile-web-app-capable");
  verifier(/<meta name="mobile-web-app-capable" content="yes">/.test(html), "mobile-web-app-capable");
  verifier(/<meta name="apple-mobile-web-app-title" content="Gru">/.test(html), "apple-mobile-web-app-title");
  verifier(/<link rel="manifest" href="manifest.json">/.test(html), "lien vers le manifeste");
  const m = html.match(/<link rel="apple-touch-icon" href="([^"]+)">/);
  verifier(m, "apple-touch-icon absente");
  egal(taillePng(m[1]).join("x"), "180x180", "apple-touch-icon");
});

test("Service worker : tous les fichiers de l'app sont mis en cache", () => {
  verifier(enCache.has(""), "la racine ./ doit être en cache");
  const references = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]);
  for (const f of references.concat(modulesUtilises())) verifier(enCache.has(f), f + " absent du cache");
  for (const i of manifeste.icons) verifier(enCache.has(i.src), i.src + " (manifeste) absent du cache");
  for (const f of ["data/mots.csv", "data/verbes.csv"]) if (fichierExiste(f)) verifier(enCache.has(f), f + " absent du cache");
});

test("Service worker : chaque fichier mis en cache existe", () => {
  for (const f of enCache) if (f !== "") verifier(fichierExiste(f), f + " introuvable");
});

test("Chaque fichier JavaScript de l'app est syntaxiquement correct", () => {
  for (const f of [...enCache].filter((x) => x.endsWith(".js")).concat(["sw.js"])) {
    // Les lignes import/export sont propres aux modules : on les neutralise avant l'analyse.
    const source = lireFichier(f)
      .replace(/^\s*import\s[^;]*;/gm, "")
      .replace(/^export\s+(default\s+)?/gm, "");
    try {
      new Function(source);
    } catch (e) {
      throw new Error(f + " : " + e.message);
    }
  }
});

test("Version de l'app identique à celle du cache", () => {
  const vApp = Number(lireFichier("js/version.js").match(/VERSION\s*=\s*(\d+)/)[1]);
  const vSw = Number(sw.match(/const VERSION\s*=\s*(\d+)/)[1]);
  egal(vApp, vSw, "js/version.js et sw.js");
  verifier(/const CACHE\s*=\s*PREFIXE\s*\+\s*VERSION/.test(sw), "le nom du cache doit contenir la version");
});

test("Chemins relatifs partout (aucune adresse commençant par « / »)", () => {
  const motif = /(?:href|src|action)\s*=\s*["']\/|url\(\s*["']?\/|(?:fetch|register|import)\s*\(\s*["']\/|from\s+["']\//;
  for (const f of fichiersApp()) verifier(!motif.test(lireFichier(f)), f + " contient un chemin absolu");
  for (const i of manifeste.icons) verifier(!i.src.startsWith("/"), i.src);
});

test("Aucune ressource externe (http, https, @import, polices en ligne)", () => {
  for (const f of fichiersApp()) {
    const t = lireFichier(f).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "");
    verifier(!/https?:\/\//.test(t), f + " contient une adresse http");
    verifier(!/@import/.test(t), f + " contient @import");
  }
});

test("Aucune fenêtre système (alert, confirm, prompt)", () => {
  for (const f of fichiersApp()) verifier(!/\b(alert|confirm|prompt)\s*\(/.test(lireFichier(f)), f);
});

test("Champs de saisie : majuscules, correction et suggestions désactivées", () => {
  for (const f of fichiersApp()) {
    for (const m of lireFichier(f).matchAll(/<input\b[^>]*>/g)) {
      const balise = m[0];
      if (/type="(file|checkbox|radio)"/.test(balise)) continue;
      for (const a of ['autocapitalize="off"', 'autocorrect="off"', 'autocomplete="off"', 'spellcheck="false"']) {
        verifier(balise.includes(a), f + " : " + a + " manquant dans " + balise);
      }
    }
  }
});

test("Fichiers .nojekyll et .gitignore (dossier prive/ exclu)", () => {
  verifier(fichierExiste(".nojekyll"), ".nojekyll absent");
  verifier(lireFichier(".gitignore").split("\n").includes("prive/"), "prive/ absent de .gitignore");
});

lancer("PWA");
