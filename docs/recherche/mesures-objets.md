# Mesures du premier lot d'objets 3D (issue #40)

Relevées le 2026-12-25 par l'auteur, page construite par `npm run objets`. Compressé = gzip. État de destruction « moyen » : le jeu n'embarquerait qu'un état par endroit.

## 1. Le lot

| Famille | Compressé |
|---|---|
| Images de matière (15 matières, reliefs, 3 masques) | 2,78 Mo |
| Modèles (21 objets différents) | 0,78 Mo |
| Lumière précalculée (une image de 2048 px, 29 points par mètre ; 22 sur les dalles, 17 sur la grue et le bord du quai) | 0,47 Mo |
| **Total** | **4,03 Mo** |

Les deux autres états pèsent autant (modèles 0,77 et 0,79 Mo, lumière 0,49 et 0,45 Mo). La page de jugement télécharge les trois si l'on touche au curseur ; pas le jeu. Son programme (three et la page) pèse 0,18 Mo, hors tableau.

## 2. À l'écran

Navigateur intégré, fenêtre de 1440 × 810 dessinée en 2022 × 1137, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050). Moyenne de 20 images, attente de la carte graphique comprise. Temps relevés, comme la clarté du § 3, juste avant que l'étage de la façade ne baisse de 75 cm ; appels et triangles des trois premières vues relus après.

| Vue | Appels de dessin | Triangles | Temps par image |
|---|---|---|---|
| Vue d'ensemble | 27 | 68 530 | 6,9 ms |
| À hauteur d'homme | 25 | 65 778 | 8,5 ms |
| Sous l'arcade | 25 | 65 778 | 11,2 ms |
| Dans la boutique (caméra placée à la main) | 15 | 49 066 | 5,7 ms |

La maquette seule compte environ 67 000 triangles en 106 exemplaires. À 2880 × 1620, le temps montait à 25 ms : la page se limite à 2,3 millions de points. Une image à 60 par seconde dispose de 16,7 ms, à partager dans le jeu avec les goules et la physique : le coût est à la surface de l'écran, pas au nombre d'objets.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B. Sous l'arcade et dans la boutique, pour les trois états et trois couples usure / teinte (0,5/0,5, 1/1, 1/0) : **0 % des points sous 8 sur 255** (seuil : 5 %). Le premier jet échouait à usure 1 et teinte 0 (21 % dans la boutique) ; un voile constant l'a corrigé.

## 4. Projection pour le quartier entier

Surfaces à habiller, comptées sur les blocs de `Xiguan.json` (commit `9b1ba55`) : environ 13 700 m² de sols, 6 000 m² de plafonds, 6 350 m² de murs (deux faces), soit 26 000 m². La maquette, comptée pareil : 410 m² de sol et environ 580 m² de façade, soit 1 000 m². **Rapport : 26.** Le plan n'a pas de toits : les plafonds sont comptés comme la surface des sols couverts.

| | Lumière aussi fine qu'ici (29 pts/m) | Presque deux fois moins fine (16 pts/m) | 16 pts/m, plus compressée |
|---|---|---|---|
| Moteur et code (mesure de E3) | 2,1 Mo | 2,1 Mo | 2,1 Mo |
| Matières, payées une fois | 2,8 Mo | 2,8 Mo | 2,8 Mo |
| Modèles : trois fois ce lot, réemployés partout | 2,4 Mo | 2,4 Mo | 2,4 Mo |
| Lumière : 26 fois celle du lot | 12 Mo | 6,2 Mo | 3,8 Mo |
| Goules et barricade (mesure de E3) | 0,1 Mo | 0,1 Mo | 0,1 Mo |
| **Total** | **19,4 Mo : dépasse les 15 Mo** | **13,6 Mo : reste 1,4 Mo** | **11,2 Mo : reste 3,8 Mo** |

Mesuré, pas déduit : la maquette recuite à 1200 px (15,8 pts/m, `--lumiere 1200`) pèse 0,24 Mo compressés, et 0,15 Mo si Blender enregistre l'image en qualité 60 au lieu de 84 (0,13 Mo avec Pillow, méthode 6 : c'est cette version-là qui a été regardée). Diviser la finesse par deux ne divise le poids que par deux : une petite image se comprime moins bien. Regardée à l'écran par l'auteur dans la version la plus légère, à hauteur d'homme et sous l'arcade : aucun défaut visible ; les autres vues n'ont pas été regardées.

- **Ce qui décide, c'est la finesse de la lumière**, pas les objets. Le quartier tient avec environ 16 points par mètre et une image plus compressée ; la finesse d'ici reste possible aux seuls endroits vus de près.
- Le réemploi est la condition du reste : un objet de plus au même endroit ne coûte que sa place dans la lumière.
- Triangles : 26 maquettes feraient 1,7 million si tout était dessiné. Il faudra découper le quartier en zones et ne dessiner que celles que l'on voit.
- Hypothèses non vérifiées : le nombre de modèles (trois fois ce lot) est une supposition ; la mémoire de la carte graphique n'est pas mesurée (26 images de 1200 px, environ 0,2 Go par le calcul) ; ni sons, ni armes, ni interface dans ce total.

## 5. Mêmes valeurs, même objets (O2)

Deux fabrications de « moyen » : GLB et poses identiques à l'octet (`sha256sum`). Destruction 0,7 : fichiers différents. L'image de lumière n'est pas comprise dans ce constat.

Revue mesures-objets.md : FAIL puis, après correction, PASS le 2026-12-25
