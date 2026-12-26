# V1 : preuves à l'écran et relevés

Critères V1 à V8 de `docs/V1.md`, nuit du 2026-12-26. Tout est relevé dans la page construite (`npm run build`, servie sur un port local), sur la machine du projet, sauf mention contraire. La souris est simulée : aucune partie n'a été jouée à la main.

## Les six points

| Point | Preuve | Résultat |
|---|---|---|
| 1. Quartier habillé | `v1/descente.jpg`, `v1/auberge.jpg` | Décor, ciel, pluie et lumière à la place des blocs ; aucun bloc gris visible |
| 2. Trois armes | `v1/auberge.jpg`, `v1/fusil-de-chasse.jpg`, `v1/fusil-d-assaut.jpg` | Pistolet, fusil de chasse (en plein rechargement) et fusil d’assaut, tenus par des mains gantées |
| 3. Goules animées | `v1/goule-course.jpg`, `v1/goule-signal.jpg`, `v1/goule-morte.jpg`, `v1/brute.jpg` | Course, coup armé et corps au sol, puis une brute qui arrive par-dessus les morts, dans le jeu ; les autres mouvements se voient dans la page des goules |
| 4. Son | relevé `canton.modules` pendant la partie | Moteur audio en marche, 74 sons chargés, aucun en échec, écho « quai » au départ, volume 0,8 |
| 5. Histoire | `v1/descente.jpg`, relevé ci-dessous | Trois lignes, descente, remarques, aucune date |
| 6. Système de jeu | `v1/commande.jpg`, `v1/fin.jpg`, relevé ci-dessous | Accueil, commande, pause, fin, rejouer |

## Vraies commandes (V2)

Événements de clavier et de souris envoyés à la page, dans l'ordre :

| Geste | Relevé |
|---|---|
| Jouer | L'accueil laisse place à la première ligne, « Les goules sont revenues au bord du canal. Elles nous entendent. » |
| Espace | Passe les lignes puis la descente ; la partie est encore à son premier instant |
| Échap pendant l'ouverture | « Reprendre » ; l'ouverture reprend au même endroit |
| 9 au pied de la grue | Kit de barricade inscrit, argent de 120 à 20 ; 9 de nouveau : rayé, argent rendu |
| Deux clics | Deux balles parties ; bouton tenu : une seule |
| R | Le rechargement part (1 s) et remplit le chargeur (8 balles) |
| Clic droit | L'arme vise |
| Z tenu 1,5 s | 8,9 m parcourus |
| Espace, plus court qu'une image | Saut de 1,4 m |
| Échap | Panneau « pause », la partie n'avance plus ; Reprendre la relance |
| F tenue | La vague 1 part |
| Ne plus bouger | Mort vague 1, écran de fin, « Rejouer » ouvre une partie neuve sans repasser l'ouverture |
| Changer d'arme | Un joueur automatique, qui n’envoie que des touches et des mouvements de souris, a survécu cinq vagues en difficulté A et en accéléré : fusil de chasse commandé, livré à la vague suivante, puis molette, molette, 1, 2 : fusil, pistolet, fusil, pistolet, fusil |
| 3, E, Maj (par le relecteur, `da16b56`) | Fusil d'assaut en main ; barricade posée devant un cadre orange ; course |

Essai rejoué en entier sur la version finale, `76f6c63`. Console : aucune erreur, aucun avertissement.

## Partie entière

Robot « coureur », difficulté B, version `760ec1e`, page construite avec le quartier, les armes, les sons et les goules : mort à la vague 7, 147 goules abattues, 5 min 46 s de jeu, écran de fin et « Rejouer » (`v1/fin.jpg`). Aucun module débranché, console vide. Robot « économe », version `da16b56` : mort à la vague 7, 142 goules, 5 min 10 s, console vide. Le robot « campeur » a tenu jusqu'à la vague 12 en difficulté A sur la version d'avant, sans erreur non plus, et sa barricade se voit dans `v1/barricade.jpg`.

## Mesures

| Critère | Seuil | Relevé |
|---|---|---|
| V1 tests | verts | 672 sur 672 |
| V1 série de 300 parties | seuils C32 et C33 | tous tenus sur `a8e7d34` : `simulation-v1.md` ; aucune règle de la partie n'a changé depuis. 120 parties en A et en C sur `a0dbd0d` : 74 finissent la vague 10 en A, aucune en C (mort aux vagues 6, 5 et 3, médianes des trois robots) |
| V4 images en retard | ≤ 5 %, trente goules | **Tenu, machine au calme** : 0,8 %, 0,6 % et 1,1 % sur `76f6c63`, 0,5 % en image allégée (bouton du jeu, Chrome sans fenêtre, 1920 × 1080, Intel Arc 140T, 07 h 31). Machine occupée par d'autres travaux : 9 %, et jusqu'à 80 % quand une autre page dessine en même temps. L'écran du porteur reste à mesurer |
| V5 style commun | contrôle vert | `outils/style.test.ts` vert, décor, armes et goules |
| V6 poids compressé | < 15 Mo | 13,69 Mo sur `76f6c63` (15,09 avant l’allègement des images) |
| V7 licences | chaque fichier de tiers | `licences-autres.txt` porte la source de chaque son, du corps et des mouvements ; un test compare la liste aux registres `SONS.md` et `ASSETS.md` et exige CC0. **Une réserve, à lever avant de publier** : `tir.wav` est affiché CC0 mais d'origine douteuse ; gardé parce que le porteur a refusé son remplacement |
| V8 mise en ligne | contrôles du flux | Dans une copie propre du commit : tests, construction, deux fichiers de licences présents, `version.txt` égal au commit, chemins relatifs. `npm ci` et l'envoi n'ont pas été lancés ; rien n'est publié |
