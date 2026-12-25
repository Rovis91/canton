# Simulation de Canton, préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-25, sur le commit 6085b38 avec des modifications non commitées, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 1000 parties par robot, graines 1 à 1000, 16 fils, 522 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 5, maximum 11 (11 : pas mort)
- Parties par vague de mort : 5 : 1 ; 6 : 129 ; 7 : 622 ; 8 : 197 ; 9 : 44 ; 10 : 6 ; 11 : 1
- Durée d’une partie, médiane : 4,2 min de jeu
- Parties qui finissent la vague 10 : 1
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 19484
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,4 s sur 6176 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 6, maximum 8 (11 : pas mort)
- Parties par vague de mort : 6 : 10 ; 7 : 972 ; 8 : 18
- Durée d’une partie, médiane : 4,4 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 18019
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,2 s sur 6008 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 18 %

## coureur

- Vague de mort : médiane 5, quartiles 5 et 5, minimum 3, maximum 6 (11 : pas mort)
- Parties par vague de mort : 3 : 5 ; 4 : 164 ; 5 : 749 ; 6 : 82
- Durée d’une partie, médiane : 2,2 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 12779
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 3,4 s sur 3908 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
