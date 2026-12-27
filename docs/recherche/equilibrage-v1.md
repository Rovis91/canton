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

Vie perdue par vague en B, avant puis après le réglage (16 graines ; coureur : 8, avant seulement ; la vague 15 « après » est mesurée à 0,65, les autres colonnes viennent de la série à 0,75, identique jusqu'à la vague 14) :

| Vague | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|
| Économe, avant | 0 | 120 | **477** | 252 | 174 | 30 | 75 | 12 | 150 | **657** |
| Économe, après | 0 | 120 | 237 | 165 | 138 | 90 | 75 | 24 | 108 | **297** |
| Campeur, avant | 489 | 1011 | **2325** | 345 | 918 | 24 | 252 | 24 | 42 | 672 |
| Campeur, après | 489 | 1011 | 1290 | 339 | 1815 | 42 | 360 | 24 | 96 | 792 |
| Coureur, avant | 84 | 99 | 111 | 153 | 219 | 78 | 267 | 72 | 219 | 312 |

Ce que ces chiffres prouvent : graine par graine, la vague 8 baisse 15 fois sur 16 pour l'économe et pour le campeur. À la vague 15, à 0,65, l'économe perd moins 13 fois sur 16. Le campeur, lui, perd plus 13 fois sur 16, sans explication trouvée ; à 0,7 et 0,75, ses baisses et ses hausses s'équilibrent à peu près. Ralentir la dernière vague n'aide donc pas qui reste dans son coin. De la vague 9 à la 14, tous les écarts le sont aussi. Le campeur garde de grands sauts entre les vagues 8 et 11 : S29 n'est pas acquis.

En A, l'économe et le campeur ne perdent presque rien d'un bout à l'autre (5 graines). En C, l'économe perd 465 à la vague 7, 1050 à la 8, 2145 à la 9, et de 595 à 2685 ensuite (5 graines).

## Réglage

En B seulement, secondes entre deux apparitions : vague 8, de 0,6 à 0,9 ; vague 15, de 0,6 à 0,65. Mêmes ennemis, mêmes gains.

La vague 15 selon son rythme, 16 graines (vague 8 à 0,9, sauf la première ligne) :

| Secondes entre deux apparitions | Économe | Campeur |
|---|---|---|
| 0,6 (avant) | 657 | 672 |
| **0,65** | 297 | 792 |
| 0,7 | 195 | 585 |
| 0,75 | 198 | 438 |

0,65 est le seul des trois où la dernière vague coûte à l'économe plus que la huitième (237).

Écartés, sur 8 graines, chiffres de l'économe : moins d'ennemis, avec un rythme de 0,7 à la vague 8 (il achète le fusil d'assaut une vague plus tard) ; cinq entrées au lieu de sept à la vague 8 (n'aide pas : 573 contre 483) ; 0,9 à la vague 15 (120, trop peu pour une dernière vague).

Après, parties ordinaires en B, 30 par robot, jouées à 0,75 (aucune n'atteint la vague 15) : aucune gagnée ; vague de mort médiane 8 pour l'économe, 6 pour le campeur et le coureur. S22 et la première moitié de S24 (l'économe meurt vers la 7, à une près) tiennent sur ces 90 parties ; la spec en demande 300. L'économe est à la limite haute : adoucir encore les vagues 7 à 9 la ferait sans doute passer. L'autre moitié de S24, les tourelles, n'est pas mesurée.

## Ce que cela ne dit pas

- Si un joueur qui connaît le jeu gagne une fois sur deux (S21) : seules de vraies parties le disent.
- Ce que valent murs, tourelles et grenades : aucun robot ne s'en sert.
- S6, aucun ennemi replacé : vrai dans les parties ordinaires ; trois replacements dans les parties du coureur qui ne meurt pas (B vagues 14 et 15, C vague 12).
- Les vagues 11 et 13 de B restent des creux ; A et C ne sont pas réglés.
