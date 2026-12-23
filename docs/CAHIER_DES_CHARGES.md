# Canton — cahier des charges (v0.5)

FPS de survie par vagues, sur navigateur, solo, gratuit. Univers, lieux, créatures et visuels originaux.
**Ce document fait foi pour le quoi** : périmètre, critères, feuille de route. Accepté par le porteur le 2026-12-23 (v0.4) ; la v0.5 ajoute construction et destruction à sa demande (`DECISIONS.md`). `WORKFLOW.md` fait foi pour le comment. `GUIDE_NIVEAUX.md` est une annexe pour la carte et le style ; en cas d'écart, le cahier l'emporte.

## 1. Vision

Plusieurs décennies après la guerre nucléaire, dans le quartier de Xiguan du vieux Canton, l'eau contaminée décide des trajets. Tu défends seul le quartier contre des vagues de plus en plus dures. Entre deux vagues, un court répit pour rejoindre un point d'achat ou relever ses défenses, avec un argent qui ne suffit jamais à tout prendre. La partie se termine à ta mort ; le score est la vague atteinte.

**Style visé : réalisme rétro** (guide, § 2). Vert jade désaturé, gris béton, noir charbon, lumière ivoire, orange réservé aux interactions et aux dangers. Brume verte, chaleur humide. Pas de contours ni de tramage.

**Style atteignable.** Avis du panel : les images de concept sont des peintures, le jeu en aura une petite fraction de la densité. Proposition de l'auteur : modules low-poly sur grille, textures répétées, trois banians au plus, brume épaisse qui masque le lointain mais laisse la silhouette de la tour. Le rendu réel se choisit sur captures à l'étape E3, pas sur les concepts.

## 2. Piliers

1. **Le tir est satisfaisant** dès la première balle, son compris.
2. **Chaque intermède est un dilemme** : quoi acheter, quoi construire, et par quel chemin.
3. **La pression monte sans tricher** : aucun dégât sans signal.
4. **La carte se lit sans mini-carte.**
5. **On rejoue** en un clic.

## 3. Boucle de jeu

`Vague → prime → intermède (trajet + achats + constructions, passable) → vague suivante → … → mort → score → rejouer`

## 4. Périmètre v1

On construit d'abord un **noyau**. L'**extension** n'entre que si le porteur le décide à la fin de E4, au vu des critères « Bon jeu » mesurés à E2 et E4. Exception : murs et tourelles, décidés le 2026-12-23, entrent à E5 dans tous les cas.

| | Noyau (E1–E4) | Extension (E5) |
|---|---|---|
| Joueur | marche, sprint, saut, viser, recharger, 2 armes, vie + armure | — |
| Armes | pistolet, fusil à pompe, fusil d'assaut | PM, fusil de précision, arme lourde |
| Ennemis | rapide au corps à corps, blindé lent | explosif ; cracheur à projectile lent et visible ; élite = blindé agrandi |
| Points d'achat | armurerie ; infirmerie (soins, armure, 3 atouts) | atelier (3 atouts de plus) |
| Carte | Xiguan : arcades, marché noyé, balcons, station de pompage, tour | vanne qui vide la halle |
| Construction | barricades sur les fenêtres et passages prévus par la carte ; objets que le joueur casse : caisses, palissades, bidons qui explosent, cloisons fines qui ouvrent un raccourci | murs sur emplacements prévus ; tourelles sur socles, 2 au plus à la fois |
| Divers | munitions de base lâchées par les ennemis ; intermède de 45 s, écourtable ; sensibilité de la souris réglable ; touches lues par position (ZQSD comme WASD) ; pause quand le jeu perd la souris | — |

**Construction et destruction.** On construit et on répare seulement pendant l'intermède, sur des emplacements prévus par la carte, avec le même argent que les achats. Une barricade laisse passer les balles, pas les corps : ni les ennemis ni toi. Un mur arrête les balles, les corps et la vue. Les ennemis cassent les constructions et s'en prennent aussi aux tourelles ; les bâtiments, eux, restent debout. On paie sur l'emplacement, sans passer par un point d'achat. Réparer une construction encore debout coûte une fraction de son prix ; détruite, elle se rachète plein prix. Une tourelle tire seule jusqu'à sa destruction.

**Retiré de la v1.** Demandé par le panel : accroupi, musique, tireur à tir instantané. Proposé par l'auteur : mains visibles et rechargements animés (l'arme sort du cadre), mines et frappe d'artillerie.

**Hors périmètre** : multijoueur, classement en ligne, mobile, comptes, autres cartes, missions, progression entre parties, manette.

## 5. Technique

- **Moteur** : Three.js + TypeScript + Vite. Site statique. Git dès le premier jour, une étiquette git par étape validée.
- **Collisions et personnage** : bibliothèque de physique Rapier, pas de collisions maison. **Navigation des ennemis** : `recast-navigation` ; l'eau est une zone à coût. Choix et versions confirmés par la recherche de E1. Les constructions changent les chemins en cours de partie : le moyen se choisit dans la recherche de E2, qui couvre les constructions et les cloisons cassées de E4. La règle de jeu, elle, est au § 8.
- **Destruction** : un élément cassable change d'état (intact, abîmé, détruit). Pas de débris simulés.
- **Ennemi bloqué** : immobile plus de 5 s sans attaquer le joueur ni une construction, et sans attendre dans la file derrière un ennemi qui attaque, il est replacé et le replacement est compté dans le journal.
- **Simulation déterministe** : la logique tourne sans affichage, ce qui permet de jouer 1 000 parties automatiques avec des robots (campeur, coureur, économe). Le campeur achète armes et soins comme l'économe et met le reste dans les constructions de son recoin : barricades à E2, murs et tourelles à E5. Leur adresse (précision, temps de réaction) est fixée dans la spec de E2. La durée d'une série se mesure au début de E2 ; au-delà d'une heure, le nombre de parties baisse et les seuils « sur 1 000 » suivent.
- **Trois préréglages A/B/C** par sujet (déplacement, tir, difficulté), à comparer en jeu. Pas de panneau de curseurs.
- **Journal de partie** exportable en un clic. Par vague : durée, temps entre les deux derniers ennemis tués, achats, constructions et réparations avec leur prix, constructions détruites, objets cassés, ennemis tués par tourelle, dégâts reçus avec le signal qui les précédait, ennemis replacés, images en retard. Pour la partie : vague de mort, durée totale, relance ou non.
- **Bouton de mesure** : fait apparaître 30 ennemis pendant 30 s (et, à partir de E5, deux tourelles qui tirent), fenêtre en 1920×1080, et compte les images en retard, c'est-à-dire arrivées plus de 20 ms après la précédente. Le chiffre qui compte est celui de ta machine, dans ton navigateur habituel.
- **Assets** : Blender par scripts pour les modules de décor ; bibliothèques libres (CC0) pour matières, sons, bases d'armes et de créatures, ces bases étant retravaillées jusqu'à ne plus être reconnaissables. Licences à relire avant toute intégration.
- **Lumière** : ambiance + brume + ombres rondes sous les personnages. Cuisson dans les couleurs de sommets évaluée à E3.
- **Sons** : fichiers de bibliothèques libres dès E1, pas de synthèse.

## 6. Critères de succès

### Bon jeu

| Critère | Seuil | Mesuré par | Étape |
|---|---|---|---|
| Tu continues à jouer, ou tu relances, sans y être invité | oui | toi | E1, E2 |
| Dégâts reçus sans signal visuel ou sonore, bidons compris | 0 | journal, toutes parties | E2, E4, E5 |
| Vague de mort à la première partie, médiane des joueurs extérieurs | entre 4 et 8 | journaux des joueurs extérieurs | E5, E7 |
| Durée d'une partie, médiane des joueurs extérieurs | 10 à 20 min | journaux des joueurs extérieurs | E5 |
| Parties où tout est acheté (armes et atouts ; les constructions se rachètent sans fin et ne comptent pas) avant la vague 10 | 0 sur 1 000 | simulation | E2, E5 |
| Part des parties où une même arme payante est achetée | ≤ 70 % pour chaque arme | simulation + journaux des joueurs extérieurs | E5 |
| Parties où un robot campeur, toutes constructions comprises, ou coureur termine la vague 10 | 0 sur 1 000 | simulation | E2, E4, E5 |
| Part de l'argent dépensé en constructions et réparations, médiane | entre 10 % et 50 % | journaux : tes 5 parties à E2, joueurs extérieurs à E5 | E2, E5 |
| Temps entre les deux derniers ennemis tués d'une vague, médiane | < 10 s | journal, toutes parties | E2 |
| Ennemis replacés pour blocage | 0 par partie | simulation | E2, E4, E5 |
| Images en retard sur ta machine | ≤ 5 % | bouton de mesure | chaque étape |
| Poids total téléchargé, compression comprise | < 15 Mo | construction | E6 |
| Le joueur achète sans qu'on lui explique ; il relance sans qu'on le lui propose | 4 sur 5 ; 3 sur 5 | toi, en regardant jouer ; journal pour la relance | E7 |

### Bonne carte (testée en combat, sans mini-carte)

Un carrefour est un croisement de deux rues de la grille. Sauf mention contraire, ces critères se mesurent sur la carte nue : rien de posé, rien de cassé.

| Critère | Seuil | Mesuré par | Étape |
|---|---|---|---|
| Tour visible depuis chaque carrefour : vue dégagée, silhouette que tu reconnais dans la brume | 100 % | lancer de rayons ; toi, sur une capture par carrefour | E4, E6 |
| Trajet entre deux points d'achat voisins | ≤ 12 s | robot | E4, E5 |
| Chaque point d'achat joignable par deux chemins | tous | graphe de navigation | E4, E5 |
| Part des achats (hors constructions) faits au même point d'achat | ≤ 70 % | simulation, puis journaux des joueurs extérieurs | E4, E5 |
| Tu retrouves chaque point d'achat sans aide | oui | toi | E4, E5 |
| Chaque point d'achat joignable depuis tout endroit où le joueur peut se tenir, toutes constructions posées | tous | graphe de navigation | E2, E4, E5 |
| Tu reconnais chaque emplacement de construction sans aide | oui | toi | E2, E4, E5 |

### Signaux d'arrêt

Tu les juges à chaque livraison ; un seul suffit à classer une remarque Bloquant. Ennemis « sacs à points de vie » ; morts injustes ; économie cassée ; armes interchangeables ; recoin imprenable ; promenade infinie devant les ennemis ; construction inutile ou obligatoire ; assets dont on devine la provenance ; chutes d'images sous pression.

## 7. Feuille de route

Principe : prouver d'abord ce qui peut tuer le projet — le plaisir du tir, puis la boucle, puis la capacité à produire le style. La carte complète et le contenu viennent après.

| Étape | Livrable | Ce que tu valides | Ce que je vérifie seul avant | Retours |
|---|---|---|---|---|
| **E1 — Stand de tir** | Salle en blocs, déplacement (touches par position, sensibilité réglable, pause), 1 arme avec son réel, 1 ennemi rapide en continu, préréglages, mesure. Un module d'arcade passé par Blender, qui fixe la grille | Tes préréglages de déplacement et de tir ; tu rejoues 10 min sans y être obligé ; chiffre de ta machine | Robot sur circuit : ni blocage ni mur traversé ; 0 erreur ; module chargé à l'échelle | courts |
| **E2 — Boucle en arène** | Arcades + marché en blocs : 10 vagues écrites, puis la dixième se répète en plus dur ; argent, 2 points d'achat, 3 armes, 2 ennemis, barricades que les ennemis cassent et que tu répares, affichage (vie, armure, munitions, argent, vague), mort, relance en un clic. Version de test en ligne | 5 parties sur plusieurs tours, journal exporté ; ton préréglage de difficulté ; les barricades te servent sans être obligatoires ; tu relances seul ; 1 joueur extérieur ouvre le lien et t'envoie son journal | 1 000 parties × 3 robots : économie, vagues jamais bloquées, campeur barricadé | courts |
| **E3 — Échantillon de style** | Un coin de rue en 3 traitements ; une barricade dans ses trois états ; un ennemi final × 30 ; sons définitifs de 2 armes | Tu choisis un traitement et acceptes par écrit que le jeu fini ressemblera à ça | Poids de l'échantillon rapporté au budget de 15 Mo ; images en retard | courts |
| **E4 — Xiguan en blocs, jeu dedans** | Le quartier entier sur la grille des modules, boucle incluse, emplacements de construction et objets cassables en place | Tu retrouves chaque point d'achat et chaque emplacement sans aide ; captures de la tour ; tu décides de l'extension et de la vanne | Trajets, vue dégagée vers la tour, robot campeur partout ; chaque objet cassable se casse et les chemins des ennemis suivent | groupés |
| **E5 — Extension et équilibrage** | Murs et tourelles ; ce que tu retiens du reste de la colonne Extension | Journaux de 3 joueurs extérieurs face aux seuils | Simulation des stratégies d'achat ; campeur avec murs et tourelles ; critères « bonne carte » rejoués | groupés |
| **E6 — Habillage et ambiance sonore** | Un lieu à la fois (cinq livraisons), puis armes, ennemis, points d'achat, constructions et objets cassables dans leurs trois états, affichage et sons restants, dans le traitement choisi à E3 | Capture à côté de E3 : « même jeu ? » ; captures de la tour | Poids et images en retard | groupés |
| **E7 — Publication** | 5 joueurs extérieurs, corrections, mise en ligne | Lignes « joueurs extérieurs » et dernière ligne du tableau « Bon jeu » | Journaux relevés face aux seuils | groupés |

### Règles de travail

1. **Deux régimes de retours.** *Courts* (E1 à E3, tout ce qui est sensation ou goût) : une vingtaine de minutes de jeu par tour, plusieurs tours dans la journée. *Groupés* (E4 à E7) : une séance par livraison, tous les retours en une fois, un tour de corrections, puis seulement les bloquants.
2. **Tu choisis, tu ne règles pas.** Trois préréglages à comparer, jamais de curseurs pour régler le jeu ; la sensibilité de la souris est un réglage du joueur.
3. **Des mesures plutôt que des avis.** Le journal de partie tranche chaque fois qu'un seuil existe.
4. **Chaque remarque est classée** Bloquant, Gênant ou Idée. Est Bloquant ce qui t'empêche de valider l'étape, sensation et goût compris. Seul le Bloquant est traité dans l'étape en cours ; le reste va dans `IDEES.md`.
5. **Changer d'avis a un prix affiché.** Je chiffre ce qui est jeté et quelles étapes rouvrent ; une chose entre, une chose sort. Univers et style restent libres jusqu'à E3 ; après, un changement refait E3 et E6.
6. **Décisions écrites** dans `DECISIONS.md` : date, décision, raison.
7. **Je vérifie avant toi**, par simulation, mesures et relecture d'un agent sceptique (`WORKFLOW.md`). Ce que je ne peux pas juger : la sensation et la beauté. C'est ton rôle et celui des joueurs extérieurs.
8. **Une livraison est un lien** à ouvrir dans le navigateur, sans rien installer : sur ta machine à E1, en ligne à partir de E2. Tu recrutes les joueurs extérieurs (1 à E2, 3 à E5, 5 à E7) ; chacun ne compte qu'une fois comme nouveau joueur.

## 8. Points ouverts

- **Ennemi devant une barricade ou un mur** quand un détour existe : il prend le chemin le plus court et casse ce qu'il y trouve (proposition de l'auteur : sinon, sur une carte où chaque point d'achat a deux chemins, rien n'est jamais cassé), ou il contourne. Décision du porteur à l'ouverture de E2 ; elle commande la carte de E4.
- **Construction, réglages** : prix, solidité, durée de pose, part du prix pour réparer et puissance des tourelles se fixent dans les specs de E2 et E5 et font partie du préréglage de difficulté. À trancher aussi dans la spec de E2 : coup au corps à corps à travers la barricade, joueur debout dans l'emplacement à la pose, pose en cours quand l'intermède finit, munitions tombées de l'autre côté, effet d'une explosion sur une construction.
- **Construction, choix de l'auteur hors des réponses du porteur** : barricades à E2 mais murs et tourelles à E5 ; seuil « 10 à 50 % de l'argent », à confirmer sur les journaux de E2 ; signal d'arrêt « construction inutile ou obligatoire » ; comportement du robot campeur ; retrait du poste radio, dont la tourelle se pose désormais sur un socle ; un mur arrête balles, corps et vue. À confirmer par le porteur à l'ouverture de E2.
- **Construction, prix** (estimations de l'auteur, montrées au porteur avant sa décision de ne rien retirer, par exception à la règle 5) : E1, rien de jeté dans la livraison, mais navigation, collisions et lancer de rayon se rouvrent à E2 ; E2, environ un tiers de plus ; E3, une barricade à habiller ; E4, emplacements et objets cassables à placer ; E5, murs et tourelles ; E6, trois états par objet. Au total, environ une étape de travail de plus. `GUIDE_NIVEAUX.md` ne parle pas des emplacements : à compléter avant E2, avec le plan de la carte.
- **Eau** : son effet sur le joueur n'est pas décidé. Proposition de l'auteur : elle ralentit, sans blesser. Décision du porteur à l'ouverture de E2, qui livre le marché noyé.
- **Plan de la carte** : la planche `Canton-Xiguan.png` citée par le guide manque. À fournir avant E2 ; sinon l'agent propose un plan d'après le guide, à valider par le porteur.
- **Nature des ennemis** : machines rigides animées par code (le plus sûr sans animateur) ou créatures à squelette partagé et trois animations. Décision à l'ouverture de E3.
- **Vanne** : le panel est partagé ; décision à la fin de E4, avec l'extension.
- **Hébergement** : celui de la version de test se choisit dans la recherche de E2, le définitif avant E7.
