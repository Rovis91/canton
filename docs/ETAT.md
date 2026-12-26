# État du projet

Mis à jour le 2026-12-25.

## Où on en est

**E2 (boucle en arène) a été livrée au porteur le 2026-12-25 ; il a joué et rendu ses retours le jour même, en cours de traitement (section « Retours de livraison de E2 », juste dessous).** Spec : issue #10 de `Rovis91/canton` (ouverte jusqu'à sa validation) ; tickets #11 à #20, tous fermés sur un PASS. Rien n'est en ligne : la publication attend deux gestes que lui seul peut faire (`docs/MISE_EN_LIGNE.md`).

### Retours de livraison de E2 (2026-12-25)

Ses mots sont dans `DECISIONS.md` (cinq lignes du 2026-12-25). Tri (`WORKFLOW.md` § 6, point 5) :

- « 2 types d'ennemis et pas 3 » : réponse faite dans la conversation (deux types à E2 selon le cahier § 4 et § 7, même comportement, le démolisseur à E5). Il n'a pas dit si c'est Bloquant, Gênant ou Idée : traité comme une question.
- Barricades « beaucoup trop faibles », « comme un mur » : solidité ×5, sans ticket (`702b616`). **Question fermée posée au porteur le 2026-12-25, sans réponse à ce jour : jamais cassée (un mur), ou cassable et plus solide (l'état actuel).** « Jamais cassée » = un ticket de plus (règle « détour ou destruction », réparation, robot campeur, C16 et C17) et la simulation à refaire.
- Munitions « au moins les doubler » : réserves ×2, sans ticket (`702b616`). Total porté ×1,8 (chargeurs inchangés), dit au porteur.
- Armes toutes portées : cahier v0.7, amendement 1 de la spec (commentaire de #10), ticket #21, codé (`b830916`), relu PASS et fermé le 2026-12-25. Mineurs laissés : le mot « seconde » reste dans l'option d'essai `seconde` de `creerPartie` et dans des noms de tests ; le rang à prendre est calculé avant l'achat du même pas (un robot reprend l'arme achetée au pas suivant) ; titre du test de l'économe (« jamais achetés ») ; journal relu à chaque pas pour la dernière arme achetée ; `vider` et `ORDRE` recopiés dans les tests. Le test du sceptique sur la boîte est ajouté (`src/partie/robot-boite.test.ts`).
- Aucune apparition sous ses yeux : cahier v0.7, amendement 1, ticket #22, codé (`919cac2`), en revue.
- Simulation de référence sur le code amendé : ticket #23 (C45), bloqué par #21 et #22.
- « Les ennemis suivent le bruit », pour une V2 : `IDEES.md`.

Choix de l'auteur de l'amendement 1, à montrer au porteur à la prochaine livraison : un achat de munitions remplit toutes les armes pour un seul prix ; ordre fixe pistolet, pompe, assaut ; molette en boucle, un cran vers le bas pour l'arme suivante ; « voir » une entrée = 65 degrés autour de l'axe de la vue et aucun pavé entre les deux ; si toutes les entrées sont vues, la plus éloignée ; le robot tient la dernière arme achetée. Le prix du changement (cahier § 8) lui est montré en même temps.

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

- **Livraison de E2 faite le 2026-12-25** : il joue avec `Lancer Canton.cmd` en suivant `docs/MODE_D_EMPLOI_E2.md`, répond à P1 à P10, à la question « touches d'achat dans le carré de l'armurerie » et à la question « courir en rond » ci-dessus ; il décide de la mise en ligne (`docs/MISE_EN_LIGNE.md` : deux gestes que lui seul peut faire, ou son accord pour que l'agent lance la publication après le premier réglage). `IDEES.md` est à relire avec lui (deux idées en attente : champ de vision élargi au sprint ; sons de touche, de mort, de rechargement, reportés par sa décision « tout le sound design plus tard »).
- Retours du porteur le 2026-12-24, après avoir joué : déplacement B retenu, tir B retenu (`DECISIONS.md`) ; 0 % d'images en retard sur sa machine ; son du tir entendu (casque) ; capture de la souris et pause : oui ; bouton « Copier le résultat » : pas besoin (`IDEES.md`) ; il a joué quelques minutes, pas dix ; aucun signal d'arrêt rapporté (la liste lui a été expliquée). Seule remarque : sprint « beaucoup trop lent », corrigé par le ticket #8 (relu PASS et fermé le 2026-12-24, verdict en commentaire de l'issue), à rejouer par lui.
- Deuxième retour le 2026-12-24 : sprint à 11 m/s « déjà mieux » ; ennemi trop rapide, il veut des ennemis assez lents, sans doute en forme de boules (`IDEES.md`, `DECISIONS.md`). Ennemi passé à 4 m/s par le ticket #9 (relu FAIL puis PASS et fermé le 2026-12-24, verdicts en commentaire de l'issue).
- Ce qu'il veut tester à la première livraison, dans ses mots : le déplacement et le moteur physique, avec des murs et un niveau ultra simplifié, pour voir comment le jeu réagit avant tout travail de graphisme ou de carte.
- Plan de la carte fourni le 2026-12-24 : `docs/carte/Xiguan.md`, images dans `docs/carte/images/` (sur la machine seulement, `plan.png` est le plan). Il remplace la planche manquante.
- Les autres points ouverts du cahier § 8.

## E3

Section tenue par la session de E3, qui travaille dans la copie de travail `.claude/worktrees/e3-echantillon-de-style-3fe707`, sur la branche `claude/e3-echantillon-de-style-3fe707`, pendant que les retours de E2 se traitent sur `main`. Rien de cette branche n'est dans `main` tant que le porteur ne l'a pas demandé.

E3 (échantillon de style) est ouverte le 2026-12-25. Réponses du porteur à l'ouverture (`DECISIONS.md`, lignes du 2026-12-25) : les ennemis sont des goules ; la barricade reste cassable, en plus solide ; le travail de son commence à E3 ; il ne valide pas la spec, il ne voit que l'échantillon fini.

**Où en est E3 : le porteur a répondu à la page de direction le 2026-12-25 (ci-dessous). Le cahier est en v0.11. Rien n'est fabriqué. Avant la spec du second échantillon : sa réponse sur le corps des goules, l'histoire du quartier (`docs/HISTOIRE.md`, session à part), et trois recherches.** Rien n'est poussé dans `main`.

Retours du porteur sur le premier échantillon (2026-12-25, donnés dans la session mère ; mots exacts dans `DECISIONS.md`) :

- L'ambiance n'y est pas : il cherche « très vert, extrêmement détruit, radiation », et « ça manque d'âme ». Diagnostic accepté par lui : une rue propre et intacte aux couleurs neutres ; il y manque la teinte, la destruction, l'usure et les détails qui racontent. Le quartier reste cantonais ; son identité ne se copie sur aucun jeu.
- Les goules sont trois humains debout, d'après ses trois planches (dossier local `docs/carte/images/ennemis-porteur/` du dossier principal, ignoré par git, à ne pas copier dans le dépôt) : la goule de base, la sprinteuse (plus rapide), la brute (trajet sans tenir compte des barricades, qu'elle détruit). Ses quatre images d'un jeu existant (`goules-reference/`) ne donnent qu'une ambiance.
- Il valide une page de direction avant toute modélisation et tout texturage ; sa planche d'ambiance (`carte/Xiguan.md`, « 02 / Moodboard ») reste la référence.
- Il a annoncé une autre image (« un exemple de caractéristique »), pas encore reçue.

- Complément du même jour : l'ambiance est pour lui le point le plus important du jeu ; elle passe aussi par la lumière et l'obscurité (« quelle zone on montre, quelle zone on montre pas »), la lumière qui bouge, la chute physique des corps, l'écho des armes selon le lieu, « tous ces petits détails qui rendent un jeu réaliste ». Sa planche est inchangée ; sa « Recette de rendu » est le point à retravailler avec lui.

Fait depuis ces retours : cahier v0.9 (trois goules, ligne E3, prix au § 8) puis v0.10 (l'ambiance premier pilier ; lumière, corps qui tombent, son par lieu ; prix) ; neuf lignes dans `DECISIONS.md` ; glossaire ; `IDEES.md` ; la page de direction (douze parties, quinze questions fermées) ; deux notes de recherche, `docs/recherche/humains-animes.md` (corps et mouvements libres de Quaternius habillés par script ; repli par un service de 3D depuis ses planches) et `docs/recherche/ambiance-lumiere-corps-son.md` (quatre lumières qui bougent à mesurer, probablement aucune ombre portée des goules, corps articulé simplifié puis cadavre figé, vingt à quarante cadavres, réverbération par lieu fabriquée par code). Rien n'est fabriqué : aucun fichier de tiers téléchargé, aucun essai à l'écran. Le premier échantillon s'ouvre toujours par `Lancer Echantillon.cmd` ; `docs/MODE_D_EMPLOI_E3.md` le décrit.

Ce qui existe sur la branche :

- Spec : issue #24 (ouverte jusqu'au jugement du porteur). Tickets #25 socle, #26 coin de rue en trois traitements, #27 barricade, #28 goules, #29 sons, #30 mesures, #31 mode d'emploi et livraison.
- Page à part `echantillon.html` (`src/echantillon/`), port 4183, qui lit le moteur de `src/partie/` et `src/jeu/` sans les modifier (`git diff main...HEAD -- src/partie src/jeu index.html` est vide).
- Modèles sortis de scripts Blender du dépôt : `outils/blender/coin.py` (deux modèles et une image de lumière), `barricade.py` (trois états), `goule.py` (goule et goule blindée, quinze os, cinq mouvements), `sons.py` (découpe des six tirs). Images et sons de tiers : `docs/ASSETS.md`, `docs/SONS.md` (tous CC0).
- Notes de recherche : `docs/recherche/rendu-echantillon.md`, `animation-creature.md`, `sons-v1.md`, `mesures-e3.md`.
- Mesures (`mesures-e3.md`) : 3,42 Mo compressés sur 15 (A 18 %, B 21 %, C 22 % du budget) ; avec trente goules, 86 à 98 appels de dessin et 34 000 triangles ; images en retard relevées par l'auteur sur la machine du projet, 1,2 à 1,5 % dans les trois traitements. Le premier traitement C (passe d'écran pour l'étalonnage) tombait à 38 images par seconde : l'étalonnage est maintenant calculé par chaque matériau (`DECISIONS.md`).

Réponses du porteur à la page de direction (2026-12-25, données dans la session de E3 ; mots exacts, question par question, dans `docs/REPONSES_DIRECTION_E3.md`, décisions dans `DECISIONS.md`) :

- 1, couleurs : bonnes. Il veut une fabrication modulaire, pilotée par des variables (destruction, obscurité, teinte), avec des curseurs.
- 2, le vert : dans le filtre de couleurs, et par une nature qui « a muté et repris ses droits ».
- 3, radiation visible : non. Et la règle : chaque objet a une raison d'être (`docs/METHODE_DECORS.md`). Il demande une session à part sur l'histoire.
- 4, les listes : lues en diagonale, « tu m'as fait un roman ». Non validées.
- 5, brume : pas de brume générale ; au plus au loin, sur l'eau.
- 6 et 7, lumière : tout précalculé sauf l'éclair des tirs ; pas de lampe torche ; jamais de noir complet ; un intérieur en pénombre ne se voit pas de dehors, on y voit une fois dedans.
- 8, corps : ils tombent par la physique, restent, et ont un volume.
- 9, son : pas de musique ; silence, bruit du monde, bruits rares, pas selon le sol pour lui et les goules, voix des goules ; une radio à terme.
- 10, règles : la pénombre compte dans le jeu (on n'y voit pas depuis la lumière) ; un cadavre peut arrêter balles et goules ; débris et objets ont une physique.
- 11, goules : d'anciens habitants qui ont muté, d'autres restés humains ; normale, rapide, résistante ; la brute est le démolisseur de E5 ; un quatrième ennemi possible s'il a sa raison.
- 12, fabrication : la goule de base d'abord, les deux autres en dérivent.
- 13, dépenses : aucune ; pas de modèle tout fait ; bruitages gratuits.
- 14 et 15 : un seul traitement, « le plus avancé » ; le projet peut s'allonger (grenades, tourelles, goules qui passent par les fenêtres : `IDEES.md`).

En attente du porteur : (a) le corps des goules sans modèle repris : partir d'un générateur libre de corps humains (MakeHuman, dans Blender, non essayé) tout écrire par programme, ce qui a donné les créatures refusées, ou reprendre puis transformer un corps libre d'artiste (question 12 b, restée sans réponse directe) ; et d'où viennent les mouvements (une bibliothèque libre de mouvements, ou écrits à la main) ; (b) ses lectures à confirmer : « le plus avancé » = le traitement C sans sa brume ; une goule cachée par la pénombre s'entend toujours ; la règle des cadavres entre dans le jeu à E5 ; la goule de base et la brute gardent les réglages de E2 ; une issue, un point d'achat (le panier, depuis la v0.12) et un emplacement de construction restent toujours visibles ; « tous les objets ont leur physique » vaut aussi pour les objets du décor ; les curseurs d'aspect dès le second échantillon ; le prix de ces réponses (cahier § 8 : environ une étape de plus) et ses tensions : des cadavres qui barrent un passage face aux règles contre les recoins imprenables et les ennemis bloqués, des lointains à fermer ou à modeler faute de brume ; (c) l'histoire : son idée générale lui plaît (2026-12-25). À sa demande, elle est passée devant un panel de quatre rôles et a été resserrée : `docs/HISTOIRE.md` sur la branche `claude/histoire-du-quartier-36c2fe` (`9bb651c`, relue FAIL puis PASS), pas fusionnée ici. Sa première page (environ 500 mots) est seule à lui faire lire ; elle porte cinq questions par oui ou non (des humains cachés en haut ; la cause : l'eau d'en bas ; le joueur est l'un d'eux ; le même chiffon orange sur les goules et les paniers ; garder le nom « sonneur » tant que son bruit n'attire pas les goules). Le même jour, le porteur propose une variante (les humains sont sur l'autre rive, le joueur arrive par une tyrolienne et sert de leurre, trois lignes de dialogue en 2D en ouverture : `DECISIONS.md`, `IDEES.md`) : la session « canton-histoire » a réécrit le fichier avec elle (`8a17433` sur la même branche, relue FAIL puis PASS ; page à lire d'environ 500 mots, trois lignes de dialogue proposées, cinq questions par oui ou non : le retour en barque, le gué hors de la carte, des caches plutôt qu'un ravitaillement par le câble, l'introduction à la première partie seulement, le chiffon orange sur les goules et les caches ; les cinq questions de la version précédente ne valent plus), la session de E4 est prévenue (message et note partagée `e3-histoire-tyrolienne-pour-la-carte.md`) ; quand l'histoire réécrite est validée, reporter au cahier (§ 1, vision ; règle 5) et faire relire. Ses réponses à cette version, le même jour : ni barque ni eau basse (« un canal normal »), relance au pied de la grue. Et une décision qui change le jeu : la commande au panier du câble remplace les points d'achat, livraison à l'intermède suivant, constructions en kits ; prix montré (environ la moitié de E2 à refaire, E4 touchée), accord donné : « Oui, on remplace ». Cahier passé en v0.12. Tranché ensuite : on commande et on reprend au panier, au pied de la grue (« Oui, au panier » ; reporté au cahier sans nouvelle relecture). Restent à lui faire trancher : une livraison du panier non prise, ce que le joueur emporte en descendant, des kits en réserve ou non, munitions et soins retardés ou non, la réparation d'une barricade. Qui refait les règles de E2 et à quelle étape la commande entre (proposition : E4) est à décider par la session mère avec lui : ce n'est pas le travail de E3. La session « canton-histoire » a réécrit la page avec ses réponses (`f6df37a` sur `claude/histoire-du-quartier-36c2fe`, relue PASS, pas fusionnée ; c'est la version à lui faire valider, les précédentes ne valent plus). Ses trois lignes de dialogue : « Les goules sont revenues au bord du canal. Elles nous entendent. » / « Va en face et fais du bruit. Tant qu'elles viennent à toi, elles ne viennent pas à nous. » / « Écris ce qu'il te faut, mets-le dans le panier : on te l'enverra. Toi, tiens bon. » Ses trois questions, posées au porteur le 2026-12-25, la première a sa réponse (oui, au pied de la grue), les deux autres non : le chiffon orange sur les goules ; payer le panier avec les chiffons des goules tombées plutôt qu'avec de l'argent (idée de cette session, pas du porteur ; elle changerait l'économie, donc règle 5) ; la session de E4 est prévenue (messages et note partagée `e3-histoire-tyrolienne-pour-la-carte.md`). À la fusion : la ligne E4 du § 7 et cinq critères du § 6 ont changé ici, la session de E4 touche les mêmes endroits. Ses tables C et D disent la raison de chaque élément du jeu et les idées de jeu qu'elle apporte : restent sans raison les ennemis en option (explosif, cracheur, élite), les trois atouts de l'atelier et les munitions lâchées à l'intérieur ; ses idées vont dans `IDEES.md` une fois l'histoire validée, pas avant. Restent ouvertes du premier échantillon, sans lien avec le style : la lisibilité des trois états de la barricade, le son du pistolet et du fusil à pompe, ses chiffres d'images en retard.

**Depuis le soir du 2026-12-25 : E3 fabrique les ennemis, en autonomie.** Mots du porteur relayés par la session mère : « Le E3 est terminé […] J'ai validé plus ou moins une ambiance graphique » ; « Pareil pour les ennemis, je te laisse aussi faire un travail sur toutes les animations » ; « Pour l'instant, on travaille en complète autonomie ». Tâche : la goule de base d'abord, puis la rapide, la résistante et la brute dérivées d'elle ; toutes leurs animations (attente, marche, course, alerte, signal avant de frapper, frappe, coup reçu, mort avec chute par la physique et corps qui reste avec son volume ; pour la brute, la casse d'une barricade) ; d'anciens habitants d'un quartier de Canton des années 50, abîmés par quarante ans (référence d'époque : session « canton-histoire », sur sa branche) ; livrable : une page où il voit chaque goule et joue chaque animation, avec les chiffres et un mode d'emploi d'une page.

Répartition (session mère) : E3 = goules et animations, et garde le cahier ; « canton-histoire » = histoire et référence d'époque ; « canton-objets-3d » = décor et trois modèles d'armes ; « canton-e4-carte » = jeu jouable, carte, règles (la commande au panier y est codée), pose des assets ; « canton-son » = sons. La lumière du quartier et l'assemblage dans le jeu ne sont plus ici. Ne toucher ni à `src/partie/`, `src/jeu/`, `src/son/`, `src/objets/`, ni à `outils/blender/decor/`.

**2026-12-26 : le porteur refuse les goules du premier lot** (ses mots dans `docs/DECISIONS.md`) : trop « bas polygone » à côté des objets, pas le même style, et le chapeau conique est un cliché. Ce qui change :

- Le style a un seul propriétaire, la session des objets (`refs/heads/claude/objets-3d-textures-fcb9e2`) : elle écrit un fichier de réglages de style, des modules partagés et un contrôle automatique. E3 les prend chez elle par leurs chemins, sans fusionner sa branche et sans les modifier.
- La goule de base est à refaire à ce niveau ; les trois autres et la page attendent. Le squelette, les mouvements et la chute déjà écrits sont à garder s'ils tiennent sur le nouveau corps.
- Tenues : la référence d'époque d'abord (`docs/EPOQUE.md`, `a5f54dc`), gens ordinaires d'un faubourg marchand, aucun cliché. Le chapeau est retiré du script.
- Preuve attendue : la goule de base à côté d'un objet du lot, même lumière, même matière, contrôle de style passé.
- Essai du 2026-12-26 (copie de travail, rien de commité) : le corps actuel lissé à 38 800 triangles avec une image de 2048 px devient un mannequin lisse, pas un corps crédible ; visage et mains restent pauvres. **Le tout-programme n'atteindra pas le niveau des objets.** La suite passe par le générateur libre de corps humains (MPFB 2, greffon de Blender : code GPL, corps CC0), dont le téléchargement attend le oui du porteur lui-même. Sans ce oui, le corps est bloqué.
- Ce que le premier lot laisse d'utile : la marche sans glissade (la jambe se déduit du sol), les poses des sept mouvements, la page et la chute.

**2026-12-26, nuit : la goule de base sur un corps du générateur** (`outils/blender/goules.py`, `src/goules/modeles/goule-base.glb`). Le porteur a dit « Oui, installe-le » : le générateur libre MPFB 2 (greffon de Blender, version 2.0.18, 46 Mo, pris sur extensions.blender.org ; code GPL v3, corps MakeHuman en CC0) est installé dans le Blender de la machine. Il tourne sans interface et par script.

- Fait : corps d'homme âgé et maigre à la taille de la goule, mains à cinq doigts crochus, visage, pieds nus ; chemise et pantalon larges de coton taillés dans le corps (ils suivent les mouvements), tablier de toile et son lien, yeux laiteux ; creux assombris. Les 53 os du générateur sont fondus dans les 20 des goules, mêmes noms : **les sept mouvements, la marche sans glissade (0,17 et 0,08) et la chute tiennent sans retouche**. 29 578 triangles, 1,24 Mo. Vu dans la page (course, chute) ; tests verts.
- Pas fait : **les matières**. La goule porte une couleur unie par pièce, en attendant le fichier de style de la session des objets (pas encore sur sa branche à `a1efdaa`). Donc pas encore de preuve « à côté d'un objet ». Manquent aussi : plaques de la mutation, cheveux, dents, déchirures fines. Le chiffon orange est noué sur le lien, à la hanche gauche (ajouté après, 29 670 triangles).
- Les trois autres goules et leur page restent celles du premier lot, comme demandé.
- Pour refaire le fichier sur une autre machine, il faut ce greffon : `blender --online-mode --command extension install mpfb --enable`.

**2026-12-26 : le porteur demande de partir d'animations existantes** (ses mots, par la session mère : « trouver des animations pour les goules qu'on puisse copier coller sur le squelette afin d'avoir une base de travail » ; « sinon télécharge les mais ne les recommite pas si les licences ne les permettent pas »). Sources et licences lues : `docs/ASSETS.md`, « Animations des goules ». Retenu : **Mesh2Motion**, CC0, donc redistribuable ; il a les marches, la course, l'attente, le cri, le coup de griffe de « zombie », les coups reçus, quatre morts et deux frappes à deux mains pour la casse de la brute, sur un squelette aux mêmes noms d'os que celui du générateur de corps. Conséquence : la goule garde le squelette de jeu du générateur (53 os, doigts compris) au lieu de le fondre en 20 ; la page et sa chute liront les os dont elles ont besoin par leur nom. Pas encore téléchargé : l'accord relayé par une autre session ne suffit pas à cette session, la question est posée au porteur ici. La marche sans glissade du premier lot reste la solution de repli.

Décisions prises seul sur ce corps (réversibles) : pieds nus (la référence d'époque le permet, et les orteils se voient) ; crâne nu (la coiffure n'est pas sourcée) ; 29 578 triangles pour la base, à confronter aux budgets du fichier de style (trente à la fois : 890 000 triangles, une version allégée pour le lointain sera peut-être nécessaire).

**2026-12-26, nuit : la goule de base au style commun.** Fichiers pris à la session des objets par leurs chemins, à `9f95959`, sans les modifier : `src/style/`, `outils/blender/style/`, `outils/style.ts` et son test, `docs/STYLE.md`, et dans `src/objets/modeles/` les armes, `sondes.webp` et `quartier.json`.

- Fait : 11 152 triangles (29 670 avant), aucune image ni matière à elle, contrôle « personnage » passé et mis dans les tests ; visage décharné par les réglages du générateur, yeux ouverts, orbites et plis noircis ; plaques surtout sur le bras gauche ; tête dépliée sans couture sur le visage. Page : case « Une arme du décor à côté » et bouton « Voir le visage ».
- La mort : 16 chutes d'essai sur 72 (quatre goules, marche et course, trois côtés) allaient jusqu'au délai de 5 s en gigotant ; aucune maintenant (freinage croissant, butées relâchées une fois à terre), avec un test. C'était le bloquant B1.
- Pas fait : la version de loin (2 000 à 3 500 triangles) ; la lumière des lieux (`sondes`), qui ne sert que dans le quartier : la page montre un jour neutre ; cheveux, dents ; le tablier s'évase toujours en course.
- Décisions prises seul (réversibles) : tablier et lien en coton écru ; œil en faïence, faute de matière d'œil ; le bras gauche pris par les plaques jusqu'à la main.

Relecture du corps généré (`5438217`, sceptique neuf) : **PASS**, aucun bloquant, onze mineurs. Corrigés ensuite, sans nouvelle relecture : le pantalon traversait la chemise aux hanches ; `maigre`, `carrure` et `bras` gonflaient la chemise au lieu du corps ; les rayons de la chute mesuraient les vêtements (ils se mesurent maintenant sur le corps nu) ; un éclat de peau à l'épaule pendant la frappe ; les réglages du générateur partaient dans le fichier ; restes de code ; plafond de triangles trop juste ; registre des assets complété avec la licence lue au dépôt d'origine. Laissés : le tablier, cousu aux deux cuisses, se plie mal en course (à revoir avec les matières) ; les hauteurs de coupe des vêtements sont des parts fixes de la taille, justes pour la base seulement ; jusqu'à cinq os par sommet du tablier dans Blender (l'export coupe à quatre) ; un lancement complet du script réécrit les quatre fichiers avec des différences d'ordre sans effet.

Relecture de la page des goules (`9b1f877`, sceptique neuf) : **FAIL**, un seul bloquant. B1 : le corps de la brute gigote au sol puis se fige au délai de 5 s dans 7 morts sur 11 (base 4 sur 13, rapide 1 sur 6, résistante 0 sur 6), alors que le mode d'emploi dit « une chute sur dix ». Non corrigé : la brute et les volumes de chute changent avec le nouveau corps ; à remesurer dessus. Mineurs non corrigés : « casse » ne boucle pas dans la page ; butées des articulations et élan de course sans test qui tombe ; `Lancer Goules.cmd` en fins de ligne LF dans la copie de travail ; 30 squelettes non libérés en sortant de « Trente » ; course au changement rapide de goule ; « Mort » pendant « Trente ». Le reste est vérifié sans défaut (commandes, boutons, enchaînement, relever, chiffres, pieds, lanceur).

Décisions prises sans le porteur (réversibles, à lui redire) :

- Corps des goules : **tout par programme** pour ce lot (`outils/blender/goules.py`). Le générateur libre de corps humains n'est pas installé sur la machine ; l'installer, c'est télécharger et faire tourner un programme, ce qui demande son oui à lui : la question lui reste posée. Réversible : le squelette, les noms d'os et les mouvements sont écrits pour qu'un autre corps s'y accroche.
- Chiffon orange sur les goules : **oui**. Raison : il est sur ses trois planches ; l'histoire le justifie (« les leurs leur nouent un chiffon orange ») ; c'est la tache qui fait reconnaître une goule de loin. Une variable du script l'enlève.
- Payer le panier avec les chiffons : non pour l'instant (session mère).
- L'histoire réécrite (`f6df37a`) sert de référence de travail en attendant sa lecture.
- La page des goules a son adresse à elle : `goules.html`, port 4188 (le 4187 prévu était pris par le serveur de la session des objets).
- Tenues des goules : **ses trois planches d'abord, la référence d'époque ensuite**. `docs/EPOQUE.md` (branche de l'histoire, version vérifiée `a5f54dc`) dit chemise de femme fermée sur le côté et, pour la brute, chaussures de toile ou pieds nus plutôt que bottes ; les couleurs (bleu, gris, noir) et la forme du chapeau de bambou n'y sont que des pistes, pas lues à la source ; ses planches montrent des carreaux discrets, des brandebourgs au milieu, un gilet matelassé et des bottes. Les trois goules qu'il a dessinées gardent ses planches ; la résistante, qu'il n'a pas dessinée, suit ces pistes (coton noir, chapeau de bambou à large bord, qui la sépare de la goule de base de loin). À lui demander : garder ses planches ou suivre l'époque. Chaque point est une variable du script (`motif`, `bottes`, `chapeau`).
- Le chiffon orange est à la hanche gauche, sur le devant, comme sur ses planches (au cou pour la rapide), agrandi pour se voir de loin.
- La course n'a pas de temps de vol : un pied touche toujours le sol. C'est ce qui garantit que rien ne patine ; à revoir s'il la trouve trop « marchée ».

Les goules, où on en est (2026-12-25, tard) : `outils/blender/goules.py` fabrique les quatre (`src/goules/modeles/goule-{base,rapide,resistante,brute}.glb`, 280 à 305 Ko, 2 000 à 2 350 triangles, 20 os, une image). Mouvements : attente, marche, course, alerte, signal (0,4 s), frappe, coup reçu, et casse de barricade pour la brute. Le fichier dit sa vitesse de marche et de course (celle où les pieds ne patinent pas), l'instant où le pied droit se pose, et le rayon de chaque os pour la chute. Défauts connus, laissés : pointes aux épaules de la brute, mèches en barres plates, un petit anneau sombre au sommet du crâne, mains en moufles. La mort (chute par la physique) et la page pour tout voir sont dans `src/goules/`.

Découpage du 2026-12-25 (porteur, par la session mère : « je voudrais qu'on fasse plus de choses en parallèle ») : deux sessions coupées de cette branche prennent une part de E3. « canton-son » : moteur de son par lieu (`src/son/`, `docs/SONS.md`, page `son.html`, port 4185), pas selon le sol, bruits rares, voix des goules, réverbération. « canton-objets-3d » : objets et matières du décor (`outils/blender/decor/`, `src/objets/`, page `objets.html`, port 4186), chaque objet avec sa raison d'être. E3 garde : l'histoire et son report au cahier, le cahier, les goules (la goule de base d'abord), la lumière et la pénombre, les cadavres et la physique, la spec et l'assemblage du second échantillon, qui branchera leur son et leurs objets. Ne pas écrire ici dans `src/son/`, `src/objets/`, `outils/blender/decor/`. Dans la liste qui suit, ne sont donc plus à faire ici : les listes du coin de rue refaites et la recherche sur les pas et les bruits rares.

La suite, dans l'ordre : (1) récupérer `docs/HISTOIRE.md` de la session « canton-histoire » (branche à part), la lui faire valider, puis refaire en une page les listes du coin de rue, chaque objet avec sa raison d'être ; (2) trois recherches (`WORKFLOW.md`, « Technologies à jour ») : fabriquer un humain animé sans modèle repris, selon sa réponse (a) ; des cadavres, des débris et des objets physiques face aux trajets (`recherche/navigation-constructions.md` : les obstacles temporaires existent déjà pour les constructions) et à la simulation déterministe ; les pas selon le sol et les bruits rares dans le budget de poids (`recherche/sons-v1.md`) ; (3) écrire la spec du second échantillon sous #24 (cahier § 7, ligne E3), la faire relire ; (4) essais courts, puis fabriquer, la goule de base d'abord, montrée à côté de sa planche. Toute page pour lui tient en une page. Le volume de jeu des goules debout vient de la session de E4. Au second échantillon : trier ses remarques comme le dit `WORKFLOW.md`, § 6 (Bloquant : ticket sous #24 ; Gênant et Idée : `IDEES.md`) ; à sa validation, fermer #24 et poser l'étiquette git `E3-validée` ; ne fusionner la branche dans `main` qu'à sa demande ; après la fusion, le lanceur est à la racine du projet (corriger le chemin de la section « Ouvrir » du mode d'emploi). À la fusion : `CLAUDE.md` et `WORKFLOW.md` gagnent chacun une ligne (méthode des décors) ; pour la session de E4, voir le § 8 du cahier, point « Réponses à la page de direction, prix ».

Verdicts de E3 (à recopier dans « Verdicts » à la fusion) :

- `outils/blender/goules.py` et les quatre goules (`5487a33`) : PASS le 2026-12-25, aucun bloquant, douze mineurs. Corrigés dans `ad4a8a4` sans nouvelle relecture : pieds qui patinaient (marche et course refaites, patinage mesuré et borné), contrôles qui ne contrôlaient rien, tablier traversé par la cuisse, erreur de miroir, commentaires, chiffon peu visible, résistante trop proche de la base. Laissés : défauts de forme listés plus haut, hanche qui s'ouvre loin en course.
- Cahier v0.8 : FAIL puis PASS le 2026-12-25 (revue complète de `a4bee12` : un bloquant, le prix du § 8 ne disait pas que E3 habille deux ennemis ni que la goule n'entre dans le jeu qu'à E6 ; vérification limitée n° 1 de `89eabc2` : PASS).
- Notes de recherche : verdicts en fin de chaque fichier (« Relectures »). `sons-v1.md` : FAIL, FAIL, PASS à la vérification limitée n° 2.
- Spec #24 : FAIL (quatre bloquants) puis PASS à la vérification limitée ; lot de tickets : FAIL (un bloquant) puis PASS. Détail en commentaires de #24.
- #25 socle : FAIL (`078b226`), FAIL à la vérification limitée n° 1 (`21742da`), PASS à la n° 2 (`df72eb2`). Fermé.
- #29 sons : PASS (`ab415f8`). Fermé.
- #27 barricade : PASS (`e0cbc56`). Fermé.
- #28 goules : PASS (`e0cbc56`), mineurs corrigés dans `ac8bdfc`. Fermé.
- #30 mesures : PASS (`e0cbc56`), mineurs corrigés dans `149995b` et `ac8bdfc`. Fermé.
- #26 coin de rue : FAIL (`e0cbc56` : un bloquant, le diagnostic de l'étalonnage lisait son interrupteur et non la scène ; le rendu, lui, est confirmé), corrigé dans `67b952d` ; vérification limitée n° 1 : PASS. Fermé.
- #31 et revue de livraison : FAIL (`7f46ef8` : un bloquant, la question 12 du mode d'emploi demandait d'accepter le prix du cahier § 8 sans le montrer), corrigé dans `d9258e8` ; vérification limitée n° 1 : PASS. Fermé. Non vérifié par les relecteurs : le double-clic réel sur le lanceur, le rythme réel des images, le son entendu, la capture réelle de la souris. Mineurs laissés : le mode d'emploi fait près de deux pages ; `licences-autres.txt` ne cite pas les fichiers CC0 de l'échantillon.

- Cahier v0.9 : FAIL le 2026-12-25 (`4dc337a` : un bloquant, entre E4 et E6 le cahier ne disait ni ce qu'on dessine, ni qui valide le volume de jeu des goules, ni qui l'emporte) ; vérification limitée n° 1 (`14c505f`) : PASS. Cahier v0.10 : PASS (`14c505f`), dix-sept mineurs corrigés dans `796f6a8`. Mineurs laissés : la ligne E4 du § 7 parle encore des anciens ennemis (elle appartient à la session de E4) ; l'accord du porteur sur le changement et son prix n'est pas encore obtenu (c'est la question 15 de la page).
- Page de direction : FAIL (`14c505f` : un bloquant, le son par lieu ne s'engageait sur rien pour les ennemis ; vingt-sept mineurs), corrigé dans `796f6a8` ; vérification limitée n° 1 (`796f6a8`) : PASS, treize mineurs corrigés ensuite. Non vérifié par les relecteurs : l'affichage des trois planches dans le navigateur du porteur, rien d'écouté ni d'essayé à l'écran.
- Cahier v0.11 (réponses à la page de direction) : PASS le 2026-12-25 (`05a729b`), quatorze mineurs corrigés ensuite, sans nouvelle relecture. Non vérifié : les passages coupés par « […] » dans `REPONSES_DIRECTION_E3.md`, le corps des deux notes de recherche au-delà de leurs bandeaux.
- Cahier v0.12 (autre rive, commande au panier) : FAIL puis PASS le 2026-12-25 (revue complète de `a523bbd` : un bloquant, le § 4 disait à la fois « en kit par le panier » et « on paie sur l'emplacement », et quatorze mineurs, corrigés ; vérification limitée de `7eae38a` : PASS, neuf mineurs corrigés ensuite sans nouvelle relecture). Relevé hors champ par le relecteur et ajouté au prix : rien n'est livré avant le deuxième intermède. Non vérifié : `HISTOIRE.md` (autre branche), `IDEES.md`.
- Notes de recherche du second échantillon, verdicts en fin de chaque fichier : `humains-animes.md` PASS (`14c505f`) ; `ambiance-lumiere-corps-son.md` FAIL (`14c505f` : un bloquant, « pas de butée sur les articulations sphériques » réfuté par essai), corrigé dans `796f6a8` ; vérification limitée n° 1 (`796f6a8`) : PASS le 2026-12-25, neuf mineurs corrigés ensuite (l'essai ne prouvait que la butée de torsion : un second lancer y ajoute le balancement ; mesures à ±0,8 rad valables à dix corps seulement ; restes de « 30 à 40 » et de « 0 ou 1 projecteur à ombre » ; dispersion du tableau B.3). Non vérifié : les butées dans un navigateur et leur aspect. Non vérifié : le contenu des archives de Quaternius (licence réelle, mouvements du gratuit), tout coût d'affichage, l'aspect des corps ; les détails vivants V1 à V8 de la page ne sont couverts par aucune note.

`npm test` : 413 tests ; 25,7 s au commit `e0cbc56`, 40 à 45 s quand d'autres agents chargent la machine (limite C1 : 30 s machine calme). Les tests lents sont ceux de `src/partie/` (E2) ; ceux de l'échantillon prennent 5 s.

Audit de fin d'étape (`ponytail-audit`, `ponytail-debt`, sur ce que E3 ajoute, 2026-12-25) : aucun raccourci marqué dans les fichiers de E3 ; deux corrections faites (`149995b` : l'étalonnage ne dépend plus de la façon dont un matériau écrit son programme ; une mesure qui ne démarre pas le dit et rend son bouton). Non lus à l'audit : les trois scripts Blender (2 000 lignes d'outillage, contrôlés par les tests qui relisent leurs fichiers).

Mineurs laissés ouverts :

- Le double-clic sur `Lancer Echantillon.cmd` n'a été exécuté par aucun agent (il ouvre le navigateur du porteur) ; ses commandes l'ont été une à une.
- Rien ne teste que `main.ts` passe par `commandesEchantillon` ni le branchement des sons (le diagnostic `window.echantillon.son.dernier` le montre dans la page).
- Deux poteaux et dix des onze piliers ne sont couverts par aucune marche du test des murs (obstacles, hors de C5).
- Joueur immobile encerclé par les goules : il ne peut plus avancer qu'en sprint sauté (dit au mode d'emploi).
- Les lampes du coin de rue sont peintes dans l'image de lumière de C : elles n'éclairent pas les goules.
- La teinte de la brume est la même dans les trois traitements ; l'étalonnage de C s'applique avant la brume, qui n'est donc pas étalonnée, ni le fond de ciel (écart de 2 % à cette teinte).
- Du point de départ, un pilier cache le milieu de l'étiquette « Neuve » (dit au mode d'emploi).
- Le bandeau de la mesure est réécrit à chaque image (coût dans le chiffre, négligeable au relevé).
- Relevé d'images en retard pris à 120 Hz, personne devant l'écran : non vérifié à 60 Hz ni sur une machine plus faible.

Suivis, hors de E3 :

- Remplacer `src/jeu/tir.wav` (origine douteuse, déjà dans le dépôt public) par le son que le porteur choisit, avant toute mise en ligne du jeu, au plus tard à E6. `public/licences-autres.txt` ne cite que lui.
- Arme lourde, pas, coups, ambiance : sources dans `docs/recherche/sons-v1.md` ; aucune source sûre trouvée pour l'arme lourde.
- À E4 : découper le décor en morceaux que la caméra peut écarter ; trancher si l'occlusion de B se cuit module par module ; remesurer les images en retard dans le quartier.
- Les goules n'entrent dans le jeu qu'à E6 (cahier § 8) : d'ici là les ennemis du jeu restent des sphères. Leur volume de jeu debout se fixe à E4.
- À l'ouverture de E5 (cahier § 8) : la vitesse de la sprinteuse face au joueur et le signal d'arrêt « promenade infinie » ; la brute devant un mur ; la règle « détour ou destruction » des autres ennemis, à reposer au porteur.
- `outils/blender/goule.py`, ses deux modèles et leur test restent dans le dépôt tant que le premier échantillon s'ouvre ; à retirer quand le second le remplace.

À la fusion dans `main` : la session de E4 touche aussi le cahier (carte, règles de E4, volume de jeu des ennemis) et `main` porte E2 validée (`e0d81a6`) ; `DIRECTION_E3.html` affiche les planches du porteur par un chemin relatif qui part de la copie de travail (`../../../../docs/carte/images/`), à remplacer par `carte/images/` ; `DECISIONS.md` porte deux fois la réponse sur la barricade (ici, et la ligne du 2026-12-25 sur la solidité modifiée par `main`) : n'en garder qu'une ; l'en-tête du cahier (v0.8) tient sur une ligne, conflit certain si `main` a touché le cahier ; `GLOSSARY.md`, `package.json` et `.claude/launch.json` sont touchés des deux côtés.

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
