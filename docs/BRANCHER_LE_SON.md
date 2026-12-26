# Brancher le son dans le jeu

Pour qui tient `src/jeu/`. Le moteur est `src/son/moteur.ts` : Web Audio seul, sans three. Il remplace `src/jeu/son.ts`, sauf pour le tir du pistolet si le porteur maintient son refus de remplacer `tir.wav` (jouer alors l'ancien fichier et rien d'autre). Il se fusionne depuis `claude/son-design-sonore-291c5c`.

## Démarrer, et à chaque image

```ts
const contexte = new AudioContext()            // dans le clic qui lance la partie
const moteur = creerMoteur(contexte)
await moteur.charger()                         // 1 Mo ; rend les fichiers qui ont échoué, le reste joue
let dernierEndroit: Endroit = DEHORS           // `Endroit` d'acoustique.ts, `DEHORS` de moteur.ts

// à chaque nouvelle partie : « Rejouer », changement de difficulté
moteur.taire()                                 // et oublier les voix et marcheurs des ennemis : leurs `id` repartent de 0
moteur.fond(true)                              // vent, bois, tôle, bruits rares ; puis relancer l'eau du canal

// à chaque image
dernierEndroit = endroit(decor, joueur.x, joueur.pieds, joueur.z) ?? dernierEndroit   // null hors de tout sol
moteur.ecouter({ x: joueur.x, y: joueur.pieds + 1.6, z: joueur.z, lacet: vue.lacet }, dernierEndroit)
moteur.avancer()
```

- Pause et menu : `contexte.suspend()`, puis `resume()`. Fin de partie : `moteur.taire()`, qui coupe aussi le fond et l'eau.
- L'endroit de `src/partie/decor.ts` convient, avec un champ de plus : `zone`, le nom de la zone sur le plan (`quai`, `resto`, `street_4`, `Ouest`…), que `decorDuPlan` calcule déjà avant de chercher le `lieu`. `src/son/zones.ts` en tire l'écho : la taille de l'espace et la matière de ses surfaces, réglées par le porteur sur la page d'écoute. Sans `zone`, le moteur se rabat sur la `nature` : tout ce qui est `couvert` sonne comme une salle de pierre.
- Une pièce que le plan ne nomme pas : `echo: { taille: 'petite pièce', matiere: 'bois' }` sur l'endroit. Une zone nouvelle ou renommée : l'ajouter à `zones.ts`.
- Le moteur devine les murs d'après les endroits, et se trompe dans deux cas. Sans `zone`, deux bâtiments couverts d'un même lieu passent pour une seule salle ; avec elle, seuls les murs à l'intérieur d'une zone lui échappent : donner `degage: false` si un mur coupe la ligne entre le joueur et la source. Une barricade à une porte passe pour être dedans, donc étouffée depuis la rue : donner `degage: true` si la ligne est libre.

## Quoi jouer, et quand

Un son du joueur : `moteur.jouer(nom)`. Un son placé : `moteur.jouer(nom, { position: { x, y, z }, endroit })`, l'endroit étant celui de la source : `endroit(decor, x, pieds, z) ?? undefined`. **Tout ce qui vient d'un ennemi ou d'une barricade a une position et un endroit** : sans position, le bruit sort de la tête du joueur ; sans endroit, il prend l'écho de la zone du joueur, pas de la sienne.

| Dans la partie | Son |
|---|---|
| événement `vague` | `vague-debut`, un coup de gong |
| événement `prime` (vague finie) | `vague-fin`, une nappe de 9 s |
| événement `tir` | `tir-pistolet`, `tir-chasse`, `tir-assaut` ; `tir-chasse` est celui du fusil à deux canons qui remplace le fusil à pompe (porteur, 2026-12-26), l'arme `pompe` de `arme.ts` tant qu'elle n'est pas renommée |
| `arme.recharge` quitte 0 | `recharge-pistolet`, `recharge-chasse` ; fusil d'assaut : `recharge-pistolet` avec `vitesse: 0.85`, faute de mieux. Garder la voix et l'arrêter (`voix.arreter()`) quand `arme.recharge` revient à 0 : l'arme peut changer de main avant la fin. Avec l'atout « mains sûres », diviser aussi la durée du son : `vitesse: 1 / 0.6` (fusil d'assaut : `0.85 / 0.6`) |
| événement `coup` | `joueur-touche` |
| événement `frappe`, barricade ou objet cassable | `barricade-coup`, placé sur l'emplacement |
| événement `chute`, barricade ou objet cassable | `barricade-casse` (du bois), placé sur l'emplacement |
| événements `allumage`, `explosion` | rien encore dans la banque ; appeler `moteur.danger()` |
| un ennemi apparaît dans `ennemis` | `goule-alerte` |
| son `signal` passe à vrai | `goule-attaque` : **le bruit qui prévient, à ne jamais omettre**, même quand elle vise une barricade |
| son `touche` passe à vrai | `goule-touchee` |
| événement `mort` | `goule-mort`, placé sur son `point` ; puis `chute-corps` au premier contact du corps avec le sol, donné par la chute calculée (jamais deux fois la même). Tant que cette chute n'est pas dans le jeu : `dans: 0.5` |
| il vit, loin de tout cri | `goule-repos` toutes les 4 à 7 s, tirées au hasard pour chaque ennemi |

La brute : les mêmes sons, pas compris, avec `vitesse: 0.75, plus: 3`.

Tant que l'ancien `tir.wav` sert au pistolet : appeler `moteur.danger()` à chaque tir, sinon un bruit rare peut tomber en pleine fusillade. Son volume se règle à part.

Garder la voix rendue par `goule-repos`, `goule-alerte` et `goule-attaque`, et appeler `voix.placer(position, endroit)` tant que l'ennemi bouge.

L'eau du canal : une voix `fond-eau` par canal, `boucle: true`, placée sur le bord le plus proche du joueur.

## Les pas

```ts
const mesPas = moteur.creerMarcheur('joueur')
mesPas(metresParcourusAuSol, sol)                      // à chaque image ; 0 en l'air

const sesPas = moteur.creerMarcheur('goule')           // un par ennemi, brute comprise
sesPas(PAS.goule, sol, { position, endroit })          // à chaque pied posé ; toujours avec sa position
```

Les goules animées posent le pied gauche au début du cycle, le droit à la part du cycle écrite dans leur fichier, sur le nœud `squelette` : `pose_marche` ou `pose_course`. Lire ces valeurs dans le fichier, ne pas les recopier : les animations vont changer. Appeler `sesPas` à ces deux instants du cycle joué, avec `PAS.goule` (`acoustique.ts`), qui vaut un bruit par appel. Tant qu'elles n'ont pas d'animation : `sesPas(metresParcourusAuSol, …)` à chaque image, comme le joueur.

Quatre sols : `pierre`, `bois`, `eau`, `sable`. Le verre cassé n'a pas de bruit à lui (porteur, 2026-12-25) : donner le sol qui est dessous. La carte ne dit pas encore la matière ; en attendant :

| Endroit | Sol |
|---|---|
| `pont`, planche, mezzanine et étages (`niveau` au-dessus de 1 m) | `bois` |
| tout le reste | `pierre` |

`eau` et `sable` viendront avec les flaques et les sacs crevés du décor.

## Ce que le moteur fait seul

Écho de la zone où naît chaque bruit : trois tables d'`acoustique.ts`, la taille (`TAILLES`), la matière (`MATIERES`), le type de bruit (`ECHOS`), étouffement derrière un mur, distance, gauche et droite, douze voix au plus, vent selon la nature, silence de 40 s avant un bruit rare. Réglages : `moteur.doserEcho(part)` (1 au départ, choix du porteur à venir) et `moteur.volumeGeneral(0 à 1)`.

Pas de musique dans le jeu : « jamais » (porteur).
