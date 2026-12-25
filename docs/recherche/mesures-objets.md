# Mesures des objets 3D (issue #40), deuxième version

Relevées le 2026-12-25 par l'auteur, page construite par `vite build --config vite.objets.config.ts`. Compressé = gzip. État « beaucoup », celui du départ : le jeu n'embarquerait qu'un état par endroit. Les chiffres du premier lot (4,03 Mo, 67 000 triangles) sont dans l'historique de ce fichier, commit `e41f3da`.

## 1. Le lot

| Famille | Compressé |
|---|---|
| Images de matière (15 matières, reliefs, 3 masques) | 3,10 Mo |
| Modèles (28 objets différents) | 1,63 Mo |
| Lumière précalculée (une image de 2048 px, 28 points par mètre) | 0,52 Mo |
| **Total** | **5,25 Mo** |

La page affiche 5,22 Mo : elle compte l'état « moyen ». Les autres états pèsent autant, à 0,03 Mo près.

## 2. À l'écran

Navigateur intégré, image de 1751 × 1313, puce graphique Intel Arc 140T (celle du processeur, pas la RTX 4050), état « beaucoup », usure 1. **Le processeur était occupé à 88 % par d'autres programmes** : les temps absolus ne valent rien, seule la comparaison compte. Ancienne et nouvelle version mesurées en alternance, quatre passes de 70 images, attente de la carte comprise.

| Vue | Ancienne version, une image sur dix plus rapide que / médiane | Nouvelle version | Appels | Triangles |
|---|---|---|---|---|
| Sous l'arcade | 9,6 à 10,7 / 17,0 à 18,8 ms | 9,9 à 10,5 / 17,9 à 19,6 ms | 31 | 124 544 |
| À hauteur d'homme | 9,2 à 9,5 / 16,3 à 17,3 ms | 9,4 à 10,5 / 16,6 à 17,7 ms | 32 | 127 456 |

Presque deux fois plus de triangles, même vitesse à moins d'une milliseconde près : le coût est à la surface de l'écran. La vue d'ensemble dessine 132 028 triangles en 34 appels.

## 3. Clarté minimale (O5)

Obscurité au maximum, décor seul (ciel, eau et fond retirés), clarté = 0,2126 R + 0,7152 V + 0,0722 B, un point sur quatre. Sous l'arcade, dans l'herboristerie et derrière la porte des logements, pour les trois états et quatre couples usure / teinte (1/0,5, 1/1, 1/0, 0,5/0,5) : **0 % des points sous 8 sur 255** (seuil : 5 %).

## 4. Projection pour le quartier entier

Même calcul qu'au premier lot : 26 000 m² à habiller, la maquette en couvre 1 000, rapport 26.

| | Lumière aussi fine qu'ici (28 pts/m) | Deux fois moins fine (14 pts/m) | 14 pts/m, plus compressée |
|---|---|---|---|
| Moteur et code (mesure de E3) | 2,1 Mo | 2,1 Mo | 2,1 Mo |
| Matières, payées une fois | 3,1 Mo | 3,1 Mo | 3,1 Mo |
| Modèles : trois fois ce lot, réemployés partout | 4,9 Mo | 4,9 Mo | 4,9 Mo |
| Lumière : 26 fois celle du lot | 13,5 Mo | 6,8 Mo | 4,2 Mo |
| Goules et barricade (mesure de E3) | 0,1 Mo | 0,1 Mo | 0,1 Mo |
| **Total** | **23,7 Mo : dépasse les 15 Mo** | **17,0 Mo : dépasse** | **14,4 Mo : reste 0,6 Mo** |

La colonne du milieu est mesurée (`--lumiere 1200` : 0,26 Mo) ; la dernière applique le rapport mesuré au premier lot entre les qualités 84 et 60 (0,62), sans recuire.

- **Le quartier ne tient plus sans effort**, sons et armes non comptés. Deux leviers connus, pas encore utilisés : enregistrer les modèles en nombres courts (`KHR_mesh_quantization`), et remplacer « trois fois ce lot » par le vrai nombre de modèles, ce lot-ci en portant déjà 28.
- Le réemploi est la condition du reste : un objet de plus au même endroit ne coûte que sa place dans la lumière.
- Triangles : 26 maquettes feraient 3,4 millions si tout était dessiné. Il faudra découper le quartier en zones et ne dessiner que celles que l'on voit.

## 5. Mêmes valeurs, mêmes objets (O2)

Deux fabrications de « beaucoup » : GLB et poses identiques à l'octet (`sha256sum`). L'image de lumière n'est pas comprise dans ce constat.
