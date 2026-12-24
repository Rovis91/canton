# État du projet

Mis à jour le 2026-12-24.

## Où on en est

Cahier v0.5 le 2026-12-23 : construction et destruction entrent dans la v1 à la demande du porteur (`DECISIONS.md`, dernière ligne) ; la livraison de E1 n'est pas touchée ; barricades à E2, quartier et objets cassables à E4, murs et tourelles à E5. Tranché le 2026-12-24 : l'ennemi compare le temps du détour au temps de destruction (`DECISIONS.md`, dernière ligne, qui remplace « il casse toujours ») ; le § 8 du cahier le dit encore ouvert, à reporter à l'ouverture de E2. **E1 (stand de tir) est validée par le porteur le 2026-12-24 (« Tout me va, on peut clore la phase 1 ») : étiquette git `E1-validée`, issue #1 fermée. Il retient les préréglages B et B, le sprint de B à 11 m/s (ticket #8) et l'ennemi à 4 m/s (ticket #9).** Spec : issue #1 de `Rovis91/canton` ; tickets #2 à #9, tous fermés.

Ce que contient la livraison : salle en blocs avec murs, piliers, estrade, rampe, dalle et trois travées d'arcade (module produit par script Blender) ; marche, sprint, saut ; touches lues par position ; sensibilité réglable ; pause quand le jeu perd la souris ; un pistolet avec son réel du tir ; un ennemi rapide qui revient sans fin (bouton pour le retirer) ; trois préréglages de déplacement et trois de tir, comparables en jeu ; mesure des images en retard ; robot sur circuit (`?robot` dans l'adresse). Lancement : double-clic sur `Lancer Canton.cmd`. Mode d'emploi de la séance : `docs/MODE_D_EMPLOI_E1.md`.

## Fait

- Cahier des charges v0.4, relu par un sceptique (verdicts en bas). Note du panel : `recherche/2026-12-23-panel-feuille-de-route.md`.
- Blender 5.3.1 vérifié : export GLB sans interface.
- Méthode de travail, `CLAUDE.md`, hook de rappel des versions. Le hook est vérifié dans une session ouverte sur ce dossier : rappel sur `npm install three`, silence sur une commande neutre.
- `/setup-matt-pocock-skills` fait : specs et tickets en issues GitHub sur `Rovis91/canton` (public), choix du porteur à la place du suivi local. Dossier relié au dépôt (`origin`). Les cinq étiquettes de tri existent sur GitHub.
- E1 : recherche (`docs/recherche/`), installation, spec, six tickets implémentés, relus et fermés (issues #2 à #7, verdicts en commentaire), audit de fin d'étape (`ponytail-audit`, `ponytail-debt`) traité dans `6e7177a`, jeu construit vérifié dans un navigateur, livraison relue (verdict en bas). L'issue #1 (spec) est fermée depuis la validation du porteur.
- Rétrospective de E1 faite le 2026-12-24 à la demande du porteur. Méthode modifiée (`DECISIONS.md`, quatre lignes du 2026-12-24) : `WORKFLOW.md` et `docs/agents/sceptique.md`. Mesures : la nuit de E1 a duré 5 h 31, dont 2 h 56 de revues et de corrections après la fin du code.

## Prochaine action

E2 est ouverte le 2026-12-24. Réponses du porteur à l'ouverture (`DECISIONS.md`, cinq dernières lignes) : il valide la spec avant tout code, puis l'agent enchaîne seul jusqu'à la livraison ; ennemis de E2 = boule lente en nombre + boule blindée, démolisseur à E5 ; pas de coup à travers une barricade debout ; choix de l'auteur du cahier v0.5 confirmés ; arène, repères, eau et bouton « Copier » repris de son plan V3 et de sa demande.

En cours le 2026-12-24 (session E2), rien de commité encore :

1. Cahier v0.6 : fait et relu (verdict en bas), glossaire mis à jour.
2. Recherche de E2 en cours dans `docs/recherche/` : `navigation-constructions.md`, `rapier-constructions.md`, `hebergement.md` (agents), `simulation.md` (écrite : une partie à 30 ennemis tourne 40 fois plus vite que le temps réel, la série devra se répartir sur plusieurs processus). Chaque note passe ensuite devant un sceptique.
3. Brouillon de la spec de E2 hors dépôt ; à publier en issue une fois la recherche relue, puis sceptique, puis présentation au porteur. Aucun ticket ni code avant son accord.
4. Ensuite tickets, code, revues et livraison sans le consulter (`WORKFLOW.md`).

## En attente du porteur

- Retours du porteur le 2026-12-24, après avoir joué : déplacement B retenu, tir B retenu (`DECISIONS.md`) ; 0 % d'images en retard sur sa machine ; son du tir entendu (casque) ; capture de la souris et pause : oui ; bouton « Copier le résultat » : pas besoin (`IDEES.md`) ; il a joué quelques minutes, pas dix ; aucun signal d'arrêt rapporté (la liste lui a été expliquée). Seule remarque : sprint « beaucoup trop lent », corrigé par le ticket #8 (relu PASS et fermé le 2026-12-24, verdict en commentaire de l'issue), à rejouer par lui.
- Deuxième retour le 2026-12-24 : sprint à 11 m/s « déjà mieux » ; ennemi trop rapide, il veut des ennemis assez lents, sans doute en forme de boules (`IDEES.md`, `DECISIONS.md`). Ennemi passé à 4 m/s par le ticket #9 (relu FAIL puis PASS et fermé le 2026-12-24, verdicts en commentaire de l'issue ; à chaque changement de vitesse de l'ennemi, recaler les deux cas du test « le joueur recule pendant le signal »).
- Ce qu'il veut tester à la première livraison, dans ses mots : le déplacement et le moteur physique, avec des murs et un niveau ultra simplifié, pour voir comment le jeu réagit avant tout travail de graphisme ou de carte.
- Plan de la carte fourni le 2026-12-24 : `docs/carte/Xiguan.md`, images dans `docs/carte/images/` (sur la machine seulement, `plan.png` est le plan). Il remplace la planche manquante.
- Les autres points ouverts du cahier § 8.

## Mineurs de E1 laissés ouverts

Relevés par les revues, sans effet sur les critères ; à reprendre si le porteur les remarque, ou à E2 :

- Espace tenu plusieurs secondes, collé à l'estrade sans avancer : le joueur rebondit sur l'arête et monte jusqu'à 2 m.
- Le long d'un pavé bas (dalle, bas des flancs de la rampe), touche tenue, le joueur reste jusqu'à 5 cm au-dessus du sol ; dans un coin dalle/mur il monte lentement sur la dalle (`DECISIONS.md`, 2026-12-24). Au bord de l'estrade, la descente le long de l'arête est lente (jusqu'à quelques secondes), comme avant toute correction.
- Aux joints des dalles du sol, de rares pas raccourcis de moins de 3 cm.
- En saut de biais, le joueur entre de moins de 1 cm dans les murs extérieurs, sans être compté.
- L'ennemi s'immobilise vers 0,9 m du joueur (la spec dit qu'il cesse d'avancer à moins de 1 m).
- Avec un seul ennemi à 4 m/s, le joueur le distance en marchant : le stand de tir n'a plus de danger tant qu'on bouge. En préréglage C (marche 4,2 m/s, élan long) l'ennemi suit de près et frappe au départ.
- Écran de départ : le chargeur affiche « 8 » avant le premier pas quand le préréglage de tir B est retenu.
- Mesure : si l'onglet est caché pendant la seconde de préparation, l'annulation est manquée.
- Tests : « en longeant un pavé » ne prouve la correction de `physique.ts` qu'en C (départ `x: -8.5`, `lacet: Math.PI / 2` le prouverait en A, B, C) ; la marge de 5 cm et la condition `auSol` de la même ligne ne sont fixées par aucun test ; la cible gardée par l'ennemi quand la navigation ne trouve pas de point n'a pas de test ; `RETARD_MS` n'est encadré qu'entre 20 et 20,1 ms ; tolérance des pieds du robot non fixée.
- Registre des raccourcis (`shortcut:`) : contournement du contrôleur de Rapier (`physique.ts`), 32 agents au plus (`navigation.ts`), transformations des nœuds ignorées (`glb.ts`), cas non vus par le hook de rappel des versions.
- Entorses au cycle, notées dans `DECISIONS.md` : tickets 2 à 4 codés pendant la revue de la spec ; `99efb46` mêle le ticket 5 et des corrections.

## À reprendre dans les specs (mineurs de la revue du cahier)

Spec de E1 (les trois points sont repris dans la spec, issue #1) :

- Le site construit par Vite ne s'ouvre pas par double-clic : prévoir un lanceur pour le porteur, ou mettre en ligne dès E1.
- Mesure : rendu en 1920×1080 plutôt que fenêtre (une page ne peut pas se redimensionner) ; consigner la carte graphique et la fréquence de l'écran avec le chiffre.
- Sprint, saut, viser et recharger entrent à E1, sinon les préréglages validés se rouvrent à E2.

Spec de E2 :

- Écarts entre le plan V3 (`docs/carte/Xiguan.md`) et le cahier, à régler avec le porteur à l'ouverture de E2, en une seule modification du cahier :
  - Lieux : le plan a quai, halle aux poissons, entrepôt, ateliers, logis, cour au banian, restaurant, place, marché à mezzanine, auberge, trois passerelles, escaliers A à D. Le cahier § 4 cite arcades, marché noyé, balcons, station de pompage, tour, et la vanne en extension : plus de tour, de station ni de halle noyée.
  - Critère « tour visible depuis chaque carrefour » (§ 6) : sans tour, à remplacer par un repère par lieu (grue du quai, banian, bannière, linge).
  - Eau : le canal borde la carte, la pluie et les flaques font l'ambiance ; l'eau ne décide plus des trajets. Vision § 1, zone à coût § 5, points ouverts « Eau » et « Vanne » à revoir.
  - Ennemi devant une construction : le plan dit « comparer le temps du détour au temps de destruction », le porteur a confirmé cette règle le 2026-12-24.
  - Un « démolisseur » apparaît dans le plan ; le cahier n'a que le rapide et le blindé lent.
  - Arène de E2 : le plan propose place, escalier A, pont de l'auberge et escalier B ; le cahier dit « arcades + marché ».
  - Emplacements proposés par le plan : tourelle sur la terrasse B, fenêtre des logis C, mur à la baie de livraison D.
  - Critères candidats : aucun cul-de-sac, pas de couloir forcé de plus de 10 m sans alternative, rejouer la même vague selon trois stratégies à budget égal.
  - Rendu (pluie, sol mouillé, ombres précalculées, étalonnage) : propositions pour E3 ; le cahier § 5 dit « couleurs de sommets évaluées à E3 ».
  - `GUIDE_NIVEAUX.md` parle encore de la tour, de l'eau du marché et de la halle à vider : à aligner sur le plan.

- Balayage du déplacement : à écrire dans le premier ticket de E2 qui touche `src/partie/physique.ts` ou l'arène. Un fichier de test, trois invariants sur une liste de pavés quelconque (aucun mur traversé, pas de suspension durable sans sol, aucun pas sans déplacement en terrain libre), commande `npm run balayage`, hors du hook pre-commit.
- Tests qui recopient les valeurs de sensation (`deplacement.test.ts`, `arme.test.ts`, `ennemis.test.ts`, tableaux « recopié à la main ») : les faire lire dans les préréglages du code au premier ticket qui y touche (`WORKFLOW.md` § 4).
- Ennemis lents et en forme de boules (porteur, 2026-12-24, `IDEES.md`) : revoir avec lui la liste des ennemis du cahier, le nom « ennemi rapide » (glossaire, code) et le signal d'arrêt « promenade infinie ».
- Construction : trois modules de E1 se rouvrent. `src/partie/navigation.ts` (maillage en une tuile, fait une fois), `src/partie/physique.ts` (blocs de collision créés une fois ; un seul lancer de rayon sans filtre pour les balles, le coup de l'ennemi et ses pieds, à dédoubler pour « balles oui, corps non »).
- À l'ouverture de E2 : reporter dans le cahier la règle « l'ennemi compare détour et destruction » (décidée le 2026-12-24) ; faire confirmer au porteur les choix de l'auteur listés au même endroit, et trancher le coup au corps à corps à travers la barricade.
- Mineurs de la revue du cahier v0.5 : définir le robot économe et l'ordre de dépense du campeur ; hors de la fourchette 10 à 50 %, on corrige les prix, pas le seuil, mesuré sur le préréglage retenu ; journal avec le prix de tous les achats ; « Ce que tu valides » de E2 reprend les emplacements reconnus ; une barricade cassée pendant la mesure ; glossaire à mettre à jour (replacement, mur, emplacement, barricade, tourelle, socle, objet cassable).
- Pour E4 : effet d'une explosion sur une construction ; faire reconnaître aussi chaque objet cassable. Pour E5 : cible de l'ennemi entre joueur et tourelle, socles atteignables, projectile du cracheur et barricade, tour visible murs posés.
- Robot coureur : ajouter une durée plafond, il ne « termine » jamais une vague s'il ne tue pas.
- Simulation : 1 000 parties par robot ou au total, préréglage de difficulté utilisé, sens de « tout est acheté » pour les achats répétables, délai minimal entre signal et dégât.
- Journal : rang de la partie, point d'achat de chaque achat, relance suivie sur la séance.

À dire au porteur le moment venu :

- Les remarques « Gênant » n'ont pas de voie de correction hors de la procédure « Changements ».
- À E7, il regarde jouer les cinq joueurs extérieurs (cahier § 6), ce que la règle 8 ne dit pas.

Autres : `WORKFLOW.md` § 6 ne décrit pas les tours courts de E1 à E3 ; « Ce que tu valides » ne cite la mesure qu'à E1 alors qu'elle vaut à chaque étape.

## Verdicts

Revue socle (`CLAUDE.md`, `WORKFLOW.md`, hook) : PASS le 2026-12-23, à la quatrième passe.

Revue réglage des skills (`CLAUDE.md`, `WORKFLOW.md`, `docs/agents/`) : PASS le 2026-12-23, à la deuxième passe. Mineurs laissés ouverts :

- `WORKFLOW.md` ne dit pas quand l'issue d'une spec se ferme.
- `docs/agents/issue-tracker.md:22` : le champ `authorAssociation` de `gh pr list` est refusé par `gh` ; sans effet tant que le drapeau PR reste à `no`.

Revue cahier v0.4 (et phrase de `WORKFLOW.md` sur l'hébergement) : PASS le 2026-12-23, à la troisième passe.

Revue cahier v0.5 (construction et destruction) : FAIL puis PASS le 2026-12-23, à la deuxième passe.

Revue cahier v0.6 (décisions du 2026-12-24, plan V3 ; cahier, `GUIDE_NIVEAUX.md`, `DECISIONS.md`, `IDEES.md`) : FAIL puis PASS le 2026-12-24 (revue complète, un bloquant : prix du changement faux sur le bouton de copie et muet sur E5 et E6 ; vérification limitée n° 1, PASS). Les mineurs des deux passes sont corrigés, documents seulement, sauf : le plan demande un « bruit distinct » à la rupture d'une barricade, à trancher avec le porteur dans la spec de E2.

Revue méthode après la rétrospective de E1 (`WORKFLOW.md`, `docs/agents/sceptique.md`, lignes du 2026-12-24 de `DECISIONS.md`) : FAIL, FAIL puis PASS le 2026-12-24 (revue complète, six bloquants ; vérification limitée n° 1, un bloquant ; vérification limitée n° 2, PASS). Les cinq mineurs du PASS sont corrigés, documents seulement. Le porteur a accepté le 2026-12-24 les deux règles proposées par l'auteur (`DECISIONS.md`) : une valeur de sensation changée à sa demande sans ticket ni sceptique, et un ticket arrêté à la troisième vérification limitée, livré avec son défaut annoncé et une question fermée.

Revue livraison E1 : PASS le 2026-12-24, sur `f00e1d5`. Critères C1 à C30 rejoués sur `fd8b68b` (PASS, après un FAIL sur `ff0c639` dû au seul ticket #3) ; physique (C4 à C7, C13, C19) et jeu construit rejoués sur `e41921b` puis `f00e1d5` (PASS). Le hook pre-commit est actif depuis (types et tests lancés au commit `f20a5fa`). Capture de la souris, son entendu et rythme des images : confirmés par le porteur le 2026-12-24 ; copie réelle du résultat : non essayée, le porteur n'en veut pas.
