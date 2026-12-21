/* Lecture et écriture des fichiers CSV (import, export, pack base).
   - UTF-8, BOM accepté ;
   - séparateur détecté sur la première ligne : point-virgule, virgule ou tabulation ;
   - guillemets doubles selon la norme CSV (séparateur, guillemet "" ou retour à la ligne dans un champ) ;
   - fins de ligne \n, \r\n ou \r. */

export const SEPARATEURS = [";", ",", "\t"];

/* Compte chaque séparateur dans la première ligne, hors guillemets. En cas d'égalité : point-virgule. */
export function detecterSeparateur(texte) {
  const compte = { ";": 0, ",": 0, "\t": 0 };
  let entreGuillemets = false;
  for (const c of texte) {
    if (c === '"') entreGuillemets = !entreGuillemets;
    else if (!entreGuillemets && (c === "\n" || c === "\r")) break;
    else if (!entreGuillemets && c in compte) compte[c]++;
  }
  let meilleur = ";";
  for (const s of SEPARATEURS) if (compte[s] > compte[meilleur]) meilleur = s;
  return meilleur;
}

/* Découpe le texte en enregistrements. Chacun garde le numéro de la ligne du fichier où il commence
   (la ligne d'en-tête est la ligne 1), pour les rapports d'import. Les lignes vides sont sautées. */
export function lireCsv(texte) {
  if (texte.charCodeAt(0) === 0xfeff) texte = texte.slice(1);
  const separateur = detecterSeparateur(texte);
  const enregistrements = [];
  let champs = [];
  let champ = "";
  let entreGuillemets = false;
  let ligne = 1;
  let debut = 1;
  let vide = true; // aucun caractère lu depuis le début de l'enregistrement

  const finirEnregistrement = () => {
    champs.push(champ);
    if (!(vide && champs.length === 1)) enregistrements.push({ numero: debut, champs });
    champs = [];
    champ = "";
    vide = true;
  };

  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') { champ += '"'; i++; }
        else entreGuillemets = false;
      } else {
        if (c === "\n" || (c === "\r" && texte[i + 1] !== "\n")) ligne++;
        champ += c;
      }
      continue;
    }
    if (c === '"') { entreGuillemets = true; vide = false; }
    else if (c === separateur) { champs.push(champ); champ = ""; vide = false; }
    else if (c === "\r" || c === "\n") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      finirEnregistrement();
      ligne++;
      debut = ligne;
    } else { champ += c; vide = false; }
  }
  if (!vide || champ !== "" || champs.length > 0) finirEnregistrement();
  return { separateur, enregistrements };
}

/* Transforme le CSV en objets, d'après la ligne d'en-tête (noms de champs en minuscules, espaces retirées).
   Les colonnes inconnues sont gardées telles quelles : c'est à l'appelant de les ignorer. */
export function lireTableau(texte) {
  const { separateur, enregistrements } = lireCsv(texte);
  if (enregistrements.length === 0) return { separateur, entetes: [], lignes: [] };
  const entetes = enregistrements[0].champs.map((e) => e.trim().toLowerCase());
  const lignes = enregistrements.slice(1).map(({ numero, champs }) => {
    const valeurs = {};
    entetes.forEach((nom, i) => { if (nom) valeurs[nom] = (champs[i] ?? "").trim(); });
    return { numero, valeurs };
  });
  return { separateur, entetes, lignes };
}

function proteger(valeur, separateur) {
  const s = valeur == null ? "" : String(valeur);
  return /["\r\n]/.test(s) || s.includes(separateur) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* Écrit un CSV (point-virgule par défaut, comme le pack base). Avec bom = true, le fichier
   commence par le BOM UTF-8 pour qu'Excel reconnaisse les accents. */
export function ecrireCsv(entetes, objets, { separateur = ";", bom = false } = {}) {
  const lignes = [entetes.map((e) => proteger(e, separateur)).join(separateur)];
  for (const o of objets) lignes.push(entetes.map((e) => proteger(o[e], separateur)).join(separateur));
  return (bom ? "\ufeff" : "") + lignes.join("\n") + "\n";
}
