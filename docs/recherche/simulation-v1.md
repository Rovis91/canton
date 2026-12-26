# Simulation de Canton, décor « Xiguan », préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-26, sur le commit a8e7d34, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 100 parties par robot, graines 1 à 100, 11 fils, 453 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 7, maximum 8 (11 : pas mort)
- Parties par vague de mort : 7 : 94 ; 8 : 6
- Durée d’une partie, médiane : 5,2 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1656
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 1,3 s sur 606 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 6, maximum 10 (11 : pas mort)
- Parties par vague de mort : 6 : 17 ; 7 : 61 ; 8 : 13 ; 10 : 9
- Durée d’une partie, médiane : 7,4 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1338
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,3 s sur 623 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 7 %

## coureur

- Vague de mort : médiane 7, quartiles 6 et 7, minimum 4, maximum 9 (11 : pas mort)
- Parties par vague de mort : 4 : 2 ; 5 : 10 ; 6 : 30 ; 7 : 39 ; 8 : 14 ; 9 : 5
- Durée d’une partie, médiane : 6,2 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 835
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 3,9 s sur 568 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
