# Brancher le son dans le jeu

Une seule fonction, `brancher` (`src/son/brancher.ts`), au format du contrat `src/jeu/modules.ts`. Elle lit la partie et en tire tout ce qu'on entend.

1. Dans `src/jeu/modules.ts` : `const MODULES = { son: () => import('../son/brancher.ts') }`.
2. Dans `src/jeu/main.ts`, retirer `creerSon` et ses appels (`demarrer`, `volume`, `tir`), sinon chaque tir s'entend deux fois. `src/jeu/son.ts` peut partir. Le tir du pistolet est `tir-pistolet-a`.

- Pause, « Rejouer », mesure et volume passent par le contrat. À la mort, il se tait quand l'écran de fin s'affiche (`CHUTE.ecran`, `src/jeu/mort.ts`), ou tout de suite si Échap coupe la chute ; gagné, il attend la fin du gong.
- En panne, il se tait et laisse passer l'erreur : le jeu le débranche et continue.
- `etat` : diagnostic (voix en cours, fichiers qui n'ont pas pu être chargés, état du contexte).

## Ce que la carte peut donner de plus

- **`zone` dans chaque endroit** (faite) : le nom de la zone sur le plan (`quai`, `resto`, `street_4`, `Ouest`…). `src/son/zones.ts` en tire l'écho, taille de l'espace et matière des murs. Une zone nouvelle ou renommée s'ajoute à `zones.ts` : un test échoue si elle y manque. Un type d'écho qui n'est dans aucune zone n'est fabriqué qu'au premier bruit.
- **La matière du sol** : la carte ne la dit pas. `pont` et tout sol au-dessus de 1 m sont en `bois`, le reste en `pierre` (`matiere`, dans `jeu.ts`). `eau` et `sable` existent et attendent les flaques et les sacs crevés.

## Ce que le module règle seul

| Dans la partie | Ce qu'on entend |
|---|---|
| événements `vague`, `prime` | un coup de gong, une nappe |
| événements `pose`, `frappe`, `chute` d'un mur ; `demontage` | `mur-pose`, `mur-coup`, `mur-casse` ; `demontage`, à la place que la pièce vient de quitter |
| événements `pose` (déplacement compris), `frappe`, `chute` d'une tourelle ; `tirTourelle` | `tourelle-reprise`, `tourelle-coup`, `tourelle-chute` ; `tir-assaut`, à sa place |
| `proche` d'une tourelle debout | `tourelle-claquoir`, un coup toutes les 2,5 s environ sans ennemi à moins de 20 m, toutes les 0,2 s à 2 m (`CLAQUOIR`, `jeu.ts`) |
| événement `victoire` | le vent seul, puis trois coups de gong à l'écran de fin, trois secondes après ; ni nappe ni panier pour la `prime` du même pas |
| `finie` sans `victoire` | le coup mortel et un cri coupé net, à la place de `joueur-touche` ; le corps et l'arme quand la vue touche le sol (`CHUTE.auSol`) ; tout le reste s'étouffe (`etouffer`, `moteur.ts`), la goule la plus proche comprise |
| événement `tir` | le tir de l'arme en main |
| `arme.recharge` | le rechargement, étiré à la durée que donne la partie (« Mains sûres » compris), coupé si l'arme change de main |
| événements `coup`, `frappe`, `chute`, `pose`, `reparation` | le coup reçu ; le bois d'une barricade ou d'un cassable frappé, cassé, posé, à son emplacement |
| un ennemi apparaît ; son `signal` ; sa `vie` baisse ; il vit | son cri ; **le bruit qui prévient**, même contre une barricade ; la balle ; son souffle toutes les 4 à 7 s |
| événements `allumage`, `explosion` | la mèche, coupée par l'explosion, à la place du bidon |
| événements `cordon`, `lancer`, `rebond`, `plouf`, `explosion` d'une grenade ; `etat.grenades` | le cordon et la mèche dans la main, le geste, chaque choc selon sa force, l'éclaboussure ou l'explosion ; la mèche suit la grenade et se tait quand elle ne vole plus |
| commande au panier : `achat`, `rature`, `commande` ; début et fin d'une vague | un trait de crayon ; payée, un trait plus lent et les articles mis dans le panier ; le palan qui remonte, puis redescend, à la place du panier |
| événements `refus`, `livraison` | deux coups secs sur du bois ; on fouille le panier, une fois descendu |
| événement `gong` | le gong du début de vague, à sa place ; l'événement `vague` du même pas n'en ajoute pas un second |
| événement `corpsACorps` | le geste, puis le choc sur la goule, à sa place, ou du bois sur un objet |
| `mains` faux, la partie à son pas 0 et le joueur suspendu | la poulie de l'ouverture, puis ses pieds sur la pierre |
| événement `mort` | son râle, puis le corps qui tombe une demi-seconde après |
| déplacements | les pas du joueur et de chaque ennemi, selon le sol ; les pieds qui retombent après un saut |
| pavés `eau` du décor | l'eau du canal, au bord le plus proche |

- Une ligne libre ou un mur entre la source et le joueur se lisent dans les pavés `mur`, `dalle` et `travee` du décor. Une barricade n'est pas un mur : on entend à travers.
- La brute a la voix d'une goule, plus grave et plus forte (`TIMBRES`). La sprinteuse (type `sprinteuse`) a son halètement, toutes les 3 s environ, ses deux cris et ses pas ; il y a deux voix, chacune garde la sienne ; touchée ou morte, c'est une goule plus aiguë. Un pas tous les 2,2 m (`PAS`, `acoustique.ts`), à caler sur son animation.
- Les haut-parleurs (#82) : `src/jeu/radio.ts` donne une seule lecture, `nasillard.ts` son timbre, et `moteur.pavillon` la fait sortir aux points de `HAUT_PARLEURS`, à l'heure du son (340 m/s). Niveau et portée : `fond-radio`, dans `banque.ts`. Étouffés avec le reste à la mort, muets à la pause et dans le silence de la victoire. Même sous un pavillon, ils passent 1 dB sous les pas d'une goule à dix mètres derrière un mur ; en échange, leur volume ne varie pas dans les quatorze premiers mètres. À écouter, d'abord au quai, où l'eau est plus forte qu'eux. Leur musique : `python -I outils/radio.py "<album>" radio` découpe un album en morceaux dans `radio/`, à la racine du dossier que le lanceur sert ; git ignore ce dossier, le jeu le lit à la construction. Sans lui, du souffle.
- Douze voix au plus. Quand tout est pris, le moins important cède, jamais le bruit qui prévient ; le souffle d'un ennemi à plus de 40 m et ses pas à plus de 30 m, le claquoir d'une tourelle à plus de 20 m et ses tirs à plus de 60 m derrière un mur ne prennent pas de voix.
- Les menus ont leur propre sortie (`menu.ts`), celle de la partie étant suspendue : `bruit(geste)` et `ecran(nom)`, que l'interface appelle. Rien avant le premier clic ou la première touche ; rien à la fin d'une partie, qui a son silence ou son gong.
- Pas de musique : « jamais » (porteur), sauf celle des haut-parleurs du quartier (#82).

## Changer un choix

- Candidat joué : `CHOIX_DU_JEU`, dans `jeu.ts`.
- Écho plus fort ou plus faible partout : `moteur.doserEcho`, 1 au départ.

## Le jour où les goules donnent leur animation

Leurs pas et la chute de leur corps se calent aujourd'hui sur la distance et sur une demi-seconde. Le module des goules sait mieux : l'instant où chaque pied se pose (nœud `squelette`, `pose_marche` et `pose_course` du fichier) et le premier contact du corps avec le sol. Les brancher demandera deux entrées de plus ici.
