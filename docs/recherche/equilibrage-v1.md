# Équilibrage des quinze vagues (#78)

Mesuré le 2026-12-27, quartier, robots de `src/partie/robots.ts`, code de `0f2d86c` puis de `db799a6` (robots seuls corrigés).

## Méthode

- **Parties ordinaires** : trois robots, trois difficultés, graines 1 à 30.
- **Coût d'une vague** : le robot reprend toute sa vie à chaque pas. Il joue donc les quinze vagues, et on additionne ce que chacune lui retire (armure comprise). Le joueur a 100 points de vie. Sans cela, personne ne voit les vagues 11 à 15 en B.
- Médianes. L'écart d'une partie à l'autre est grand : sur huit parties, un même réglage donne de 141 à 360 à la vague 9 de l'économe.

## État de départ, `0f2d86c`

| | Économe : gagnées, vague de mort médiane | Campeur | Coureur |
|---|---|---|---|
| A | 29 sur 30 | 23 sur 30 (25 une fois le robot corrigé) | 0 sur 30, vague 10 |
| B | 0 sur 30, vague 8 | 0 sur 30, vague 6 | 0 sur 30, vague 6 |
| C | 0 sur 30, vague 7 | 0 sur 30, vague 5 | 0 sur 30, vague 3 |

Vie perdue par vague en B, avant puis après le réglage (16 graines ; coureur : 8, avant seulement) :

| Vague | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|
| Économe, avant | 0 | 120 | **477** | 252 | 174 | 30 | 75 | 12 | 150 | **657** |
| Économe, après | 0 | 120 | 237 | 165 | 138 | 90 | 75 | 24 | 108 | 198 |
| Campeur, avant | 489 | 1011 | **2325** | 345 | 918 | 24 | 252 | 24 | 42 | 672 |
| Campeur, après | 489 | 1011 | 1290 | 339 | 1815 | 42 | 360 | 24 | 96 | 438 |
| Coureur, avant | 84 | 99 | 111 | 153 | 219 | 78 | 267 | 72 | 219 | 312 |

En A, l'économe et le campeur ne perdent presque rien d'un bout à l'autre (5 graines). En C, l'économe perd 465 à la vague 7, 1050 à la 8, 2145 à la 9, et de 595 à 2685 ensuite (5 graines).

## Réglage

En B seulement, secondes entre deux apparitions : vague 8, de 0,6 à 0,9 ; vague 15, de 0,6 à 0,75. Mêmes ennemis, mêmes gains.

Écartés, sur 8 graines : moins d'ennemis (l'économe achète le fusil d'assaut une vague plus tard) ; cinq entrées au lieu de sept à la vague 8 (573 au lieu de 483) ; 0,9 à la vague 15 (120, trop peu pour une dernière vague).

Après, parties ordinaires en B, 30 par robot : aucune gagnée ; vague de mort médiane 8 pour l'économe, 6 pour le campeur et le coureur. S22 et S24 restent tenus sur cet échantillon.

## Ce que cela ne dit pas

- Si un joueur qui connaît le jeu gagne une fois sur deux (S21) : seules de vraies parties le disent.
- Ce que valent murs, tourelles et grenades : aucun robot ne s'en sert.
- Les vagues 11 et 13 de B restent des creux ; A et C ne sont pas réglés.
