# État du projet

Mis à jour le 2027-01-02. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

Trois niveaux se jouent à la suite sur `main` : le quartier (#113, #122), le village flottant (#121), le temple (#123). Lancement : `Lancer Canton.cmd`, dans le dossier principal (`MODE_D_EMPLOI.md`). Les retours du porteur sur le quartier et le village sont repris ; ils sont écrits, avec ses choix, dans #102 à #112, #121 et #122. Le temple a été rejoué par le porteur le 2 janvier : trop facile, fini en dix minutes ; ses treize retours sont faits sur la branche `retours-temple`, pas réunie ni en ligne (#123). En ligne depuis le 31, à sa demande et sans l'album : <https://rovis91.github.io/canton/> ; publier de nouveau attend chaque fois son mot (`MISE_EN_LIGNE.md`). `?vitesse=8` et `window.canton` y permettent de tricher : à fermer avant une ouverture plus large.

**À juger par le porteur, en jouant.** Aucun bruit récent n'a été écouté par personne.

| Sujet | Issues | Ce qu'on attend de lui |
|---|---|---|
| Village flottant | #121 | la dureté (un robot qui bouge va au bout en clément ; en normal il tombe entre le sixième et le douzième assaut) ; le quai, plus peuplé ; le coucher de soleil ; le menu de la touche B et la barre de chargement |
| Temple, ses treize retours du 2 janvier | #123 | à rejouer. Fait : quinze assauts, forts dès le premier ; fusil de précision ; faubourg sans trou ni mur invisible, irradié, plein de butin ; tableau des civils et des murs ; boutique ouverte pendant l'assaut ; 62 habitants, cabanes derrière la salle, caisses cachées ; palanquin sans explication ; pêcheurs aux niveaux 1 et 2 seulement ; moine à cloche ; dragon et palanquin qui tombent en morceaux ; murs à réparer ; paroles du vieillard plus courtes (« trop claires » compris ainsi). L'essai et l'équilibrage sont à lui (2 janvier) : ne pas les refaire sans sa demande. Repère, avant de renforcer les deux premiers murs : en A, des robots finissent en 40 à 50 min ; en B, perdu au quatorzième assaut (42 min). Depuis, aucune partie menée au bout ; le premier mur tombe encore au premier assaut en B et en C. Une goule restée à frapper la porte de la cour, hors de vue du joueur, fait durer l'assaut jusqu'à dix minutes. Pas relancés sur la version finale : essais longs, `npm run essai`. Au premier mur, à ciel ouvert, les goules passent par-dessus la porte dès qu'assez de morts s'y entassent, même le mur entier : le veut-il ? La lumière y est d'essai : la définitive se calcule une fois le décor approuvé. La musique du quartier ne s'y entend plus : ce silence lui va-t-il ? La goule aquatique, le moine, les porteurs de palanquin ou du dragon et le dragon ont la voix de la goule ordinaire : en veut-il d'autres ? |
| À plusieurs, jusqu'à quatre | #124 | jouer avec des amis, chez lui puis par internet : la gêne du retard ; la dureté à trois et quatre, jamais mesurée ; à deux, le village lui a paru très dur (31 décembre), avec 50 % d’ennemis en plus ; un coéquipier accroupi se voit debout. Essai rejouable : `npm run essai:equipe` |
| Corps, explosions, débris | #125 | les morts qui s'empilent, la goule fauchée en pleine course, le marché et les portes qui éclatent, les secousses ; les goules qui choisissent leur chemin au coût, tapent dans la barricade quand la foule les bloque, et montent sur la dune de leurs morts : trop vite, trop tard ? La force des vagues n'a pas été remesurée depuis |
| Ses huit retours du 2 janvier | #113, #125 | les repères des trois derniers au quartier, les ponts fermés avant l'heure, le mur de la rue du sud qui disparaît, les objets qui ne volent plus, la précision des armes, les balles qui restent en fin de partie, les morts qui ne vibrent plus, les tas qu'on gravit : assez hauts, gênants ? En ligne depuis le 2 janvier |
| Quartier par zones | #113, #122 | la flèche, le rythme jusqu'à la onzième vague, la vie du boss, les recettes |
| Ennemis | #87, #88, #89, #96, #99, #102, #107, #111, #112 | les voir et les écouter : échafaudeur, pêcheur, boss et son grappin, chien, revenants, membres perdus, sang. Arrivent-ils assez vite quand il court en rond sur la place ? Lui dire que les revenants se relèvent où ils sont tombés |
| Fabriquer, poser | #103, #106, #109 | les prix en matériaux, l'écran de l'atelier en plein combat, la lisibilité des arcs de danger ; le panier garde un maximum par commande |
| Armes | #98, #104 | le cocktail ; le prix, la force et le bruit de la sulfateuse, au-delà de la vague 8 |
| Décor | #91, #105, #108, #110 | l'avant-poste, encore sombre vu de la terrasse ; les petits trous, les bidons |
| Musique | #82 | porte-t-elle assez, et entend-il encore venir les goules ? En ligne, elle attend la source et la licence de l'album |

**À la session mère** : fermer #101 (murs, vus en photo) ; voir si le signe de la tourelle à l'écran ressemble encore au modèle (#86) ; relire et fermer les tickets livrés (#59, #62, #63, #66, #67, #69 à #78, #81, #83, #84, #92 à #100 ; la cible de #78 est remplacée par #103). Fluidité au 1er janvier 2027 : le quartier tient le seuil ; le temple en est au bord (5 à 7 % d'images en retard), machine chargée. À refaire au calme.

## Qui écrit où

`main` est la seule branche d'assemblage : la session mère y réunit chaque lot dès qu'il a passé son contrôle, et une réunion la laisse toujours jouable (`WORKFLOW.md`, « Réunir sur `main` »). Chacun reste dans ses dossiers ; un module se branche par `src/jeu/modules.ts`, et un module absent ou en erreur laisse le jeu tourner sans lui.

| Session | Dossiers |
|---|---|
| `canton-partie` | `src/partie/`, `src/jeu/`, `src/interface/`, `index.html`, et tout ce qui n'est pas cité dessous |
| `canton-ennemis` | `src/goules/`, les ennemis de `src/partie/`, les effets (sang, feu, explosions) |
| `canton-decor` | `src/objets/`, `src/style/`, `outils/blender/`, les murs et objets de `src/partie/xiguan.ts`, `docs/HISTOIRE.md`, `docs/EPOQUE.md` |

La machine ne porte qu'un calcul lourd à la fois : chacun passe par `npm run tour`, qui donne le tour (`WORKFLOW.md`, « Outils de la machine »).

## En attente du porteur

À lui poser une par une.

1. D'où vient l'album que jouent les haut-parleurs, pour en lire la licence, et s'il entre en ligne malgré le doute ; sans réponse, du souffle. La branche `claude/son-design-sonore-291c5c`, sur le dépôt public depuis le 26, en contient neuf morceaux : la retirer ou non.
2. L'ancien échantillon de style de l'étape 3 (`echantillon.html`, `src/echantillon/`, `Lancer Echantillon.cmd`, issue #24) peut-il disparaître ? Seul `src/echantillon/poids.ts` sert encore.
3. La goule de base et la brute lui conviennent-elles ?
4. Le son, au casque, en jeu : tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie, grenade), souffle des haut-parleurs ; pendant une rafale dans la halle, entend-il encore la goule avant son coup ?
5. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
6. Son accord pour télécharger une police chinoise libre (Google Fonts) : sans elle, 蹲下 et 地雷 ne s'écrivent pas (ni 鐵絲網, les barbelés) dans le trait du reste.

Ce qui a été décidé sans lui : `DECISIONS.md`, dernière partie.

## Défauts connus

En jeu :

- Un joueur immobile au pied ou en haut d'un escalier voit une partie des ennemis faire la queue sur la volée.
- Au sprint, tourner en rond permet de tenir longtemps aux premières vagues : signal d'arrêt « promenade infinie », pas rejugé depuis la sprinteuse.
- Joueur vers (55 ; 86) : des ennemis à son contact ne le frappent pas, et repartent derrière lui.
- Des barbelés posés contre un petit trou : la sprinteuse le traverse entier à l'allure freinée, ou s'y glisse sans être freinée.
- Un revenant qui se relève se touche là où la partie le met, parfois à 1 m de là où on le voit ; il y vient à pas posés, en 2,2 s.
- Un joueur entouré ne sort qu'en tuant ou en sautant.
- Un mort seul se fige deux secondes après sa chute, un mort dans un tas jusqu'à huit ; un revenant sur 300 saute de 26 cm en se relevant.
- Une explosion s'arrête aux barreaux des rambardes, une balle passe.
- Une explosion ne regarde que le milieu du corps : derrière un tas de 1,2 m, le joueur est épargné. À lui faire juger.
- G sans grenade ne dit rien.
- À plusieurs, un joueur que rien ne relie directement à l’hôte (Wi-Fi, box, VPN) passe par le relais du VPS du porteur (`DECISIONS.md`) : VPS éteint, il ne peut plus rejoindre. En ligne depuis le 2027-01-01 ; le porteur confirme que ses amis et lui se rejoignent. Essai : `RELAIS=1 npm run essai:equipe`, réussi à deux ; à trois il s’est bloqué quand un joueur part et revient, machine chargée, à refaire au calme. Avec un VPN allumé : pas confirmé.
- Une phrase dite pendant qu'une liste d'achat est ouverte (panier, bateau, marchande) ne se voit pas, et depuis le retrait des voix ne s'entend plus (`src/interface/interface.ts`) ; laissé ainsi à sa demande.
- En fenêtre basse, le papier de commande recouvre le bandeau de vague.
- Sous une rafale continue face à une petite horde, des bruits de balle qui touche et des souffles de goule manquent (douze voix au plus).
- Le son est resté muet 2,5 s après « Jouer » une reprise sur trois, sur une machine chargée ; cause non trouvée, non reproduit depuis.
- Les images en retard tiennent le seuil machine au calme, plus quand elle travaille à côté (`recherche/mesures-objets.md`). Jamais mesuré avec des explosions de grenades, ni sur l'écran du porteur.
- Poser une pièce en pleine vague fige l'image 0,25 à 0,55 s avec trente ennemis ; une goule serrée contre la pièce peut ressortir de l'autre côté.
- Au milieu d'un passage de 6 m et de moins d'1,2 m de large, le joueur peut faire durer la vague une demi-heure s'il ne reste qu'une goule.
- Accroupi à l'étage, tout le quartier se dessine (`src/objets/vues.ts`) : rien ne manque à l'écran, l'image peut ralentir.
- Une tourelle déplacée à chaque coup annoncé contre elle ne prend rien.
- Pressée, la sprinteuse gagne un peu sur le joueur qui monte un escalier en courant.
- Au bord d'un toit, les restes d'une barricade dépassent au-dessus du vide.
- Sous un plafond trop bas pour s'y tenir, le joueur traverse encore un tas de morts ; devant une porte de moins de 2,6 m, un gros tas l'oblige à s'accroupir pour passer ; au-delà de 500 morts, les plus anciens s'effacent mais leur tas reste ; un tas creusé par deux grenades sous une goule qui passe la fait glisser d'un mètre.
- Quelques corps poussés d'un étage restent accrochés au flanc d'un mur ; une brute soufflée pendant qu'elle arme son coup peut traverser le sol (très rare).
- Par les lucarnes à barreaux du rez-de-chaussée, moins d'une apparition d'ennemi sur mille se voit.
- Des dizaines de pièces entassées au même endroit pourraient être confondues par le plan de marche ; 200 sur 12 m passent.

Au village flottant :

- Du salon à l'étage du restaurant, ce que lance le crabe n'atteint pas le joueur ; des ennemis sortent alors de l'eau sans fin, mais en clément on peut y tenir très longtemps, et chacun rapporte des points.
- Quand le crabe brise une travée, l'image peut s'arrêter un instant (80 ms de calcul).
- `npm run carte` et la page du décor ne montrent que le quartier ; les chemins du village sont tenus par `src/partie/village.test.ts`.

Dans le code et les essais :

- Les règles propres à chaque niveau sont encore appelées une par une dans `src/partie/partie.ts` : à ranger, les règles simplifiées du temple (#123) y sont.
- Poser des pétards hors du temple arrête la partie (`sanctuaire!.accrocher`, `src/partie/partie.ts`) ; on n'en a pas ailleurs en jouant normalement.
- La dureté du quartier n'est mesurée dans aucune difficulté depuis les réglages du 2026-12-28. Avec les dunes et les coûts (#125), le robot campeur meurt à la deuxième vague dans 2 parties sur 14 en B, contre aucune sans : trop peu pour conclure. Mesures d'avant : la note « equilibrage-v1 » de `docs/recherche/`, au commit `a3efd99`.
- Un grand meuble ôté (paravent, table renversée) peut laisser manquer, vu de plus de 15 m, un objet qu'il cachait, jusqu'à la liste entière suivante.
- Un robot à court de balles ne frappe pas au corps à corps : à corriger avant toute série.
- `src/partie/atteinte.test.ts` mesure un temps de calcul : il échoue parfois quand la machine est chargée.
- Aucun essai ne tient la vie rendue à un revenant ; la règle est juste à la lecture.
- `outils/simulation.test.ts` a échoué une fois dans la copie d'un relecteur, jamais reproduit ; cause inconnue.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `npm run essai`.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
