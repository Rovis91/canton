# Mesures des objets 3D (issue #40) : le quartier entier et les armes

Relevées le 2026-12-26 par l'auteur, page construite par `npm run objets`. Compressé = gzip. Les chiffres des deux premières versions (une maquette de quelques objets) sont dans l'historique de ce fichier, commits `e41f3da` et `c75ec0e`.

## 1. Poids

| Famille | Compressé (gzip, niveau 6) |
|---|---|
| Images de matière et reliefs | 4,26 Mo |
| Le quartier (143 modèles, posés 2 681 fois) et ses données | 2,48 Mo |
| Lumière précalculée et sondes | 2,78 Mo |
| Ce qui change en jeu (18 modèles) | 0,41 Mo |
| Mains | 0,23 Mo |
| Armes | 0,15 Mo |
| **Total** | **10,32 Mo**, pour 11 visés |

**Le jeu entier**, construit depuis `v1` à `760ec1e` avec les goules et le son : **14,74 Mo, pour 15**. Il ne reste que 0,26 Mo. Sur le disque, le dossier fait 22 Mo et plus : les modèles et le code s'y trouvent décompressés. GitHub Pages compresse bien les `.glb` à l'envoi (vérifié le 2026-12-26 sur threejs.org, hébergé là : `Content-Encoding: gzip`) ; un hébergeur qui ne le ferait pas ajouterait environ 6 Mo.

**Encore possible sans toucher aux modèles** : la même lumière en qualité 40 pèse 1,94 Mo (mesuré sur la cuisson précédente, 2,68 Mo en qualité 60). Non fait : le grain se voit de près.

## 2. À l'écran

Le 2026-12-26, dans le jeu, par son propre bouton « Mesurer les images en retard » : trente goules animées, 30 secondes, 1920 × 1080, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050). Chrome sans fenêtre, faute d'écran allumé. Seuil du cahier : au plus 5 % d'images arrivées plus de 20 ms après la précédente.

| Quand | Machine | Image normale | Image allégée |
|---|---|---|---|
| 6 h 35 à 6 h 38 | calme, 1 à 18 % du processeur | **0,6 %, 2,6 %, 3,3 %** | **0,1 %** |
| 6 h 21 à 6 h 24 | travaux d'autres sessions | 1,6 %, 1,5 %, 1,8 %, 24,1 % | 0,5 % |
| 6 h 30 à 6 h 33 | processeur à 100 % (simulation de parties) | 16,4 %, 64,7 %, 15,6 % | 5,9 % |

- **Le seuil est tenu quand la machine ne fait rien d'autre.** Occupée, elle ne le tient plus : le processeur et sa puce graphique se partagent la même énergie et la même mémoire.
- Image allégée : 1462 × 822 points, sans pluie, sans lointain, sans nouveaux reflets, matières vues de biais lues une fois. Le jeu la propose en pause et la met seul s'il saccade.
- 66 appels de dessin au plus, 1,33 million de triangles au plus, 64 formes et 44 images en mémoire de la carte. Côté processeur, une image se prépare en 2 à 3 ms.
- **Pas mesuré** : l'écran du porteur, un vrai navigateur avec sa fenêtre, une autre carte graphique, une longue partie qui chauffe la machine.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B, un point sur quatre. Huit vues, dont sept à l'intérieur (marché, restaurant, halle, ateliers, auberge, étage des logements, entrepôt) et une rue, pour quatre couples usure / teinte (1/0,5, 1/1, 1/0, 0,5/0,5) : **0 % des points sous 8 sur 255** (seuil : 5 %). Point le plus sombre : 9,0. Clarté moyenne des vues : 33 à 74.

## 4. Mêmes valeurs, mêmes objets (O2)

Deux fabrications de suite : `quartier.glb` et `quartier.json` identiques à l'octet (`cmp`). L'image de lumière n'est pas comprise dans ce constat.

## 5. Temps de fabrication

Six à treize minutes pour tout le quartier selon la charge de la machine, presque tout pour la lumière (64 passes) et les sondes ; quatorze secondes pour les armes. Machine de l'auteur, carte graphique bridée à 15 W.
