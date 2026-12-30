# Méthode de travail

`CAHIER_DES_CHARGES.md` dit **quoi** faire. Ce document dit **comment**. Pour un retour ou un ticket, ce qui change décide du contrôle : « Quel contrôle » passe avant le reste.

## Commandes réservées au porteur

Ces commandes du plugin mattpocock ne se lancent que si le porteur les tape. L'agent lui demande de le faire au moment voulu, puis exécute.

- `/setup-matt-pocock-skills` : seulement pour changer de suivi des tickets.
- `/to-spec`, `/to-tickets`, `/implement` : points 2, 3 et 4 du cycle. Tant que les sessions travaillent en autonomie (`DECISIONS.md`, « Méthode »), l'agent n'attend pas : il les déroule lui-même en suivant leurs fichiers de skill.
- `/retro` : à la fin de chaque étape, après la livraison.

## Quel contrôle

Un lot qui touche plusieurs lignes suit chacune pour sa part.

| Ce qui change | L'auteur vérifie, une fois | Relecture par un agent neuf |
|---|---|---|
| Texte, document | le hook | aucune ; une pour le cahier, ce fichier, `docs/agents/`, `CLAUDE.md` |
| Son, texture, modèle, image, couleur, valeur de sensation | le hook, et la chose seule : l'écouter, ou une image d'elle. Sans partie | aucune si aucun code ne change ; sinon le diff, sans partie. Le porteur juge en jouant |
| Écran, menu, touche | le hook, `npm run essai`, une capture | le diff |
| Mécanique : règle, ennemi, arme, argent, vague, construction, déplacement, carte | le hook, et la situation changée, jouée par un essai ou dans la page | le diff et ce qui l'appelle ; elle rejoue cette situation |

- **La relecture d'un lot tient en dix minutes** et ne sort pas du changement. Elle lance les essais des fichiers touchés.
- **Le hook** joue les essais courts des dossiers touchés, tous pour une mécanique ou sur `main`. Plus de cinq secondes : étiquette `long`, et l'auteur le lance lui-même quand il y touche.
- **Lumière et liste du visible** : `npm run lumiere`, pas `fabriquer.py` à la main. Elle ne refait que ce qui a bougé et ses abords, en quelques minutes ; s'il faut plus, elle s'arrête et dit quoi lancer. Un réglage se juge avec `npm run lumiere -- --brouillon`, jamais commité, puis `-- --reglages`. `--complet` : une à deux heures, en fin de tournée. Seul `main` exige la liste à jour. Une seule branche porte le décor fixe ; si deux se croisent, la relancer après la réunion.
- **Série de robots, longue mesure** : seulement quand le porteur la demande.

## Réunir sur `main`

`main` est la seule branche d'assemblage, `Lancer Canton.cmd` le seul lanceur du jeu.

1. Un lot = un retour, ou quelques retours du même genre. Sa branche part de `main`.
2. Son contrôle passé, la session mère le réunit aussitôt, par `git merge --no-ff` (sans quoi aucun essai ne part), sans attendre les autres lots. Deux heures après son écriture au plus ; sinon elle écrit au porteur ce qui le retient. Seul le décor fixe attend, son calcul de lumière.
3. Elle compare le résultat aux mots du porteur, demande par demande, et dit « fait », « à moitié » ou « pas fait ». Elle ne refait pas les vérifications de l'auteur.
4. Après le dernier lot, une fois sur `main` : `npm run test:long`, plus `npm run essai` pour un écran ou une mécanique ; puis elle prévient le porteur et s'arrête.

Une réponse du porteur vaut dans toutes les sessions : celle qui la reçoit l'inscrit dans `DECISIONS.md` et la transmet. Une question en attente ne retient que son propre sujet.

## Cycle d'une étape (E1 à E7)

### 1. Préparer

- `mattpocock-skills:research` pour toute question de documentation ; résultat en commentaire de l'issue, jamais dans un fichier du dépôt. Un piège durable d'une bibliothèque va dans `recherche/bibliotheques.md`.
- `mattpocock-skills:grilling` pour éprouver le plan de l'étape avec le porteur.
- `mattpocock-skills:domain-modeling` : vocabulaire dans `GLOSSARY.md` ; décisions de produit, de méthode et d'architecture dans `DECISIONS.md`, jamais en fichier ADR.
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
- Balayage et simulation ont leur commande `npm run <nom>`, hors du hook.

Terminé quand : la ligne du tableau « Quel contrôle » est faite, chaque critère du ticket prouvé par une sortie de commande ou une capture, **et le ticket est commité**. Le message de commit cite l'issue du ticket par `Refs #<n>`, jamais `Closes` ni `Fixes` : l'issue ne se ferme qu'après le PASS.

### 5. Revue — par l'agent sceptique

Quand le tableau en demande une. Il lit le diff du ticket depuis le commit d'avant, avec `ponytail:ponytail-review`, et le compare aux critères du ticket.

- FAIL → correction (dans un nouveau commit pour ce qui est dans le dépôt) → **vérification limitée** par un agent neuf : le diff de la correction et ce qu'il peut casser, c'est-à-dire, pour du code, les critères de la spec qui passent par les fonctions modifiées et leurs essais, et pour un document, ce que le diff peut contredire dans l'artefact, le cahier et `DECISIONS.md` ; un constat bloquant vu hors de ce champ compte aussi. S'il reste un constat bloquant, nouvelle correction puis nouvelle vérification limitée.
- FAIL pour des essais manquants seulement → l'auteur les ajoute, montre que chacun échoue quand on casse le code qu'il tient, et le lot part sans seconde relecture.
- Troisième vérification limitée encore en FAIL sur le même artefact → l'auteur arrête de corriger. Il garde la version dont le défaut restant gêne le moins, écrit ce défaut dans `ETAT.md`, « Défauts connus », et en commentaire de l'issue, qui reste ouverte, et pose au porteur une question fermée : continuer avec ce défaut, ou attendre une correction de plus. Il la pose à la livraison pour un ticket, tout de suite pour tout autre artefact. « Continuer » vaut ce PASS pour toute la suite du cycle : les « Terminé quand » qui le demandent et la fermeture des issues ; « attendre » redonne une correction et une vérification limitée, puis la même question au FAIL suivant.
- PASS → l'auteur ferme l'issue du ticket, met `ETAT.md` à jour et le commite.

### 6. Fin d'étape

1. `ponytail:ponytail-audit` et `ponytail:ponytail-debt` sur tout le dépôt.
2. Le sceptique rejoue les critères de l'étape sur la version à livrer, une seule fois, quand tous les tickets ont leur PASS ou attendent la réponse du porteur (§ 5). Il cite le défaut d'un ticket qui attend cette réponse sans le compter comme bloquant. Une correction faite ensuite suit le § 5.
3. Relire `IDEES.md` avec le porteur.
4. Livrer au porteur avec la liste de la colonne « Ce que tu valides » (cahier § 7). Le porteur ne reçoit que du travail terminé et vérifié ; seule exception, un ticket arrêté au § 5, livré avec son défaut écrit et sa question fermée. Les valeurs de sensation lui arrivent dans cette livraison, en préréglages à comparer en jeu : il choisit.
5. Trier ses retours : un « Bloquant » se corrige tout de suite, dans un ticket s'il touche une mécanique, sans ticket sinon, avec son contrôle du tableau ; « Gênant » et « Idée » vont dans `IDEES.md`. Pour une valeur de sensation, l'auteur cite l'issue de la spec dans le commit et inscrit le choix dans `DECISIONS.md` (aucun document ne cite la valeur elle-même) ; si un test reste rouge une fois la valeur lue dans le code, ou si un seuil du cahier § 6 n'est plus tenu, le changement devient un ticket.
6. Après son accord : étiquette git `E<n>-validée`.

Pour la publication de E7, `mattpocock-skills:wizard` guide le porteur pour les réglages d'hébergement que lui seul peut faire.

## Agent sceptique

Passe sur le code selon le tableau « Quel contrôle », et sur : recherche, spec, lot de tickets, installation de dépendances, livraison d'étape, modification du cahier, de ce fichier, de `docs/agents/` ou de `CLAUDE.md` (ces trois derniers suivent aussi `mattpocock-skills:writing-for-agents`).

- **Agent neuf**, sans le contexte de l'auteur. Il reçoit l'artefact, le chemin du cahier, le numéro d'issue de la spec et, pour un commit, celui du ticket, `docs/agents/sceptique.md` (clone de travail, navigateur d'essai, format du rapport), un dossier temporaire et un budget de temps ; jamais la conclusion de l'auteur. Pour une vérification limitée, il reçoit aussi le verdict précédent et le diff de la correction. Pour une livraison d'étape, il reçoit aussi la liste des tickets qui attendent la réponse du porteur (§ 5), chacun avec son défaut : il les cite sans les compter comme bloquants.
- **Mission : réfuter**, dans les limites du changement. Il lance lui-même les essais qui le concernent ; une affirmation sans preuve compte comme fausse. Il lance les commandes de vérification du dépôt avant d'en écrire ; une vérification qu'il a écrite et qui a trouvé un défaut figure dans son verdict avec son code, et l'auteur l'ajoute au dépôt.
- **Une revue complète par artefact.** Après un FAIL, la suite est au § 5, pour tout artefact.
- **Constats** : chacun est *bloquant* ou *mineur*. Ce classement est celui du sceptique ; les remarques « Bloquant » du porteur suivent le cahier § 7, règle 4.
  - *Bloquant* : un critère de la spec non tenu ; pour une mécanique, un critère sans preuve qui échoue quand on casse le code qui le tient (test ou commande de vérification ; question au porteur pour ce que l'agent ne peut pas vérifier) ; un défaut que le porteur obtiendrait en jouant au clavier et à la souris dans le jeu construit ; une erreur à l'exécution ou dans la console ; une recommandation de recherche réfutée ; un périmètre dépassé, un univers non original, une version qui n'est pas la dernière stable sans raison écrite, une API obsolète ; pour une spec, un lot de tickets, le cahier ou un document de méthode : un « Terminé quand » de son point du cycle non rempli, une contradiction avec le cahier ou avec `DECISIONS.md`, une consigne qu'un agent neuf ne peut pas appliquer.
  - *Mineur* : tout le reste, dont un défaut trouvé en posant le joueur par script que le sceptique n'a pas pu rejouer par des commandes depuis un départ normal, un test qui prouve moins que son titre sur autre chose qu'un critère, une citation ou une formulation.
- **Verdict** : `FAIL` s'il y a un constat bloquant, sinon `PASS` ; pour chaque constat un fichier et une ligne, ou une sortie de commande. L'auteur note les mineurs en commentaire de l'issue, avec le verdict, ou les corrige : sans nouvelle revue si la correction ne touche que des tests, des commentaires ou des documents ; avec une vérification limitée (§ 5) dans tous les autres cas.
- Il contrôle à chaque fois : critères réellement prouvés, périmètre respecté, versions et API à jour (section suivante), univers original, raison d'être de chaque objet d'un décor (`EPOQUE.md`), une information à un seul endroit (`CLAUDE.md`, « Documents »), dette notée par un commentaire `shortcut:`. Les valeurs de sensation sont hors de son jugement (§ 2).

Le sceptique ne modifie rien. L'auteur recopie son verdict, PASS comme FAIL, en commentaire de l'issue concernée, sous la forme `Revue <artefact> : <verdict> le <date>` ; sans issue, dans le message du commit. Jamais dans un document.

## Technologies à jour

Les connaissances du modèle sont plus anciennes que les bibliothèques : chaque usage se vérifie dans la documentation du jour.

**Avant d'installer ou de mettre à jour un paquet** (le hook `.claude/hooks/rappel-versions.mjs` le rappelle) :

1. `npm view <paquet> version time.modified` : prendre la dernière version stable.
2. Lire les notes de version et le guide de migration officiels ; résumé en commentaire de l'issue ; relire la partie de `recherche/bibliotheques.md` qui parle de ce paquet et la corriger.
3. Pour un nouveau paquet, noter dans `DECISIONS.md` : paquet, date, raison, alternative écartée. La version est dans `package.json`.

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

## Changements

La règle est dans le cahier § 7, règle 5. La procédure : noter dans `IDEES.md`, chiffrer ce qui est jeté et quelles étapes rouvrent, obtenir l'accord du porteur, inscrire dans `DECISIONS.md`, modifier le cahier, faire relire la modification par le sceptique.

## Outils de la machine

- **Blender 5.3** : `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, absent du PATH. Sans interface : `--background --factory-startup --python <script> -- <arguments>`.
- **Node 24**, npm.
- **Photo du décor** : `npm run photo -- x,z[,hauteur,cap,pente]`.
- **Chrome piloté** (essais dans la page, mesures) : toujours `--headless=new`, jamais de fenêtre, fermé dès qu'il a servi. **Jamais de vrai verrouillage de souris** : sous Windows, même sans fenêtre, il enferme la souris du porteur dans un coin de son écran. Avant de charger la page, injecter `outils/sans-souris.mjs` par `Page.addScriptToEvaluateOnNewDocument` ; les mouvements simulés passent toujours.
- **Mémoire comptée** (16 Go pour tout) : toute tâche lourde (suite complète hors du hook, construction, navigateur, série de parties) passe par `npm run tour -- <commande>` : une seule à la fois sur la machine, toutes sessions comprises, et 3 Go libres ; deux ou trois processus au plus (`--fils 2` pour la simulation), et on arrête ses serveurs, et eux seuls, dès qu'ils ont servi.
