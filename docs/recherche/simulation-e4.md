# Simulation de Canton, décor « Xiguan », préréglage B « tendu »

Sortie de `npm run simulation` du 2026-12-25, sur le commit f584fc5 avec des modifications non commitées, Node v24.19.0, 16 cœurs logiques.

Rejeu de la graine 1, econome : deux journaux identiques
Rejeu de la graine 1, campeur : deux journaux identiques
Rejeu de la graine 1, coureur : deux journaux identiques

Simulation sur le préréglage B « tendu » : N = 100 parties par robot, graines 1 à 100, 16 fils, 1139 s de calcul.
Une partie s’arrête à la mort, à la fin de la vague 10 ou à 30,0 min de jeu.

## econome

- Vague de mort : médiane 8, quartiles 7 et 8, minimum 7, maximum 9 (11 : pas mort)
- Parties par vague de mort : 7 : 30 ; 8 : 68 ; 9 : 2
- Durée d’une partie, médiane : 6,4 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1619
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 1,6 s sur 672 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

## campeur

- Vague de mort : médiane 8, quartiles 8 et 10, minimum 7, maximum 10 (11 : pas mort)
- Parties par vague de mort : 7 : 17 ; 8 : 43 ; 9 : 8 ; 10 : 32
- Durée d’une partie, médiane : 8,4 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 1437
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 3,2 s sur 755 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 5 %

## coureur

- Vague de mort : médiane 6, quartiles 5 et 6, minimum 4, maximum 9 (11 : pas mort)
- Parties par vague de mort : 4 : 4 ; 5 : 40 ; 6 : 32 ; 7 : 9 ; 8 : 11 ; 9 : 4
- Durée d’une partie, médiane : 5,3 min de jeu
- Parties qui finissent la vague 10 : 0
- Parties au plafond de durée : 0
- Parties où tout est acheté avant la vague 10 : 0
- Ennemis replacés : 0
- Dégâts reçus sans signal complet : 0 sur 778
- Temps entre les deux derniers ennemis tués d’une vague, médiane : 5,5 s sur 495 vagues finies
- Part de l’argent dépensé en constructions et réparations, médiane des parties : 0 %

Tous les seuils sont tenus (C32, C33).
