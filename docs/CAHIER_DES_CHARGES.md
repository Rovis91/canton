# Canton — cahier des charges (v0.8)

FPS de survie par vagues, sur navigateur, solo, gratuit. Univers, lieux, créatures et visuels originaux.
**Ce document fait foi pour le quoi** : périmètre, critères, feuille de route. Accepté par le porteur le 2026-12-23 (v0.4) ; la v0.5 ajoute construction et destruction à sa demande ; la v0.6 reporte ses décisions du 2026-12-24 et s'aligne sur son plan de carte ; la v0.7 reporte deux retours de sa livraison de E2, le 2026-12-25 : il porte toutes les armes achetées, et aucun ennemi n'apparaît sous ses yeux ; la v0.8 reporte ses réponses à l'ouverture de E3, le 2026-12-25 : les ennemis sont des goules, et le travail de son commence à E3 (`DECISIONS.md`). `WORKFLOW.md` fait foi pour le comment. Le plan V3 du porteur, `carte/Xiguan.md`, fait foi pour la forme de la carte : lieux, niveaux, liaisons ; ses dimensions, ses positions de défense et ses réglages de rendu restent à valider dans le prototype, comme il le dit lui-même. `GUIDE_NIVEAUX.md` est une annexe pour la carte et le style. En cas d'écart, le cahier l'emporte sur le guide, et sur le plan pour tout ce qui n'est pas la forme de la carte ; un écart de forme avec le plan se corrige dans le cahier.

## 1. Vision

Plusieurs décennies après la guerre nucléaire, dans le quartier de Xiguan du vieux Canton : un marché couvert à mezzanine, relié par trois passerelles aux bâtiments voisins, entre un quai et une place. Au sol on passe sous les ponts, à l'étage on franchit les rues. Le canal borde le quartier ; la pluie et les flaques font l'ambiance, l'eau ne décide pas des trajets. Tu défends seul le quartier contre des vagues de plus en plus dures : des goules lentes, dangereuses par leur nombre. Entre deux vagues, un court répit pour rejoindre un point d'achat ou relever ses défenses, avec un argent qui ne suffit jamais à tout prendre. La partie se termine à ta mort ; le score est la vague atteinte.

**Style visé : réalisme rétro** (guide, § 2). Vert jade désaturé, gris béton, noir charbon, lumière ivoire, orange réservé aux interactions et aux dangers. Brume verte, chaleur humide, pluie. Pas de contours ni de tramage.

**Style atteignable.** Avis du panel : les images de concept sont des peintures, le jeu en aura une petite fraction de la densité. Proposition de l'auteur : modules low-poly sur grille, textures répétées, trois banians au plus, brume épaisse qui masque le lointain mais laisse la silhouette du repère de chaque lieu. Le rendu réel se choisit sur captures à l'étape E3, pas sur les concepts.

## 2. Piliers

1. **Le tir est satisfaisant** dès la première balle, son compris.
2. **Chaque intermède est un dilemme** : quoi acheter, quoi construire, et par quel chemin.
3. **La pression monte sans tricher** : aucun dégât sans signal.
4. **La carte se lit sans mini-carte.**
5. **On rejoue** en un clic.

## 3. Boucle de jeu

`Vague → prime → intermède (trajet + achats + constructions, passable) → vague suivante → … → mort → score → rejouer`

## 4. Périmètre v1

On construit d'abord un **noyau**. L'**extension** n'entre que si le porteur le décide à la fin de E4, au vu des critères « Bon jeu » mesurés à E2 et E4. Exception : murs et tourelles, décidés le 2026-12-23, et le démolisseur, placé à E5 par le porteur le 2026-12-24 (« dans tous les cas » est la lecture de l'auteur, § 8), entrent à E5 dans tous les cas.

| | Noyau (E1–E4) | Extension (E5) |
|---|---|---|
| Joueur | marche, sprint, saut, viser, recharger, porte le pistolet et toutes les armes qu'il a achetées, vie + armure | — |
| Armes | pistolet, fusil à pompe, fusil d'assaut | PM, fusil de précision, arme lourde |
| Ennemis | des goules, créatures de création propre : la goule, lente, qui arrive en nombre ; la goule blindée, plus grosse, plus lente, qui encaisse. Les deux frappent au corps à corps et cassent les constructions. Pour les règles du jeu, chacune reste la sphère de E2 (la boule et la boule blindée), que la goule habille sans la changer : elle est donc basse et ramassée (lecture de l'auteur, § 8) | démolisseur, à E5 avec murs et tourelles ; explosif ; cracheur à projectile lent et visible ; élite = blindée agrandie |
| Points d'achat | armurerie ; infirmerie (soins, armure, 3 atouts) | atelier (3 atouts de plus) |
| Carte | Xiguan, « le marché des passerelles » (plan V3) : quai et halle aux poissons, entrepôt, ateliers, logis, cour au banian, restaurant, place du marché, marché à mezzanine (« la halle », à ne pas confondre avec la halle aux poissons), auberge ; trois passerelles, escaliers A à D ; un repère par lieu (§ 6) | — |
| Construction | barricades sur les fenêtres et passages prévus par la carte ; objets que le joueur casse : caisses, palissades, bidons qui explosent, cloisons fines qui ouvrent un raccourci | murs sur emplacements prévus ; tourelles sur socles, 2 au plus à la fois |
| Divers | un ennemi n'apparaît pas à une entrée que le joueur voit, tant qu'une autre entrée est hors de sa vue ; munitions de base lâchées par les ennemis ; intermède de 45 s, écourtable ; sensibilité de la souris réglable ; touches lues par position (ZQSD comme WASD) ; pause quand le jeu perd la souris | — |

**Construction et destruction.** On construit et on répare seulement pendant l'intermède, sur des emplacements prévus par la carte, avec le même argent que les achats. Une barricade laisse passer les balles, pas les corps : ni les ennemis ni toi. Un ennemi ne frappe pas à travers une barricade debout : il doit la casser ; toi, tu tires à travers. Un mur arrête les balles, les corps et la vue. Devant une barricade ou un mur, l'ennemi compare le temps du détour au temps de destruction : il casse si c'est plus rapide, sinon il contourne. Les ennemis s'en prennent aussi aux tourelles ; les bâtiments, eux, restent debout. On paie sur l'emplacement, sans passer par un point d'achat. Réparer une construction encore debout coûte une fraction de son prix ; détruite, elle se rachète plein prix. Une tourelle tire seule jusqu'à sa destruction.

**Retiré de la v1.** Demandé par le panel : accroupi, musique, tireur à tir instantané. Proposé par l'auteur : mains visibles et rechargements animés (l'arme sort du cadre), mines et frappe d'artillerie.

**Hors périmètre** : multijoueur, classement en ligne, mobile, comptes, autres cartes, missions, progression entre parties, manette.

## 5. Technique

- **Moteur** : Three.js + TypeScript + Vite. Site statique. Git dès le premier jour, une étiquette git par étape validée.
- **Collisions et personnage** : bibliothèque de physique Rapier, pas de collisions maison. **Navigation des ennemis** : `recast-navigation`. Choix et versions confirmés par la recherche de E1. Les constructions changent les chemins en cours de partie : le moyen se choisit dans la recherche de E2, qui couvre les constructions et les cloisons cassées de E4. La règle de jeu, elle, est au § 4.
- **Destruction** : un élément cassable change d'état (intact, abîmé, détruit). Pas de débris simulés.
- **Ennemi bloqué** : immobile plus de 5 s sans attaquer le joueur ni une construction, et sans attendre dans la file derrière un ennemi qui attaque, il est replacé et le replacement est compté dans le journal.
- **Simulation déterministe** : la logique tourne sans affichage, ce qui permet de jouer 1 000 parties automatiques avec des robots (campeur, coureur, économe). Le campeur achète armes et soins comme l'économe et met le reste dans les constructions de son recoin : barricades à E2, murs et tourelles à E5. Leur adresse (précision, temps de réaction) est fixée dans la spec de E2. La durée d'une série se mesure au début de E2 ; au-delà d'une heure, le nombre de parties baisse et les seuils « sur 1 000 » suivent.
- **Trois préréglages A/B/C** par sujet (déplacement, tir, difficulté), à comparer en jeu. Pas de panneau de curseurs.
- **Journal de partie** exportable en un clic. Par vague : durée, temps entre les deux derniers ennemis tués, achats, constructions et réparations avec leur prix, constructions détruites, objets cassés, ennemis tués par tourelle, dégâts reçus avec le signal qui les précédait, ennemis replacés, images en retard. Pour la partie : vague de mort, durée totale, relance ou non.
- **Bouton de mesure** : fait apparaître 30 ennemis pendant 30 s (et, à partir de E5, deux tourelles qui tirent), fenêtre en 1920×1080, et compte les images en retard, c'est-à-dire arrivées plus de 20 ms après la précédente. Le chiffre qui compte est celui de ta machine, dans ton navigateur habituel ; il se lit à l'écran, sans bouton de copie.
- **Assets** : Blender par scripts pour les modules de décor ; bibliothèques libres (CC0) pour matières, sons, bases d'armes et de créatures, ces bases étant retravaillées jusqu'à ne plus être reconnaissables. Licences à relire avant toute intégration.
- **Lumière** : ambiance + brume + ombres rondes sous les personnages. À E3 se comparent la cuisson dans les couleurs de sommets et les moyens de rendu proposés par le plan V3 (pluie en particules, sol mouillé, ombres précalculées, étalonnage).
- **Ennemis animés** : une goule est une créature, donc un squelette et des mouvements, sans animateur dans l'équipe. Le moyen (mouvements écrits par script, ou repris d'une bibliothèque libre) se choisit dans la recherche de E3 et se juge à trente goules en mouvement.
- **Sons** : fichiers de bibliothèques libres dès E1, pas de synthèse. Le travail de son commence à E3 : une recherche des banques et ressources libres utilisables pour toute la v1 (licence, citation due ou non, format, poids, candidats par besoin du jeu ; CC0 d'abord, une licence à citation seulement si le porteur l'accepte), et les sons de deux armes. Le reste des sons entre à E6.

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

Un carrefour est un croisement de deux rues de la grille. Les lieux sont les quatre du tableau du plan V3 : quai et halle aux poissons, place du marché, cour au banian, marché et mezzanine ; chacun comprend les bâtiments qui le bordent, et le partage des bâtiments et des rues entre les lieux se fixe à E4, avec la liste des repères. Un repère est la silhouette propre à un lieu ; le plan en donne quatre exemples (grue du quai, banian de la cour, bannière du marché, linge des logis), et la liste, un par lieu, visible des carrefours, se fixe à E4. Sauf mention contraire, ces critères se mesurent sur la carte nue : rien de posé, rien de cassé.

| Critère | Seuil | Mesuré par | Étape |
|---|---|---|---|
| Un repère au moins visible depuis chaque carrefour : vue dégagée, silhouette que tu reconnais dans la brume | 100 % | lancer de rayons ; toi, sur une capture par carrefour | E4, E6 |
| Tu dis dans quel lieu tu es, à son repère | chaque lieu | toi, sur une capture par lieu | E4, E6 |
| Trajet entre deux points d'achat voisins | ≤ 12 s | robot | E4, E5 |
| Chaque point d'achat joignable par deux chemins | tous | graphe de navigation | E4, E5 |
| Part des achats (hors constructions) faits au même point d'achat | ≤ 70 % | simulation, puis journaux des joueurs extérieurs | E4, E5 |
| Tu retrouves chaque point d'achat sans aide | oui | toi | E4, E5 |
| Chaque point d'achat joignable depuis tout endroit où le joueur peut se tenir, toutes constructions posées | tous | graphe de navigation | E2, E4, E5 |
| Tu reconnais chaque emplacement de construction sans aide | oui | toi | E2, E4, E5 |
| Culs-de-sac ; couloirs forcés de plus de 10 m sans autre issue | 0 ; 0 | graphe de navigation | E2 (arène), E4 |
| Constructions posées : une même vague rejouée selon trois stratégies à budget égal (courir autour du marché, tenir la terrasse B, défendre la baie D) ; une stratégie qui l'emporte sur les trois mesures, vie perdue, dépenses et replis forcés | aucune | simulation | E5 |

### Signaux d'arrêt

Tu les juges à chaque livraison ; un seul suffit à classer une remarque Bloquant. Ennemis « sacs à points de vie » ; morts injustes ; économie cassée ; armes interchangeables ; recoin imprenable ; promenade infinie : tourner en rond devant la horde suffit à survivre (un ennemi lent seul se distance en marchant, c'est le nombre et les arrivées de plusieurs côtés qui doivent fermer la promenade) ; construction inutile ou obligatoire ; assets dont on devine la provenance ; chutes d'images sous pression.

## 7. Feuille de route

Principe : prouver d'abord ce qui peut tuer le projet — le plaisir du tir, puis la boucle, puis la capacité à produire le style. La carte complète et le contenu viennent après.

| Étape | Livrable | Ce que tu valides | Ce que je vérifie seul avant | Retours |
|---|---|---|---|---|
| **E1 — Stand de tir** | Salle en blocs, déplacement (touches par position, sensibilité réglable, pause), 1 arme avec son réel, 1 ennemi en continu, préréglages, mesure. Un module d'arcade passé par Blender, qui fixe la grille | Tes préréglages de déplacement et de tir ; tu rejoues 10 min sans y être obligé ; chiffre de ta machine | Robot sur circuit : ni blocage ni mur traversé ; 0 erreur ; module chargé à l'échelle | courts |
| **E2 — Boucle en arène** | Place du marché, marché avec l'escalier A et sa mezzanine, pont de l'auberge, terrasse et escalier B, rue du canal sous le pont, en blocs : 10 vagues écrites, puis la dixième se répète en plus dur ; argent, 2 points d'achat, 3 armes, 2 ennemis, barricades que les ennemis cassent et que tu répares, affichage (vie, armure, munitions, argent, vague), mort, relance en un clic. Version de test en ligne | 5 parties sur plusieurs tours, journal exporté ; ton préréglage de difficulté ; tu reconnais chaque emplacement de barricade sans aide ; les barricades te servent sans être obligatoires ; tu relances seul ; 1 joueur extérieur ouvre le lien et t'envoie son journal | 1 000 parties × 3 robots : économie, vagues jamais bloquées, campeur barricadé | courts |
| **E3 — Échantillon de style** | Un coin de rue en 3 traitements ; une barricade dans ses trois états ; la goule et la goule blindée, animées, 30 à l'écran ; sons définitifs de 2 armes ; note de recherche sur les sons libres pour toute la v1 | Tu choisis un traitement et acceptes par écrit que le jeu fini ressemblera à ça ; la goule et la goule blindée te conviennent ; les sons des deux armes te conviennent | Poids de l'échantillon rapporté au budget de 15 Mo ; images en retard, relevées dans l'échantillon avec 30 goules à l'écran, dont 6 blindées (choix de l'auteur) ; ton chiffre se lit à l'écran de l'échantillon | courts |
| **E4 — Xiguan en blocs, jeu dedans** | Le quartier entier sur la grille des modules, boucle incluse, emplacements de construction et objets cassables en place | Tu retrouves chaque point d'achat et chaque emplacement sans aide ; captures des repères ; tu décides de l'extension | Trajets, vue dégagée vers les repères, culs-de-sac et couloirs forcés, robot campeur partout ; chaque objet cassable se casse et les chemins des ennemis suivent | groupés |
| **E5 — Extension et équilibrage** | Murs, tourelles et démolisseur ; ce que tu retiens du reste de la colonne Extension | Journaux de 3 joueurs extérieurs face aux seuils | Simulation des stratégies d'achat ; campeur avec murs et tourelles ; une même vague selon trois stratégies ; critères « bonne carte » rejoués | groupés |
| **E6 — Habillage et ambiance sonore** | Un lieu à la fois (quatre livraisons, une par lieu du § 6), puis armes, ennemis, points d'achat, constructions et objets cassables dans leurs trois états, affichage et sons restants, dans le traitement choisi à E3 | Capture à côté de E3 : « même jeu ? » ; captures des repères | Poids et images en retard | groupés |
| **E7 — Publication** | 5 joueurs extérieurs, corrections, mise en ligne | Lignes « joueurs extérieurs » et dernière ligne du tableau « Bon jeu » | Journaux relevés face aux seuils | groupés |

À chaque livraison, tu relèves aussi le chiffre de ta machine au bouton de mesure (§ 6).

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

- **Construction, réglages** : prix, solidité, durée de pose, part du prix pour réparer et puissance des tourelles se fixent dans les specs de E2 et E5 et font partie du préréglage de difficulté. À trancher aussi dans la spec de E2 : joueur debout dans l'emplacement à la pose, pose en cours quand l'intermède finit, munitions tombées de l'autre côté. Le réglage de la règle « détour ou destruction » (§ 4) se fait à E2 sur l'arène, puis à E4 sur le quartier. Pour E4 : effet d'une explosion sur une construction.
- **Construction, choix de l'auteur à montrer au porteur dans la spec de E2** : le signal d'arrêt « construction inutile ou obligatoire » et le comportement du robot campeur (§ 5). Les autres choix de la v0.5 sont confirmés (`DECISIONS.md`, 2026-12-24).
- **Emplacements** : ceux de l'arène de E2 se fixent dans sa spec. Le plan V3 en propose trois pour le quartier (tourelle sur la terrasse B, fenêtre barricadable des logis C, mur à la baie de livraison D), à valider dans le prototype de E4 et de E5. `GUIDE_NIVEAUX.md` dit comment on les reconnaît.
- **Construction, prix** (estimations de l'auteur, montrées au porteur avant sa décision de ne rien retirer, par exception à la règle 5) : E1, rien de jeté dans la livraison, mais navigation, collisions et lancer de rayon se rouvrent à E2 ; E2, environ un tiers de plus ; E3, une barricade à habiller ; E4, emplacements et objets cassables à placer ; E5, murs et tourelles ; E6, trois états par objet. Au total, environ une étape de travail de plus.
- **Alignement sur le plan V3, prix** (estimation de l'auteur). Jeté dans le code : le bouton « Copier le résultat » de la mesure et son repli. E2 gagne un étage, deux escaliers et un pont, que le stand de tir n'avait pas : la physique et la navigation se rouvrent de toute façon pour les barricades. E5 gagne le démolisseur, un ennemi de plus hors de la décision d'extension, et la simulation des trois stratégies. E6 passe de cinq livraisons de lieux à quatre. E2 et E4 gagnent deux mesures sur le graphe (culs-de-sac, couloirs forcés). Sortent du projet : la tour, la station de pompage, la halle noyée, l'eau qui ralentit, et la vanne, qui n'a plus de halle à vider.
- **Repris du plan ou tirés par l'auteur, à montrer au porteur avec la spec de E2**, qui peut contester chacun : l'arène de E2, un repère par lieu à la place de la tour, l'eau hors des trajets et le bouton de copie retiré (repris de son plan et de sa demande, `DECISIONS.md`) ; le démolisseur à E5 « dans tous les cas », lecture de l'auteur de sa réponse « à E5, avec murs et tourelles » ; la vanne retirée ; le signal d'arrêt « promenade infinie » reformulé (§ 6) ; les quatre lieux, tirés du tableau du plan ; le critère « tu dis dans quel lieu tu es », de l'auteur ; « culs-de-sac et couloirs forcés » et « trois stratégies », tirés du « premier test jouable » du plan ; E6 en quatre livraisons ; le cadre orange d'un emplacement vide (`GUIDE_NIVEAUX.md` § 4).
- **Trois stratégies** (§ 6) : la définition d'un repli forcé, sa ligne dans le journal, les robots des trois stratégies et ce que chacune pose avec son budget se fixent dans la spec de E5 ; à E4 la tourelle de B et le mur de D n'existent pas encore.
- **Dimensions du quartier** : l'emprise de 120 × 120 m du plan est une cible de prototype, à confirmer à E4 par le critère « trajet entre deux points d'achat voisins ≤ 12 s ».
- **Démolisseur** : le plan le nomme, le porteur le place à E5 ; ce qu'il fait de plus qu'une boule se fixe à l'ouverture de E5. Le plan cite aussi des « sprinteurs », alors que le porteur veut des ennemis lents : à lui poser à l'ouverture de E5.
- **Nature des ennemis** : des goules, donc des créatures (porteur, 2026-12-25, à l'ouverture de E3). Lecture de l'auteur, à lui faire confirmer sur l'échantillon de E3 : la goule habille les deux ennemis de E2 sans changer leur volume de jeu, une sphère de 0,8 m de diamètre pour la goule, de 1,4 m pour la goule blindée ; elle est donc basse et ramassée, pas debout à taille d'homme. Une goule debout plus grande que sa sphère rouvrirait les règles de E2 (tir, barrage, passage sous les portes).
- **Goules et son à E3, prix** (estimation de l'auteur, règle 5 du § 7 ; montrée au porteur à la livraison de E3). Entrent : des créatures animées à la place de machines rigides ; à E3, une recherche sur les sons libres pour toute la v1. Sort : la piste « machines rigides animées par code ». Jeté : rien, aucun ennemi n'avait encore de visuel et aucun son n'était choisi hors celui du pistolet de E1. E3 gagne un squelette, des mouvements et la note sur les sons, et habille deux ennemis au lieu d'un, la goule et la goule blindée (choix de l'auteur : la seconde est la première en plus gros, avec des plaques). Dans le jeu, les ennemis restent des sphères jusqu'à E6 : E4 et E5 ne changent pas ; E6 coûte plus cher par ennemi, chaque type demandant son corps et ses mouvements là où une machine rigide n'aurait demandé qu'un corps (ordre de grandeur de l'auteur : le double par type). Rien ne sort en échange de la recherche sur les sons : par exception à la règle 5, choix de l'auteur à lui faire confirmer à la livraison de E3, puisque rien n'est jeté (à la v0.5, c'est lui qui avait décidé de ne rien retirer). La créature propre à Canton est décrite dans la spec de E3 ; le sceptique la contrôle avec le signal « assets dont on devine la provenance ». E6 garde les sons restants, dont le choix est préparé par la note de E3. La barricade reste cassable (porteur, 2026-12-25) : rien ne change au cahier, la règle « détour ou destruction » du § 4 tient.
- **Hébergement** : celui de la version de test se choisit dans la recherche de E2, le définitif avant E7.
- **Retours de livraison de E2, prix** (estimation de l'auteur, règle 5 du § 7, écrite après ses retours : elle lui est montrée à la livraison suivante, avec les choix de l'auteur de l'amendement 1 de la spec, listés dans `ETAT.md`). Entrent : toutes les armes achetées restent portées ; aucun ennemi n'apparaît à une entrée que le joueur voit. Sort : la seconde arme unique, que l'achat suivant remplaçait. Jeté : quelques tests de E2 ; deux tickets et une simulation de plus dans E2, aucune autre étape rouverte. À voir à E5 : six armes portées avec celles de l'extension, à parcourir à la molette, et le critère « ≤ 70 % pour chaque arme » du § 6 avec le signal « armes interchangeables », puisque acheter une arme ne coûte plus l'autre ; à voir à E4 : sur la carte entière, des entrées placées hors de vue rendent la règle d'apparition rarement utile.
