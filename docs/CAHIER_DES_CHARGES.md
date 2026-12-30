# Canton — cahier des charges

FPS de survie par vagues, sur navigateur, solo, gratuit. Univers, lieux, créatures et visuels originaux.

**Ce document dit le jeu voulu** : vision, périmètre, règles en mots, critères, étapes. Les valeurs (vitesses, prix, solidités, vagues, armes) vivent dans `src/partie/` et ne sont pas recopiées ici. Pourquoi un choix a été fait : `DECISIONS.md`. Le changer : `WORKFLOW.md`, « Changements ». Les seuils du § 6 sont des critères, pas des réglages : ils ne vivent qu'ici.

Le plan du porteur, `carte/Xiguan.md`, fait foi pour la forme de la carte : lieux, niveaux, liaisons. Pour tout le reste, ce cahier l'emporte sur lui.

## 1. Vision

Plusieurs décennies après la guerre nucléaire, dans le quartier de Xiguan du vieux Canton : un marché couvert à mezzanine, relié par des passerelles aux bâtiments voisins, entre un quai et une place. Au sol on passe sous les ponts, à l'étage on franchit les rues. Le canal borde le quartier ; la pluie et les flaques font l'ambiance, l'eau ne décide pas des trajets.

Ceux qui sont restés humains vivent sur l'autre rive. Tu en viens, seul, par un câble tendu au-dessus de l'eau : tu es le sonneur. Tu fais du bruit dans le quartier mort, pour que les goules viennent à toi et pas vers les tiens (`HISTOIRE.md`). Tu tiens contre des vagues de plus en plus dures. Les goules sont d'anciens habitants qui ont muté, lentes pour la plupart, dangereuses par leur nombre. Entre deux vagues, un court répit : recevoir par le panier du câble la commande de la vague précédente, passer la suivante, poser ses défenses, avec un argent qui ne suffit jamais à tout prendre. Il y a quinze vagues : la partie se termine à ta mort, ou par une victoire quand la quinzième est tenue ; le score compte les ennemis tués et les vagues finies.

**L'ambiance d'abord.** Le jeu doit donner le sentiment d'entrer dans un monde détruit et vidé, « mais qu'est-ce qui s'est passé ici ». Elle passe par le décor, par la lumière et l'obscurité, par les corps qui tombent et par le son, qui change d'un lieu à l'autre. La nature a muté et repris ses droits. Le monde est silencieux, à part une vieille musique qui sort des haut-parleurs publics : « bruit voulait dire danger ». Pas de photoréalisme.

**Style : réalisme rétro.** Vert jade désaturé, gris béton, noir charbon, lumière ivoire. L'orange est réservé à ce qui sert au joueur ou le menace (la liste exacte : `HISTOIRE.md`, règles des décors). Le vert vient du filtre de couleurs et de la végétation. Ni contours ni tramage. L'aspect commun est décrit dans `STYLE.md`.

## 2. Piliers

1. **L'ambiance d'abord.** Quand deux choix se valent, celui qui sert l'ambiance l'emporte ; elle ne passe ni devant le pilier 4 ni devant le pilier 5. Chaque objet du décor a une raison d'être (`EPOQUE.md`). Lumière et pénombre comptent dans le jeu, comme large et étroit, haut et bas : de la pénombre on voit bien ce qui est dans la lumière, mais on peut y être surpris ; de la lumière on ne voit pas dans la pénombre. Jamais de noir complet. Une goule cachée s'entend ; une issue et le panier restent visibles.
2. **Le tir est satisfaisant** dès la première balle, son compris.
3. **Chaque intermède est un dilemme** : quoi commander une vague à l'avance, quoi construire et où. Le temps, lui, ne presse pas.
4. **La pression monte sans tricher** : aucun dégât sans signal.
5. **La carte se lit sans mini-carte.**
6. **On rejoue** en un clic.

## 3. Boucle de jeu

`Vague → prime → intermède (livraison du panier + commande au panier + matériaux ramassés, atelier, constructions, puis la cloche du quai ou le gong de la place) → vague suivante → … → mort ou victoire → score → rejouer`

## 4. Périmètre

| | Dans le jeu | À faire, déjà accordé | En option, sur décision du porteur |
|---|---|---|---|
| Joueur | marche, sprint, saut (enchaîné, il prend de l'élan), accroupi, visée, rechargement ; porte les armes qu'il a trouvées ou achetées ; vie et armure ; corps à corps à la mailloche | — | — |
| Armes | pistolet, puis un dans chaque main, fusil de chasse à deux canons, fusil d'assaut, sulfateuse (arme lourde : on ne court pas avec), grenades, cocktails molotov | — | pistolet-mitrailleur, fusil de précision |
| Ennemis | goule de base, lente et nombreuse ; brute, plus grosse, plus lente, qui encaisse et va tout droit ; sprinteuse ; échafaudeur, qui grimpe aux murs ; pêcheur au filet, qui ralentit de loin ; chien, rare, fragile et très rapide ; un boss, seul à la seizième vague, le soldat aux braises | — | explosif, cracheur à projectile lent et visible, élite |
| Commande | armes, munitions, soins, armure, atouts, grenades, cocktails, kits de barricade, de mur, de tourelle, mines, barbelés ; à l'atelier du restaurant, ce qui se pose et se lance, contre des matériaux seuls | — | d'autres atouts |
| Construction | barricades, murs et tourelles, posés où l'on veut, démontés ou déplacés ; mines et barbelés, posés où l'on veut, sans reprise ; tas de caisses que le joueur casse, bidons qui explosent | — | — |
| Vagues | quinze vagues, puis le boss seul, et une victoire | — | — |
| Carte | Xiguan, « le marché des passerelles » ; cinq lampes à braise et les autres objets de l'atome ; des haut-parleurs publics qui jouent seuls la même musique ; les scènes du quai et de la place (`HISTOIRE.md`) ; six caisses scellées aux étages ; de petits trous au bas des murs ; quatre accès scellés à ouvrir | huit scènes au marché couvert | — |

**Règles.**

- **Commande au panier.** Pendant l'intermède, au pied de la grue du quai et nulle part ailleurs, tu écris ce que tu veux sur un papier, comme un ticket de caisse ; l'argent et le panier partent quand tu paies. Il redescend à l'intermède suivant avec tout ce qui a été payé, balles et soins compris, et rien d'autre. Une livraison non prise t'attend, même pendant une vague. Un ticket non payé n'est pas envoyé et attend l'intermède suivant.
- **Zones.** Seul le quai est ouvert au début. Chaque vague, de la deuxième à la onzième, en ouvre une, par un seul côté : une percée se fend au calme et l'on y cogne ; à la vague, les premiers ennemis poussent vraiment derrière, une flèche montre où, et elle tombe quand le joueur la regarde, ou au bout d'un temps. Les autres portes portent une barre orange et ne s'ouvrent que de l'intérieur, touche tenue ; quelques murs ne tombent jamais. La place, puis le restaurant, viennent à deux vagues différentes ; l'auberge aussi, rez-de-chaussée puis étage. Le marché, les logements et l'étage de l'auberge s'ouvrent plus tôt à qui y entre par le haut. Une zone fermée n'abrite jamais : pendant une vague, elle cède à qui y met le pied. Des éboulements et des murs de l'armée coupent pour de bon le tour du marché.
- **Matériaux et atelier.** Le joueur ramasse, d'un appui, du bois, de la ferraille et de la poudre dans tout le quartier, là où ils auraient été laissés ; tous sont là dès le début de la partie et aucun ne revient ; à tout moment, pendant une vague aussi, il fabrique à l'atelier du restaurant ce que le panier vend pour construire et lancer, sans argent et tout de suite. La partie ne s'arrête pas pendant qu'il fabrique. Le panier vend toujours tout.
- **Accès scellés.** Quatre, deux bouches d'égout et deux portes, s'ouvrent entre deux vagues, sans retour. Chacun ajoute un dixième d'ennemis à chaque vague, qui arrivent comme les autres, multiplie les points et donne aussitôt des matériaux. Rien n'oblige à en ouvrir.
- **Score.** Il compte les ennemis tués et les vagues finies ; le meilleur de chaque difficulté est gardé sur la machine.
- **Intermède.** Il dure tant que le joueur n'a pas frappé, à la mailloche ou d'une balle, la cloche d'alarme, au poste de l'armée sur le quai, ou le gong, quand la place est ouverte ; aucune vague ne part seule, la première non plus. Commande et livraison restent à la grue. Le gong est sur une estrade, au milieu de la place ; on y monte par deux côtés, rien ne s'y pose, ce n'est pas un refuge. Attendre ne rend ni vie, ni argent, ni livraison ; il laisse seulement le temps de ramasser les matériaux. La prime tombe à la fin de la vague ; sonner n'en donne pas.
- **Ouverture.** Une seule phrase, puis la descente au câble, à la première partie de chaque visite. Une relance démarre au pied de la grue.
- **Vagues et fin.** Seize vagues : deux ou trois goules à la première, couchées sur le quai parmi les morts, qui se relèvent quand la cloche sonne ; une brute et un ou deux échafaudeurs dès la troisième ; puis des sprinteuses, un ou deux chiens dès la cinquième, des pêcheurs au filet ; les dix premières montent sans doubler, les cinq d'après ont chacune leur visage ; à la seizième, la terre tremble, tout ce que le joueur a construit tombe, et le boss vient seul. Quand il tombe, la partie est gagnée ; un écran le dit, et on rejoue en un clic. Un joueur qui connaît le jeu gagne une partie sur cinq en difficulté normale, une sur vingt en rude ; la clémente reste accessible.
- **Construire.** À tout moment, pendant une vague aussi, avec un kit acheté au panier ou fabriqué à l'atelier, posé où l'on veut sur un sol plat, jamais sur un ennemi. L'objet se montre d'abord là où il irait, en blanc transparent, ou en rouge avec sa raison s'il ne peut pas s'y poser. Un kit non posé se garde, et rien ne limite le nombre de pièces posées. Rien ne se répare. Une barricade ou un mur se démonte, et le kit est perdu ; une tourelle se déplace gratuitement.
- **Ce qui arrête quoi.** Une barricade laisse passer les balles, pas les corps : ni les ennemis ni toi. Un ennemi ne frappe pas à travers une barricade debout ; toi, tu tires à travers. Un mur arrête les corps, les balles, les souffles et la vue.
- **Tourelle.** Elle tire seule sur l'ennemi le plus proche que rien ne masque, le boss d'abord, jusqu'à ce que les ennemis la détruisent. Elle ne blesse pas le joueur, et ses balles ne comptent pas double à la tête. En vente seulement dans les dernières vagues ; autant qu'on veut, chacune plus chère que celle d'avant.
- **Mine.** Les ennemis ne la voient pas. Quand l'un d'eux marche dessus ou juste à côté, elle donne un signal, puis saute et blesse tout ce qui est près d'elle ; le joueur ne la déclenche pas, mais il est blessé s'il reste à côté.
- **Barbelés.** Ils freinent beaucoup tout ennemi qui les traverse, le boss compris, sans l'arrêter ni le blesser ; après un certain nombre d'ennemis, ils sont écrasés. Le joueur passe sans gêne. Les ennemis ne les contournent pas et ne les frappent pas.
- **Plusieurs accès.** Les ennemis ne viennent pas en colonne par le plus court : ils se partagent les accès de l'endroit où est le joueur, sans détour déraisonnable. Les échafaudeurs cherchent d'abord à arriver dans le dos du joueur, par un mur ou une ouverture, quand un chemin existe ; sinon un mur à grimper, là où l'on ne monte pas à pied ; la brute et le boss vont tout droit.
- **Détour ou destruction.** Devant une construction, la goule et la sprinteuse comparent le temps du détour au temps de la casser, et prennent le plus court ; elles n'entament presque pas un mur, et ne s'y attaquent que si rien d'autre ne ferme le passage ; elles s'en prennent aussi aux tourelles. La brute ne compare pas : elle va tout droit, comme si rien de cassable n'existait, et détruit ce qu'elle trouve, un mur plus lentement qu'une barricade. Les bâtiments restent debout.
- **Sprinteuse.** Plus rapide que le joueur qui marche, moins que le joueur qui court : on ne la sème qu'en courant, donc sans tirer. Elle tombe vite.
- **Sauts d'étage.** Un ennemi à l'étage saute vers le joueur, garde-corps compris, quand c'est plus court que l'escalier. En l'air ou sur un mur, aucun ennemi ne frappe : son signal ne commence qu'une fois au sol.
- **Échafaudeur.** Petit et fragile, rapide au sol, plus lent sur un mur. Il monte et descend les murs, entre par les fenêtres, passe par-dessus une construction s'il reste la place au-dessus ; une ouverture bouchée jusqu'en haut l'arrête. Touché sur un mur, il en tombe. Il ne va jamais là d'où l'on ne revient pas à pied.
- **Ennemis.** Ils frappent au corps à corps, après un signal. Ils barrent le passage du joueur, qui ne monte pas dessus. Là où ils ne peuvent pas aller, le joueur n'est pas à l'abri : ils viennent au plus près et frappent de plus loin. Un ennemi apparaît partout où il peut rejoindre le joueur, à plus de 20 m, toujours avec un mur ou un bâtiment du quartier entre eux, où que le joueur regarde ; derrière lui de préférence. Sans place cachée, il attend. Un mort qui se relève reste là où il est tombé. Un ennemi ne lâche rien.
- **Échafaudeur, pêcheur, boss, caisses scellées et petits trous** sont tes choix du 2026-12-27. Les points marqués « (auteur) » dans leurs tickets ne le sont pas : tu les juges en jouant.
- **Pêcheur au filet.** Il s'arrête à portée, balance son filet, puis le lance là où est le joueur : être en mouvement quand il part l'évite, un mur ou une construction l'arrête. Pris dedans, le joueur va moins vite un court moment, sans sprint ni saut : jamais immobilisé, jamais blessé, il tire toujours. Un second filet ne rallonge pas le premier, et ils ne sont jamais plus de deux pêcheurs. Il recule si on l'approche ; au contact, il frappe comme une goule.
- **Boss.** Le soldat aux braises doit tomber pour gagner. Six plaques de plomb, tête, torse, dos, épaules et jambes, arrêtent les balles : on les fait sauter une à une, plus vite à la grenade ou au fusil de chasse, et il accélère à chaque plaque perdue, sans jamais rattraper le joueur qui court. Toute arme en vient à bout. Il va droit à la tourelle debout la plus proche, sinon au joueur, et casse tout ce qui est construit, un mur en quelques coups, en fendant la foule qui l'en sépare ; les tourelles le visent avant les autres, même plus proches. Son signal dure deux fois celui d'une goule, et aucun de ses coups ne tue un joueur en pleine vie.
- **Cocktail molotov.** Il se lance comme une grenade, se brise au premier choc et laisse au sol un feu qui dure. Tout ce qui s'y tient brûle par à-coups, le joueur aussi, moins ; un bidon s'allume ; les constructions n'en souffrent pas, et un mur arrête les flammes. Les ennemis ne l'évitent pas.
- **Grappin du boss.** De loin et en vue, il le balance, ce qui prévient, puis le lance là où est le joueur : bouger de côté ou un mur l'évite, et derrière un garde-corps ou un étal il vient à pied. Pris, le joueur ne marche plus, il est ramené peu à peu vers lui, mais il vise et tire ; assez de dégâts faits au boss, plomb compris, rompent la prise. Jamais tenu sans fin : il lâche aussi au bout d'un temps, ou si un mur les sépare.
- **Armes et balles.** Le joueur commence avec la mailloche. Le pistolet est sur un soldat mort, dans la halle ; un second, au restaurant, facultatif, en met un dans chaque main pour toute la partie : plus vite, plus longtemps, moins droit, sans viser. Un seul article de munitions sert le pistolet et toutes les armes payantes portées. Les balles ne viennent que de l'achat au panier, de l'atelier et des caisses scellées ; qui les achète ne tombe pas à court avant la vague 8, même en manquant un tir sur deux.
- **Caisses scellées.** Six, dans trois anciens postes de l'armée, à l'étage. Chacune s'ouvre une fois, touche tenue quelques secondes sans tirer, à tout moment ; un coup reçu fait recommencer. Trois sortes, qui se reconnaissent de loin : munitions, soins, explosifs, où l'on trouve une grenade ou une mine en ouvrant ; le tirage change à chaque partie. Ouvrir ne prend rien : un nouvel appui prend le contenu, et ce qui ne rentre pas y reste. L'étage de l'auberge est le dernier poste que les soldats ont tenu : le milieu est libre pour deux tourelles, et sa brèche au nord reste ouverte.
- **Petits trous.** Au bas de six murs. Le joueur y passe accroupi, l'échafaudeur et le chien sans ralentir, la sprinteuse un peu ralentie ; les autres font le tour. On n'y est pas à l'abri, et un kit posé devant le bouche.
- **Tir.** Une balle touche le corps que l'on voit. La tête compte double, pour une balle comme pour un coup.
- **Membres perdus.** Un ennemi peut perdre un bras ou une jambe avant de mourir : il frappe alors d'un seul bras, moins fort, ou rampe vers le joueur. Le boss, non.
- **Morts.** La mort dépend de l'arme : la sulfateuse et l'explosion mettent en morceaux, le fusil de chasse éventre de près, le feu fait s'écrouler sans sang, une balle laisse le corps entier. Le sang fait des mares et des traînées.
- **Revenants.** Un mort sur vingt se relève une ou deux vagues plus tard, là où il est tombé. Son corps remue et râle avant : on a le temps de le voir ou de l'entendre.
- **Corps.** Une goule tuée tombe par la physique et son corps reste, avec son volume. À faire : qu'il puisse arrêter les balles et les goules quand il prend trop de place. Les débris et les objets du décor ont eux aussi un volume et une physique.
- **Confort.** Sensibilité de la souris et volume réglables ; touches lues par position (ZQSD comme WASD) ; pause quand le jeu perd la souris ; image allégée si l'ordinateur ne suit pas.

**Retiré** : tireur à tir instantané, frappe d'artillerie, musique de fond, lampe torche, points d'achat répartis dans la carte, emplacements de construction, réparation. L'arène de E2, qui ne sert plus qu'aux essais, garde les trois derniers.

**Hors périmètre** : multijoueur, classement en ligne, mobile, comptes, missions, progression entre parties, manette. D'autres cartes et d'autres modes sont des idées pour plus tard (`IDEES.md`).

## 5. Technique

- **Moteur** : Three.js, TypeScript, Vite. Site statique. Physique : Rapier. Navigation des ennemis : `recast-navigation`. Versions : `package.json`.
- **La partie tourne sans affichage, à pas fixe**, derrière une seule interface (`DECISIONS.md`, « Architecture ») : les robots jouent des centaines de parties pour régler l'économie et les vagues. Trois robots : campeur (se retranche et met son argent dans les constructions), coureur, économe.
- **Ennemi bloqué** : immobile trop longtemps sans attaquer ni attendre son tour, il est replacé, et le journal le compte.
- **Préréglages** : trois par sujet à régler, que le porteur compare en jeu. Pas de curseurs pour régler le jeu. L'aspect, lui, se fabrique avec des variables.
- **Journal de partie** exportable en un clic : de quoi vérifier les critères du § 6. **Bouton de mesure** : trente ennemis pendant trente secondes, en 1920 × 1080, et la part d'images en retard, c'est-à-dire arrivées plus de 20 ms après la précédente.
- **Assets** : fabriqués par scripts Blender, modulaires, pilotés par des variables, d'après des références qui inspirent sans être copiées. Rien n'est acheté. Aucun modèle tout fait. Bibliothèques libres (CC0 d'abord) pour les matières, les mouvements et les sons ; chaque licence est lue et inscrite avant l'intégration (`ASSETS.md`, `SONS.md`).
- **Lumière** : tout est précalculé, sauf l'éclair des tirs. Cinq lampes à braise éclairent encore, fixes et faibles, sauf deux plus fortes, à l'établi et à l'avant-poste ; une salle à lampe garde au moins un coin sombre. Vu de dehors, un intérieur en pénombre est trop sombre pour y voir ; dedans, on y voit. Ce qui bouge reçoit la lumière de l'endroit où il est. Pas de brume, sauf au loin sur l'eau.
- **Son** : pas de musique, hors celle des haut-parleurs du quartier ; le silence, un bruit du monde, de rares bruits inquiétants ; des pas selon le sol, pour le joueur et les goules ; la voix des goules ; un écho léger selon la taille et la matière de l'endroit. Enregistrements libres, pas de synthèse.
- **Haut-parleurs** : quelques pavillons publics, qui servaient à la propagande, dont un s'entend depuis le quai de la grue. Ils jouent seuls, tous la même musique en même temps, en boucle, d'un son nasillard ; le joueur ne les allume ni ne les éteint. La musique est découpée aux silences en petits fichiers : un morceau et un instant sont tirés au hasard à chaque partie, puis les morceaux se suivent. Elle se télécharge après le début de la partie, jamais avant de jouer, et un morceau à la fois ; d'ici là, ils soufflent. Tous ceux qu'on voit jouent. Elle s'entend distinctement dans un tiers du quartier et encore un peu dans la moitié au moins ; le côté d'où elle vient et les murs la situent ; elle peut couvrir des pas, un râle ou une arrivée lointaine, jamais le cri d'une goule qui va frapper ; elle ne les attire pas pour l'instant. La musique est l'album du porteur, qui le dit libre de droits. Entier ou découpé, il n'entre dans le dépôt et en ligne qu'une fois sa source et sa licence relues et inscrites dans `SONS.md`, et si cette licence permet de le redistribuer. D'ici là, il se lit sur sa machine, dans un dossier que git ignore, et la version en ligne souffle. Sans fichier, les haut-parleurs soufflent.
- **Goules** : des humains debout, animés, toutes différentes. On valide la goule de base avant d'en dériver les autres.

## 6. Critères de succès

### Bon jeu

| Critère | Seuil | Mesuré par | Étape |
|---|---|---|---|
| Tu continues à jouer, ou tu relances, sans y être invité | oui | toi | chaque livraison |
| Dégâts reçus sans signal visuel ou sonore, bidons compris | 0 | journal, toutes parties | E5, E6 |
| Vague de mort à la première partie, médiane des joueurs extérieurs | entre 4 et 8, à rejuger depuis la difficulté du 2026-12-28 | leurs journaux | E5, E7 |
| Durée d'une partie, médiane des joueurs extérieurs | 10 à 20 min | leurs journaux | E5 |
| Parties où tout est acheté (armes et atouts) avant la vague 10 | 0 sur 1 000 | simulation | E5 |
| Part des parties où une même arme payante est achetée | ≤ 70 % pour chaque arme | simulation et journaux des joueurs extérieurs | E5 |
| Parties qu'un robot campeur, toutes constructions comprises, ou coureur gagne, en difficulté normale | 0 sur 1 000 | simulation | E5 |
| Parties gagnées en difficulté normale par un joueur qui connaît le jeu | une sur cinq, comptée à partir de sa sixième partie | journaux, toi et joueurs extérieurs qui rejouent | E5, E7 |
| Parties gagnées en difficulté rude par un joueur qui connaît le jeu | une sur vingt | journaux | E5, E7 |
| Parties gagnées en difficulté clémente, les trois robots réunis | au moins une sur cinq | simulation | E5 |
| Part de l'argent dépensé en constructions, médiane | entre 10 % et 50 % | journaux | E5 |
| Temps entre les deux derniers ennemis tués d'une vague, médiane | < 10 s | journal, toutes parties | E5 |
| Ennemis replacés pour blocage | 0 par partie | simulation | E5 |
| Images en retard sur ta machine | ≤ 5 % | bouton de mesure | chaque livraison |
| Poids téléchargé avant de pouvoir jouer, sans la musique des haut-parleurs, compression comprise | < 20 Mo | construction | chaque livraison |
| Poids total du jeu publié, compression comprise, musique des haut-parleurs en ligne incluse | < 35 Mo | construction | chaque livraison |
| Le joueur achète sans qu'on lui explique ; il relance sans qu'on le lui propose | 4 sur 5 ; 3 sur 5 | toi, en regardant jouer ; journal pour la relance | E7 |

Les robots jouent le quartier tout ouvert, pistolet en main : leurs relevés ne disent rien des huit premières vagues.

### Bonne carte (testée en combat, sans mini-carte)

Un carrefour est un croisement de deux rues. Les lieux sont quatre : quai et halle aux poissons, place du marché, cour au banian, marché et mezzanine. Un repère est la silhouette propre à un lieu. Sauf mention contraire, ces critères se mesurent sur la carte nue : rien de posé, rien de cassé, toutes les zones ouvertes.

| Critère | Seuil | Mesuré par |
|---|---|---|
| Un repère au moins visible depuis chaque carrefour, que tu reconnais de loin | 100 % | lancer de rayons ; toi, sur captures |
| Tu dis dans quel lieu tu es, à son repère | chaque lieu | toi, sur captures |
| Trajet jusqu'au panier depuis l'endroit le plus éloigné | 15 s au sprint (seuil à valider par le porteur) | `npm run carte` |
| Le panier joignable par deux chemins, sans objet posé | oui | graphe de navigation |
| Le panier et le gong joignables de partout ; un joueur enfermé par ses constructions se libère en les démontant | oui | graphe de navigation ; robot enfermé, à E5 |
| Tu poses chaque objet sans explication | oui | toi, à E5 |
| Tu retrouves le panier et le gong sans aide | oui | toi |
| Culs-de-sac ; couloirs forcés de plus de 10 m sans autre issue | 0 ; 0 | graphe de navigation |
| Une même vague rejouée selon trois stratégies à budget égal, avec des objets posés librement : une stratégie l'emporte sur la vie perdue, les dépenses et les replis forcés | aucune | simulation, à E5 |

Ce qui fait une bonne carte : des bifurcations dont le risque se lit avant de choisir ; une hauteur qui sert à surveiller ou à contourner ; des passages étroits et des espaces ouverts qui alternent ; des chemins en boucle ; jamais une position invincible.

### Signaux d'arrêt

Tu les juges à chaque livraison ; un seul suffit à classer une remarque Bloquant. Ennemis « sacs à points de vie » ; morts injustes ; économie cassée ; armes interchangeables ; recoin imprenable ; promenade infinie (tourner en rond devant la horde suffit à survivre) ; construction inutile ou obligatoire ; assets dont on devine la provenance ; chutes d'images sous pression.

## 7. Feuille de route

| Étape | Livrable | Ce que tu valides |
|---|---|---|
| E1, stand de tir | faite, validée le 2026-12-24 | — |
| E2, boucle en arène | faite, validée le 2026-12-25 | — |
| E3, échantillon de style | premier échantillon refusé ; le style s'est fixé sur les objets du décor, que tu as adoptés le 2026-12-25 | la goule de base et la brute |
| E4, Xiguan en blocs | faite ; quartier validé le 2026-12-25 | — |
| V1, le jeu réuni | livrée le 2026-12-26, tes retours sont en cours (`ETAT.md`) | l'ambiance, les goules, les armes en main, l'interface, la difficulté |
| **E5, extension et équilibrage** | pose libre en kits, murs, tourelles, sprinteuse, trajet propre à la brute ; quinze vagues, le boss et une victoire ; les lampes à braise et les haut-parleurs (spec #68) ; les ajouts du 2026-12-27 (§ 4, « À faire ») ; simulation des stratégies | journaux de 3 joueurs extérieurs face aux seuils ; l'un d'eux ou toi gagne au moins une partie ; tu poses chaque objet sans explication |
| **E6, habillage et ambiance sonore** | ce qui reste à habiller, lieu par lieu ; lumière, acoustique et chutes de chaque lieu ; la pénombre rejugée avec la difficulté | « même jeu ? » à côté du style retenu ; captures des repères ; tu écoutes et tu regardes en jeu |
| **E7, publication** | 5 joueurs extérieurs, corrections, mise en ligne | critères « joueurs extérieurs » du § 6 |

### Règles de travail

1. **Deux régimes de retours.** *Courts* pour tout ce qui est sensation ou goût : plusieurs tours dans la journée. *Groupés* à partir de E4 : une séance par livraison, un tour de corrections, puis seulement les bloquants.
2. **Tu choisis, tu ne règles pas.** Trois préréglages à comparer, jamais de curseurs pour régler le jeu.
3. **Des mesures plutôt que des avis.** Le journal tranche chaque fois qu'un seuil existe.
4. **Chaque remarque est classée** Bloquant, Gênant ou Idée. Est Bloquant ce qui t'empêche de valider l'étape, sensation et goût compris. Seul le Bloquant est traité dans l'étape en cours ; le reste va dans `IDEES.md`.
5. **Changer d'avis a un prix affiché.** Je chiffre ce qui est jeté et quelles étapes rouvrent ; une chose entre, une chose sort, sauf si tu acceptes que le projet s'allonge.
6. **Décisions écrites** dans `DECISIONS.md` : date, décision, raison.
7. **Je vérifie avant toi**, par simulation, mesures et relecture d'un agent sceptique (`WORKFLOW.md`). Ce que je ne peux pas juger : la sensation et la beauté. C'est ton rôle et celui des joueurs extérieurs.
8. **Une livraison s'ouvre sans rien installer** : un lanceur à double-cliquer sur ta machine, ou un lien. Tu recrutes les joueurs extérieurs (3 à E5, 5 à E7) ; chacun ne compte qu'une fois comme nouveau joueur.
