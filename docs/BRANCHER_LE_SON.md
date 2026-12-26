# Brancher le son dans le jeu

Pour qui tient `src/jeu/`. Une seule fonction, `creerSonDuJeu` (`src/son/jeu.ts`), lit l'état de la partie à chaque pas et en tire tout ce qu'on entend. Elle remplace `src/jeu/son.ts`.

```ts
const son = creerSonDuJeu()
son.demarrer()                           // dans le clic qui lance la partie, comme avant
son.pas(partie.etat, decor, vue.lacet)   // juste après chaque `partie.avancer`
son.image(enJeu)                         // à chaque image, en jeu ou pas : elle met en pause et reprend
son.volume(0.8)                          // réglage du joueur, de 0 à 1 ; peut venir avant `demarrer`
```

- `enJeu` : faux en pause, au menu et pendant la mesure ; vrai aussi quand un robot joue sans souris.
- Une nouvelle partie se reconnaît seule, à son nouvel objet `etat` : rien à appeler pour « Rejouer ». Après la mort, le son finit sa phrase deux secondes, puis se tait.
- Retirer l'appel `son.tir()` : les événements suffisent. **Garder le fichier `src/jeu/tir.wav`** : le porteur refuse qu'on remplace le tir du pistolet, le module le joue avec l'écho de la zone.
- `son.etat` : diagnostic (voix en cours, fichiers qui n'ont pas pu être chargés, état du contexte).

## Ce que la carte peut donner de plus

- **`zone` dans chaque endroit** (`decorDuPlan`, une ligne) : le nom de la zone sur le plan (`quai`, `resto`, `street_4`, `Ouest`…). `src/son/zones.ts` en tire l'écho, taille de l'espace et matière des murs. Sans elle, le son se rabat sur la nature : tout ce qui est `couvert` sonne comme une salle de pierre. Une zone nouvelle ou renommée s'ajoute à `zones.ts`.
- **La matière du sol** : la carte ne la dit pas. `pont` et tout sol au-dessus de 1 m sont en `bois`, le reste en `pierre` (`matiere`, dans `jeu.ts`). `eau` et `sable` existent et attendent les flaques et les sacs crevés.

## Ce que le module règle seul

| Dans la partie | Ce qu'on entend |
|---|---|
| événements `vague`, `prime` | un coup de gong, une nappe |
| événement `tir` | le tir de l'arme en main |
| `arme.recharge` | le rechargement, étiré à la durée que donne la partie (« Mains sûres » compris), coupé si l'arme change de main |
| événements `coup`, `frappe`, `chute`, `pose`, `reparation` | le coup reçu ; le bois frappé, cassé, posé, à son emplacement |
| un ennemi apparaît ; son `signal` ; sa `vie` baisse ; il vit | son cri ; **le bruit qui prévient**, même contre une barricade ; la balle ; son souffle toutes les 4 à 7 s |
| événements `allumage`, `explosion` | la mèche, coupée par l'explosion, à la place du bidon |
| commande au panier : `achat`, `rature` ; début et fin d'une vague | un trait de crayon ; le palan qui remonte, puis redescend, à la place du panier |
| événement `mort` | son râle, puis le corps qui tombe une demi-seconde après |
| déplacements | les pas du joueur et de chaque ennemi, selon le sol ; les pieds qui retombent après un saut |
| pavés `eau` du décor | l'eau du canal, au bord le plus proche |

- Une ligne libre ou un mur entre la source et le joueur se lisent dans les pavés `mur`, `dalle` et `travee` du décor. Une barricade n'est pas un mur : on entend à travers.
- La brute a la voix d'une goule, plus grave et plus forte ; la sprinteuse, si elle entre, plus aiguë (`TIMBRES`).
- Douze voix au plus. Quand tout est pris, le moins important cède, jamais le bruit qui prévient ; le souffle d'un ennemi à plus de 40 m et ses pas à plus de 30 m ne prennent pas de voix.
- Rien pour un achat refusé, ni pour les boutons du menu.
- Pas de musique : « jamais » (porteur).

## Changer un choix

- Candidat joué : `CHOIX_DU_JEU`, dans `jeu.ts`. Pour le pistolet A de la page d'écoute, y retirer `'tir-pistolet': 'jeu'`.
- Écho plus fort ou plus faible partout : `moteur.doserEcho`, 1 au départ.

## Le jour où les goules donnent leur animation

Leurs pas et la chute de leur corps se calent aujourd'hui sur la distance et sur une demi-seconde. Le module des goules sait mieux : l'instant où chaque pied se pose (nœud `squelette`, `pose_marche` et `pose_course` du fichier) et le premier contact du corps avec le sol. Les brancher demandera deux entrées de plus ici.
