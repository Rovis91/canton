# État du projet

Mis à jour le 2026-12-23.

## Où on en est

Cahier v0.4 accepté par le porteur le 2026-12-23 (son titre dit encore « proposé » : à corriger à la prochaine modification du cahier). Aucun code. E1 (stand de tir) démarre : l'agent va seul jusqu'à la première livraison à valider (`DECISIONS.md`).

## Fait

- Cahier des charges v0.4, relu par un sceptique (verdicts en bas). Note du panel : `recherche/2026-12-23-panel-feuille-de-route.md`.
- Blender 5.3.1 vérifié : export GLB sans interface.
- Méthode de travail, `CLAUDE.md`, hook de rappel des versions. Le hook est vérifié dans une session ouverte sur ce dossier : rappel sur `npm install three`, silence sur une commande neutre.
- `/setup-matt-pocock-skills` fait : specs et tickets en issues GitHub sur `Rovis91/canton` (public), choix du porteur à la place du suivi local. Dossier relié au dépôt (`origin`). Les cinq étiquettes de tri existent sur GitHub.

## Prochaine action

1. E1, étape 1 du cycle : recherche « Technologies à jour » sur le moteur de rendu, la physique et la navigation. Y comparer `recast-navigation` et `navcat`, du même auteur, et vérifier le coût de zone pour l'eau.
2. Suite du cycle de `WORKFLOW.md` jusqu'à la livraison de E1 au porteur.

## En attente du porteur

- Ce qu'il veut tester à la première livraison, dans ses mots : le déplacement et le moteur physique, avec des murs et un niveau ultra simplifié, pour voir comment le jeu réagit avant tout travail de graphisme ou de carte.
- La planche `Canton-Xiguan.png` citée par le guide des niveaux est absente du dossier (à fournir avant E2).
- Les autres points ouverts du cahier § 8.

## À reprendre dans les specs (mineurs de la revue du cahier)

Spec de E1 :

- Le site construit par Vite ne s'ouvre pas par double-clic : prévoir un lanceur pour le porteur, ou mettre en ligne dès E1.
- Mesure : rendu en 1920×1080 plutôt que fenêtre (une page ne peut pas se redimensionner) ; consigner la carte graphique et la fréquence de l'écran avec le chiffre.
- Sprint, saut, viser et recharger entrent à E1, sinon les préréglages validés se rouvrent à E2.

Spec de E2 :

- Robot coureur : ajouter une durée plafond, il ne « termine » jamais une vague s'il ne tue pas.
- Simulation : 1 000 parties par robot ou au total, préréglage de difficulté utilisé, sens de « tout est acheté » pour les achats répétables, délai minimal entre signal et dégât.
- Journal : rang de la partie, point d'achat de chaque achat, relance suivie sur la séance.

À dire au porteur le moment venu :

- Les remarques « Gênant » n'ont pas de voie de correction hors de la procédure « Changements ».
- À E7, il regarde jouer les cinq joueurs extérieurs (cahier § 6), ce que la règle 8 ne dit pas.
- Le vocabulaire des signaux d'arrêt (cahier § 6) est à lui expliquer à la première livraison.

Autres : `WORKFLOW.md` § 6 ne décrit pas les tours courts de E1 à E3 ; « Ce que tu valides » ne cite la mesure qu'à E1 alors qu'elle vaut à chaque étape.

## Verdicts

Revue socle (`CLAUDE.md`, `WORKFLOW.md`, hook) : PASS le 2026-12-23, à la quatrième passe.

Revue réglage des skills (`CLAUDE.md`, `WORKFLOW.md`, `docs/agents/`) : PASS le 2026-12-23, à la deuxième passe. Mineurs laissés ouverts :

- `WORKFLOW.md` ne dit pas quand l'issue d'une spec se ferme, ni que `docs/agents/` passe devant le sceptique.
- `docs/agents/issue-tracker.md:22` : le champ `authorAssociation` de `gh pr list` est refusé par `gh` ; sans effet tant que le drapeau PR reste à `no`.

Revue cahier v0.4 (et phrase de `WORKFLOW.md` sur l'hébergement) : PASS le 2026-12-23, à la troisième passe.
