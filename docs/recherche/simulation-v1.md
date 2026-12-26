# Simulation de Canton, décor « Xiguan », préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-26, sur le commit faca89a, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 100 parties par robot, graines 1 à 100, 16 fils, 704 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 7, maximum 8 (11 : pas mort)
- Parties par vague de mort : 7 : 92 ; 8 : 8
- Durée d’une partie, médiane : 5,2 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1667
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 1,5 s sur 608 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 7, quartiles 6 et 7, minimum 6, maximum 10 (11 : pas mort)
- Parties par vague de mort : 6 : 31 ; 7 : 46 ; 8 : 12 ; 10 : 11
- Durée d’une partie, médiane : 5,9 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1447
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,3 s sur 614 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 7 %

## coureur

- Vague de mort : médiane 6, quartiles 6 et 7, minimum 4, maximum 9 (11 : pas mort)
- Parties par vague de mort : 4 : 2 ; 5 : 22 ; 6 : 33 ; 7 : 28 ; 8 : 13 ; 9 : 2
- Durée d’une partie, médiane : 5,6 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 833
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 4,8 s sur 534 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
