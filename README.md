# Gru

Application web de révision de l'allemand pour francophones, niveaux A2 à C1 : vocabulaire de la vie courante et du travail, verbes irréguliers. Elle fonctionne sur iPhone et iPad, y compris en mode avion, une fois ajoutée à l'écran d'accueil.

Usage privé, dans un cercle familial. Pas de compte, pas de publicité, pas d'achat, pas de notification. Un appareil = un joueur. Ce dépôt public ne sert qu'à l'hébergement technique (GitHub Pages).

Adresse : https://leolescargot.github.io/gru/

> État : étape 8, toutes les étapes du cahier des charges (verbes irréguliers, entraîneur de verbes, bibliothèque, import et export CSV, 800 mots du pack base, cartes dans les deux sens, vérification des fiches, phrases à trous, mode mixte et score, familles de verbes, série de jours, statistiques, réglages complets).

## Installation sur iPhone et iPad

1. Ouvrir l'adresse ci-dessus dans **Safari** (pas dans un autre navigateur), avec une connexion Internet.
2. Toucher le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisir **« Sur l'écran d'accueil »**, vérifier le nom « Gru », puis **Ajouter**.
4. Ouvrir l'app **une première fois depuis son icône, avec une connexion** : elle enregistre alors tous ses fichiers sur l'appareil. Elle fonctionne ensuite hors ligne.

À savoir :

- L'app installée sur l'écran d'accueil peut avoir **son propre stockage, séparé de Safari**. Installer d'abord l'app, puis **toujours l'ouvrir depuis son icône**, et importer listes et sauvegardes **depuis l'app installée**.
- Les données sont **propres à chaque appareil** : l'iPhone et l'iPad ne partagent pas la progression. Pour passer de l'un à l'autre, utiliser la sauvegarde (ci-dessous).
- iOS peut effacer les données (données de sites vidées, suppression de l'app, manque de place). **L'export régulier de la sauvegarde est la seule protection fiable.** L'app le rappelle après 14 jours sans export.

## Sauvegarde et changement d'appareil

Réglages → Sauvegarde :

- **Exporter ma sauvegarde** : crée un fichier `gru-sauvegarde-AAAA-MM-JJ.json` (progression, statuts, corrections, fiches de vos listes, série, statistiques, réglages). Sur iPhone et iPad, la feuille de partage s'ouvre : choisir « Enregistrer dans Fichiers » (ou s'envoyer le fichier).
- **Importer une sauvegarde** : choisir le fichier, puis :
  - **Remplacer** : les données de l'appareil sont remplacées par celles du fichier (réglages compris) ;
  - **Fusionner** : les deux sont réunies ; pour une même fiche et un même mode, la progression la plus récente est gardée ; les réglages de l'appareil ne changent pas.
  Une confirmation est toujours demandée avant d'écrire quoi que ce soit. Un fichier invalide est refusé sans rien modifier.

Changer d'appareil : exporter sur l'ancien, transférer le fichier (AirDrop, Fichiers, courriel), l'importer sur le nouveau avec « Remplacer ».

## Mise à jour de l'app

Rien à faire de particulier : quand l'app est ouverte avec une connexion, elle télécharge la nouvelle version en arrière-plan. Un bandeau **« Nouvelle version disponible : Recharger »** apparaît (jamais pendant une session de jeu : il attend la fin de la session). Sans toucher au bandeau, la nouvelle version est utilisée au lancement suivant. La progression, les réglages et les listes sont conservés.

## Publier une nouvelle version

1. Augmenter de 1 le numéro `VERSION` dans **`sw.js`** et dans **`js/version.js`** (les deux doivent être égaux ; un test le vérifie).
2. Lancer les tests et les contrôles (ci-dessous) : tout doit réussir.
3. Vérifier que le dossier `prive/` n'est pas dans les fichiers publiés (il est exclu par `.gitignore`).
4. Déposer les fichiers modifiés sur GitHub (dépôt `gru`, branche `main`). Sans outil en ligne de commande, cela se fait sur github.com : dépôt → **Add file** → **Upload files**. GitHub Pages republie le site en une à deux minutes.

## Tests et contrôles

Aucune installation : les tests tournent avec le moteur JavaScript intégré à macOS (JavaScriptCore), et les outils avec Python 3 fourni par Apple. Dans le Terminal, depuis le dossier du projet :

```
sh tests/lancer-tests.sh
```

Vérification automatique du hors ligne et des mises à jour (nécessite Firefox ; travaille sur une copie du projet) :

```
python3 outils/verif-hors-ligne.py
```

Essayer l'app sur l'ordinateur (puis ouvrir http://localhost:8080/gru/ dans Safari) :

```
python3 outils/serveur.py
```

Régénérer les icônes à partir de `icons/icon.svg` (avec qlmanage, fourni par macOS) :

```
python3 outils/icones.py
```

Contrôles du pack base : ils font partie des tests (`tests/donnees-verbes.test.js`) et se lancent avec la même commande. Ils vérifient `data/verbes.csv` :
- colonnes et champs obligatoires, valeurs de `level`, `type` et `status` ;
- marque finale du participe (`*` ou `(*)`), `aux_info` rempli seulement pour `(*)` ;
- `cloze` présent tel quel dans `example_de`, au plus 3 sens dans `fr`, aucun id en double ;
- chaque racine (`root`) existe dans le pack, et les formes d'un verbe préfixé concordent avec celles de sa racine (fährt ab / fuhr ab / abgefahren, versteht / verstand / verstanden).

Un problème est signalé avec son numéro de ligne dans le fichier.

## Format des fichiers CSV d'import

Les listes perso s'importent depuis l'app : **Bibliothèque → Importer un CSV**. Elles restent sur l'appareil (jamais dans ce dépôt). Il faut un fichier pour les mots et un fichier pour les verbes ; l'app reconnaît le type aux noms des colonnes.

- Codage UTF-8. Dans Excel : **Fichier → Enregistrer sous → CSV UTF-8**. Dans Numbers : **Fichier → Exporter vers → CSV**, codage Unicode (UTF-8).
- Séparateur point-virgule, virgule ou tabulation, reconnu automatiquement.
- Première ligne : les noms exacts des colonnes, dans n'importe quel ordre. Les colonnes inconnues sont ignorées.
- Un champ qui contient le séparateur, un guillemet ou un retour à la ligne est entouré de guillemets doubles (`"banque ; banc"`) ; un guillemet s'écrit `""` à l'intérieur.
- Plusieurs sens en français : séparés par « ; », 3 au plus, du plus courant au moins courant.

**Mots.** Colonnes : `id;de;pos;plural;fr;example_de;example_fr;cloze;alt;level;theme;source;status;note`. Obligatoires : id, de, pos, fr, level, source, status.

- `id` en minuscules : `lemme|n|article` pour un nom (`hund|n|der`), `lemme|catégorie` sinon (`schnell|adj`).
- `de` : avec l'article pour un nom (`der Hund`). `pos` : n, v, adj, adv, prep, conj ou expr.
- `level` : A2, B1, B2 ou C1. `status` : ok, non_verifie ou signale. `source` : manuel, web ou un nom libre.
- `cloze` : le mot exactement tel qu'il apparaît dans `example_de` (sans lui, pas de phrase à trous).
- `example_fr` (facultatif, mots et verbes) : traduction française de la phrase d'exemple, affichée sous la phrase à trous. Un fichier sans cette colonne s'importe quand même.

```
id;de;pos;plural;fr;example_de;cloze;alt;level;theme;source;status;note
hund|n|der;der Hund;n;-e;chien;Der Hund schläft.;Hund;;A2;vie courante;manuel;ok;
bank|n|die;die Bank;n;;"banque ; banc";Ich muss noch zur Bank.;Bank;;A2;vie courante;manuel;ok;Banken, Bänke
```

**Verbes irréguliers.** Colonnes : `inf;pres3;pret3;part2;aux_info;fr;example_de;example_fr;cloze;alt;level;type;root;prefix;separable;source;status;note`. Obligatoires : inf, pres3, pret3, part2, fr, level, type, source, status.

- `inf` : préfixe séparable marqué par « | » (`ab|fahren`) ; c'est aussi l'id du verbe.
- `pres3`, `pret3` : 3e personne du singulier, particule comprise (`fährt ab`, `fuhr ab`).
- `part2` : suivi de `*` si l'auxiliaire est sein, de `(*)` si haben et sein sont possibles selon le sens (alors `aux_info` explique les deux ; sans lui, l'app affiche « haben ou sein selon le sens »).
- `type` : fort, mixte, modal ou irregulier. `alt` : variantes acceptées, `pret3=backte ; part2=gebacken`.

```
inf;pres3;pret3;part2;aux_info;fr;example_de;cloze;alt;level;type;root;prefix;separable;source;status;note
flechten;flicht;flocht;geflochten;;tresser;Sie flicht ihr die Haare.;flicht;;C1;fort;;;;manuel;ok;
```

**Règles de l'import.**
- Avant d'importer, l'app affiche un rapport : fiches nouvelles, mises à jour, déjà à jour, lignes rejetées (avec le numéro de ligne et la raison) et avertissements. Rien n'est enregistré avant « Importer ».
- Réimporter un fichier met à jour les fiches de même id ; leur progression est conservée. Les fiches absentes du fichier ne sont pas supprimées.
- Une ligne invalide (champ obligatoire vide, valeur hors liste, nom sans article) est ignorée.
- Deux lignes de même id dans un fichier : la seconde remplace la première (avertissement).
- Une fiche perso de même id qu'une fiche du pack base la remplace dans l'app ; la fiche base reste intacte et reprend sa place si la fiche perso est retirée.
- **Exporter mes listes** produit un fichier par type, avec les mêmes colonnes : il se réimporte tel quel, sur le même appareil ou sur un autre.

Deux fichiers d'essai, avec des lignes volontairement invalides, sont dans `exemples/` : `mots-exemple.csv` (point-virgule, BOM) et `verbes-exemple.csv` (virgules). Résultat attendu à l'import : 8 fiches chacun ; lignes 6, 10, 11 et 13 rejetées pour les mots, lignes 9, 10 et 11 pour les verbes.

## Rythme des révisions

- Chaque jour et pour chaque mode (cartes, verbes), une session propose **toutes les fiches à réviser** (sans limite), puis des **nouvelles fiches** : 10 par défaut, réglable à 5, 10, 15 ou 20 (Réglages → Nouvelles fiches par jour).
- Une fois ces fiches faites, **Révision libre** repropose les fiches déjà vues (les moins bien sues d'abord, 20 par tour, autant de tours que voulu). Elle ne change ni les boîtes ni les dates de révision.
- Réglages → Intervalles des boîtes : nombre de jours avant le retour d'une fiche, pour chacune des 5 boîtes (1, 2, 4, 8 et 16 par défaut ; de 1 à 365, sans diminuer d'une boîte à la suivante). Un changement s'applique aux réponses suivantes, pas aux dates déjà prévues.
- Réglages → Tolérance ae, oe, ue : « Schluessel » accepté pour « Schlüssel » (activée par défaut). « ss » pour « ß » est toujours accepté.

## Série et statistiques

- Une journée compte dans la série dès qu'une session y est terminée, dans n'importe quel mode (révision libre, mode mixte et familles compris). C'est l'heure de fin qui compte : une session finie à 23 h 59 et une autre à 0 h 01 font deux jours.
- La série compte les jours consécutifs jusqu'à aujourd'hui ; tant qu'aucune session n'est faite aujourd'hui, la série d'hier est gardée jusqu'à minuit. Elle s'affiche sur l'accueil et dans Stats, avec les 7 derniers jours et la meilleure série.
- Stats, pour les cartes, les verbes et les phrases à trous : fiches vues, fiches à réviser aujourd'hui, taux de réussite des 7 derniers jours (toute note sauf « Encore » est une réussite) et répartition des fiches par boîte. Le mode mixte et les familles, sans boîtes, ont un bilan de leurs séries et exercices sur 7 jours.
- Tout cela est calculé à partir des sessions et des réponses, qui sont dans la sauvegarde.

## Phrases à trous

- Seules les fiches (mots et verbes) qui ont une phrase d'exemple (`example_de`) et un mot à trouver (`cloze`, écrit exactement comme dans la phrase) sont proposées : 1 014 dans le pack base.
- La traduction française de la phrase s'affiche dessous (colonne `example_fr`), pour savoir quel mot mettre. Une fiche perso sans traduction propose à la place un bouton « Indice » (le sens du mot).
- Réponse au clavier (rangée ä ö ü ß) ou parmi 4 propositions (Réglages → Phrases à trous). Les fausses propositions sont les mots à trouver d'autres fiches de la même catégorie et du même niveau ; pour un nom, de même article d'abord.
- Le bouton « Indice » affiche la traduction. Les variantes du champ `alt` sont acceptées (« Burnout » pour « Burn-out », « buk » pour « backte »).
- Réponse fausse : la phrase revient dans la session (boîte 1) ; réponse juste : Dur, Bien ou Facile. Les phrases à trous ont leur propre progression, distincte de celle des cartes.

## Mode mixte

- On coche les types de questions (allemand → français, français → allemand, verbe, phrase à trous), puis on joue une série de 20 questions. Un type sans fiche disponible est grisé.
- Les fiches viennent d'abord des révisions du jour, puis des nouvelles (dans le quota du jour), puis des fiches déjà vues. La même fiche ne revient jamais deux fois de suite.
- Pas d'autoévaluation : une fiche à réviser ou nouvelle passe en « Bien » si la réponse est juste, en « Encore » sinon ; une fiche déjà vue et pas encore à réviser ne bouge pas si la réponse est juste. Chaque réponse compte pour le mode d'origine (cartes, verbes ou phrases à trous).
- Score : 10 points par bonne réponse, plus un bonus à partir de 3 bonnes réponses d'affilée (+2, +4… jusqu'à +10). Le meilleur score est gardé (et repris dans la sauvegarde).
- Réglages → Mode mixte : clavier ou 4 propositions, pour toutes les questions du mode. Réglages → Article obligatoire : en français → allemand, « der Schlüssel » et pas « Schlüssel ».
- Toujours disponible, même quand les nouveautés du jour sont vues.

## Familles de verbes

- Jouer → Familles de verbes : la liste des racines (fahren, kommen…) ; une famille montre chaque verbe préfixé avec son préfixe, la mention séparable ou inséparable, son participe II avec haben ou sein, et ses sens. Depuis la Bibliothèque, la fiche d'un verbe mène à sa famille.
- Le rattachement vient uniquement des colonnes `root`, `prefix` et `separable` du CSV. Un verbe perso dont la racine est inconnue est importé avec un avertissement et n'apparaît dans aucune famille.
- Exercice : à partir du participe II de la racine (kommen → ist gekommen), écrire celui du verbe préfixé (ankommen → ist angekommen). On peut écrire « ist angekommen » ou « angekommen* ». C'est un entraînement libre : aucune boîte ne change ; un exercice terminé compte pour la série de jours.

## Vérifier et corriger les fiches

Les fiches écrites pour l'app portent le statut « non vérifiée » (« ? »). Sur une fiche de la bibliothèque :

- **OK** : la fiche est juste ; le « ? » disparaît. La progression ne change pas.
- **Faux** : une remarque facultative et les champs de la fiche, modifiables. Sans modification, la fiche est **signalée** (« ! »). Avec une modification, la fiche corrigée est enregistrée dans **Mes listes** (même id, source « manuel », statut vérifiée) : elle remplace la fiche du pack base, qui reste intacte, et la progression est conservée. Rien n'est jamais validé automatiquement.
- Au verso d'une carte non vérifiée, **OK** et **Faux** sont aussi proposés ; là, « Faux » signale la fiche sans quitter la session, et la correction se fait ensuite depuis la bibliothèque.
- **Bibliothèque → Voir les fiches à vérifier** : les fiches signalées, puis les non vérifiées, par niveau et par nombre de révisions. **Exporter les fiches signalées (CSV)** produit un fichier par type, aux colonnes de l'import plus une colonne `remarque` : il sert à corriger le pack base.

## Verser des fiches perso dans le pack base

*À venir (après la mise en ligne des modes de jeu).*

## Organisation des fichiers

- `index.html`, `manifest.json`, `sw.js` : page, manifeste, service worker (cache hors ligne).
- `css/app.css` : styles (thèmes clair et sombre).
- `js/logique/` : règles pures, sans accès à la page, testées automatiquement.
- `js/stockage/` : IndexedDB (progression, fiches perso, journal) et localStorage (réglages).
- `js/ecrans/`, `js/ui/` : écrans et éléments d'interface.
- `data/` : pack base. `verbes.csv` (260 verbes irréguliers, étape 2) ; `mots.csv` (800 mots, 200 par niveau, étape 4a). Les niveaux suivent `GRILLE-NIVEAUX.md` ; les fiches vérifiées et leurs corrections sont dans `VERIFIER-SUR-LEO.md`.
- `tests/` : tests automatiques ; `outils/` : serveur local, icônes, vérification hors ligne.
- `exemples/` : fichiers CSV d'essai pour l'import.
- `prive/` : fichiers personnels, jamais publiés (exclu par `.gitignore`).
