# État du projet

Mis à jour le 2026-12-27. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

La **V1** est jouable sur `main` : le quartier habillé, trois armes, les grenades, goules, brutes, sprinteuses et échafaudeurs, barricades, murs et tourelles posés à tout moment, le gong sur la place, quinze vagues et une victoire, la mort vue par les yeux du joueur, les bruits et la musique des haut-parleurs, l'interface gravée. Lancement : `Lancer Canton.cmd`, dans le dossier principal (`MODE_D_EMPLOI.md`).

Le porteur a joué sur `main` le matin du 2026-12-27. Ses retours y sont, sauf ceux du tableau ; il n'a pas encore rejoué ni écouté depuis (pistolet et panier, fusil et grenades, vagues refaites, douze arrivées, pose en pleine vague, gong, tourelle), ni joué les lots du soir : recul, barricades et murs durcis, mines, sauts enchaînés et accroupi, sauts d'étage, sang, explosions, démembrements, marché couvert. Rien n'est publié : la mise en ligne attend son mot.

| En cours | Issue | Qui | Reste à faire |
|---|---|---|---|
| L'eau et le sol changent d'un coup quand on se déplace | — | `canton-objets-3d` | le reflet est refait tous les 14 m (`PAS_REFLET`, `src/objets/quartier.ts`) : fondre l'ancien dans le nouveau |
| Tourelle refaite | #86 | session mère | son signe à l'écran, s'il ne ressemble plus au modèle |
| Échafaudeur | #87 | session mère | sa règle est dans le jeu ; confier son corps et son bruit : c'est encore un bloc, avec la voix d'une goule |
| Ajouts choisis par le porteur : pêcheur au filet, boss, caisses scellées, petits trous | #88 à #91 | session mère | les confier ; le boss en dernier, les petits trous (#91) attendent le prochain calcul de lumière |
| Mines : leur modèle | #56 | `canton-objets-3d` | un disque rouge en tient lieu |
| Difficulté des vagues refaites | #78 | — | la partie du porteur juge ; aucune série de robots sans sa demande |
| Musique des haut-parleurs en ligne | #82 | le porteur | la source et la licence de l'album ; d'ici là, il joue sur la machine du porteur (`radio/`, ignoré par git) et la version en ligne souffle |
| Gravure à alléger | — | `canton-objets-3d` | 3,9 % d'images en retard avec, 1,7 % sans ; la couper en image allégée, aucun trait au loin |
| Budget de poids (cahier § 6) | #82 | `canton-objets-3d` | `total` de `src/style/style.json` dit encore 15 Mo |
| Tickets livrés à fermer | #59, #62, #63, #66, #67, #69 à #77, #81, #83, #84 | session mère | relire ce qui reste ouvert dans l'issue, fermer |

## Qui écrit où

`main` est la seule branche d'assemblage : la session mère y réunit chaque lot dès qu'il a passé son contrôle, et une réunion la laisse toujours jouable (`WORKFLOW.md`, « Réunir sur `main` »). Chacun reste dans ses dossiers ; un module se branche par `src/jeu/modules.ts`, et un module absent ou en erreur laisse le jeu tourner sans lui.

| Session | Dossiers |
|---|---|
| `canton-e4-carte` | `src/partie/`, `src/jeu/`, `index.html`, `outils/` du jeu, `package.json`, et tout ce qui n'est pas cité dessous |
| `canton-objets-3d` | `src/objets/`, `src/style/`, `outils/blender/decor/`, `outils/blender/style/` |
| `canton-univers` | `docs/HISTOIRE.md`, `docs/EPOQUE.md` |

Son, interface, goules et leur style, grenades : sessions archivées. Un retour sur ces dossiers ouvre une session neuve, qui les tient seule le temps du lot.

## En attente du porteur

À lui poser une par une.

1. D'où vient l'album que jouent les haut-parleurs, pour en lire la licence, et s'il entre en ligne malgré le doute ; sans réponse, du souffle.
2. L'ancien échantillon de style de l'étape 3 (`echantillon.html`, `src/echantillon/`, `Lancer Echantillon.cmd`, issue #24) peut-il disparaître ? Seul `src/echantillon/poids.ts` sert encore.
3. La goule de base et la brute lui conviennent-elles ?
4. Le son, au casque, en jeu : tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie, grenade), coup sur le mur et sa chute, refaits, souffle des haut-parleurs, pose du mur, qui garde un peu de la terre refusée ailleurs ; pendant une rafale dans la halle, entend-il encore la goule avant son coup ?
5. La mise en ligne : son accord, et le réglage de GitHub Pages (`MISE_EN_LIGNE.md`).
6. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
7. Combien de corps bouchent un passage ; une entrée dans la pénombre compte-t-elle comme vue.
8. Son accord pour télécharger une police chinoise libre (Google Fonts) : sans elle, 蹲下 et 地雷 ne s'écrivent pas dans le trait du reste.

Ce qui a été décidé sans lui : `DECISIONS.md`, dernière partie.

## Défauts connus

En jeu :

- Un joueur immobile au pied ou en haut d'un escalier voit une partie des ennemis faire la queue sur la volée.
- Au sprint, tourner en rond permet de tenir longtemps aux premières vagues : signal d'arrêt « promenade infinie », pas rejugé depuis la sprinteuse.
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
- Les affiches se devinent à peine dans les salles sombres : à reprendre au prochain calcul de lumière.
- Au bord d'un toit, les restes d'une barricade dépassent au-dessus du vide.
- Quelques corps poussés d'un étage restent accrochés au flanc d'un mur ; une brute soufflée pendant qu'elle arme son coup peut traverser le sol (très rare).

Dans le code et les essais :

- La dureté des vagues refaites n'est mesurée dans aucune difficulté. Mesures d'avant : la note « equilibrage-v1 » de `docs/recherche/`, au commit `a3efd99`.
- Un robot à court de balles ne frappe pas au corps à corps : à corriger avant toute série.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `npm run essai`.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- La publication n'a jamais tourné sur GitHub. Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
