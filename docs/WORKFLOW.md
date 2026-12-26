# Méthode de travail

`CAHIER_DES_CHARGES.md` dit **quoi** faire. Ce document dit **comment**. Rien n'est « terminé » sans le verdict d'un **agent sceptique** ; seule exception, une valeur de sensation changée à la demande du porteur (§ 6, point 5).

## Commandes réservées au porteur

Ces commandes du plugin mattpocock ne se lancent que si le porteur les tape. L'agent lui demande de le faire au moment voulu, puis exécute.

- `/setup-matt-pocock-skills` : seulement pour changer de suivi des tickets.
- `/to-spec`, `/to-tickets`, `/implement` : points 2, 3 et 4 du cycle.
- `/retro` : à la fin de chaque étape, après la livraison.

## Cycle d'une étape (E1 à E7)

### 1. Préparer

- `mattpocock-skills:research` pour toute question de documentation ; résultat dans `docs/recherche/`.
- `mattpocock-skills:grilling` pour éprouver le plan de l'étape avec le porteur.
- `mattpocock-skills:domain-modeling` : vocabulaire dans `GLOSSARY.md`, décisions d'architecture en ADR dans `docs/adr/`. Les décisions de produit et de méthode prises avec le porteur vont dans `DECISIONS.md`.
- `mattpocock-skills:prototype` pour une question de logique ou d'interface, en code jetable. Les préréglages A/B/C du cahier sont des livrables : ils passent par des tickets.

Terminé quand aucune question ouverte ne bloque la spec.

### 2. Spec — le porteur tape `/to-spec`

Les critères d'acceptation reprennent ceux du cahier § 6 qui concernent l'étape, et citent la page de documentation de chaque choix technique.

Les **valeurs de sensation** sont les chiffres que le porteur choisit en jouant : ceux des préréglages (vitesses, inertie, saut, recul, cadence), la vitesse de l'ennemi, et les relations entre eux, comme « l'ennemi va plus vite que le sprint ». L'agent ne peut pas les juger (cahier § 7, règle 7) : la spec nomme les préréglages à livrer et renvoie à leurs valeurs dans le code, sans les recopier. Sont des critères : ce qui reste vrai quelles que soient ces valeurs (aucun mur traversé, aucun blocage, signal avant le dégât, compteurs) et les seuils du cahier § 6.

Terminé quand chaque critère est vérifiable par un test, une mesure ou une question fermée au porteur, que le sceptique rend PASS, et que `ETAT.md` porte le numéro d'issue de la spec.

Les tickets (point 3 du cycle) et le code (point 4) peuvent commencer pendant la revue de la spec, sur ce que le cahier fixe ou que le porteur a déjà tranché. Un FAIL de la spec qui touche un ticket commencé se traite avant de continuer ce ticket ; aucun ticket ne se ferme avant le PASS de la spec.

### 3. Tickets — le porteur tape `/to-tickets`

Tranches verticales : chaque ticket fini fait jouer ou mesurer quelque chose de plus, et déclare les tickets qui le bloquent.

Terminé quand chaque critère de la spec est couvert par au moins un ticket, et que le sceptique rend PASS sur le lot.

### 4. Implémentation — le porteur tape `/implement`, un ticket à la fois

- `ponytail:ponytail` : le plus petit changement qui résout tout le ticket.
- `mattpocock-skills:tdd` pour la logique pure (vagues, économie, dégâts, navigation) : test rouge d'abord.
- `mattpocock-skills:codebase-design` pour l'interface d'un nouveau module.
- `mattpocock-skills:diagnosing-bugs` pour tout bug ou baisse de performance.
- Un commit par ticket ; la correction d'une revue va dans son propre commit.
- Un test qui dépend d'une valeur de sensation la lit dans le code (préréglage ou constante).
- Le hook git pre-commit (`.githooks/pre-commit`) lance la vérification de types et `npm test`, qui doit tenir en 30 secondes. Une vérification plus longue (balayage, simulation) a sa propre commande `npm run <nom>`, hors du hook.

Terminé quand : tests et vérification de types au vert, zéro erreur dans la console du navigateur, chaque critère du ticket prouvé par une sortie de commande ou une capture, **et le ticket est commité**. Le message de commit cite l'issue du ticket par `Refs #<n>`, jamais `Closes` ni `Fixes` : l'issue ne se ferme qu'après le PASS. La revue que lance `/implement` ne remplace pas celle du sceptique.

### 5. Revue — par l'agent sceptique

Il compare l'état du ticket au dernier commit d'avant ce ticket, avec `mattpocock-skills:code-review` (normes + conformité à la spec) puis `ponytail:ponytail-review`.

- FAIL → correction (dans un nouveau commit pour ce qui est dans le dépôt) → **vérification limitée** par un agent neuf : le diff de la correction et ce qu'il peut casser, c'est-à-dire, pour du code, les critères de la spec qui passent par les fonctions modifiées, tests et commandes de vérification du dépôt relancés, et pour un document, ce que le diff peut contredire dans l'artefact, le cahier et `DECISIONS.md` ; un constat bloquant vu hors de ce champ compte aussi. S'il reste un constat bloquant, nouvelle correction puis nouvelle vérification limitée.
- Troisième vérification limitée encore en FAIL sur le même artefact → l'auteur arrête de corriger. Il garde la version dont le défaut restant gêne le moins, écrit ce défaut dans `ETAT.md` (pour un ticket, aussi en commentaire de l'issue, qui reste ouverte) et pose au porteur une question fermée : continuer avec ce défaut, ou attendre une correction de plus. Il la pose à la livraison pour un ticket, tout de suite pour tout autre artefact. « Continuer » vaut ce PASS pour toute la suite du cycle : les « Terminé quand » qui le demandent et la fermeture des issues ; « attendre » redonne une correction et une vérification limitée, puis la même question au FAIL suivant.
- PASS → l'auteur ferme l'issue du ticket, met `ETAT.md` à jour et le commite.

### 6. Fin d'étape

1. `ponytail:ponytail-audit` et `ponytail:ponytail-debt` sur tout le dépôt.
2. Le sceptique rejoue les critères de l'étape sur la version à livrer, une seule fois, quand tous les tickets ont leur PASS ou attendent la réponse du porteur (§ 5). Il cite le défaut d'un ticket qui attend cette réponse sans le compter comme bloquant. Une correction faite ensuite suit le § 5.
3. Relire `IDEES.md` avec le porteur.
4. Livrer au porteur avec la liste de la colonne « Ce que tu valides » (cahier § 7). Le porteur ne reçoit que du travail terminé et vérifié ; seule exception, un ticket arrêté au § 5, livré avec son défaut écrit et sa question fermée. Les valeurs de sensation lui arrivent dans cette livraison, en préréglages à comparer en jeu : il choisit.
5. Trier ses retours : un « Bloquant » devient un ticket de l'étape en cours et repasse par les points 4 et 5 ; « Gênant » et « Idée » vont dans `IDEES.md`. Exception : une valeur de sensation à changer, sans toucher à la logique, se change sans ticket ni sceptique. L'auteur remplit le « Terminé quand » du point 4 (le commit cite l'issue de la spec), relance les commandes de vérification de l'étape qui sont hors du hook, corrige les documents qui citent l'ancienne valeur et inscrit la nouvelle dans `DECISIONS.md` ; si un test reste rouge une fois la valeur lue dans le code, ou si un seuil du cahier § 6 n'est plus tenu, le changement devient un ticket.
6. Après son accord : étiquette git `E<n>-validée`.

Pour la version de test de E2 et la publication de E7, `mattpocock-skills:wizard` guide le porteur pour les réglages d'hébergement que lui seul peut faire.

## Agent sceptique

Passe sur chaque artefact : note de recherche, spec, lot de tickets, commit d'un ticket, installation de dépendances, livraison d'étape, et toute modification du cahier, de ce fichier, de `docs/agents/` ou de `CLAUDE.md` (ces trois derniers suivent aussi `mattpocock-skills:writing-for-agents`).

- **Agent neuf**, sans le contexte de l'auteur. Il reçoit l'artefact, le chemin du cahier, le numéro d'issue de la spec et, pour un commit, celui du ticket, `docs/agents/sceptique.md` (clone de travail, navigateur d'essai, format du rapport), un dossier temporaire et un budget de temps ; jamais la conclusion de l'auteur. Pour une vérification limitée, il reçoit aussi le verdict précédent et le diff de la correction. Pour une livraison d'étape, il reçoit aussi la liste des tickets qui attendent la réponse du porteur (§ 5), chacun avec son défaut : il les cite sans les compter comme bloquants.
- **Mission : réfuter.** Il relance lui-même les tests et les commandes ; une affirmation sans preuve compte comme fausse. Il lance les commandes de vérification du dépôt avant d'en écrire ; une vérification qu'il a écrite et qui a trouvé un défaut figure dans son verdict avec son code, et l'auteur l'ajoute au dépôt.
- **Une revue complète par artefact.** Après un FAIL, la suite est au § 5, pour tout artefact.
- **Constats** : chacun est *bloquant* ou *mineur*. Ce classement est celui du sceptique ; les remarques « Bloquant » du porteur suivent le cahier § 7, règle 4.
  - *Bloquant* : un critère de la spec non tenu, ou sans preuve qui échoue quand on casse le code qui le tient (test ou commande de vérification ; question au porteur pour ce que l'agent ne peut pas vérifier) ; un défaut que le porteur obtiendrait en jouant au clavier et à la souris dans le jeu construit ; une erreur à l'exécution ou dans la console ; une recommandation de recherche réfutée ; un périmètre dépassé, un univers non original, une version ou une API périmée (section suivante) ; pour une spec, un lot de tickets, le cahier ou un document de méthode : un « Terminé quand » de son point du cycle non rempli, une contradiction avec le cahier ou avec `DECISIONS.md`, une consigne qu'un agent neuf ne peut pas appliquer.
  - *Mineur* : tout le reste, dont un défaut trouvé en posant le joueur par script que le sceptique n'a pas pu rejouer par des commandes depuis un départ normal, un test qui prouve moins que son titre sur autre chose qu'un critère, une citation ou une formulation.
- **Verdict** : `FAIL` s'il y a un constat bloquant, sinon `PASS` ; pour chaque constat un fichier et une ligne, ou une sortie de commande. L'auteur note les mineurs dans `ETAT.md`, ou les corrige : sans nouvelle revue si la correction ne touche que des tests, des commentaires ou des documents ; avec une vérification limitée (§ 5) dans tous les autres cas.
- Il contrôle à chaque fois : critères réellement prouvés, périmètre respecté, versions et API à jour (section suivante), univers original, raison d'être de chaque objet d'un décor (`docs/METHODE_DECORS.md`), dette notée par un commentaire `shortcut:`. Les valeurs de sensation sont hors de son jugement (§ 2).

Le sceptique ne modifie rien. L'auteur recopie son verdict, PASS comme FAIL, sous la forme `Revue <artefact> : <verdict> le <date>` :

| Artefact | Où |
|---|---|
| Note de recherche | à la fin du fichier |
| Spec, lot de tickets | en commentaire de l'issue de la spec |
| Commit d'un ticket | en commentaire de l'issue du ticket |
| Installation | dans la ligne de `DECISIONS.md` |
| Livraison d'étape ; cahier, ce fichier, `docs/agents/`, `CLAUDE.md` | dans `ETAT.md` |

## Technologies à jour

Les connaissances du modèle sont plus anciennes que les bibliothèques : chaque usage se vérifie dans la documentation du jour.

**Avant d'installer ou de mettre à jour un paquet** (le hook `.claude/hooks/rappel-versions.mjs` le rappelle) :

1. `npm view <paquet> version time.modified` : prendre la dernière version stable.
2. Lire les notes de version et le guide de migration officiels ; résumé dans `docs/recherche/<paquet>.md`.
3. Noter dans `DECISIONS.md` : paquet, version, date, raison, alternative écartée.

**Après l'installation, avant d'écrire du code qui s'en sert** :

4. Vérifier que `package.json` porte des versions exactes. `.npmrc` les épingle à l'installation ; un `npm create` écrit des `^` à retirer à la main.
5. Verdict du sceptique sur l'installation.

**Avant d'écrire du code dans l'une de ces zones**, relire la documentation officielle de la dernière version stable et citer la page dans la spec :

- moteur de rendu et langage de shaders ;
- lumière, unités, gestion des couleurs, ombres ;
- post-traitement ;
- physique et contrôleur de personnage ;
- navigation des ennemis ;
- chargement et compression des modèles glTF ;
- instanciation et regroupement des objets.

Le sceptique rend FAIL sur une version qui n'est pas la dernière stable sans raison écrite, et sur toute API marquée obsolète dans la documentation.

## Changements

La règle est dans le cahier § 7, règle 5. La procédure : noter dans `IDEES.md`, chiffrer ce qui est jeté et quelles étapes rouvrent, obtenir l'accord du porteur, inscrire dans `DECISIONS.md`, modifier le cahier, faire relire la modification par le sceptique.

## Outils de la machine

- **Blender 5.3** : `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, absent du PATH. Sans interface : `--background --factory-startup --python <script> -- <arguments>`. Export GLB vérifié le 2026-12-23.
- **Node 24**, npm.
- **Chrome piloté** (essais dans la page, mesures) : toujours `--headless=new`, jamais de fenêtre, fermé dès qu'il a servi. **Jamais de vrai verrouillage de souris** : sous Windows, même sans fenêtre, il enferme la souris du porteur dans un coin de son écran. Avant de charger la page, injecter `outils/sans-souris.mjs` par `Page.addScriptToEvaluateOnNewDocument` ; les mouvements simulés passent toujours.
- **Mémoire comptée** (16 Go pour tout) : une seule tâche lourde à la fois par session (essais, construction, navigateur, série de parties), deux ou trois processus au plus (`--fils 2` pour la simulation), et on arrête ses serveurs, et eux seuls, dès qu'ils ont servi.

## Fichiers

| Fichier | Rôle |
|---|---|
| `docs/ETAT.md` | Où on en est, prochaine action |
| `docs/DECISIONS.md` | Décisions de produit et de méthode, datées, avec leur raison |
| `docs/adr/` | Décisions d'architecture, créé à la première |
| `docs/IDEES.md` | Idées en attente |
| `docs/METHODE_DECORS.md` | Règle des décors : une raison d'être pour chaque objet, les trois temps du quartier, la fabrication par variables |
| `docs/recherche/` | Notes de recherche et de documentation |
| `docs/agents/` | Réglages des skills : suivi des tickets, étiquettes de tri, glossaire ; recettes du sceptique |
| `GLOSSARY.md` | Vocabulaire du projet, créé à la première spec |
