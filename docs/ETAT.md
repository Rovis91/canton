# État du projet

Mis à jour le 2026-12-28. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

La **V1** est jouable sur `main` : le quartier habillé, trois armes, les grenades, les cocktails molotov, goules, brutes, sprinteuses, échafaudeurs, pêcheurs au filet et un boss au grappin, barricades, murs, tourelles, mines et barbelés posés à tout moment, des ennemis qui se partagent les accès au joueur, le gong sur la place, quinze vagues et une victoire, la mort vue par les yeux du joueur, les bruits et la musique des haut-parleurs, l'interface gravée. Lancement : `Lancer Canton.cmd`, dans le dossier principal (`MODE_D_EMPLOI.md`).

Le porteur a rejoué le 2026-12-28 et rendu quatorze retours (issues #92 à #101, #82, #88, #90) : tous sont sur `main` (`9fab04f`, essai des écrans passé). Il a rejoué le soir même sur `359bc34`, donc sans les murs fermés ni les étals corrigés, arrivés depuis : son avis sur cette version est attendu. Personne d'autre n'y a joué ni n'a écouté les nouveaux bruits ; personne n'a joué une vague 15 entière. Rien n'est publié : la mise en ligne attend son mot.

| En cours | Issue | Qui | Reste à faire |
|---|---|---|---|
| Murs fermés | #101 | `canton-objets-3d` | sur `main`, sauf deux bandes de 12 cm encore ouvertes dans le marché (haut de l'escalier, bout de la planche) : leurs scripts sont sur `main`, elles se fermeront au calcul final. Lumière, sondes et liste visible : un seul calcul, à la fin, après les prochains retours du porteur (son choix du 28) ; la marche à suivre et son piège sont dans l'issue |
| Scénographie de la place et de l'avant-poste | #85, #90 | le porteur, puis `canton-objets-3d` | il choisit l'histoire de la place, puis dit oui ou non à l'avant-poste ; rien n'est construit |
| Tourelle refaite | #86 | session mère | son signe à l'écran, s'il ne ressemble plus au modèle |
| Échafaudeur | #87 | le porteur | le voir et l'écouter en jouant |
| Pêcheur au filet | #88 | le porteur | le voir et l'écouter en jouant |
| Boss | #89 | le porteur | le voir et l'écouter en jouant |
| Cocktail molotov | #98 | le porteur | le voir et l'écouter en jouant |
| Grappin du boss | #99 | le porteur | le voir et l'écouter en jouant |
| Chemins des ennemis | #96 | le porteur | dire si ceux qui font le tour arrivent assez vite quand il court en rond sur la place |
| Petits trous | #91 | `canton-e4-carte` pour les règles ; `canton-objets-3d` pour leur décor | règles, décor et lumière faits ; la sprinteuse y passe à quatre pattes |
| Difficulté des vagues refaites | #78 | — | la partie du porteur juge ; aucune série de robots sans sa demande |
| Volume de la musique | #82 | le porteur | l'écouter en jouant : porte-t-elle assez, et entend-il encore venir les goules (elle couvre désormais leurs pas et leur râle bien au-delà du pied des haut-parleurs) |
| Musique des haut-parleurs en ligne | #82 | le porteur | la source et la licence de l'album ; d'ici là, il joue sur la machine du porteur (`radio/`, ignoré par git) et la version en ligne souffle |
| Tickets livrés à fermer | #59, #62, #63, #66, #67, #69 à #77, #81, #83, #84, #92 à #100 | session mère | relire ce qui reste ouvert dans l'issue, fermer |

## Qui écrit où

`main` est la seule branche d'assemblage : la session mère y réunit chaque lot dès qu'il a passé son contrôle, et une réunion la laisse toujours jouable (`WORKFLOW.md`, « Réunir sur `main` »). Chacun reste dans ses dossiers ; un module se branche par `src/jeu/modules.ts`, et un module absent ou en erreur laisse le jeu tourner sans lui.

| Session | Dossiers |
|---|---|
| `canton-e4-carte` | `src/partie/`, `src/jeu/`, `index.html`, `outils/` du jeu, `package.json`, et tout ce qui n'est pas cité dessous |
| `canton-objets-3d` | `src/objets/`, `src/style/`, `outils/blender/decor/`, `outils/blender/style/` |
| `canton-univers` | `docs/HISTOIRE.md`, `docs/EPOQUE.md` |
| `canton-effets` | `src/goules/`, `src/son/`, les effets (sang, feu, explosions) |

`src/interface/` : tenu par `canton-e4-carte` le temps d'un lot d'écran. La machine ne porte qu'un calcul lourd à la fois : `npm run libre` avant chacun, et la session mère donne le tour.

## En attente du porteur

À lui poser une par une.

1. D'où vient l'album que jouent les haut-parleurs, pour en lire la licence, et s'il entre en ligne malgré le doute ; sans réponse, du souffle. La branche `claude/son-design-sonore-291c5c`, sur le dépôt public depuis le 26, en contient neuf morceaux : la retirer ou non.
2. L'ancien échantillon de style de l'étape 3 (`echantillon.html`, `src/echantillon/`, `Lancer Echantillon.cmd`, issue #24) peut-il disparaître ? Seul `src/echantillon/poids.ts` sert encore.
3. La goule de base et la brute lui conviennent-elles ?
4. Le son, au casque, en jeu : tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie, grenade), coup sur le mur et sa chute, refaits, souffle des haut-parleurs, pose du mur, qui garde un peu de la terre refusée ailleurs ; pendant une rafale dans la halle, entend-il encore la goule avant son coup ?
5. La mise en ligne : son accord, et le réglage de GitHub Pages (`MISE_EN_LIGNE.md`).
6. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
7. Combien de corps bouchent un passage ; une entrée dans la pénombre compte-t-elle comme vue.
8. Son accord pour télécharger une police chinoise libre (Google Fonts) : sans elle, 蹲下 et 地雷 ne s'écrivent pas (ni 鐵絲網, les barbelés) dans le trait du reste.
9. La place : « les condamnés » ou « le premier sonneur » (proposition en commentaire de #85) ; ensuite l'avant-poste de l'auberge (proposition en commentaire de #90).

Ce qui a été décidé sans lui : `DECISIONS.md`, dernière partie.

## Défauts connus

En jeu :

- Un joueur immobile au pied ou en haut d'un escalier voit une partie des ennemis faire la queue sur la volée.
- Au sprint, tourner en rond permet de tenir longtemps aux premières vagues : signal d'arrêt « promenade infinie », pas rejugé depuis la sprinteuse.
- Joueur à l'étage du marché, vers (78 ; 80) : des échafaudeurs grimpent au pont et en ressautent sans fin.
- Joueur vers (55 ; 86) : des ennemis à son contact ne le frappent pas, et repartent d'une entrée.
- Des barbelés posés contre un petit trou : la sprinteuse le traverse entier à l'allure freinée, ou s'y glisse sans être freinée.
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

Dans le code et les essais :

- La dureté des vagues refaites n'est mesurée dans aucune difficulté. Mesures d'avant : la note « equilibrage-v1 » de `docs/recherche/`, au commit `a3efd99`.
- Un robot à court de balles ne frappe pas au corps à corps : à corriger avant toute série.
- `outils/goules-jeu.test.ts`, « la sprinteuse court entre… » : tombe par hasard environ une fois sur 60 ; relancer la réunion.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `npm run essai`.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- La publication n'a jamais tourné sur GitHub. Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
