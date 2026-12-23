# État du projet

Mis à jour le 2026-12-23.

## Où on en est

Cadrage terminé et commité (commit initial, non envoyé sur GitHub). Aucun code. Étape E1 (stand de tir) non démarrée.

## Fait

- Cahier des charges v0.3 (synthèse du panel : `recherche/2026-12-23-panel-feuille-de-route.md`). Ni l'un ni l'autre n'a été relu par un sceptique.
- Blender 5.3.1 vérifié : export GLB sans interface.
- Méthode de travail, `CLAUDE.md`, hook de rappel des versions. Le hook est vérifié dans une session ouverte sur ce dossier : rappel sur `npm install three`, silence sur une commande neutre.
- `/setup-matt-pocock-skills` fait : specs et tickets en issues GitHub sur `Rovis91/canton` (public, vide), choix du porteur à la place du suivi local. Dossier relié au dépôt (`origin`), rien n'est envoyé. Les cinq étiquettes de tri existent sur GitHub.

## Prochaine action

1. Feuille de route v0.3 : le porteur a dit vouloir lancer l'implémentation sans répondre sur les coupes du cahier § 4. Lui faire confirmer ces coupes en ouvrant E1, puis mettre à jour la ligne de `DECISIONS.md`.
2. Envoi sur GitHub (`git push`), sur accord du porteur.
3. Faire relire le cahier par un sceptique.
4. E1, étape 1 du cycle : recherche « Technologies à jour » sur le moteur de rendu, la physique et la navigation.

## En attente du porteur

- La planche `Canton-Xiguan.png` citée par le guide des niveaux est absente du dossier.
- Les points ouverts du cahier § 8.

Revue socle (`CLAUDE.md`, `WORKFLOW.md`, hook) : PASS le 2026-12-23, à la quatrième passe.

Revue réglage des skills (`CLAUDE.md`, `WORKFLOW.md`, `docs/agents/`) : PASS le 2026-12-23, à la deuxième passe. Mineurs laissés ouverts :

- `WORKFLOW.md` ne dit pas quand l'issue d'une spec se ferme, ni que `docs/agents/` passe devant le sceptique.
- `docs/agents/issue-tracker.md:22` : le champ `authorAssociation` de `gh pr list` est refusé par `gh` ; sans effet tant que le drapeau PR reste à `no`.
