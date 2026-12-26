# Mesures de l'échantillon de style (E3)

Relevées le 2026-12-25 sur la copie de travail de E3, échantillon construit par `npm run echantillon`. Deux questions du cahier : le jeu entier tiendra-t-il dans 15 Mo (§ 6), et trente ennemis animés tiennent-ils sous 5 % d'images en retard (§ 6).

## 1. Poids

Lu dans `dist-echantillon/poids.json`, écrit à chaque construction (`npm run poids` l'affiche). Compressé = gzip, ce que fait au moins l'hébergeur (`docs/recherche/hebergement.md`).

| Famille | Brut | Compressé |
|---|---|---|
| Moteur (three, physique, navigation, code) | 5,81 Mo | 2,06 Mo |
| Modèles (coin de rue ×2, barricade, deux goules) | 1,90 Mo | 0,47 Mo |
| Images (six matières, image de lumière) | 0,51 Mo | 0,50 Mo |
| Sons (six tirs candidats) | 0,66 Mo | 0,36 Mo |
| Page et licences | 0,15 Mo | 0,03 Mo |
| **Total** | **9,03 Mo** | **3,42 Mo** |

Ce que chaque traitement téléchargerait s'il était seul, face au budget de 15 Mo :

| Traitement | Compressé | Part du budget | Ce qui lui est propre |
|---|---|---|---|
| A — aplats cuits | 2,70 Mo | 18,0 % | `coin-a.glb` (0,14 Mo) |
| B — matières répétées | 3,11 Mo | 20,8 % | `coin.glb` (0,22 Mo), six images (0,33 Mo) |
| C — pluie et sol mouillé | 3,29 Mo | 21,9 % | celles de B, plus l'image de lumière (0,17 Mo) |

Les trois comptent les six tirs candidats (0,36 Mo) ; le jeu n'en gardera qu'un par arme.

### Estimation pour le quartier entier

Hypothèses, toutes à revoir à E4 : le quartier fait neuf fois la surface de l'échantillon à densité égale (`rendu-echantillon.md`, § 9) ; il est exporté assemblé, sans réemploi des modules (le cas le plus lourd) ; ni Draco ni Meshopt ; le moteur ne grossit pas.

| | A | B | C |
|---|---|---|---|
| Moteur | 2,06 Mo | 2,06 Mo | 2,06 Mo |
| Décor, neuf fois celui de l'échantillon | 1,2 Mo | 2,0 Mo | 2,0 Mo |
| Images de matière (payées une fois) | — | 0,33 Mo | 0,33 Mo |
| Images de lumière, neuf de 1024 px | — | — | 1,5 Mo |
| Goules et barricade | 0,12 Mo | 0,12 Mo | 0,12 Mo |
| **Sous-total** | **3,4 Mo** | **4,5 Mo** | **6,0 Mo** |
| Reste sur 15 Mo, pour les sons, les armes, les objets, l'interface | 11,6 Mo | 10,5 Mo | 9,0 Mo |

Aucun des trois traitements ne menace le budget. C est le seul dont le poids suit la surface deux fois (géométrie et image de lumière) ; en B, si l'occlusion est cuite module par module, le décor ne pèse plus que ses quinze modules.

## 2. Ce que la carte graphique dessine

Lu par `window.echantillon.rendu` pendant la mesure (caméra fixe au fond de la ruelle, trente goules dans le champ, aucune arme, aucun impact), échantillon construit :

| Traitement | Appels de dessin par image | Triangles par image |
|---|---|---|
| A | 86 | 34 220 |
| B | 96 | 34 220 |
| C | 98 | 34 276 |

- Le décor compte 10 142 triangles (10 198 avec les flaques) : un appel en A, onze en B, douze en C.
- Les trente goules comptent 20 472 triangles (24 de 644, 6 de 836) et 66 appels avec leurs ombres rondes : c'est l'essentiel des appels, et three ne sait pas regrouper des maillages à squelette.
- En promenade s'ajoutent l'arme et jusqu'à quarante impacts (un appel et 80 triangles chacun). A et B ont été lus avec ces quarante impacts à l'écran (126 et 136 appels, 37 420 triangles) : les chiffres du tableau en sont déduits ; C a été relu sans. Depuis, la mesure cache les impacts : le relevé d'images en retard du § 3 a été pris sans aucun impact (page rechargée avant chaque mesure).
- Pour le quartier : environ 90 000 triangles de décor à densité égale, non mesuré. À E4, découper le décor en morceaux que la caméra peut écarter.

## 3. Images en retard

Mesure de la page (bouton « Mesurer les images en retard (30 s) ») : 30 s, rendu 1920 × 1080, trente goules qui défilent, la partie de mesure de E2 et son robot qui tournent en dessous. Une image est en retard quand elle arrive plus de 20 ms après la précédente ; seuil du cahier : 5 %.

Relevé de l'auteur, le 2026-12-25 entre 13 h 04 et 13 h 09 :

| Traitement | Images en retard | Images comptées | Écran estimé |
|---|---|---|---|
| A | 1,4 % (44) | 3 165 | 120 Hz |
| B | 1,5 % (49) | 3 306 | 120 Hz |
| C, avec une passe d'écran pour l'étalonnage | 67,7 % (766) | 1 131 | 40 Hz, chiffre « peu fiable » |
| C, étalonnage calculé par chaque matériau (ce qui est livré) | 1,2 % (40) | 3 298 | 120 Hz |

- Machine : celle du projet, carte graphique intégrée Intel Arc 140T (ANGLE, Direct3D 11), écran à 120 Hz. Navigateur : le volet navigateur de l'application Claude (Chromium 156), volet affiché (699 × 949 points), fenêtre visible d'après l'application ; personne ne regardait l'écran. D'autres programmes tournaient (sessions d'agents, serveur d'essai).
- Le premier C faisait le rendu dans une image intermédiaire lissée (`EffectComposer`, demi-flottant, 4 échantillons) suivie de deux passes plein écran : 38 images par seconde. La note de rendu prévoyait ce repli (§ 9, « si la passe coûte trop »). L'étalonnage est maintenant quelques lignes ajoutées à chaque matériau (`Material.onBeforeCompile`), sans image intermédiaire : même formule, même coût que B à la mesure près.
- À 120 Hz, une image qui manque un rafraîchissement arrive à 16,7 ms et n'est pas « en retard ». Les images comptées (3 165 à 3 306 pour 3 600 rafraîchissements) disent qu'environ une sur dix en manque un. Sur un écran à 60 Hz, sont en retard les images calculées en plus de 16,7 ms : ce sont les mêmes que celles comptées ici, le chiffre devrait donc rester voisin. Non vérifié sur un écran à 60 Hz.
- Ce relevé ne dit rien du quartier entier (neuf fois plus de décor) ni d'une machine plus faible. Le porteur relève ses propres chiffres, traitement par traitement (`docs/MODE_D_EMPLOI_E3.md`).

## 4. Ce que ces mesures ne disent pas

- L'aspect : aucun chiffre ne dit lequel des trois traitements est le bon.
- Le coût de vraies lampes, d'ombres portées ou de reflets du décor : aucun n'est dans l'échantillon.
- Le rythme des images pendant une vraie partie dans le quartier : à mesurer à E4.
