# Mesures des objets 3D (issue #40) : le quartier entier et les armes

Relevées le 2026-12-26 par l'auteur, page construite par `npm run objets`. Compressé = gzip. Les chiffres des deux premières versions (une maquette de quelques objets) sont dans l'historique de ce fichier, commits `e41f3da` et `c75ec0e`.

## 1. Poids

| Famille | Compressé (gzip, niveau 6) |
|---|---|
| Images de matière et reliefs | 3,72 Mo |
| Le quartier (143 modèles, posés 2 681 fois) et ses données | 2,34 Mo |
| Lumière précalculée et sondes | 2,02 Mo |
| Ce qui change en jeu (18 modèles) | 0,41 Mo |
| Mains | 0,23 Mo |
| Armes | 0,15 Mo |
| **Total** | **8,87 Mo**, pour 11 visés |

**Le jeu entier**, construit depuis `v1` à `760ec1e` avec les goules et le son : **13,30 Mo, pour 15** (14,74 avant l'allègement). Méthode : chaque fichier de `dist/` compté compressé en gzip niveau 6, ou tel quel s'il est plus petit ainsi. Sur le disque, le dossier est plus gros : les modèles et le code s'y trouvent décompressés. GitHub Pages compresse bien les `.glb` à l'envoi (vérifié le 2026-12-26 sur threejs.org, hébergé là : `Content-Encoding: gzip`) ; un hébergeur qui ne le ferait pas ajouterait environ 6 Mo.

**L'allègement du 2026-12-26** (1,44 Mo) : l'image de lumière lissée de son grain de calcul (`lisser`, dans `cuisson.py`) et compressée à 42 au lieu de 60 ; les images de matière refaites à 45 au lieu de 60 ; la place dans l'image de lumière écrite au quinzième de point. Huit vues avant et après, en 960 × 540 : 0,10 % des points changent de plus de 24 sur 255, 5,7 % de plus de 8, rien de visible côte à côte. L'image de lumière livrée est l'ancienne, lissée puis recompressée, et non une nouvelle cuisson.

## 2. À l'écran

Le 2026-12-26, dans le jeu, par son propre bouton « Mesurer les images en retard » : trente goules animées, 30 secondes, 1920 × 1080, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050). Chrome sans fenêtre, faute d'écran allumé. Seuil du GDD : au plus 5 % d'images arrivées plus de 20 ms après la précédente.

| Quand | Machine | Image normale | Image allégée |
|---|---|---|---|
| 6 h 35 à 6 h 38 | calme, 1 à 18 % du processeur | **0,6 %, 2,6 %, 3,3 %** | **0,1 %** |
| 6 h 21 à 6 h 24 | travaux d'autres sessions | 1,6 %, 1,5 %, 1,8 %, 24,1 % | 0,5 % |
| 6 h 30 à 6 h 33 | processeur à 100 % (simulation de parties) | 16,4 %, 64,7 %, 15,6 % | 5,9 % |

- Après l'allègement (`b39229b`), aucune mesure au calme : de 7 h 00 à 7 h 04, un autre navigateur prenait la moitié de la carte graphique. En alternant quatre fois la version d'avant et celle d'après, 41 à 74 % contre 23 à 74 % : pas d'écart net. À refaire au calme.
- **Le seuil est tenu quand la machine ne fait rien d'autre.** Occupée, elle ne le tient plus : le processeur et sa puce graphique se partagent la même énergie et la même mémoire.
- Rayons de soleil dans les salles (2026-12-26) : 0,1 à 0,5 ms par image de 1920 × 1080, sur quatre vues choisies pour en montrer beaucoup, en alternant avec et sans dans la même page, processeur à 100 %. Pas de mesure de fluidité au calme depuis.
- Gravure (2026-12-27) : 0,4 ms par image en moyenne, sur 6 à 10 ms, au chronomètre de la carte graphique ; cinq vues, quatre passages, écarts de −1 à +1,4 ms selon la vue. L'effacer au loin gagnerait sans doute moins encore (pas mesuré) : pas fait. Le fondu du reflet du sol ne se distingue pas du bruit.
- Image allégée : 1462 × 822 points, sans pluie, sans lointain, sans nouveaux reflets, sans gravure, matières vues de biais lues une fois. Le jeu la propose en pause et la met seul s'il saccade.
- 66 appels de dessin au plus, 1,33 million de triangles au plus, 64 formes et 44 images en mémoire de la carte. Côté processeur, une image se prépare en 2 à 3 ms.
- Le 2026-12-31 à 4 h, même carte, même mesure : 0,7 % et 0,9 % dans le quartier, **0,8 % dans le village flottant**.
- **Pas mesuré** : l'écran du porteur, un vrai navigateur avec sa fenêtre, une autre carte graphique, une longue partie qui chauffe la machine.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B, un point sur quatre. Huit vues, dont sept à l'intérieur (marché, restaurant, halle, ateliers, auberge, étage des logements, entrepôt) et une rue, pour quatre couples usure / teinte (1/0,5, 1/1, 1/0, 0,5/0,5) : **0 % des points sous 8 sur 255** (seuil : 5 %). Point le plus sombre : 9,0. Clarté moyenne des vues : 33 à 74.

## 4. Mêmes valeurs, mêmes objets (O2)

Deux fabrications de suite : `quartier.glb` et `quartier.json` identiques à l'octet (`cmp`). L'image de lumière n'est pas comprise dans ce constat.

## 5. Temps de fabrication

Six à treize minutes pour tout le quartier selon la charge de la machine, presque tout pour la lumière (64 passes) et les sondes ; quatorze secondes pour les armes. Machine de l'auteur, carte graphique bridée à 15 W.
