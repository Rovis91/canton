# État du projet

Mis à jour le 2026-12-25.

## Où on en est

**E2 (boucle en arène) est validée par le porteur le 2026-12-25 (« C'est bon, validé », après la seconde livraison) : étiquette git `E2-validée`, issue #10 fermée.** Reste de E2 : la mise en ligne, qui attend son mot et son réglage (`docs/MISE_EN_LIGNE.md`) ; ses réponses sur « courir en rond » et les touches d'achat ; le nettoyage du cahier § 8, à faire quand la branche de E3 rejoint `main` (elle modifie le cahier, et toute modification du cahier passe par le sceptique). Historique : **elle a été livrée au porteur le 2026-12-25 ; il a joué et rendu ses retours le jour même ; ils sont traités (section « Retours de livraison de E2 », juste dessous : tickets #21, #22 et #23 fermés sur un PASS) et la version corrigée lui est relivrée le 2026-12-25, à rejouer.** Spec : issue #10 de `Rovis91/canton` (ouverte jusqu'à sa validation) ; tickets #11 à #20, tous fermés sur un PASS. Rien n'est en ligne : la publication attend deux gestes que lui seul peut faire (`docs/MISE_EN_LIGNE.md`).

### Retours de livraison de E2 (2026-12-25)

Ses mots sont dans `DECISIONS.md` (cinq lignes du 2026-12-25). Tri (`WORKFLOW.md` § 6, point 5) :

- « 2 types d'ennemis et pas 3 » : réponse faite dans la conversation (deux types à E2 selon le cahier § 4 et § 7, même comportement, le démolisseur à E5). Il n'a pas dit si c'est Bloquant, Gênant ou Idée : traité comme une question.
- Barricades « beaucoup trop faibles », « comme un mur » : solidité ×5, sans ticket (`702b616`). Question fermée posée au porteur le 2026-12-25 (jamais cassée, ou cassable et plus solide) : **il répond « Cassable, plus solide »** (relayé par la session mère). L'état actuel reste, pas de ticket « mur ».
- Munitions « au moins les doubler » : réserves ×2, sans ticket (`702b616`). Total porté ×1,8 (chargeurs inchangés), dit au porteur.
- Armes toutes portées : cahier v0.7, amendement 1 de la spec (commentaire de #10), ticket #21, codé (`b830916`), relu PASS et fermé le 2026-12-25. Mineurs laissés : le mot « seconde » reste dans l'option d'essai `seconde` de `creerPartie` et dans des noms de tests ; le rang à prendre est calculé avant l'achat du même pas (un robot reprend l'arme achetée au pas suivant) ; titre du test de l'économe (« jamais achetés ») ; journal relu à chaque pas pour la dernière arme achetée ; `vider` et `ORDRE` recopiés dans les tests. Le test du sceptique sur la boîte est ajouté (`src/partie/robot-boite.test.ts`).
- Aucune apparition sous ses yeux : cahier v0.7, amendement 1, ticket #22, codé (`919cac2`), relu PASS à la troisième vérification limitée et fermé le 2026-12-25 (revue complète FAIL : boule visible par-dessus un étal ; vérification n° 1 FAIL : derrière un montant de porte ; n° 2 FAIL : debout sur une entrée ; n° 3 PASS sur `31b5bd4`). « Voir » une entrée = voir l'un des points d'une grille posée à chacune de ses neuf places, à moins de 65° de l'axe de la vue en plan ou à moins de 2 m. Mineurs laissés : la largeur de la grille (18 cm) et la valeur de 65° ne sont tenues par aucun test ; une fente plus étroite que la grille peut montrer un bout de boule (`shortcut:` dans `ennemis.ts` ; balayage de l'auteur sur la grille à 18 cm : 77 cas sur 875 000, au plus 12 % d'une silhouette à 29 m) ; le jeu construit n'a pas été rejoué dans le navigateur sur la dernière correction ; l'erreur « pas d'entrée de ce rang » est levée plus tôt qu'avant ; un ennemi peut apparaître juste derrière le joueur, à plus de 2 m (c'est la règle).
- Simulation de référence sur le code amendé : ticket #23 (C45). Première série sur `5fb0e5c` : seuil « 0 replacement » manqué deux fois sur 3 000 parties. Deux causes prouvées et corrigées : vers un joueur d'un autre niveau, la demande de trajet partait d'une recherche à vol d'oiseau et envoyait l'ennemi par le mauvais escalier (`2cb067e`) ; l'attente de son tour se lisait au seul pas du jugement, et la file était replacée à tort juste après la mort de celui qui frappait (`540e255`, amendement 1 complété, choix de l'auteur à montrer au porteur). Seconde série sur `540e255` : tous les seuils tenus (`docs/recherche/simulation-e2.md`, `9ba933e` : vague de mort médiane 7, 7 et 5 ; 0 replacement ; 0 partie qui finit la vague 10 ; campeur : 18 % de l'argent en constructions). Balayage : 0, 0, 0. Relu PASS et fermé le 2026-12-25 (verdict en commentaire de #23 ; le sceptique a rejoué 2 000 des 3 000 parties, identiques à la note). Mineurs traités : test du sceptique sur la condition « chemin complet » ajouté, glossaire, amendement (« lui compris »), commentaire de `outils/simulation.ts`. Mineurs laissés : la condition de niveau de la demande de trajet (`navigation.ts`, `viser`) n'est tenue par aucun test, et le champ `targetReplan` de Detour s'écrit hors de toute documentation (usage lu dans la source, `docs/recherche/navigation-constructions.md`) : à relire à chaque mise à jour de `recast-navigation` ; un ennemi qui a lui-même attaqué est replacé entre 5 et 10 s après sa dernière attaque au lieu de 0 à 5 ; la borne exacte des 5 s de la fenêtre n'est pas tenue (une fenêtre doublée rougit) ; `ennemis.test.ts` recopie 299, 300 et 0,5 ; trois commits pour ce ticket (deux causes et la note) ; le campeur n'a été rejoué par le sceptique que sur 150 graines.
- « Les ennemis suivent le bruit », pour une V2 : `IDEES.md`.

Choix de l'auteur de l'amendement 1, à montrer au porteur à la prochaine livraison : un achat de munitions remplit toutes les armes pour un seul prix ; ordre fixe pistolet, pompe, assaut ; molette en boucle, un cran vers le bas pour l'arme suivante ; « voir » une entrée = 65 degrés autour de l'axe de la vue et aucun pavé entre les deux ; si toutes les entrées sont vues, la plus éloignée ; le robot tient la dernière arme achetée. Le prix du changement (cahier § 8) lui est montré en même temps.

Autres points de la journée : la copie de travail de E3 vit dans `.claude/worktrees/` ; ses tests doublaient la suite de `main`, `vite.config.ts` les exclut (`93fcd5d`). `npm test` : 396 tests, 22 à 28 s selon la charge, plus de 30 s quand une autre session charge la machine (C1 à remesurer au calme). Le porteur a aussi dit, dans la session mère : ennemis habillés en goules et travail de son dès E3 (voir la section E3 de la branche de E3).

Choix de l'auteur ajouté par le ticket #23, à lui montrer aussi : un ennemi qui attend dans une file n'est pas compté « coincé » tant que quelqu'un a frappé leur cible dans les 5 dernières secondes.

Questions de la première livraison restées sans réponse : « courir en rond », touches d'achat dans le carré de l'armurerie, réglage GitHub Pages.

E1 (stand de tir) est validée par le porteur le 2026-12-24 : étiquette git `E1-validée`, issue #1 fermée, préréglages B et B, sprint à 11 m/s, ennemi à 4 m/s.

Ce que contient la livraison de E2 : l'arène en blocs (place, halle avec mezzanine et escalier, pont, terrasse et second escalier, rue du canal) ; dix vagues écrites puis la dixième en plus dur ; boules lentes et boules blindées qui préviennent avant de frapper, contournent ou cassent ; vie, armure, argent, mort, « Rejouer » ; deux points d'achat (armurerie, infirmerie), trois armes, trois atouts, munitions lâchées ; trois emplacements de barricade à poser et réparer à l'intermède ; trois difficultés A, B, C ; journal des parties exportable ; mesure des images en retard dans l'arène ; robots (`?robot=20` pour le circuit, `?robot=econome|campeur|coureur&vitesse=8` pour une partie) ; `npm run simulation`, `npm run balayage`, `npm run journal`. Lancement : double-clic sur `Lancer Canton.cmd`. Mode d'emploi du porteur : `docs/MODE_D_EMPLOI_E2.md` (il remplace `docs/MODE_D_EMPLOI_E1.md`, gardé pour mémoire, qui décrit un jeu qu'on ne peut plus lancer).

## Fait

- Cahier des charges v0.4, relu par un sceptique (verdicts en bas). Note du panel : `recherche/2026-12-23-panel-feuille-de-route.md`.
- Blender 5.3.1 vérifié : export GLB sans interface.
- Méthode de travail, `CLAUDE.md`, hook de rappel des versions. Le hook est vérifié dans une session ouverte sur ce dossier : rappel sur `npm install three`, silence sur une commande neutre.
- `/setup-matt-pocock-skills` fait : specs et tickets en issues GitHub sur `Rovis91/canton` (public), choix du porteur à la place du suivi local. Dossier relié au dépôt (`origin`). Les cinq étiquettes de tri existent sur GitHub.
- E1 : recherche (`docs/recherche/`), installation, spec, six tickets implémentés, relus et fermés (issues #2 à #7, verdicts en commentaire), audit de fin d'étape (`ponytail-audit`, `ponytail-debt`) traité dans `6e7177a`, jeu construit vérifié dans un navigateur, livraison relue (verdict en bas). L'issue #1 (spec) est fermée depuis la validation du porteur.
- Rétrospective de E1 faite le 2026-12-24 à la demande du porteur. Méthode modifiée (`DECISIONS.md`, quatre lignes du 2026-12-24) : `WORKFLOW.md` et `docs/agents/sceptique.md`. Mesures : la nuit de E1 a duré 5 h 31, dont 2 h 56 de revues et de corrections après la fin du code.

## Prochaine action

E2 est ouverte le 2026-12-24. Réponses du porteur à l'ouverture (`DECISIONS.md`, cinq dernières lignes) : il valide la spec avant tout code, puis l'agent enchaîne seul jusqu'à la livraison ; ennemis de E2 = boule lente en nombre + boule blindée, démolisseur à E5 ; pas de coup à travers une barricade debout ; choix de l'auteur du cahier v0.5 confirmés ; arène, repères, eau et bouton « Copier » repris de son plan V3 et de sa demande.

Où en est E2 le 2026-12-24 :

1. Cahier v0.6 : fait, relu, commité (`5ac3102`), glossaire mis à jour.
2. Recherche de E2 : quatre notes dans `docs/recherche/`, chacune relue (verdict en fin de fichier), commitées (`6d2dd6d`) : `navigation-constructions.md`, `rapier-constructions.md`, `hebergement.md`, `simulation.md`.
3. Spec de E2 : issue #10 de `Rovis91/canton`, sans l'étiquette `ready-for-agent` tant que le porteur ne l'a pas acceptée. Verdicts du sceptique en commentaires de l'issue : revue complète FAIL, vérification limitée n° 1 FAIL (arène), n° 2 PASS le 2026-12-24 ; les mineurs du PASS sont intégrés. Rien n'a été joué ni maillé : les constats d'arène sont du calcul sur les cotes.
4. Le porteur a accepté la spec le 2026-12-24, avec trois réponses (`DECISIONS.md`, trois dernières lignes) : les ennemis barrent, sans monter dessus ; aucun travail de son à E2 ; simulation sur un seul préréglage (B). Elles sont dans la spec ; l'étiquette `ready-for-agent` est posée.
5. Tickets de E2 : issues #11 à #20, lot relu (FAIL puis PASS le 2026-12-24, en commentaires de #10). Ordre : #11 réglages uniques et socle ; #12 arène, circuit, balayage ; #13 navigation, boules et boules blindées ; #14 vagues, intermède, vie et mort ; #15 armes, points d'achat, munitions ; #16 barricades ; #17 journal, export, mesure ; #18 robots et simulation ; #19 version de test en ligne ; #20 preuve dans le navigateur et mode d'emploi. Un ticket = un agent qui code (consignes communes reprises dans chaque consigne), puis un sceptique neuf ; le verdict va en commentaire de l'issue du ticket, qui se ferme au PASS.
6. Tickets #11 à #20 : tous relus PASS et fermés le 2026-12-25 (verdicts en commentaire de chaque issue ; #12, #13, #14, #16 et #17 après une ou deux corrections, aucun arrêt à la troisième). Simulation de référence : `docs/recherche/simulation-e2.md` (B, 3 000 parties, tous les seuils tenus).
7. Fin d'étape (`WORKFLOW.md` § 6) : audit et registre des raccourcis faits le 2026-12-25 (rien à corriger avant de livrer ; chaîne de chargement de modèle de E1 retirée dans `912942d`, retouches de rédaction dans `d75ea3a`) ; rejeu des critères par un sceptique sur `d75ea3a` : FAIL, un bloquant (un joueur qui fait des pas de côté sur le pont ou la galerie sud de la mezzanine n'était jamais rejoint, la vague ne finissait pas ; C13 ne teste qu'un joueur immobile, aucun robot ne reste en mouvement à l'étage). Première correction `f2a197c` (un trajet redemandé par ennemi tous les quinze pas au plus, `navigation.ts`, `viser` ; test `src/partie/etage.test.ts`) : vérification limitée n° 1 FAIL (pont réparé, mais un ennemi proche visait une position vieille d'un quart de seconde : courir en cercle sur la place devenait plus sûr qu'avant). Seconde correction `4b67dc1` : le délai ne vaut que pour un trajet qui n'est pas trouvé au pas suivant (lu dans `agent.raw.targetState`) ; mesuré sur 21 situations, l'étage est réparé et le sol revient aux chiffres de `d75ea3a` ; vérification limitée n° 2 FAIL (sol revenu comme sur `d75ea3a`, 99 cas appariés ; mais avec 25 ennemis au sol, C vague 4, un long trajet met plus de quinze pas à être trouvé et n'aboutissait jamais : pont de nouveau intouchable). Troisième correction `216d574` : un trajet long n'est plus redemandé tant qu'il n'est pas trouvé (120 pas au plus), puis il est gardé 15 pas ; test à trente ennemis dans `etage.test.ts` ; simulation de référence relancée sur `216d574` (tous les seuils tenus, 0 replacement). Vérification limitée n° 3 sur `432acfc` : PASS le 2026-12-25 (verdicts en commentaires de l'issue #10 et en bas).
8. Retours du porteur reçus le 2026-12-25 : voir « Retours de livraison de E2 » en haut de ce fichier, qui dit où en est chaque ticket. Reste ensuite : ses réponses aux questions ouvertes ; ses autres retours (P1 à P10 du mode d'emploi), à trier selon `WORKFLOW.md` § 6 point 5 ; sa décision sur la mise en ligne ; puis l'étiquette `E2-validée`, la fermeture de l'issue #10 et le nettoyage du cahier § 8 (il dit encore « à trancher dans la spec de E2 » des points tranchés).
9. E2 validée par le porteur le 2026-12-25 : étiquette `E2-validée` posée et envoyée, issue #10 fermée. Non faits : la mise en ligne (pas de mot du porteur) ; le nettoyage du cahier § 8 (reporté à l'arrivée de la branche de E3 sur `main`, qui modifie aussi le cahier, `DECISIONS.md` et ce fichier : à la fusion, garder les lignes des deux côtés).

Mineurs ouverts de la revue du ticket #11 (PASS) :

- Des tests restent calés sur une plage de valeurs de sensation sans recopier de nombre : `deplacement.test.ts` (« en terrain libre », rouge si la gravité passe à 22 ; « contrôle en l'air à 5 % », rouge si `tempsAccel` seul passe à 0,15), `arme.test.ts` (rouge si `delai` passe à 0,18), et six tests de `ennemis.test.ts` rouges si l'ennemi passe à 2 m/s. À recaler si le porteur change ces valeurs ; les tests d'ennemis sont réécrits au ticket #13.
- Plus de test qui échoue quand on les casse : le plafond du recul (`RECUL_MAX`, jamais atteint avec le pistolet), le tir coup par coup (`tirTenu`), l'inertie (`tempsAccel: 0`). À revoir au ticket #15 (fusil d'assaut, fusil à pompe), sinon retirer ces branches.
- Trois seuils de tests desserrés au ticket #11 : `arme.test.ts` « deux parties de même graine » (`> 1`), `ennemis.test.ts` impacts du circuit (`> 0`), `partie.test.ts` (`z < 7`).
- `GLOSSARY.md`, « Préréglage » : l'entrée emploie « réglage retenu » alors que « réglage » est dans ses mots à éviter.
- Le chargement de la partie par Node sans Vite n'est gardé par aucune commande : la simulation (#18) le gardera.
- `docs/recherche/vite.md` ne cite pas `@oxc-project/types` 0.163.0 → 0.164.0.

Mineurs ouverts des revues du ticket #12 (FAIL, puis PASS sur la correction `3c791aa`) :

- Saut de 1,40 m plus marche automatique de Rapier, qui joue aussi en l'air : le joueur monte sur un bloc jusqu'à 1,80 m. Défaut de E1, non corrigé (`rapier-constructions.md`, « Faits établis à la correction du ticket 12 »). Dans l'arène, le bas des garde-corps inclinés se franchit donc là où leur dessus est à 1,72 m ou moins.
- Tête contre un plafond, la vitesse verticale n'est pas remise à zéro : jusqu'à 20 pas collé sous le linteau du bout du pont.
- À l'arrêt au bord d'un pavé, l'axe dépassant de 0,10 à 0,19 m, le joueur dérive de 2 à 3 cm en 10 s puis tombe.
- Tests qui prouvent moins que leur titre : la condition de pente et la marge de 10 cm de `porte()` (`physique.ts`) et les sondes basses du détecteur de balayage ne sont tenues que par `npm run balayage`, pas par `npm test`.
- Cadre orange du pont : montant sud sans doute caché dans le mur sud de la halle (P5 le couvre). `?robot` est vu par les yeux du robot (murs de 8 m). Surplomb au pied des garde-corps inclinés : le joueur qui marche droit dessus s'arrête. Entrées nommées `E1` à `E5` comme les étapes ; « palier », « galerie », « pavé » absents du glossaire ; `penteNord` ne sert qu'à un test ; `horsDuDecor` ne reconnaît que les pavés `sol`.

Mineurs ouverts des revues du ticket #13 (FAIL, FAIL sur la correction `ce88de0`, PASS sur la deuxième correction `65f3a0b`) :

- Le joueur s'arrête encore une demi-seconde à une seconde, en poussant, dans trois situations où la règle de la spec ne laisse aucun glissement : coincé entre un mur et la marge de 5 cm d'un ennemi, entre deux ennemis, retombé d'un saut presque sur l'axe d'une boule. Il ne recule plus tout seul hors d'un coin entre deux ennemis. Sensation à juger en jouant.
- Entouré de huit ennemis, le joueur ne sort qu'en tuant ou en sautant par-dessus une boule.
- La demande nulle rapproche encore le joueur d'un ennemi de 0,1 à 0,3 mm par pas contre un mur de rampe (3 mm vus une fois en l'air, cause non établie) ; sans cumul, l'écart ne descend pas sous −0,1 mm au sol.
- `barrer` (`ennemis.ts`) consulte la physique jusqu'à 26 fois par pas quand le joueur est coincé : 0,5 à 0,9 ms en moyenne avec 30 ennemis, des pas isolés de 20 à 107 ms vus sur une machine chargée, sur l'ancien code comme sur le nouveau. Six de ses branches ne sont tenues que par un test contre une physique fabriquée.
- Laissés de la première revue : l'ennemi sans chemin garde sa cible sans test ; pas de test « groupe détruit » ; replacement de E1 encore en place (ticket #16).

Mineurs ouverts de la revue du ticket #14 (FAIL, PASS sur la correction `3c7ecea`) :

- La vie bornée à zéro n'a pas de test qui rougit (confié au ticket #15) ; `delai` est décrémenté hors vague, sans effet.
- Ajouts hors spec : une place d'entrée occupée par le joueur n'est pas libre ; à une entrée encombrée l'ennemi attend, et toute la file derrière lui.
- La limite de 30 ennemis en jeu n'est prouvée que par un test à vague fabriquée (16 au plus dans les parties jouées par script). En B, six boules tuent un joueur immobile en trois secondes environ : réglage au ticket #18.

Mineurs ouverts de la revue du ticket #15 (PASS sur `4958fae`, le 2026-12-25) :

- Gardes d'ordre qui lient des valeurs de sensation entre elles et peuvent rougir à un réglage (ticket #18) : `arme.test.ts` (une arme au moins atteint `RECUL_MAX`, tenu par le seul fusil d'assaut ; `delai > 3` ; `plombs > 1`), `achats.test.ts` (`don < reserve`, `tirees < don`, marges).
- Le 1,5 m du « même niveau » (`partie.ts`, `MEME_NIVEAU`) est un choix d'auteur, pas une valeur de la spec, et double `ECART_HAUTEUR` de `ennemis.ts`.
- Choix hors spec : un achat qui ne remplirait rien est refusé ; l'arme achetée vient en main ; une boîte ramassée réserve pleine disparaît sans rien rendre ; textes d'effet par article dans la liste.
- « Trop cher » prouvé sur 6 articles sur 8 (pas munitions ni soins, même chemin de code) ; la molette et l'affichage d'avant la première image n'ont pas de test automatique (vus au navigateur) ; noms `Portee` / `PORTEE` proches ; la branche « inertie » de `arme.ts` reste sans test.
- Le voile rouge du coup reçu traîne dans le volet de test caché (aucune image peinte) : artefact, 0,35 s dans un navigateur visible.

Mineurs ouverts des revues du ticket #16 (FAIL, FAIL sur `6085b38`, PASS sur `c1a9241`, le 2026-12-25) :

- « Au même niveau » pour frapper une barricade (`ennemis.ts`, `aPorteeDuVolume`) : le contrôle de hauteur n'a pas de test ; non rejoué en partie.
- Le recalcul des chemins au changement d'état d'une barricade (`change ||` dans `ennemis.ts`, `changements++` dans `navigation.ts`) n'a pas de test qui rougit ; à égalité exacte de temps, « le détour » n'est pas prouvé (n'arrive pas en jeu).
- Au pas où la vague finit, `etat.invite` dit encore `refus: 'vague'` pendant un pas. La percée rendue par la navigation peut dépasser le plus court chemin de 2,4 m au plus (approximation de Detour).
- Choix hors spec : la mesure des 5 s du replacement repart pour tous quand une barricade est posée ou tombe ; un ennemi épargné est rejugé 5 s plus tard ; les coups du même pas qui suivent la chute sont perdus ; noms d'emplacement de l'auteur (« pont de la mezzanine », « porte sud-ouest de la halle », « porte est de la halle ») ; messages « Barricade posée / réparée » et pourcentage du geste.

Mineurs ouverts des revues du ticket #17 (FAIL, FAIL sur `0e9f87f`, PASS sur `57b8c27`, le 2026-12-25) :

- Le journal ne porte pas les commandes pas à pas (poids) : une partie de robot se rejoue depuis décor, préréglage et graine, une partie jouée à la main ne se rejoue pas depuis son export.
- Sans test qui rougit : la remise à zéro des deux derniers tués (`morts = []`), le filtre `e.vise === null` du compte des signaux, deux des trois appels `inscrire()` de `navigation.ts`, « tout est acheté » si l'on ne compte que les deux dernières vagues ou si des munitions valaient une arme. Les points d'un coup paré par l'armure sont notés entiers (la spec ne tranche pas).
- `npm run journal` sur un fichier qui n'est pas du JSON : erreur brute. `lireJournaux` garde une entrée de stockage abîmée qui a un `rang` sans `vagues`. Deux onglets ouverts à la fois réécrivent chacun le stockage (lu, non rejoué).
- `src/partie/module-arcade.json` et `STAND_DE_TIR` restent : c'est le décor par défaut de `creerPartie`, et la moitié des tests s'y jouent.
- La relance n'est notée que par « Rejouer » ; un onglet fermé en plein jeu sans pause perd le journal de la partie en cours.

Mineurs ouverts de la revue du ticket #18 (PASS sur `876c635`, le 2026-12-25) :

- Le « 0 ennemi replacé » vaut pour des parties de robots qui s'arrêtent vers la vague 7 : avec des ennemis presque sans dégâts (robots tenant jusqu'à la vague 10), 9 replacements sur 48 parties malgré le réglage de navigation `7 | 16`. Un joueur qui tient les vagues 8 à 10 n'est pas couvert ; à reprendre à E4 ou E5.
- Préréglage A hors seuils pour les robots (économe et campeur finissent la vague 10 dans 9 parties sur 10) : le garder demande de régler sa table, donc un ticket. C (101 parties) tient les seuils.
- Tests des robots : le coureur qui n'achète rien et l'adresse commune (rotation, délai de réaction) n'ont pas de test qui rougit.
- `outils/simulation.ts` : quartiles affichés avec un point, « vague 10 » en dur dans un texte, pas de fichier écrit si le rejeu diffère ; un robot marche droit dans une barricade debout pour une boîte de munitions derrière elle (lu, non observé).

Mineurs ouverts de la revue du ticket #19 (PASS sur `c85ac01`, le 2026-12-25) :

- Le flux de publication n'a jamais tourné : `npm ci`, tests et construction sous Linux, envoi, publication et adresse publique restent à voir au premier lancement, après les réglages du porteur (`docs/MISE_EN_LIGNE.md`). Le second relevé de C42 (jeu vu en ligne) ira alors en commentaire de l'issue #10.
- Vite refuse deux `vite preview` sur le même projet : `Lancer Canton.cmd` ne démarre pas tant qu'un serveur d'essai d'un agent tourne (`canton-construit` ou `canton-sous-dossier` de `.claude/launch.json`). Arrêter tout serveur d'essai avant de rendre la main.
- Le test « le flux ne se lance qu'à la demande » ne lit que `en-ligne.yml` ; le tableau des 64 bibliothèques Rust de `public/licences-autres.txt` n'est pas gardé par un test ; leurs versions sont estimées (Rapier ne publie pas de `Cargo.lock`), la liste est une borne haute.
- Le « + » du numéro de version ignore les fichiers non suivis (sans effet sur une publication).

Mineurs ouverts de la revue du ticket #20 (PASS sur `d75ea3a` pour le texte, joué sur `424c8e4`, le 2026-12-25) :

- Le mode d'emploi fait plus d'une page (environ 1 700 mots, 800 pour celui de E1) ; la question P4 tient en une phrase longue.
- `npm test` : 13 à 16 s machine calme, jusqu'à 29 s quand d'autres agents chargent la machine, pour une limite de 30 s (C1). À surveiller à E3 : sortir les tests les plus lents du hook s'il le faut.
- Non vus dans un navigateur par les agents : une boîte de munitions ramassée à la main (vue chez le robot campeur), le saut par-dessus une boule, la difficulté A jouée.

Audit de fin d'étape E2 (2026-12-25), à noter pour la suite :

- `?vitesse=8` accélère aussi une partie jouée à la main, sans que le journal le dise ; `window.canton` laisse modifier la partie depuis la console du navigateur. Sans effet pour le porteur ; à fermer avant d'envoyer le lien à des joueurs extérieurs dont on compte les journaux (E5), au plus tard à E7.
- `afficherEtat` (`main.ts`) réécrit ses textes à chaque image, dont trois zones `role="status"` : à n'écrire que si le texte change, quand l'accessibilité entre dans une étape.
- `en-ligne.yml` compare `version.txt` aux sept premiers caractères du commit ; git peut en donner huit si sept sont ambigus : à savoir si la publication échoue sur cette ligne.
- Registre des raccourcis (`shortcut:`), sept : cas non vus par le hook de rappel des versions ; `balayage.ts:38` (obstacles plus fins que 0,5 m : les dalles de l'étage font 0,4 m, risque de fausse alerte de l'outil, à resserrer à E4) ; `navigation.ts:96` (62 surfaces au plus, garde à poser à l'ouverture de E4) ; `partie.ts:475` (pose sans regarder les ennemis, tant qu'on ne construit qu'à l'intermède) ; `physique.ts:17` (pentes de 30° à 34,8°, à revérifier à E4) ; `physique.ts:121` (contournement du contrôleur de Rapier 0.21.0, à sa prochaine version).

Dit au porteur à la livraison de E2 (mode d'emploi, « À savoir avant de jouer », et message de livraison) : la difficulté A est très clémente (les robots y finissent presque toujours la vague 10), la garder demande un réglage ; « tout acheter avant la vague 10 » n'est empêché que par une marge d'argent (60 en B), tenue par un test ; dans le carré de l'armurerie, la touche 1 achète le fusil à pompe au lieu de reprendre le pistolet (c'est la lettre de la spec ; la molette change d'arme) : le garder ou changer les touches d'achat ? ; les ennemis ont des règles de groupe ajoutées hors spec (`DECISIONS.md`) ; les préréglages A et C ne sont joués par aucun robot ; une partie jouée à la main s'exporte mais ne se rejoue pas ; les trois armes ont le son de E1.

Mineurs ouverts du rejeu de fin d'étape E2 (PASS à la vérification limitée n° 3, `432acfc`) :

- `navigation.ts`, `viser` : trois propriétés tenues par le code, par aucun test (mutants verts) : la surface fermée ou rouverte passe avant la garde du trajet long ; `arreter` et `placer` remettent `demande` à zéro ; le plafond de 120 pas (jamais atteint : attente la plus longue mesurée, 23 pas). Deux tests à écrire ; sondes `arret.ts` et `barricade.ts` du relecteur à refaire, elles étaient dans le dossier temporaire.
- `docs/agents/sceptique.md`, recette du navigateur, étape 2 : dans le volet caché, `requestAnimationFrame` remplacé par un `setTimeout` ne fait plus avancer le jeu (cause non établie). Ce qui a marché : une horloge par `Worker` (`setInterval(() => postMessage(0), 16)`) qui vide une file de rappels, `document.hidden` forcé à `false` et `visibilityState` à `'visible'` avant de charger la page. À reporter dans la recette à l'ouverture de E3 (changement de méthode : `DECISIONS.md`).
- Boucle au sprint place → escalier B → pont → mezzanine → escalier A → place, B vague 5 : le joueur meurt plus tard qu'avant la correction (19 à 25 s → 40 s) ; aux vagues 1 et 3 c'est l'inverse (vivant à 300 s avant, mort en 19 à 65 s après).
- `npm test` : 28 à 31 s machine « au repos » d'après le dernier relecteur, pour une limite de 30 s (C1) ; 13 à 16 s mesurés plus tôt le même jour sur le même code à trois tests près. À mesurer machine vraiment calme à l'ouverture de E3 ; si la marge manque, sortir du hook les tests les plus longs.
- `?robot=econome|campeur|coureur` joue à la difficulté retenue dans le navigateur, pas en B : la comparaison avec la simulation ne vaut que si le navigateur est resté sur B.
- Difficulté A, campeur, graine 2 avec sauts : 0 coup reçu en dix vagues (relevé de la vérification n° 1) ; à montrer au porteur s'il garde A (signal « recoin imprenable »).

Question fermée au porteur, posée à la livraison de E2 : au sol, courir en rond sur la place permet de tenir très longtemps sans être touché (boules à 4 m/s, sprint à 11 m/s ; par exemple B vague 1, cercle de 3 m au sprint : vivant à 300 s, 3 coups ; 14 survivants à 300 s sur 55 cas). C'est le signal d'arrêt « promenade infinie » du cahier. Existait avant les corrections, inchangé par elles. Les ennemis doivent-ils couper la route du joueur (viser devant lui), ou accepte-t-il qu'on tienne en courant en rond ? Sa réponse « couper la route » est un ticket de E2 (« Bloquant »).

Guide à double-cliquer pour la mise en ligne (`mattpocock-skills:wizard`) : écrit mais ni essayé ni commité, le garde-fou de l'application ayant refusé son essai à blanc puis sa retouche ; il est hors du dépôt, dans le dossier temporaire de la session (`scratchpad\guide-mise-en-ligne\`), donc perdu si la session est effacée. `docs/MISE_EN_LIGNE.md` suffit ; à refaire si le porteur le demande.

## En attente du porteur

- **E2 validée le 2026-12-25.** Il lui reste à dire : s'il veut la version de test en ligne (`docs/MISE_EN_LIGNE.md`) ; « courir en rond » (les ennemis doivent-ils couper la route ?) ; si les touches d'achat lui conviennent. Ses réponses P1 à P10 du mode d'emploi n'ont pas été données une à une.
- **Seconde livraison de E2 le 2026-12-25, après ses retours (validée)** : il rejoue la version corrigée (armes toutes portées, touches 1, 2, 3 et molette ; aucune apparition sous ses yeux ; barricades cinq fois plus solides ; réserves doublées) et dit si ses cinq retours sont levés ; les choix de l'auteur de l'amendement 1 lui sont montrés (liste plus haut). Non rejoué dans un navigateur après les tickets #22 et #23 : seuls les tests, la simulation et la construction sont passés.
- **Livraison de E2 faite le 2026-12-25** : il joue avec `Lancer Canton.cmd` en suivant `docs/MODE_D_EMPLOI_E2.md`, répond à P1 à P10, à la question « touches d'achat dans le carré de l'armurerie » et à la question « courir en rond » ci-dessus ; il décide de la mise en ligne (`docs/MISE_EN_LIGNE.md` : deux gestes que lui seul peut faire, ou son accord pour que l'agent lance la publication après le premier réglage). `IDEES.md` est à relire avec lui (deux idées en attente : champ de vision élargi au sprint ; sons de touche, de mort, de rechargement, reportés par sa décision « tout le sound design plus tard »).
- Retours du porteur le 2026-12-24, après avoir joué : déplacement B retenu, tir B retenu (`DECISIONS.md`) ; 0 % d'images en retard sur sa machine ; son du tir entendu (casque) ; capture de la souris et pause : oui ; bouton « Copier le résultat » : pas besoin (`IDEES.md`) ; il a joué quelques minutes, pas dix ; aucun signal d'arrêt rapporté (la liste lui a été expliquée). Seule remarque : sprint « beaucoup trop lent », corrigé par le ticket #8 (relu PASS et fermé le 2026-12-24, verdict en commentaire de l'issue), à rejouer par lui.
- Deuxième retour le 2026-12-24 : sprint à 11 m/s « déjà mieux » ; ennemi trop rapide, il veut des ennemis assez lents, sans doute en forme de boules (`IDEES.md`, `DECISIONS.md`). Ennemi passé à 4 m/s par le ticket #9 (relu FAIL puis PASS et fermé le 2026-12-24, verdicts en commentaire de l'issue).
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
- Avec un seul ennemi à 4 m/s, le joueur le distance en marchant : le stand de tir n'a plus de danger tant qu'on bouge.
- Mesure : si l'onglet est caché pendant la seconde de préparation, l'annulation est manquée.
- Tests : la marge de 5 cm et la condition `auSol` de la ligne de `physique.ts` qui retire la poussée vers le bas ne sont fixées par aucun test ; la cible gardée par l'ennemi quand la navigation ne trouve pas de point n'a pas de test ; `RETARD_MS` n'est encadré qu'entre 20 et 20,1 ms ; tolérance des pieds du robot non fixée.
- Registre des raccourcis : tenu à jour dans la liste de l'audit de fin d'étape E2, plus haut.
- Entorses au cycle, notées dans `DECISIONS.md` : tickets 2 à 4 codés pendant la revue de la spec ; `99efb46` mêle le ticket 5 et des corrections.

## À reprendre dans les specs (mineurs de la revue du cahier)

Spec de E1 (les trois points sont repris dans la spec, issue #1) :

- Le site construit par Vite ne s'ouvre pas par double-clic : prévoir un lanceur pour le porteur, ou mettre en ligne dès E1.
- Mesure : rendu en 1920×1080 plutôt que fenêtre (une page ne peut pas se redimensionner) ; consigner la carte graphique et la fréquence de l'écran avec le chiffre.
- Sprint, saut, viser et recharger entrent à E1, sinon les préréglages validés se rouvrent à E2.

Spec de E2 : tous les points de cette liste sont repris dans le cahier v0.6 ou dans la spec (issue #10, « Notes »). Restent pour les étapes suivantes :

- Pour E4 : effet d'une explosion sur une construction ; faire reconnaître aussi chaque objet cassable. Pour E5 : cible de l'ennemi entre joueur et tourelle, socles atteignables, projectile du cracheur et barricade, tour visible murs posés.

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

Revue livraison E2 : PASS le 2026-12-25, sur `432acfc` (revue complète de `d75ea3a` : FAIL, un bloquant, joueur mobile à l'étage jamais rejoint ; vérification limitée n° 1 de `166e16e` : FAIL, sol plus sûr qu'avant ; n° 2 de `e8a87a5` : FAIL, pont de nouveau intouchable avec 25 ennemis ; n° 3 de `432acfc` : PASS). Critères C1 à C44 rejoués sur `d75ea3a`, tenus sauf la règle que cite C13 ; le code n'a changé depuis que dans `navigation.ts` (`viser`) et par l'ajout d'`etage.test.ts`. Non vérifiable avant les réglages du porteur : la publication en ligne (C42, second relevé).

Revue cahier v0.7, amendement 1 de la spec de E2 et lot #21–#23 : FAIL puis PASS le 2026-12-25 (revue complète de `0a76915` : deux bloquants, C45 sans ticket relu et retour sur les barricades traité sans question au porteur ; vérification limitée n° 1 de `396c006` : PASS). Mineurs du PASS traités dans les tickets ; restent : blocages entre tickets écrits dans le texte seulement, « n'apparaît jamais » en raccourci aux lignes 4 et 141 du cahier.

## E4

**Livré au porteur le 2026-12-25, à essayer : le jeu de E2 dans le quartier en blocs** (ticket #38, `Lancer Canton E4.cmd`, port 4194, `docs/MODE_D_EMPLOI_E4.md`). Il a accepté la page de propositions et demandé ce jouable avant le reste (`DECISIONS.md`) ; la spec #32 vaut PASS par son « continuer ». Fait dans #38 : décor `XIGUAN` (`src/partie/xiguan.ts` : retouche de D, départ, sept entrées, deux points d'achat, quatre emplacements), vagues du quartier dans `decors.ts` (celles de l'arène, entrées changées : `shortcut:`), `DECOR_DU_JEU = xiguan`, `DECOR_DES_OUTILS = arene` (simulation et balayage : les robots ne connaissent pas le quartier), caméra à 260 m. Vérifié : 420 tests, jeu construit, vague 1 jouée dans le navigateur (ennemis arrivés, coups reçus). Relecture de #38 : PASS le 2026-12-25 (14 ennemis arrivés depuis les sept entrées vers 20 endroits, dix vagues en B sans erreur, barricades qui ferment, D retouché monté et descendu). Mineurs corrigés : phrase du lanceur, « Retours au départ » à l'écran, vague 1 dans le dos dite au mode d'emploi. Mineurs laissés : le test de liaison ne prouve pas qu'une barricade ferme (C18, ticket à venir) ; trois places d'apparition sur neuf sont contre un mur à chaque entrée ; barricades de 3 m sous des ouvertures de 4,18 m (cote de la spec) ; `npm test` mesuré une fois à 34 s. Pas fait : coût d'affichage mesuré, ennemis debout, hors d'atteinte, cassables, portique, mesures C32 à C37, simulation de référence. À attendre : ses réponses aux six questions du mode d'emploi.

**Premier essai du porteur le 2026-12-25 : 6/10, retouches faites (ticket #39).** Ses demandes sont dans `DECISIONS.md`. Tout est dans `retoucher` (`src/partie/xiguan.ts`, tables `REFAITS` et `AJOUTS`, puis les bandeaux) ; son fichier n'est pas touché ; 266 blocs deviennent 341. Fait : sillon comblé (bandeau de mur sous chaque mur d'étage et garde-corps épais, seuils aux bords ouverts), six toits (`roof`, sorte nouvelle), brèches de 3 m au toit-terrasse (mur ouest, z 28 à 31) et à l'auberge haute (mur nord, x 97 à 100), balcon devenu galerie de 3 m et palier, passerelle Ouest de 3 m, poutres et piliers sous les ponts Est et Nord, six piliers sous la terrasse, murs d'étage sans appui retirés ou changés en garde-corps. Vérifié : 424 tests (quatre nouveaux, chacun trouve le défaut sur le plan nu), 14 ennemis arrivés au contact à dix endroits retouchés, vues dans le navigateur. Relecture de #39 : PASS le 2026-12-25 (commit `e990eeb` ; `9b1ba55` non relu). Mineurs : la phrase sur l'auberge haute corrigée ; par la brèche de l'auberge haute, un sprint sauté atteint le toit de la halle aux poissons (dit au porteur) ; angle sud-est de l'auberge haute et bord est du palier B sans garde-corps dans son plan (dit au porteur, non touché) ; encoche sombre du poteau `post_mezz_5` à l'angle du marché. Connu : les toits plats des ateliers, du restaurant et de la halle sont à 4,5 m, donc de nouveaux abris possibles tant que la règle « hors d'atteinte » n'est pas faite (celui du restaurant s'atteint déjà de la mezzanine) ; le premier écran après chargement de la page d'essai est noir (page jetable, supprimée). Pas fait : élément central de la place (remis par le porteur), toits en pente, mesure du coût d'affichage.

**Cahier v0.12 de la session de E3 (commit `a523bbd` sur `origin/claude/e3-echantillon-de-style-3fe707`, pas fusionné), décidé par le porteur le 2026-12-25 : le joueur vient de l'autre rive par un câble ; la commande au panier remplace les points d'achat ; la partie et chaque relance démarrent au pied de la grue du quai.** Fait ici : une grue en blocs sur le quai (mât en 63 ; 4,4, flèche vers l'eau), le départ à son pied (60 ; 9), le circuit de mesure sur le quai, les premières vagues par les deux bouts du quai (`DU_QUARTIER` dans `decors.ts`). **Commande au panier faite dans le quartier (ticket #45), sur le « Oui, dans E4 » du porteur et ses quatre réponses (`DECISIONS.md`).** Le panier est un point d'achat de plus (`ARTICLES.panier` dans `achats.ts`, neuf articles dont `kit`), posé dans `XIGUAN.pointsDAchat` au pied de la grue ; l'armurerie et l'infirmerie sortent du quartier. Dans `partie.ts` : le papier (inscrire paie, rayer rend), `etat.panier` (`enRoute`, `arrivee`), `etat.kits`, les événements `rature` et `livraison` ; dans `construction.ts`, `enKit` (pose au kit, pas de réparation). L'arène garde les règles de E2 : deux règles d'achat vivent côte à côte tant que la simulation et les robots jouent l'arène (dette : les robots ne savent pas commander au panier ; à lever avec la simulation de référence du quartier). Relecture sceptique de `9e9f55b` : FAIL le 2026-12-25 (quatre bloquants : la règle « tout attend une vague » sans test qui rougit ; munitions inscrites impossibles à rayer une fois l'arme rayée ; soins appliqués avant le Cuir épais du même papier ; mode d'emploi qui citait encore l'armurerie). Corrigés au commit suivant, avec les mineurs : les munitions ne se commandent plus qu'avec une arme payante déjà portée (une arme commandée arrive pleine), le papier est dans `etat.panier.papier` et se lit à l'écran loin du panier, glossaire. Mineurs laissés : pas de test d'une livraison non prise par un joueur mort. Vérifié : 432 tests (huit dans `panier.test.ts`), liste et commande vues dans le navigateur.

**Ennemis debout faits (ticket #46), Q1 et Q2 de la page acceptées par le porteur.** `boule` et `blindee` sont devenus `goule` et `brute` partout dans `src/`, `outils/` et `index.html` (un journal de E2 ne se relit plus). `GABARITS` (`navigation.ts`) : goule 0,4 × 1,80 m, brute 0,7 × 2,20 m ; la hauteur libre du maillage, la grille de la vue sur une entrée et l'agent suivent. Zone touchée : un cylindre des pieds à la tête (`distanceCylindre` dans `ennemis.ts`) ; le barrage du joueur va jusqu'à la tête (on ne saute plus par-dessus) ; les robots visent le milieu du corps ; à l'écran un cylindre debout. Inchangé exprès : la ligne de vue d'un coup part toujours à un rayon du sol, comme à E2. Critères C21 à C25 de la spec tenus par `debout.test.ts` et `ennemis.test.ts` ; 438 tests ; une goule debout vue sur le quai dans le navigateur. Pas fait : l'équilibre (la cible est bien plus grande qu'une boule : les tables de vagues et les mesures de E2 dans l'arène ne valent plus telles quelles, `npm run simulation` et `npm run balayage` non relancés) ; le cahier § 4 et § 8 non amendés (à faire avec la session de E3). Pas vérifié : une partie entière au panier jouée à la main ; l'équilibre (première vague sans achat possible). À la fusion : la ligne E4 du § 7 et cinq lignes du § 6 du cahier ont changé sur la branche de E3 ; je n'ai pas touché au cahier sur la mienne. L'entrée 6, à l'étage des logements, reste contraire à l'histoire proposée (pas validée).

**Histoire en cours, rapportée par la session de E3 le 2026-12-25 (rien au cahier, à dire au porteur à la prochaine livraison)** : le joueur arrive de l'autre rive par une tyrolienne. Trois points de ce qui est posé dans #38 s'en écartent : le départ est au milieu de la place (65 ; 97), pas du côté de l'eau (le quai et sa grue porteraient l'ancrage du câble) ; l'entrée 6 est à l'étage des logements, alors que l'histoire proposée n'en veut aucune à l'étage ; le bidon prévu dans la rue à l'est du marché n'est près de rien qui l'explique. Sources, sans fusionner : `docs/REPONSES_DIRECTION_E3.md`, `docs/METHODE_DECORS.md` et le cahier v0.11 § 8 sur `origin/claude/e3-echantillon-de-style-3fe707` ; `docs/HISTOIRE.md` sur `claude/histoire-du-quartier-36c2fe`. Aussi : pas de brume générale, pénombre qui compte dans le jeu, matière du sol par endroit pour les pas (à ajouter à `Endroit` le moment venu), débris des cassables avec un volume.

Section tenue par la session de E4 (branche `claude/e4-carte-en-blocs-7c2a0b`, copie de travail `.claude/worktrees/e4-carte-en-blocs-7c2a0b`). Mise à jour le 2026-12-25.

**Où on en est : la spec attend la réponse du porteur.** Spec : issue #32. Une relecture complète et quatre vérifications limitées, toutes FAIL le 2026-12-25, les quatre dernières sur la règle « hors d'atteinte » (un abri nouveau à chaque fois : entre 1,6 et 2 m, derrière un mur, en saut tenu, sur le haut des murs du restaurant, sur un tas de caisses, en se décalant pendant le signal) ; chacune corrigée. Arrêt des corrections (`WORKFLOW.md` § 5) : la dernière correction (le moment où « au plus près » se juge) n'est pas revérifiée, et la question « continuer ainsi, ou une relecture de plus » est posée au porteur sur la page, sous sa question 5. Défaut restant connu : aucun mesuré ; risque qu'un abri subsiste, que C26 et C37 chercheront. Ce qu'il doit trancher est sur une page, `docs/E4_PROPOSITION.html` (plan vu de dessus, propositions, sept questions Q1 à Q7). Aucun code de jeu avant sa réponse (sa consigne d'ouverture).

Fait :

- Ticket #33, navigation sur un grand décor (`65f85b4`) : chemins de plus de 300 m trouvés ; longs détours rejoints par des trajets par étapes ; garde des 62 surfaces. Chaque test vu rouge sans sa correction. Revue sceptique : PASS le 2026-12-25, quatre mineurs corrigés dans `fa9b2a7`.
- Ticket #34, le quartier bâti à partir du plan (`3e4fcbc`) : `docs/carte/Xiguan.json` et `.glb` copiés du porteur ; `src/partie/xiguan.ts` rend le dessin (bloc pour bloc) et les pavés de collision (1 405 pavés, maillage de 1 478 polygones en 0,3 s). Le jeu s'ouvre toujours dans l'arène.
- Ticket #35, corrections de structure de la revue de code de E2 (`fa9b2a7`), sur la consigne du porteur du 2026-12-25 (`DECISIONS.md`) : le déroulement des vagues (`vagues.ts`) et la construction (`construction.ts`) sortis du pas de la partie ; réglages tirés des gabarits d'ennemis sans nommer un type ; une erreur en jeu arrête la partie et se dit à l'écran ; le campeur lit le prix de la barricade dans la règle de la partie. Revue sceptique : FAIL le 2026-12-25 (le message d'erreur passait sous le panneau de pause), corrigé dans `dcbaa26` et `1e7eb25` : PASS à la vérification limitée du 2026-12-25.
- Ticket #36, lieu et nature de chaque endroit du quartier (`b9ee586`) : `endroit(decor, x, pieds, z)` rend le lieu (un des quatre du cahier) et la nature (couvert, ciel ouvert, rue, pont, terrasse). Ni son ni lumière. Ce commit porte aussi les corrections de la revue de #34 (FAIL le 2026-12-25). Relu FAIL (deux critères sans preuve), corrigé dans `a0354c1` : PASS à la vérification limitée du 2026-12-25, pour #34 et #36. Les tickets se ferment au PASS de la spec, ou au « continuer » du porteur.
- Ticket #37, tout lit le décor de la partie (`1b75863`) : la liste des décors (`src/partie/decors.ts`) est le seul fichier qui les nomme ; jeu, affichage, mesure, robots, simulation (`--decor`) et balayage lisent le décor de la partie ; une vague qui cite une entrée absente arrête la création de la partie ; le joueur part et repart à la hauteur de son départ. Les 36 parties de robots gardent la même empreinte. Revue sceptique : PASS le 2026-12-25 (108 parties identiques avant et après, 90 captures du navigateur identiques).

Mesuré sur le plan, à savoir avant de continuer :

- Escaliers A, B, C : montée et descente en marche et au sprint sans décoller, à la vitesse du plat ; B (29,4°) tient à l'arrêt.
- Escalier D : pied à 1 m du mur sud de l'entrepôt ; le joueur monte par le côté, les ennemis ne passent pas (97,5 m de détour par le pont nord). Raccourci à 9 m, ils passent (20,6 m). Question Q4.
- Auberge haute : deux issues dans les blocs du plan (la porte de la terrasse, et le palier de l'escalier B faute de mur), alors que la liste `connections` du fichier n'en cite qu'une. Pas un cul-de-sac.
- Abris : caisses (1,70 m) et étals (1,30 m), où le joueur monte en sautant ; l'écart d'un mètre entre deux caisses voisines (trois paires) ; le rebord de 0,8 m au sud de la trémie de D. Les ennemis n'y vont pas. Question Q5, règle « hors d'atteinte » : un ennemi au plus près frappe avec 2,2 m d'allonge (le milieu du rebord de D est à 3,1 m du sol des ennemis ; la règle de E2 seule porte à 1,6 m).
- Exploration au hasard, 900 départs sur le sol praticable, dix secondes chacun : aucune sortie de la carte.
- Armurerie (entrepôt) à infirmerie (restaurant) : 95 m par le maillage.
- Lâché partout de 2,5 m et de 9 m, le joueur se pose aussi sur des hauts de mur et les feuillages ; savoir s'ils se rejoignent depuis l'étage reste à mesurer (critère C37).

Dette et restes :

- Mineur M3 de la revue de #33 : deux lignes de `navigation.ts` sans test qui échoue sans elles (`targetReplan` de la branche des étapes, drapeau `suite`). Mesuré le 2026-12-25 sur le quartier, un ennemi seul, 80 trajets de la mezzanine, de la cour et du quai vers la rue du canal et la place : avec ou sans chacune des deux lignes, mêmes temps d'arrivée (à une seconde près), aucune remontée. Elles restent, non prouvées : les retirer change peut-être les parties de l'arène, ce qui demande de rejouer la série. À trancher à la simulation de référence du quartier (C38) : la jouer avec et sans, garder ce que les chiffres demandent.
- Laissés de la revue de #35 : pas de test pour le repli `DT_BUFFER_TOO_SMALL` de `navigation.ts` ; la hauteur de l'agent de navigation reste `2 × rayon` (à lire dans les gabarits au ticket des ennemis debout) ; `void recommencer()` sans `catch` dans `main.ts`.
- Une partie créée sans décor se joue au stand de tir, sans vagues : les tables de vagues sont écrites pour un décor. Exception à C15, que C14 remplacera (sans décor nommé : le quartier).
- Restes de l'arène relevés par la revue de #37, à traiter au ticket du jeu dans le quartier : la difficulté par défaut de `partie.ts` est la table B de l'arène ; `creerRobot(decor.circuit)` retombe sur le circuit du stand si le décor n'en a pas ; la caméra ne voit qu'à 100 m (`affichage.ts`), trop court pour 120 m ; `npm run balayage` n'a pas d'option `--decor` ; un point d'achat absent du décor est ignoré sans message par les robots.
- Serveur d'essai de E4 : configuration `canton-e4` de `.claude/launch.json`, port 4193.

Prochaine action : à la réponse du porteur, inscrire ses réponses dans `DECISIONS.md` (fin de table) et dans la spec, créer le lot de tickets (jeu dans le quartier, ennemis debout, hors d'atteinte, cassables, mesures de la carte, simulation, affichage et livraison), le faire relire, puis coder.
