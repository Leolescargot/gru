# Grille des niveaux du pack base (mots)

Cette grille sert à estimer le niveau indicatif (A2, B1, B2, C1) de chaque mot de `data/mots.csv`. Elle n'utilise aucune liste officielle. C'est une estimation : l'app affiche « niveau indicatif ».

La même grille sert à la seconde classification à l'aveugle (80 mots, 20 par niveau).

## Les quatre critères

On note chaque mot sur quatre critères. Le niveau retenu est celui que donnent la plupart des critères. En cas d'égalité, on retient le niveau le plus élevé.

| Critère | A2 | B1 | B2 | C1 |
|---|---|---|---|---|
| **Fréquence d'usage** | Mot de tous les jours, entendu chaque semaine (courses, maison, horaires, collègues) | Courant dans la vie d'adulte, mais pas quotidien (démarches, santé, voyages, entretien d'embauche) | Entendu surtout dans les médias, les courriers officiels ou les réunions | Rare à l'oral, surtout à l'écrit ou dans un registre soutenu |
| **Abstraction** | Objet, personne, lieu ou action concrète qu'on peut montrer | Notion simple ou situation concrète (rendez-vous, retard, horaires) | Notion abstraite d'usage courant (responsabilité, avantage, conséquence) | Notion abstraite et nuancée (malaise, compromis, réticence) |
| **Registre** | Neutre, oral courant | Neutre | Neutre ou administratif | Soutenu, littéraire ou très idiomatique |
| **Complexité grammaticale** | Forme simple, pluriel régulier, pas de rection particulière | Verbe séparable simple, adjectif courant avec préposition | Rection à retenir (sich auseinandersetzen mit + dat.), pluriel ou genre piège, nom composé long | Construction figée, nominalisation, sens qui change selon la préposition |

## Repères par niveau

- **A2** : je survis au quotidien. Exemples : der Schlüssel, die Rechnung, pünktlich, der Feierabend, kaputt.
- **B1** : je me débrouille dans les situations courantes de la vie et du travail. Exemples : die Bewerbung, die Kaution, sich beschweren, die Frist, zuverlässig.
- **B2** : je discute et j'argumente, je lis un courrier officiel. Exemples : die Herausforderung, nachhaltig, die Voraussetzung, sich auseinandersetzen, der Zusammenhang.
- **C1** : je nuance, je comprends l'implicite et le registre soutenu. Exemples : die Gepflogenheit, beiläufig, das Zugeständnis, sich vergewissern, die Befangenheit.

## Règles de sélection

- Uniquement des mots utiles au quotidien, au travail comme à la maison : pas de jargon technique, industriel ou spécialisé.
- 200 mots par niveau, soit 800 mots. On ne fixe pas la répartition entre vie courante et travail. La colonne `theme` (« vie courante » ou « travail ») est remplie pour information : l'app ne la filtre pas.
- Pas de verbe irrégulier dans `mots.csv` : ils sont tous dans `verbes.csv`. Un verbe formé sur un verbe irrégulier (bekommen sur kommen, sich unterhalten sur halten) est lui aussi irrégulier : il n'entre pas dans `mots.csv`, même s'il manque dans `verbes.csv`. Le contrôle automatique le vérifie.
- Aucun mot ne figure deux fois. Deux noms qui ne diffèrent que par l'article sont deux fiches. Deux homonymes de même article forment une seule fiche.
- Les mots grammaticaux très courants (ich, und, der, sein…) sont exclus : ils ne se révisent pas avec des cartes.

## Conventions des fiches

- **id** : `lemme|n|article` pour les noms, `lemme|catégorie` pour les autres, en minuscules, avec ß et trémas. Un id publié n'est jamais renommé.
- **de** : avec l'article pour les noms (die Rechnung). Les verbes réfléchis s'écrivent avec « sich » (sich beschweren) : l'id garde « sich » (`sich beschweren|v`). Les expressions (pos expr) s'écrivent telles qu'on les dit (Bescheid sagen).
- **plural** : notation courte du pluriel, par exemple `-en`, `¨-e`, `-` (pas de changement), ou la forme complète si elle est irrégulière. Vide pour les noms sans pluriel courant.
- **fr** : 1 à 3 sens, du plus courant au moins courant, séparés par « ; ».
- **example_de** : phrase courte (6 à 14 mots), écrite par moi, du niveau du mot ou en dessous. Au moins une fiche sur deux en a une. Le **cloze** est la forme exacte du mot dans la phrase (fléchie si besoin). Pour un verbe séparable, le cloze est la partie conjuguée seule si la particule est détachée, ou la forme entière si elle ne l'est pas (à l'infinitif, au participe ou en subordonnée). Je préfère des phrases où la forme est entière.
- **note** : rection (« + datif », « über + acc. »), faux ami, différence de pluriel entre deux homonymes, usage régional.
- **source** = claude, **status** = non_verifie, comme pour les verbes.

## Lots

16 lots de 50 mots au plus, par niveau et par grand domaine (maison et courses, santé et corps, déplacements, administration, communication, travail au quotidien, emploi et carrière, sentiments et relations, société). Les doublons sont retirés par id après chaque lot.
