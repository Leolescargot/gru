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

## Étape 4 : 800 mots, cartes et vérification des fiches

### Cartes (Jouer → Cartes)
- [ ] L'accueil et Jouer affichent « Cartes : N à réviser · M nouvelles » ; la première session propose des mots et des verbes de niveau A2.
- [ ] Le recto est lisible (mot allemand ou sens français) ; « Voir la réponse » montre le verso : article et pluriel des noms, formes des verbes, sens, exemple avec le mot en gras.
- [ ] Les 4 boutons Encore / Dur / Bien / Facile tiennent sur une ligne sur iPad et en paysage, sur deux lignes sur un petit iPhone, et sont faciles à toucher.
- [ ] Une carte notée « Encore » revient après 3 autres dans la même session.
- [ ] « Terminer » (après une réponse) affiche le bilan ; les cartes notées « Encore » sont dans « À revoir ».
- [ ] Réglages → Sens des cartes : « FR → DE » montre le français au recto ; « Aléatoire » mélange les deux sens.
- [ ] Un verbe révisé en carte garde sa propre boîte dans l'entraîneur de verbes (fiche du verbe → Progression).
- [ ] En **mode avion**, les cartes fonctionnent.

### Nouvelles fiches et révision libre
- [ ] Réglages → Nouvelles fiches par jour → 20 : l'accueil propose 10 nouvelles fiches de plus dans chaque mode.
- [ ] Quand il n'y a plus rien à réviser, « Révision libre » repropose les fiches déjà vues ; « Encore un tour » en fin de tour en relance un autre.
- [ ] Après une révision libre, la fiche garde sa boîte et sa date (Bibliothèque → fiche → Progression).

### Vérification des fiches
- [ ] Un « ? » marque les fiches non vérifiées, dans les cartes, dans l'entraîneur et dans la bibliothèque.
- [ ] Au verso d'une carte non vérifiée, « OK » retire le « ? » ; « Faux » la signale (« ! »).
- [ ] Bibliothèque → « Voir les fiches à vérifier » : les fiches signalées d'abord, puis les non vérifiées par niveau.
- [ ] Sur une fiche, « Faux » ouvre la remarque et les champs ; la rangée ä ö ü ß apparaît dans les champs allemands ; le clavier n'ajoute ni majuscule ni correction.
- [ ] Une correction enregistrée met la fiche dans « Mes listes », statut vérifiée, avec la même progression ; « Retirer de mes listes » rend la fiche d'origine.
- [ ] « Exporter les fiches signalées (CSV) » ouvre la feuille de partage ; le fichier s'ouvre dans Numbers avec la colonne « remarque ».

## Étape 5 : phrases à trous

- [ ] L'accueil et Jouer affichent « Phrases à trous : N à réviser · M nouvelles ».
- [ ] La phrase est lisible, le trou bien visible ; en paysage, la phrase et le champ restent visibles au-dessus du clavier et de la rangée ä ö ü ß.
- [ ] Le clavier iOS n'ajoute ni majuscule ni correction ; « OK » du clavier vérifie la réponse.
- [ ] « Indice » affiche la traduction.
- [ ] Réponse fausse : la bonne réponse s'affiche dans la phrase ; « J'avais juste » la transforme en juste ; « Continuer » fait revenir la phrase plus loin.
- [ ] Réglages → Phrases à trous → QCM : 4 propositions faciles à toucher, la bonne en vert après le choix.
- [ ] En **mode avion**, les phrases à trous fonctionnent.

## Étape 6 : mode mixte et score

- [ ] Jouer et l'accueil affichent « Mode mixte » ; après une série, le record s'affiche.
- [ ] Les 4 cases se cochent facilement au doigt ; tout décocher désactive « Lancer la série ».
- [ ] Pendant la série, le numéro de question, le score et la série en cours restent lisibles au-dessus du clavier.
- [ ] Français → allemand : le clavier propose la rangée ä ö ü ß ; allemand → français : pas de rangée.
- [ ] « Je ne sais pas », « J'avais juste » et « Question suivante » fonctionnent ; l'écran de fin liste les erreurs.
- [ ] Réglages → Mode mixte → QCM : 4 propositions pour chaque question (3 groupes pour un verbe).
- [ ] En **mode avion**, une série se joue jusqu'au bout.

## Étape 7 : familles de verbes

- [ ] Jouer affiche « Familles de verbes » ; la liste des familles se fait défiler facilement.
- [ ] Une famille montre ses verbes préfixés, le préfixe en couleur, « séparable » ou « inséparable », et le participe avec ist ou hat.
- [ ] Bibliothèque → fiche d'un verbe préfixé → « Famille de … » ; le bouton retour ramène à la même fiche.
- [ ] L'exercice : « ist angekommen » et « angekommen* » sont acceptés ; « angekommen » est refusé avec « L'auxiliaire est sein ».
- [ ] Le clavier propose la rangée ä ö ü ß * ; la fin d'exercice liste les verbes à revoir.
- [ ] iPad : liste des familles à gauche, famille choisie à droite.
- [ ] En **mode avion**, l'exercice se joue jusqu'au bout.

## Étape 8 : série, statistiques et réglages

- [ ] L'accueil affiche « Série : 1 jour » après une session terminée ; toucher la ligne ouvre Stats.
- [ ] Stats : le gros chiffre de série, les 7 ronds des derniers jours (aujourd'hui coché), la meilleure série.
- [ ] Stats : pour chaque mode, fiches vues, à réviser, réussite sur 7 jours et barres par boîte, lisibles en mode clair et sombre.
- [ ] Réglages → Tolérance ae, oe, ue → Non : « Schluessel » est refusé en phrase à trous ; Oui : accepté.
- [ ] Réglages → Intervalles : taper 1 dans la boîte 3 affiche un message rouge et n'enregistre rien ; 5 enregistre ; « Rétablir » remet 1, 2, 4, 8, 16.
- [ ] Les 5 cases des intervalles tiennent sur la largeur de l'iPhone, avec le pavé numérique.
- [ ] Le lendemain, la série passe à 2 après une session (à vérifier sur deux jours).

## Étapes suivantes (à compléter)
