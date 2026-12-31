# État du projet

Mis à jour le 2026-12-31. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

La **V1** est jouable sur `main` : le quartier habillé, quatre armes, dont une sulfateuse, les grenades, les cocktails molotov, goules, brutes, sprinteuses, échafaudeurs, chiens et un boss au grappin, barricades, murs, tourelles, mines et barbelés posés à tout moment, des ennemis qui se partagent les accès au joueur, un quartier qui s'ouvre zone par zone, une cloche au quai et un gong sur la place, quinze vagues, un boss seul à la seizième et une victoire, la mort vue par les yeux du joueur, les bruits et la musique des haut-parleurs, l'interface gravée. Lancement : `Lancer Canton.cmd`, dans le dossier principal (`MODE_D_EMPLOI.md`).

Le porteur a rejoué le 2026-12-28 au soir et validé une liste de douze points, écrite dans #102 à #105 avec ses choix. Tout est sur `main` : place des condamnés, avant-poste à l'auberge, fenêtres sur le vide fermées, barbelés doublés, grimpeurs dans le dos, membres perdus, gore, revenants, matériaux, atelier, accès scellés, score, sulfateuse, normal et rude bien plus durs. Il l'a essayée le 29 et rendu de nouveaux retours, écrits dans #106 à #108 : tout est sur `main` depuis le 30. Le 30 au soir, il a joué une partie entière et rendu vingt et un retours, puis neuf autres dans la nuit, écrits dans #122 : ils sont sur `main`. Rien n'est publié : la mise en ligne attend son mot.

Le **niveau 2, le village flottant**, est jouable du début à la fin (#121), avec le passage : le boss enfonce la porte blindée du quai, on sort par là, « Continuer » ouvre le village avec l'équipement porté. Le porteur l'a joué le 31 et rendu une trentaine de retours ; ils sont repris : la ville d'un côté, des ennemis qui grimpent par n'importe quel bord, l'argent et les tourelles comptés, le premier assaut au niveau de la dixième vague, le compagnon qui bouge et explique, l'accueil et sa musique, les dialogues en chinois traduits, Échap en deux temps.

| En cours | Issue | Qui | Reste à faire |
|---|---|---|---|
| Niveau 2 et passage du premier au second | #121 | le porteur | à rejouer : la dureté (en normal, un robot posté avec ses tourelles tombe entre le deuxième et le cinquième assaut ; en clément, un robot qui bouge va au bout), la musique de l'accueil et tous les bruits, qu'aucune oreille n'a jugés, le combat du crabe. Les pêcheurs au filet ne viennent plus qu'au village |
| Jouer à plusieurs, jusqu'à quatre | #124 | le porteur | à jouer avec des amis, chez lui puis par internet : la gêne du retard, la dureté à deux, trois et quatre (jamais mesurée), les coéquipiers accroupis, dessinés debout ; essai rejouable : `npm run essai:equipe` |
| Niveau 3, le temple | #123 | le porteur | jouable du début à la fin, avec le passage depuis le niveau 2 : à jouer. À juger : la dureté (robots invulnérables et riches : en normal, tout le monde est pris entre le quatrième et le huitième assaut ; en clément, une victoire sur trois), la lisibilité de la nuit, le combat du dragon, les bruits, repris de la banque existante, qu'aucune oreille n'a jugés |
| Poser sans limite, matériaux posés une seule fois, prendre soi-même dans les caisses | #109 | le porteur | à juger en jeu ; le panier garde un maximum par commande |
| Bidons mieux placés, places de matériaux | #110 | le porteur | à juger en jeu |
| Un ennemi apparaît toujours caché par un mur | #112 | le porteur | à juger en jeu |
| Le chien, septième ennemi | #111 | le porteur | le voir et l'écouter en jouant : ses bruits n'ont été écoutés par personne, la fluidité n'est pas mesurée |
| Quartier par zones et ses vingt et un retours : percées qu'on voit tomber, portes à débarrer du côté de leur barre et reconnaissables à leur affiche, barils touchés de loin, passages montrés en transparence, un seul article de munitions, trois sortes de caisses, recettes baissées, geste des deux pistolets, morts qui restent, boss seul après un séisme | #113, #122 | le porteur | à rejouer : la flèche, le rythme jusqu'à la onzième vague, la vie du boss (2 500, 5 000, 7 500), les recettes, dont la tourelle, baissée de bien plus de moitié |
| Ramasser avec E, fabriquer sans argent et pendant les vagues, écran de l'atelier, direction des coups | #106 | le porteur | à juger en jeu : les prix en matériaux, la place de l'écran en plein combat, la lisibilité des arcs |
| Apparition partout derrière le joueur, sang dessiné | #107 | le porteur | à juger en jeu ; lui dire que les revenants se relèvent où ils sont tombés, même près de lui |
| Matériaux sur les meubles, établi éclairé, avant-poste, squelettes, caisses orange | #108 | le porteur | à juger en jeu : l'avant-poste reste sombre vu de la terrasse ; la fluidité n'est pas mesurée (le modèle du quartier pèse 12,2 Mo, 10,7 avant) |
| Grimpeurs, membres perdus, gore, revenants | #102 | le porteur | quatre lots livrés, à juger en jeu : l'aspect, la fluidité, le râle du revenant |
| Matériaux, atelier, accès scellés, score, difficulté | #103 | le porteur | à juger en jeu ; les parts de victoires visées ne sont pas mesurées ; revenants et grimpeurs durcissent un peu le clément aussi |
| Sulfateuse | #104 | le porteur | son prix, sa force et son bruit, dans une partie qui dépasse la vague 8 |
| Fenêtres sur le vide, place des condamnés, avant-poste, atelier | #105 | le porteur | à juger en jeu. Réuni sur son mot avec un défaut connu (#101) |
| Murs fermés | #101 | session mère | jour des baies fermé, vu sur trois baies en photo : fermer l'issue |
| Tourelle refaite | #86 | session mère | son signe à l'écran, s'il ne ressemble plus au modèle |
| Échafaudeur | #87 | le porteur | le voir et l'écouter en jouant |
| Pêcheur au filet | #88 | le porteur | le voir et l'écouter en jouant, au village |
| Boss | #89 | le porteur | le voir et l'écouter en jouant |
| Cocktail molotov | #98 | le porteur | le voir et l'écouter en jouant |
| Grappin du boss | #99 | le porteur | le voir et l'écouter en jouant |
| Chemins des ennemis | #96 | le porteur | dire si ceux qui font le tour arrivent assez vite quand il court en rond sur la place |
| Petits trous | #91 | le porteur | les essayer en jouant ; la sprinteuse y passe à quatre pattes |
| Volume de la musique | #82 | le porteur | l'écouter en jouant : porte-t-elle assez, et entend-il encore venir les goules (elle couvre désormais leurs pas et leur râle bien au-delà du pied des haut-parleurs) |
| Musique des haut-parleurs en ligne | #82 | le porteur | la source et la licence de l'album ; d'ici là, il joue sur la machine du porteur (`radio/`, ignoré par git) et la version en ligne souffle |
| Tickets livrés à fermer | #59, #62, #63, #66, #67, #69 à #78 (la cible de #78 est remplacée par #103), #81, #83, #84, #92 à #100 | session mère | relire ce qui reste ouvert dans l'issue, fermer |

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
4. Le son, au casque, en jeu : tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie, grenade), coup sur le mur et sa chute, refaits, souffle des haut-parleurs, pose du mur, qui garde un peu de la terre refusée ailleurs ; pendant une rafale dans la halle, entend-il encore la goule avant son coup ?
5. La mise en ligne : son accord, et le réglage de GitHub Pages (`MISE_EN_LIGNE.md`).
6. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
7. Combien de corps bouchent un passage.
8. Son accord pour télécharger une police chinoise libre (Google Fonts) : sans elle, 蹲下 et 地雷 ne s'écrivent pas (ni 鐵絲網, les barbelés) dans le trait du reste.

Ce qui a été décidé sans lui : `DECISIONS.md`, dernière partie.

## Défauts connus

En jeu :

- Un joueur immobile au pied ou en haut d'un escalier voit une partie des ennemis faire la queue sur la volée.
- Au sprint, tourner en rond permet de tenir longtemps aux premières vagues : signal d'arrêt « promenade infinie », pas rejugé depuis la sprinteuse.
- Joueur vers (55 ; 86) : des ennemis à son contact ne le frappent pas, et repartent derrière lui.
- Des barbelés posés contre un petit trou : la sprinteuse le traverse entier à l'allure freinée, ou s'y glisse sans être freinée.
- Un revenant qui se relève se touche là où la partie le met, parfois à 1 m de là où on le voit ; il y vient à pas posés, en 2,2 s.
- Un joueur entouré ne sort qu'en tuant ou en sautant.
- Une explosion s'arrête aux barreaux des rambardes, une balle passe.
- Une explosion ne regarde que le milieu du corps : derrière un tas de 1,2 m, le joueur est épargné. À lui faire juger.
- G sans grenade ne dit rien.
- En fenêtre basse, le papier de commande recouvre le bandeau de vague.
- Sous une rafale continue face à une petite horde, des bruits de balle qui touche et des souffles de goule manquent (douze voix au plus).
- Le son est resté muet 2,5 s après « Jouer » une reprise sur trois, sur une machine chargée ; cause non trouvée, non reproduit depuis.
- Les images en retard tiennent le seuil machine au calme, plus quand elle travaille à côté (`recherche/mesures-objets.md`). Jamais mesuré avec des explosions de grenades, ni sur l'écran du porteur.
- Poser une pièce en pleine vague fige l'image 0,25 à 0,55 s avec trente ennemis ; une goule serrée contre la pièce peut ressortir de l'autre côté.
- Enfermé entre quatre murs, ou au milieu d'un passage de 6 m et de moins d'1,2 m de large, le joueur peut faire durer la vague une demi-heure s'il ne reste qu'une goule.
- Accroupi à l'étage, tout le quartier se dessine (`src/objets/vues.ts`) : rien ne manque à l'écran, l'image peut ralentir.
- Une tourelle déplacée à chaque coup annoncé contre elle ne prend rien.
- Pressée, la sprinteuse gagne un peu sur le joueur qui monte un escalier en courant.
- Au bord d'un toit, les restes d'une barricade dépassent au-dessus du vide.
- Quelques corps poussés d'un étage restent accrochés au flanc d'un mur ; une brute soufflée pendant qu'elle arme son coup peut traverser le sol (très rare).
- Par les lucarnes à barreaux du rez-de-chaussée, moins d'une apparition d'ennemi sur mille se voit.
- Des dizaines de pièces entassées au même endroit pourraient être confondues par le plan de marche ; 200 sur 12 m passent.

Au village flottant :

- Du salon à l'étage du restaurant, l'écume du crabe n'atteint pas le joueur ; des ennemis sortent alors de l'eau sans fin, mais en clément on peut y tenir très longtemps, et chacun rapporte des points.
- Quand le crabe brise une travée, l'image peut s'arrêter un instant (80 ms de calcul).
- `npm run carte` et la page du décor ne montrent que le quartier ; les chemins du village sont tenus par `src/partie/village.test.ts`.

Dans le code et les essais :

- La dureté du quartier n'est mesurée dans aucune difficulté depuis les réglages du 2026-12-28. Mesures d'avant : la note « equilibrage-v1 » de `docs/recherche/`, au commit `a3efd99`.
- Un grand meuble ôté (paravent, table renversée) peut laisser manquer, vu de plus de 15 m, un objet qu'il cachait, jusqu'à la liste entière suivante.
- Un robot à court de balles ne frappe pas au corps à corps : à corriger avant toute série.
- `src/partie/atteinte.test.ts` mesure un temps de calcul : il échoue parfois quand la machine est chargée.
- Aucun essai ne tient la vie rendue à un revenant ; la règle est juste à la lecture.
- `outils/simulation.test.ts` a échoué une fois dans la copie d'un relecteur, jamais reproduit ; cause inconnue.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `npm run essai`.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- La publication n'a jamais tourné sur GitHub. Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
