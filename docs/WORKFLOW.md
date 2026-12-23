# Méthode de travail

`CAHIER_DES_CHARGES.md` dit **quoi** faire. Ce document dit **comment**. Rien n'est « terminé » sans le verdict d'un **agent sceptique**.

## Commandes réservées au porteur

Ces commandes du plugin mattpocock ne se lancent que si le porteur les tape. L'agent lui demande de le faire au moment voulu, puis exécute.

- `/setup-matt-pocock-skills` : seulement pour changer de suivi des tickets.
- `/to-spec`, `/to-tickets`, `/implement` : étapes 2, 3 et 4 du cycle.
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

Terminé quand chaque critère est vérifiable par un test, une mesure ou une question fermée au porteur, que le sceptique rend PASS, et que `ETAT.md` porte le numéro d'issue de la spec.

### 3. Tickets — le porteur tape `/to-tickets`

Tranches verticales : chaque ticket fini fait jouer ou mesurer quelque chose de plus, et déclare les tickets qui le bloquent.

Terminé quand chaque critère de la spec est couvert par au moins un ticket, et que le sceptique rend PASS sur le lot.

### 4. Implémentation — le porteur tape `/implement`, un ticket à la fois

- `ponytail:ponytail` : le plus petit changement qui résout tout le ticket.
- `mattpocock-skills:tdd` pour la logique pure (vagues, économie, dégâts, navigation) : test rouge d'abord.
- `mattpocock-skills:codebase-design` pour l'interface d'un nouveau module.
- `mattpocock-skills:diagnosing-bugs` pour tout bug ou baisse de performance.
- Au premier ticket de E1 : un hook git pre-commit qui lance la vérification de types et les tests.

Terminé quand : tests et vérification de types au vert, zéro erreur dans la console du navigateur, chaque critère du ticket prouvé par une sortie de commande ou une capture, **et le ticket est commité**. Le message de commit cite l'issue du ticket par `Refs #<n>`, jamais `Closes` ni `Fixes` : l'issue ne se ferme qu'après le PASS. La revue que lance `/implement` ne remplace pas celle du sceptique.

### 5. Revue — par l'agent sceptique

Il compare l'état du ticket au dernier commit d'avant ce ticket, avec `mattpocock-skills:code-review` (normes + conformité à la spec) puis `ponytail:ponytail-review`.

- FAIL → correction dans un nouveau commit → revue par un agent neuf, sur tout le ticket.
- PASS → l'auteur ferme l'issue du ticket, met `ETAT.md` à jour et le commite.

### 6. Fin d'étape

1. `ponytail:ponytail-audit` et `ponytail:ponytail-debt` sur tout le dépôt.
2. Le sceptique rejoue les critères de l'étape sur la version à livrer.
3. Relire `IDEES.md` avec le porteur.
4. Livrer au porteur avec la liste de la colonne « Ce que tu valides » (cahier § 7).
5. Trier ses retours : un « Bloquant » devient un ticket de l'étape en cours et repasse par les étapes 4 et 5 ; « Gênant » et « Idée » vont dans `IDEES.md`.
6. Après son accord : étiquette git `E<n>-validée`.

Pour la version de test de E2 et la publication de E7, `mattpocock-skills:wizard` guide le porteur pour les réglages d'hébergement que lui seul peut faire.

## Agent sceptique

Passe sur chaque artefact : note de recherche, spec, lot de tickets, commit d'un ticket, installation de dépendances, livraison d'étape, et toute modification du cahier, de ce fichier ou de `CLAUDE.md` (ces deux derniers suivent aussi `mattpocock-skills:writing-for-agents`).

- **Agent neuf**, sans le contexte de l'auteur. Il reçoit l'artefact, le chemin du cahier et le numéro d'issue de la spec et, pour un commit, celui du ticket, jamais la conclusion de l'auteur.
- **Mission : réfuter.** Il relance lui-même les tests et les commandes ; une affirmation sans preuve compte comme fausse.
- **Verdict** : `PASS` ou `FAIL`, avec pour chaque constat un fichier et une ligne, ou une sortie de commande.
- Il contrôle à chaque fois : critères réellement prouvés, périmètre respecté, versions et API à jour (section suivante), univers original, dette notée par un commentaire `shortcut:`.

Le sceptique ne modifie rien. L'auteur recopie son verdict, PASS comme FAIL, sous la forme `Revue <artefact> : <verdict> le <date>` :

| Artefact | Où |
|---|---|
| Note de recherche | à la fin du fichier |
| Spec, lot de tickets | en commentaire de l'issue de la spec |
| Commit d'un ticket | en commentaire de l'issue du ticket |
| Installation | dans la ligne de `DECISIONS.md` |
| Livraison d'étape ; cahier, ce fichier, `CLAUDE.md` | dans `ETAT.md` |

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
- **Node 24**, npm. Node met plusieurs secondes à démarrer sur cette machine.

## Fichiers

| Fichier | Rôle |
|---|---|
| `docs/ETAT.md` | Où on en est, prochaine action |
| `docs/DECISIONS.md` | Décisions de produit et de méthode, datées, avec leur raison |
| `docs/adr/` | Décisions d'architecture, créé à la première |
| `docs/IDEES.md` | Idées en attente |
| `docs/recherche/` | Notes de recherche et de documentation |
| `docs/agents/` | Réglages des skills : suivi des tickets, étiquettes de tri, glossaire |
| `GLOSSARY.md` | Vocabulaire du projet, créé à la première spec |
