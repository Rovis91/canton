# État du projet

Mis à jour le 2026-12-26. **Ce fichier ne dit que le présent** : une ligne qui n'est plus vraie se remplace ou s'enlève. Le détail d'un ticket, ses verdicts et ses mineurs sont dans son issue ; le passé est dans git.

## Où on en est

La **V1** est jouable dans la branche `v1` : le quartier habillé et ses affiches, trois armes, les grenades, les goules et les brutes animées, le son, la commande au panier, la barricade qu'on pose où l'on veut, l'interface gravée. Lancement : `Lancer Canton V1.cmd` (`MODE_D_EMPLOI.md`). Le porteur y a joué le matin du 2026-12-26 ; ses retours sont traités, sauf ce qui suit.

`main` n'est pas touchée et rien n'est publié : les deux attendent son mot.

| En cours | Issue | Qui | Reste à faire |
|---|---|---|---|
| Suite de la V1, étape E5 | spec #68, tickets #69 à #78 et #80 | toutes | quinze vagues et victoire, mur et démontage, tourelle, brute, sprinteuse, puis le réglage des vagues et la livraison. Les modèles de la barricade et du mur sont faits ; celui de la tourelle : #86 ; les bruits sont faits et attendent leurs événements |
| Lampes à braise, horloge et autres objets de l'atome | #81 | `canton-objets-3d` | tout ; un seul calcul complet de la lumière pour ce qui touche au décor fixe |
| Musique des haut-parleurs | #82 | `canton-e4-carte`, `canton-son`, `canton-objets-3d` | trois pavillons à poser, places proposées dans l'issue ; brancher la boucle ; le souffle est fait : écouter, en le branchant, s'il couvre les pas d'une goule derrière un mur |
| Neuf scènes, cinq au quai de la grue et quatre sur la place (`HISTOIRE.md`) | #85 | `canton-objets-3d` | tout, en une seule fabrication avec les haut-parleurs et le gong déplacé ; d'abord rendre le jeu plus fluide au pied de la grue |
| Tourelle refaite : sphère de bambou, machines d'avant | #86 | `canton-objets-3d`, puis `canton-interface` | le modèle est fait, en relecture ; ensuite son signe à l'écran |
| Huit scènes au marché couvert (`HISTOIRE.md`) | — | `canton-objets-3d` | dessinées ; le calcul de la lumière, puis les voir en jeu |
| Le gong sur la place, plus de vague automatique | #84 | `canton-e4-carte`, `canton-objets-3d`, `canton-son`, `canton-interface` | la règle, la place du gong, les textes ; puis le réglage des vagues (#78). |
| Budget de poids relevé (cahier § 6) | #82 | `canton-objets-3d`, `canton-son`, `canton-e4-carte` | aligner `src/style/style.json` (`total`), `src/objets/poids.ts` et `outils/banque-son.test.ts`, encore à 15 Mo ; écrire l'essai des deux seuils |
| Effet de gravure sur le décor, version légère | — | `canton-objets-3d` | l'essai coûtait 3 ms par image sur la machine du porteur : l'alléger, puis le lui montrer en mouvement |
| Pose libre | #66 | `canton-e4-carte` | la barricade est dans `v1` ; le mur et la tourelle viennent par #70 et #71 |
| Zones de touche | #63 | `canton-e4-carte` | relancer la simulation avant de fermer : nouvelles armes, et robots qui posent des barricades |
| Interface | #59 | `canton-e4-carte` | rejouer `outils/essais/interface.mjs` dans la page construite |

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

1. D'où vient l'album que jouent les haut-parleurs, pour en lire la licence, et s'il entre en ligne malgré le doute ; sans réponse, du souffle.
2. L'ancien échantillon de style de l'étape 3 (`echantillon.html`, `src/echantillon/`, `Lancer Echantillon.cmd`, issue #24) peut-il disparaître ? Seul `src/echantillon/poids.ts` sert encore.
3. La goule de base et la brute lui conviennent-elles ?
4. Le son, au casque, en jeu : tirs, goules à plusieurs, bruits jamais écoutés (bidon, crayon, panier, gong, mailloche, poulie, grenade), coup sur le mur et sa chute, refaits, souffle des haut-parleurs, pose du mur, qui garde un peu de la terre refusée ailleurs ; pendant une rafale dans la halle, entend-il encore la goule avant son coup ?
5. La mise en ligne : son accord, et le réglage de GitHub Pages (`MISE_EN_LIGNE.md`).
6. S'il le veut, trois enregistrements à télécharger lui-même (`SONS.md`, « À télécharger à la main »).
7. Combien de corps bouchent un passage ; une entrée dans la pénombre compte-t-elle comme vue.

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
- Les images en retard tiennent le seuil machine au calme, plus quand elle travaille à côté (`recherche/mesures-objets.md`). Jamais mesuré avec des explosions de grenades, ni sur l'écran du porteur.
- Les affiches se devinent à peine dans les salles sombres : à reprendre au prochain calcul de lumière.
- Une goule seule finit de casser sa barricade, une quinzaine de secondes, même si le joueur se découvre à côté d'elle.
- Au bord d'un toit, les restes d'une barricade dépassent au-dessus du vide.
- Quelques corps poussés d'un étage restent accrochés au flanc d'un mur ; une brute soufflée pendant qu'elle arme son coup peut traverser le sol (très rare).

Dans le code et les essais :

- Difficultés A et C : pas de série de robots gardée depuis les nouvelles armes ; au dernier relevé, A est clémente (74 parties sur 120 finissent la vague 10) et C tue aux vagues 3 à 6.
- `src/interface/interface.ts` n'a pas d'essai automatique ; le contrôle rejouable est `outils/essais/interface.mjs`, à relancer dans la page construite avant de fermer #59.
- Deux `vite preview` sur le même projet sont refusés : arrêter son serveur d'essai, sinon le lanceur du porteur ne démarre pas.
- Un module débranché en pleine partie laisse ses objets dans la scène.
- Le champ `targetReplan` de Detour s'écrit hors de sa documentation (`src/partie/navigation.ts`) : à relire à chaque mise à jour de `recast-navigation`. Le contournement du contrôleur de Rapier (`physique.ts`) aussi, à celle de Rapier.
- `?vitesse=8` et `window.canton` permettent de tricher : à fermer avant d'envoyer le jeu à des joueurs extérieurs (E5).
- La publication n'a jamais tourné sur GitHub. Des chemins de la machine du porteur se lisent dans l'historique du dépôt public.
- Les raccourcis assumés sont dans le code : `git grep "shortcut:"`.
