# État du projet

Mis à jour le 2026-12-26. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

La **V1** est jouable dans la branche `v1` : le quartier habillé, trois armes, les grenades, les goules et la brute animées, le son, la commande au panier, l'interface gravée. Lancement : `Lancer Canton V1.cmd` (`MODE_D_EMPLOI.md`). Le porteur y a joué le matin du 2026-12-26 ; ses retours sont traités, sauf ce qui suit.

`main` n'est pas touchée et rien n'est publié : les deux attendent son mot.

| En cours | Issue | Qui | Reste à faire |
|---|---|---|---|
| Pose libre | #66 | `canton-e4-carte` | lot 1, la barricade posée n'importe où, écrit sur `claude/v1-pose-libre`, ni relu ni fusionné |
| Suite de la V1 : murs, tourelles, sprinteuse, brute, quinze vagues et une victoire | spec #68, tickets #69 à #80 | toutes | rien de ce qui dépend des questions 3 à 5 de la spec avant ses réponses ; le cahier suit par #79 |
| Rétro-futurisme : l'atome | — | `canton-univers` | attendre sa réponse sur les objets proposés, puis l'écrire dans `HISTOIRE.md` et `EPOQUE.md` ; rien ne se fabrique avant |
| Zones de touche | #63 | `canton-e4-carte`, `canton-e3-style` | relancer la simulation avant de fermer ; fusionner les réactions et morts selon la zone touchée, seconde brute comprise (branche des goules) |
| Grenades, échos remontés | #67, #57 | `canton-son` | relire puis fusionner la branche du son : bruits de la grenade, échos que l'on reconnaît |
| Affiches | — | `canton-objets-3d` | vieillir et coller les 19 images reçues du porteur |

## Qui écrit où

`v1` est la branche d'assemblage, tenue par `canton-e4-carte`, qui seule y fusionne ; une fusion la laisse toujours jouable. Chacun reste dans ses dossiers ; un module se branche par `src/jeu/modules.ts`, et un module absent ou en erreur laisse le jeu tourner sans lui.

| Session | Dossiers |
|---|---|
| `canton-e4-carte` | `src/partie/`, `src/jeu/`, `index.html`, `outils/` du jeu, `package.json`, et tout ce qui n'est pas cité dessous |
| `canton-objets-3d` | `src/objets/`, `src/style/`, `outils/blender/decor/`, `outils/blender/style/` |
| `canton-e3-style` | `src/goules/`, `outils/blender/goule*.py`, `outils/blender/mouvements/` |
| `canton-son` | `src/son/`, `outils/blender/banque-son.py` |
| `canton-interface` | `src/interface/`, `outils/blender/personnages.py`, `tirage.py`, `alleger.py` |
| `canton-grenades` | `src/grenade/` |
| `canton-univers` | `docs/HISTOIRE.md`, `docs/EPOQUE.md` |

## En attente du porteur

À lui poser une par une.

1. Les questions 3 à 5 de la spec #68 : la brute casse-t-elle aussi les murs ; peut-on semer la sprinteuse en courant ; à quel point gagner doit être rare en difficulté normale.
2. L'ancien échantillon de style de l'étape 3 (`echantillon.html`, `src/echantillon/`, `Lancer Echantillon.cmd`, issue #24) peut-il disparaître ? Seul `src/echantillon/poids.ts` sert encore.
3. La goule de base et la brute lui conviennent-elles ?
4. Le son, au casque, en jeu : écho, tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie).
5. La mise en ligne : son accord, et le réglage de GitHub Pages (`MISE_EN_LIGNE.md`).
6. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
7. Avec la spec #68, si elle ne le dit pas : les autres ennemis gardent-ils « détour ou destruction » ; un ennemi choisit-il le joueur ou la tourelle ; combien de corps bouchent un passage ; une entrée dans la pénombre compte-t-elle comme vue.

Ce qui a été décidé sans lui : `DECISIONS.md`, dernière partie.

## Défauts connus

En jeu :

- Un joueur immobile au pied ou en haut d'un escalier voit une partie des ennemis faire la queue sur la volée.
- Au sprint, tourner en rond permet de tenir longtemps aux premières vagues : signal d'arrêt « promenade infinie », à revoir avec la sprinteuse.
- Un joueur entouré ne sort qu'en tuant ou en sautant.
- Une explosion s'arrête aux barreaux des rambardes, une balle passe.
- Une explosion ne regarde que le milieu du corps : derrière un tas de 1,2 m, le joueur est épargné. À lui faire juger.
- G sans grenade ne dit rien.
- En fenêtre basse, le papier de commande recouvre le bandeau de vague.
- Sous une rafale continue face à une petite horde, des bruits de balle qui touche et des souffles de goule manquent (douze voix au plus).
- Le son est resté muet 2,5 s après « Jouer » une reprise sur trois, sur une machine chargée ; cause non trouvée, non reproduit depuis.
- Les images en retard tiennent le seuil machine au calme, plus quand elle travaille à côté (`recherche/mesures-objets.md`). Jamais mesuré depuis les grenades, ni sur l'écran du porteur.
- L'interface utilise des polices de Windows : ailleurs, d'autres lettres s'affichent. Des écritures libres sont acceptées, à intégrer.

Dans le code et les essais :

- Difficultés A et C : pas de série de robots gardée depuis les nouvelles armes ; au dernier relevé, A est clémente (74 parties sur 120 finissent la vague 10) et C tue aux vagues 3 à 6.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `outils/essais/interface.mjs`, à relancer dans la page construite avant de fermer #59.
- Deux `vite preview` sur le même projet sont refusés : arrêter son serveur d'essai, sinon le lanceur du porteur ne démarre pas.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- La publication n'a jamais tourné sur GitHub. Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
