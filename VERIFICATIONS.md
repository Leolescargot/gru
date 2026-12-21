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

## Étape 2 : entraîneur de verbes

### Saisie au clavier (réglage par défaut)
- [ ] Accueil : « Verbes irréguliers : 0 à réviser · 10 nouveaux » au premier lancement ; toucher la carte ouvre l'entraîneur.
- [ ] Au toucher du premier champ, le clavier s'ouvre et la rangée **ä ö ü ß *** apparaît juste au-dessus, sans cacher le champ.
- [ ] Les touches de la rangée écrivent dans le champ sans fermer le clavier.
- [ ] La touche « Suivant » du clavier passe au champ suivant ; « OK » sur le participe vérifie.
- [ ] iOS ne met pas de majuscule, ne corrige pas et ne propose pas de mots.
- [ ] Paysage sur iPhone : le champ actif reste visible au-dessus du clavier et de la rangée.
- [ ] Après la vérification, les boutons Dur / Bien / Facile (ou Continuer) sont visibles sans devoir chercher.
- [ ] « J'avais juste » transforme la forme en juste ; si les trois sont justes, Dur / Bien / Facile apparaissent.

### QCM (Réglages → Révisions → Verbes irréguliers → QCM)
- [ ] 4 propositions par forme, faciles à toucher ; la bonne réponse apparaît en vert après vérification, la mauvaise en rouge barrée.

### Session
- [ ] Un verbe raté revient plus tard dans la même session.
- [ ] « Terminer » (en haut à droite, après une réponse) affiche le bilan.
- [ ] Après une session, l'accueil affiche le bon nombre de verbes restants ; le lendemain, les verbes revus apparaissent « à réviser ».
- [ ] En **mode avion**, l'entraîneur fonctionne (les verbes se chargent, les réponses sont enregistrées).
- [ ] Pendant une session, aucun bandeau de mise à jour n'apparaît ; il apparaît à la fin.

## Étape 3 : bibliothèque, import et export CSV

Préparer les fichiers d'essai : ouvrir `exemples/mots-exemple.csv` dans **Numbers**, l'exporter en CSV (Fichier → Exporter vers → CSV) ; ouvrir `exemples/verbes-exemple.csv` dans **Excel**, l'enregistrer en « CSV UTF-8 ». Les envoyer sur l'appareil (AirDrop ou iCloud Drive → Fichiers).

### Bibliothèque
- [ ] L'onglet Bibliothèque affiche les 260 verbes, triés par ordre alphabétique, avec un « ? » sur les fiches non vérifiées.
- [ ] La recherche trouve « fahren », « partir » et « fuhr ab » ; le clavier iOS n'ajoute ni majuscule ni correction.
- [ ] Les filtres (niveau, catégorie, statut, « difficiles ») se combinent ; le nombre de fiches se met à jour.
- [ ] iPhone : toucher une fiche l'ouvre en plein écran ; « Bibliothèque » en haut à gauche revient à la liste, au même endroit.
- [ ] iPad : liste à gauche, fiche à droite, en portrait et en paysage.

### Import
- [ ] « Importer un CSV » ouvre le choix de fichier de iOS (Fichiers).
- [ ] Mots (exporté de Numbers) : rapport avec 8 nouvelles fiches et 4 lignes rejetées (6, 10, 11, 13), accents et ß corrects ; « Importer 8 fiches » ; les mots apparaissent avec l'étiquette « perso ».
- [ ] Verbes (enregistré par Excel) : 8 nouvelles fiches, lignes 9, 10 et 11 rejetées ; avertissement pour fahren, qui remplace la fiche du pack base.
- [ ] Réimporter le même fichier : « 8 fiches déjà à jour », rien à importer.
- [ ] La fiche d'un verbe importé (par exemple flechten) affiche ses formes, son auxiliaire et « Mes listes ». Il entrera dans l'entraîneur après les verbes du pack base de même niveau.
- [ ] Importer une photo ou un PDF : message « Fichier refusé », rien ne change.

### Export et retrait
- [ ] « Exporter mes listes » : la feuille de partage propose deux fichiers (mots et verbes) ; les enregistrer dans Fichiers et les ouvrir dans Numbers : accents corrects, mêmes colonnes.
- [ ] Ouvrir la fiche fahren (perso) puis « Retirer de mes listes » : après confirmation, la fiche du pack base reprend sa place.

## Étapes suivantes (à compléter)
