# Gru

Application web de révision de l'allemand pour francophones, niveaux A2 à C1 : vocabulaire de la vie courante et du travail, verbes irréguliers. Elle fonctionne sur iPhone et iPad, y compris en mode avion, une fois ajoutée à l'écran d'accueil.

Usage privé, dans un cercle familial. Pas de compte, pas de publicité, pas d'achat, pas de notification. Un appareil = un joueur. Ce dépôt public ne sert qu'à l'hébergement technique (GitHub Pages).

Adresse : https://leolescargot.github.io/gru/

> État : étape 2 (verbes irréguliers et entraîneur de verbes). Les autres modes de révision arrivent aux étapes suivantes ; les sections marquées « à venir » seront complétées au fil des étapes.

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

*À venir (étape 3).*

## Verser des fiches perso dans le pack base

*À venir (après la mise en ligne des modes de jeu).*

## Organisation des fichiers

- `index.html`, `manifest.json`, `sw.js` : page, manifeste, service worker (cache hors ligne).
- `css/app.css` : styles (thèmes clair et sombre).
- `js/logique/` : règles pures, sans accès à la page, testées automatiquement.
- `js/stockage/` : IndexedDB (progression, fiches perso, journal) et localStorage (réglages).
- `js/ecrans/`, `js/ui/` : écrans et éléments d'interface.
- `data/` : pack base. `verbes.csv` (260 verbes irréguliers, étape 2) ; `mots.csv` à venir (étape 4).
- `tests/` : tests automatiques ; `outils/` : serveur local, icônes, vérification hors ligne.
- `prive/` : fichiers personnels, jamais publiés (exclu par `.gitignore`).
