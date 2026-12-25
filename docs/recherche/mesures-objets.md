# Mesures du premier lot d'objets 3D (issue #40)

Relevées le 2026-12-25 par l'auteur, page construite par `npm run objets`. Compressé = gzip. État de destruction « moyen » : le jeu n'embarquerait qu'un état par endroit.

## 1. Le lot

| Famille | Compressé |
|---|---|
| Images de matière (15 matières, reliefs, 3 masques) | 2,78 Mo |
| Modèles (21 objets différents) | 0,79 Mo |
| Lumière précalculée (une image de 2048 px, 29 points par mètre) | 0,46 Mo |
| **Total** | **4,03 Mo** |

Les deux autres états pèsent autant (modèles 0,77 et 0,79 Mo, lumière 0,48 et 0,44 Mo). La page de jugement télécharge les trois si l'on touche au curseur ; pas le jeu. Son programme (three et la page) pèse 0,18 Mo, hors tableau.

## 2. À l'écran

Navigateur intégré, fenêtre de 1440 × 810 dessinée en 2022 × 1137, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050). Moyenne de 20 images, attente de la carte graphique comprise.

| Vue | Appels de dessin | Triangles | Temps par image |
|---|---|---|---|
| Vue d'ensemble | 27 | 69 072 | 6,9 ms |
| À hauteur d'homme | 25 | 66 320 | 8,5 ms |
| Sous l'arcade | 26 | 67 342 | 11,2 ms |
| Dans la boutique | 15 | 49 066 | 5,7 ms |

La maquette seule compte environ 67 000 triangles en 106 exemplaires. À 2880 × 1620, le temps montait à 25 ms : la page se limite à 2,3 millions de points. Une image à 60 par seconde dispose de 16,7 ms, à partager dans le jeu avec les goules et la physique : le coût est à la surface de l'écran, pas au nombre d'objets.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B. Sous l'arcade et dans la boutique, pour les trois états et trois couples usure / teinte (0,5/0,5, 1/1, 1/0) : **0 % des points sous 8 sur 255** (seuil : 5 %). Le premier jet échouait à usure 1 et teinte 0 (21 % dans la boutique) ; un voile constant l'a corrigé.

## 4. Projection pour le quartier entier

Surfaces à habiller, comptées sur les blocs de `Xiguan.json` (commit `9b1ba55`) : environ 13 700 m² de sols, 6 000 m² de plafonds, 6 350 m² de murs (deux faces), soit 26 000 m². La maquette, comptée pareil : 416 m² de sol et environ 580 m² de façade, soit 1 000 m². **Rapport : 26.**

| | Lumière aussi fine qu'ici (29 pts/m) | Deux fois moins fine (15 pts/m) |
|---|---|---|
| Moteur et code (mesure de E3) | 2,1 Mo | 2,1 Mo |
| Matières, payées une fois | 2,8 Mo | 2,8 Mo |
| Modèles : trois fois ce lot, réemployés partout | 2,4 Mo | 2,4 Mo |
| Lumière : 26 fois celle du lot | 12 Mo | 3 Mo |
| Goules et barricade (mesure de E3) | 0,1 Mo | 0,1 Mo |
| **Total** | **19,4 Mo : dépasse les 15 Mo** | **10,4 Mo : reste 4,6 Mo** |

- **Ce qui décide, c'est la finesse de la lumière**, pas les objets. Le quartier entier devra se contenter d'environ 15 points par mètre, ou garder la finesse d'ici aux seuls endroits vus de près.
- Le réemploi est la condition du reste : un objet de plus au même endroit ne coûte que sa place dans la lumière.
- Triangles : 26 maquettes feraient 1,7 million si tout était dessiné. Il faudra découper le quartier en zones et ne dessiner que celles que l'on voit.
- Hypothèses non vérifiées : le nombre de modèles (trois fois ce lot) est une supposition ; l'aspect à 15 points par mètre n'a pas été regardé ; ni sons, ni armes, ni interface dans ce total.

## 5. Mêmes valeurs, même objets (O2)

Deux fabrications de « moyen » : GLB et poses identiques à l'octet (`sha256sum`). Destruction 0,7 : fichiers différents. L'image de lumière n'est pas comprise dans ce constat.
