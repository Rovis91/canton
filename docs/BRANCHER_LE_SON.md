# Brancher le son dans le jeu

Pour qui tient `src/jeu/`. Le moteur est `src/son/moteur.ts` : Web Audio seul, sans three. Il remplace `src/jeu/son.ts`, sauf pour le tir du pistolet si le porteur maintient son refus de remplacer `tir.wav` (jouer alors l'ancien fichier et rien d'autre). Il se fusionne depuis `claude/son-design-sonore-291c5c`.

## Démarrer, et à chaque image

```ts
const contexte = new AudioContext()            // dans le clic qui lance la partie
const moteur = creerMoteur(contexte)
await moteur.charger()                         // 1,1 Mo ; rend les fichiers qui ont échoué, le reste joue
moteur.fond(true)                              // vent, bois, tôle, bruits rares

// à chaque image
const ici = endroit(decor, joueur.x, joueur.pieds, joueur.z) ?? dernierEndroit   // null hors de tout sol
moteur.ecouter({ x: joueur.x, y: joueur.pieds + 1.6, z: joueur.z, lacet: vue.lacet }, ici)
moteur.avancer()
```

- Pause et menu : `contexte.suspend()`, puis `resume()`. Fin de partie : `moteur.taire()`.
- L'endroit de `src/partie/decor.ts` convient tel quel : `lieu` et `nature`. Pour une petite pièce, ajouter `acoustique: 'petite pièce'` ; sinon `couvert` sonne comme la halle.
- Deux bâtiments couverts d'un même lieu passent pour une seule salle : donner alors `degage: false` quand un mur coupe la ligne entre le joueur et la source.

## Quoi jouer, et quand

Un son du joueur : `moteur.jouer(nom)`. Un son placé : `moteur.jouer(nom, { position: { x, y, z }, endroit })`, l'endroit étant celui de la source.

| Dans la partie | Son |
|---|---|
| événement `tir` | `tir-pistolet`, `tir-pompe`, `tir-assaut` |
| `arme.recharge` quitte 0 | `recharge-pistolet`, `recharge-pompe` ; fusil d'assaut : `recharge-pistolet` avec `vitesse: 0.85`, faute de mieux |
| événement `coup` | `joueur-touche` |
| événement `frappe` | `barricade-coup`, placé sur l'emplacement |
| événement `chute` | `barricade-casse`, placé sur l'emplacement |
| un ennemi apparaît dans `ennemis` | `goule-alerte` |
| son `signal` passe à vrai | `goule-attaque` : **le bruit qui prévient, à ne jamais omettre** |
| son `touche` passe à vrai | `goule-touchee` |
| il disparaît, tué | `goule-mort`, puis `chute-corps` avec `dans: 0.5` |
| il vit, loin de tout cri | `goule-repos` toutes les 4 à 7 s, tirées au hasard pour chaque ennemi |

La brute : les mêmes sons avec `vitesse: 0.75, plus: 3`.

Garder la voix rendue par `goule-repos`, `goule-alerte` et `goule-attaque`, et appeler `voix.placer(position, endroit)` tant que l'ennemi bouge.

L'eau du canal : une voix `fond-eau` par canal, `boucle: true`, placée sur le bord le plus proche du joueur.

## Les pas

```ts
const mesPas = moteur.creerMarcheur('joueur')          // et un 'goule' par ennemi
mesPas(metresParcourusAuSol, sol)                      // à chaque image ; 0 en l'air
```

Cinq sols : `pierre`, `bois`, `eau`, `sable`, `verre`. La carte ne dit pas encore la matière ; en attendant :

| Endroit | Sol |
|---|---|
| `pont`, planche, mezzanine et étages (`niveau` au-dessus de 1 m) | `bois` |
| tout le reste | `pierre` |

`eau`, `sable` et `verre` viendront avec les flaques et les débris du décor.

## Ce que le moteur fait seul

Écho du lieu, étouffement derrière un mur, distance, gauche et droite, douze voix au plus, vent selon la nature, silence de 40 s avant un bruit rare. Réglages : `moteur.doserEcho(part)` (0,1 au départ, choix du porteur à venir) et `moteur.volumeGeneral(0 à 1)`.

Pas de musique : les morceaux de `src/son/musiques/` ne servent qu'à la page d'écoute.
