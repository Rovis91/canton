# Équilibrage des quinze vagues (#78)

Mesuré le 2026-12-27, quartier, robots de `src/partie/robots.ts`, code de `0f2d86c` puis de `db799a6` (robots seuls corrigés).

## Méthode

- **Parties ordinaires** : trois robots, trois difficultés, graines 1 à 30.
- **Coût d'une vague** : le robot reprend toute sa vie à chaque pas. Il va donc bien plus loin, et on additionne ce que chacune lui retire (armure comprise). Le joueur a 100 points de vie. L'économe et le campeur finissent les quinze vagues ; le coureur s'arrête parfois au plafond de 40 minutes (en B, 2 parties sur 8 pendant la vague 15 ; en C, les 5 à la vague 13).
- Médianes. L'écart d'une partie à l'autre est grand : sur huit parties, un même réglage donne de 141 à 360 à la vague 9 de l'économe.

## État de départ, `0f2d86c`

| | Économe : gagnées, vague de mort médiane | Campeur | Coureur |
|---|---|---|---|
| A | 29 sur 30 | 23 sur 30 (25 une fois le robot corrigé) | 0 sur 30, vague 10 |
| B | 0 sur 30, vague 8 | 0 sur 30, vague 6 | 0 sur 30, vague 6 |
| C | 0 sur 30, vague 7 | 0 sur 30, vague 5 | 0 sur 30, vague 3 |

Vie perdue par vague en B, avant puis après le réglage (graines 1 à 16 ; coureur : 1 à 8, avant seulement) :

| Vague | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|
| Économe, avant | 0 | 120 | **477** | 252 | 174 | 30 | 75 | 12 | 150 | 657 |
| Économe, après | 0 | 120 | 237 | 165 | 138 | 90 | 75 | 24 | 108 | 261 |
| Campeur, avant | 489 | 1011 | **2325** | 345 | 918 | 24 | 252 | 24 | 42 | 672 |
| Campeur, après | 489 | 1011 | 1290 | 339 | 1815 | 42 | 360 | 24 | 96 | 735 |
| Coureur, avant | 84 | 99 | 111 | 153 | 219 | 78 | 267 | 72 | 219 | 312 |

Ce que ces chiffres prouvent : graine par graine, la vague 8 coûte moins 15 fois sur 16, à l'économe comme au campeur. De la vague 9 à la 15, les écarts peuvent tous venir du hasard. Le campeur garde de grands sauts entre les vagues 8 et 11 : S29 n'est pas acquis.

En A, l'économe et le campeur ne perdent presque rien d'un bout à l'autre (5 graines). En C, l'économe perd 465 à la vague 7, 1050 à la 8, 2145 à la 9, et de 595 à 2685 ensuite (5 graines).

## Réglage

En B seulement, vague 8 : de 0,6 à 0,9 seconde entre deux apparitions. Mêmes ennemis, mêmes gains.

La vague 15 ne change pas. Une fois la huitième ralentie, elle reste la plus dure pour l'économe : 396 contre 237, plus chère que la huitième dans 28 parties sur 40. Son rythme, essayé à part, sur des parties identiques jusqu'à la vague 14 :

| Secondes entre deux apparitions, vague 15 | Économe, 40 graines | Contre 0,6, graine par graine | Campeur | Contre 0,6 |
|---|---|---|---|---|
| **0,6 (gardé)** | 396 | | 645 (40 graines) | |
| 0,65 | 285 | 25 baisses, 15 hausses : pas prouvé | 822 (40 graines) | 16 baisses, 21 hausses : rien de visible |
| 0,75 | 198 | 30 baisses, 10 hausses : net | 438 (16 graines, contre 735 à 0,6 sur les mêmes) | 10 baisses, 6 hausses : rien de visible |

À 0,75, la dernière vague ne serait plus nettement la plus dure (198 contre 237, pas prouvé). Une première comparaison annonçait 657 puis 297 à 0,65 : elle changeait aussi la vague 8, donc l'état du joueur en arrivant. Elle ne prouvait rien.

Écartés, sur 8 graines, chiffres de l'économe : moins d'ennemis, avec un rythme de 0,7 à la vague 8 (il achète le fusil d'assaut une vague plus tard) ; cinq entrées au lieu de sept à la vague 8 (n'aide pas : 573 contre 483) ; 0,9 à la vague 15 (120, trop peu pour une dernière vague).

Après, parties ordinaires en B, 30 par robot, jouées avec la vague 15 à 0,75 (aucune ne l'atteint) : aucune gagnée ; vague de mort médiane 8 pour l'économe, 6 pour le campeur et le coureur. S22 et la première moitié de S24 (l'économe meurt vers la 7, à une près) tiennent sur ces 90 parties ; la spec en demande 300. L'économe est à la limite haute : adoucir encore les vagues 7 à 9 la ferait sans doute passer. L'autre moitié de S24, les tourelles, n'est pas mesurée.

## Le campeur qui construit

Depuis `b45c241`, le campeur achète et pose une barricade, un mur et deux tourelles, avec l'argent qui reste quand rien d'autre de sa liste (soins, munitions, armes, atouts, armure) n'est payable tout de suite. En B, vague 8 à 0,9 et vague 15 à 0,6, 40 parties, cinq par recoin :

| | Gagnées | Vague de mort médiane | Part de l'argent |
|---|---|---|---|
| Sans pièces | 0 | 6 | 0 % |
| Avec pièces | 5, toutes au recoin 1 (mezzanine du marché, derrière le pont) | 6 | 24 % |

- S22 n'est pas tenu : le campeur gagne. Le recoin 1 est presque le seul où il vit assez longtemps pour payer ses tourelles.
- S23 à moitié : la part est bonne, mais il ne meurt pas plus tard avec ses pièces (10 fois plus loin, 8 fois moins loin, 22 fois pareil).
- S24, moitié tourelles : tenu sur ces parties, moins de la moitié des tués.

Pour chercher la recette la plus forte, une copie du robot, hors du dépôt, achète ses deux tourelles avant tout le reste (24 parties par ligne, trois par recoin, mêmes graines) :

| Tourelle de B | 1re et 2e posées | Gagnées | Contre aujourd'hui, graine par graine |
|---|---|---|---|
| Aujourd'hui : prix 350, puissance 8, solidité 240 | vagues 4 et 6 | 10 | |
| Prix 500 | 5 et 7 | 10 | 4 perdues, 4 nouvelles |
| Prix 700 | 6 et 8 | 10 | 3 perdues, 3 nouvelles |
| Solidité 120 | 4 et 6 | 8 | 2 perdues, 0 nouvelle |
| Puissance 5 | 4 et 6 | 3 | 8 perdues, 1 nouvelle |
| Puissance 4 | 4 et 6 | 1 | 9 perdues, 0 nouvelle |

Avec le campeur ordinaire, la puissance 5 fait passer de 5 à 1 partie gagnée sur 40. Sur les victoires, seule la puissance a un effet visible (la solidité 120 fait seulement mourir plus tôt dans 6 parties) ; même à 4, il reste une victoire, alors que le cahier en demande 0 sur 1 000. Les parties d'un même recoin se ressemblent beaucoup : 24 parties valent moins que 24 tirages indépendants.

Rien n'est changé : ces robots voient tout autour d'eux. La relecture du 2026-12-27 a bridé des copies (champ de l'écran, ouïe à 10 m). « Tourelles d'abord », recoins 2, 3, 5 et 6 : 7 gagnées sur 8, puis 1 sur 8 avec des réflexes plus lents en plus. Achats ordinaires, recoin 1 : 2 sur 6 dans les deux cas. Une tourelle plus faible durcirait aussi la partie d'un vrai joueur.

## Ce que cela ne dit pas

- Si un joueur qui connaît le jeu gagne une fois sur deux (S21) : seules de vraies parties le disent.
- Ce que valent les grenades : aucun robot ne s'en sert. Ce que vaut le mur seul n'est pas mesuré.
- S6, aucun ennemi replacé : vrai dans les parties ordinaires ; trois replacements dans les parties du coureur qui ne meurt pas (B vagues 14 et 15, C vague 12).
- Les vagues 11 et 13 de B restent des creux ; A et C ne sont pas réglés.
