# Mesures des objets 3D (issue #40) : le quartier entier et les armes

Relevées le 2026-12-26 par l'auteur, page construite par `npm run objets`. Compressé = gzip. Les chiffres des deux premières versions (une maquette de quelques objets) sont dans l'historique de ce fichier, commits `e41f3da` et `c75ec0e`.

## 1. Poids

| Famille | Compressé |
|---|---|
| Images de matière (21 matières, reliefs, 3 masques) | 4,26 Mo |
| Modèles (151, posés 2 693 fois) | 2,83 Mo |
| Lumière précalculée (une image de 4096 px, 10 points par mètre) et sondes pour ce qui bouge | 2,70 Mo |
| Armes (17 pièces, leur ombre) | 0,17 Mo |
| **Total** | **9,97 Mo**, pour 11 visés |

Compté par Vite, dont le gzip compresse un peu moins que celui d'un hébergeur : au niveau le plus fort, les modèles tombent à 2,64 Mo.

**Face aux 15 Mo du cahier** : avec le moteur et le code (2,1 Mo, mesure de E3) et les goules et la barricade (0,1 Mo, même source), 12,2 Mo. Il reste 2,8 Mo pour les sons, les nouvelles goules et l'interface.

La projection de la version précédente (14,4 Mo au mieux) est remplacée par cette mesure. Ce qui a fait la différence : des modèles en nombres courts, un seul état de destruction, une lumière à 10 points par mètre au lieu de 28 et plus compressée (qualité 60).

**Encore possible sans toucher aux modèles** : la même lumière en qualité 40 pèse 1,94 Mo (mesuré sur la cuisson précédente, 2,68 Mo en qualité 60). Non fait : le grain se voit de près.

## 2. À l'écran

Relevé avant le style commun et ses sondes ; non repris depuis.

Navigateur intégré, image de 1751 × 1313, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050), réglages de départ. Temps d'une image, attente de la carte comprise, 70 images par vue.

| Vue | Une image sur dix plus rapide que | Médiane | Appels | Triangles |
|---|---|---|---|---|
| D'en haut | 28,7 ms | 31,2 ms | 7 | 1 469 550 |
| Le quai | 18,8 ms | 19,7 ms | 7 | 215 995 |
| La place | 23,9 ms | 28,2 ms | 7 | 845 276 |
| La cour | 10,1 ms | 11,5 ms | 7 | 372 214 |
| Le marché | 21,2 ms | 21,8 ms | 7 | 569 761 |
| Le restaurant | 8,0 ms | 8,7 ms | 7 | 67 526 |

- Un seul appel de dessin pour tout le décor ; le reste est le ciel, l'eau, la pluie et le fond.
- **À surveiller : 60 images par seconde demandent moins de 16,7 ms**, et quatre vues sur six dépassent, sur la puce faible et une image un peu plus grande qu'un écran Full HD. Vues du sol, la place est la plus lourde : c'est là que E4 devra mesurer d'abord.
- Le coût suit surtout la surface de l'écran. **La fluidité sur l'écran du porteur n'est pas mesurée**, ni celle du jeu avec ses ennemis.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B, un point sur quatre. Huit vues, dont sept à l'intérieur (marché, restaurant, halle, ateliers, auberge, étage des logements, entrepôt) et une rue, pour quatre couples usure / teinte (1/0,5, 1/1, 1/0, 0,5/0,5) : **0 % des points sous 8 sur 255** (seuil : 5 %). Point le plus sombre : 9,0. Clarté moyenne des vues : 33 à 74.

## 4. Mêmes valeurs, mêmes objets (O2)

Deux fabrications de suite : `quartier.glb` et `quartier.json` identiques à l'octet (`cmp`). L'image de lumière n'est pas comprise dans ce constat.

## 5. Temps de fabrication

Six à treize minutes pour tout le quartier selon la charge de la machine, presque tout pour la lumière (64 passes) et les sondes ; quatorze secondes pour les armes. Machine de l'auteur, carte graphique bridée à 15 W.
