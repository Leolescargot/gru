# Vérifications manuelles sur un vrai iPhone et un vrai iPad

Ces points ne peuvent pas être vérifiés automatiquement sur le Mac. Cocher chaque ligne sur **chaque appareil** (iPhone, iPad), en portrait et en paysage quand c'est indiqué.

## Étape 1 : socle

### Installation
- [ ] Dans Safari, ouvrir https://leolescargot.github.io/gru/ → Partager → « Sur l'écran d'accueil » : le nom proposé est **Gru**.
- [ ] L'icône sur l'écran d'accueil est la bonne (bandes noir, rouge, or ; « Gru » en blanc lisible), sans bord noir.
- [ ] L'app s'ouvre en plein écran (sans barre d'adresse de Safari).
- [ ] La barre noire du haut ne cache pas l'heure ni la batterie, et rien n'est masqué par l'encoche ou la Dynamic Island.
- [ ] La barre d'onglets du bas n'est pas cachée par la barre d'accueil d'iOS.
- [ ] Paysage : rien n'est masqué sur les côtés (encoche), les onglets restent utilisables.

### Hors ligne
- [ ] Ouvrir l'app une première fois avec une connexion, la fermer (balayer vers le haut dans le sélecteur d'apps).
- [ ] Passer en **mode avion**, rouvrir l'app depuis son icône : l'accueil s'affiche, les onglets et les réglages fonctionnent.

### Réglages et thème
- [ ] Réglages (roue dentée en haut de l'accueil) : thème Clair, Sombre, Automatique ; le changement est immédiat et conservé après fermeture de l'app.
- [ ] En « Automatique », l'app suit le mode sombre d'iOS (Réglages iOS → Luminosité et affichage).
- [ ] Le numéro de version affiché est celui attendu.
- [ ] Un double tap sur un bouton ne zoome pas la page.

### Sauvegarde
- [ ] « Exporter » ouvre la feuille de partage ; « Enregistrer dans Fichiers » crée bien un fichier `gru-sauvegarde-….json`.
- [ ] Après l'export, « Dernier export : le JJ/MM/AAAA » est à jour.
- [ ] « Importer » → choisir ce fichier → le résumé s'affiche → « Remplacer » → confirmation → message « Sauvegarde importée ».
- [ ] Importer un fichier qui n'est pas une sauvegarde (une photo, un PDF) : message de refus, rien ne change.
- [ ] Faire un export sur l'iPhone, l'importer sur l'iPad (AirDrop ou Fichiers) : les réglages (thème) suivent.

### Séparation Safari / app installée
- [ ] Dans l'app installée, choisir le thème Sombre ; ouvrir la même adresse dans Safari : noter si Safari a le même thème ou non (les deux stockages peuvent être séparés ; c'est attendu, à noter seulement).

### Mise à jour (après la publication de la version 2)
- [ ] Ouvrir l'app installée avec une connexion : le bandeau « Nouvelle version disponible : Recharger » apparaît (éventuellement après être sorti de l'app puis revenu).
- [ ] Toucher « Recharger » : Réglages affiche la version 2.
- [ ] Variante : ignorer le bandeau, fermer l'app, la rouvrir : la version 2 est affichée.
- [ ] Le thème choisi et la date du dernier export sont conservés après la mise à jour.

## Étapes suivantes (à compléter)
- [ ] Le clavier iOS ne masque pas le champ de saisie (étape 2b).
- [ ] Import d'un CSV exporté de Numbers et d'Excel (étape 3).
