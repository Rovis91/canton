# Simulation de Canton, préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-25, sur le commit 540e255, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 1000 parties par robot, graines 1 à 1000, 16 fils, 1384 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 7, quartiles 6 et 7, minimum 5, maximum 8 (11 : pas mort)
- Parties par vague de mort : 5 : 222 ; 6 : 178 ; 7 : 597 ; 8 : 3
- Durée d’une partie, médiane : 3,8 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 22451
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,3 s sur 5381 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 7, maximum 9 (11 : pas mort)
- Parties par vague de mort : 7 : 895 ; 8 : 104 ; 9 : 1
- Durée d’une partie, médiane : 4,7 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 17009
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 3,4 s sur 6106 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 18 %

## coureur

- Vague de mort : médiane 5, quartiles 4 et 5, minimum 3, maximum 6 (11 : pas mort)
- Parties par vague de mort : 3 : 96 ; 4 : 382 ; 5 : 507 ; 6 : 15
- Durée d’une partie, médiane : 2,0 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 15512
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,8 s sur 3441 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
