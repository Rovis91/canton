# Simulation de Canton, préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-25, sur le commit 216d574, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 1000 parties par robot, graines 1 à 1000, 16 fils, 944 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 7, quartiles 7 et 8, minimum 6, maximum 9 (11 : pas mort)
- Parties par vague de mort : 6 : 68 ; 7 : 631 ; 8 : 248 ; 9 : 53
- Durée d’une partie, médiane : 4,1 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 19575
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,7 s sur 6286 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 7, quartiles 7 et 7, minimum 6, maximum 8 (11 : pas mort)
- Parties par vague de mort : 6 : 10 ; 7 : 972 ; 8 : 18
- Durée d’une partie, médiane : 4,4 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 18148
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,3 s sur 6008 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 18 %

## coureur

- Vague de mort : médiane 5, quartiles 5 et 5, minimum 3, maximum 6 (11 : pas mort)
- Parties par vague de mort : 3 : 2 ; 4 : 166 ; 5 : 777 ; 6 : 55
- Durée d’une partie, médiane : 2,2 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 11952
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 2,9 s sur 3885 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
