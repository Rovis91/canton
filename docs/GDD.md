# Canton — document de conception (GDD)

FPS de survie par vagues, sur navigateur, seul ou jusqu'à quatre ensemble, gratuit. Univers, lieux, créatures et visuels originaux.

**Ce document dit le jeu voulu, et ne devrait presque jamais changer** : vision, piliers, boucle, règles en mots, critères. Ni valeur, ni nombre d'objets, ni liste de contenu : ils vivent dans `src/partie/`. Le plan et le détail d'un niveau vivent dans son ticket (niveau 2 : #121, niveau 3 : #123) ; pour la forme du quartier, le plan du porteur, `carte/Xiguan.md`, fait foi. Pourquoi un choix a été fait : `DECISIONS.md`. Le changer : `WORKFLOW.md`, « Changements ». Les seuils du § 6 sont des critères, pas des réglages : ils ne vivent qu'ici.

## 1. Vision

Plusieurs décennies après la guerre nucléaire, autour du vieux Canton. Ceux qui sont restés humains vivent sur l'autre rive ; tu en viens, seul : tu es le sonneur. Tu fais du bruit dans les lieux morts pour que les goules viennent à toi et pas vers les tiens (`HISTOIRE.md`), et tu tiens contre des vagues de plus en plus dures. Les goules sont d'anciens habitants qui ont muté, lentes pour la plupart, dangereuses par leur nombre.

Le jeu avance par **niveaux**, qui se suivent. Chacun a son lieu, sa lumière, sa règle du jeu et son boss :

- **Niveau 1, le quartier de Xiguan** : un marché couvert à mezzanine, relié par des passerelles aux bâtiments voisins, entre un quai et une place. Serré, sombre, il s'ouvre zone par zone. On s'arme en partant de rien.
- **Niveau 2, le village flottant** : des pontons autour d'un bassin, au soleil couchant. Ouvert d'emblée, sans zone à débloquer. On arrive armé, et tout pousse à bouger.
- **Niveau 3, le temple** : un temple devenu village, la nuit : trois murs l'un derrière l'autre, un seul front, un canal dans le dos. On n'y sauve pas sa peau mais celle des autres : on tient pendant qu'un bateau les emmène.

**C'est un jeu d'arcade.** Le plaisir de jouer passe avant l'histoire : elle donne un ton et une raison aux choses, elle ne bloque pas une bonne idée.

**L'ambiance.** Le jeu doit donner le sentiment d'entrer dans un monde détruit et vidé, « mais qu'est-ce qui s'est passé ici ». Elle passe par le décor, par la lumière et l'obscurité, par les corps qui tombent et par le son, qui change d'un lieu à l'autre. La nature a muté et repris ses droits. Le monde est silencieux, à part une vieille musique qui sort de haut-parleurs publics. Pas de photoréalisme.

**Style : réalisme rétro.** Vert jade désaturé, gris béton, noir charbon, lumière ivoire ; chaque niveau a sa variante. L'orange est réservé à ce qui sert au joueur ou le menace, et se met sur l'objet, jamais sur le sol. Ni contours ni tramage. Le détail : `STYLE.md`.

## 2. Piliers

1. **L'ambiance.** Quand deux choix se valent, celui qui sert l'ambiance l'emporte ; elle ne passe ni devant le pilier 4 ni devant le pilier 5. Chaque objet du décor a une raison d'être (`EPOQUE.md`). Lumière et pénombre comptent dans le jeu, comme large et étroit, haut et bas. Jamais de noir complet. Une goule cachée s'entend ; une issue et l'endroit où l'on achète restent visibles.
2. **Le tir est satisfaisant** dès la première balle, son compris.
3. **Chaque calme est un dilemme** : quoi acheter, quoi construire et où, avec un argent qui ne suffit jamais à tout prendre.
4. **La pression monte sans tricher** : aucun dégât sans signal.
5. **La carte se lit sans mini-carte.**
6. **On rejoue** en un clic.

## 3. Boucle de jeu

`Vague → prime → calme (acheter, ramasser, fabriquer, construire) → vague plus dure → … → boss → sortie vers le niveau suivant`

La mort arrête la partie : on relance en un clic, au début du niveau où l'on est, avec l'équipement qu'on avait en y entrant. À plusieurs, on tombe d'abord à terre : un coéquipier relève en tenant une touche ; sans lui, on regarde les autres et on revient au calme suivant. La partie n'est perdue que quand plus personne n'est debout.

**À plusieurs** (#124) : un joueur crée la partie sur son ordinateur et donne un code court ; les autres le rejoignent, même en cours de route, chez lui ou par internet, d'ordinateur à ordinateur. L'argent et les matériaux sont à tous ; les armes, les kits et la vie, à chacun. Les ennemis sont plus nombreux, les boss plus résistants, et tout blesse aussi les siens, en partie. On change de niveau ensemble. Les règles chiffrées : `src/partie/equipe.ts`.

## 4. Règles

### Communes à tous les niveaux

- **Argent et matériaux.** L'argent vient des ennemis tués et des vagues tenues ; il paie armes, balles, soins et constructions. Les matériaux se ramassent dans le décor, ne reviennent jamais, et servent à l'atelier, à tout moment, pour ce qui se pose et se lance. La partie ne s'arrête pas pendant qu'on fabrique.
- **Balles.** Un seul article de munitions sert toutes les armes portées et les remplit d'un coup ; plein, il ne se rachète pas, sauf au panier du quartier, qui livre une vague plus tard. Tout soin rend toute la vie. Qui en achète n'en manque pas dans les premières vagues.
- **Caisses scellées.** Dans d'anciens postes de l'armée. Chacune s'ouvre une fois, touche tenue ; un coup reçu fait recommencer. Leur sorte se reconnaît de loin, leur contenu change à chaque partie.
- **Construire.** À tout moment, avec un kit, sur un sol plat, jamais sur un ennemi. L'objet se montre d'abord là où il irait, en blanc, ou en rouge avec sa raison. B sans rien à poser dit ce qui se pose et où le prendre. Rien ne se répare. Une barricade laisse passer les balles, pas les corps. Une tourelle tire seule jusqu'à ce qu'on la détruise. Une mine prévient avant de sauter. Les barbelés freinent sans blesser.
- **Tir.** Une balle touche le corps que l'on voit ; la tête compte double. Un ennemi peut perdre un membre avant de mourir. La mort dépend de l'arme. Les corps restent ; quelques-uns se relèvent plus tard, après avoir remué et râlé.
- **Feu et explosions.** Ils blessent tout le monde, le joueur aussi ; un mur les arrête. Ce qui survit à une explosion titube ou tombe, puis se relève.
- **Signal.** Tout ennemi annonce son coup, par le geste et par le son. En l'air ou sur un mur, aucun ne frappe.
- **Apparition.** Un ennemi vient de là où le joueur ne peut pas le voir paraître, jamais tout près sans l'annoncer.
- **Chemins.** Les ennemis se partagent les accès du joueur au lieu de venir en colonne. Chacun prend le chemin qui lui coûte le moins, et le même obstacle ne coûte pas autant à tous : la goule contourne une barricade, la brute la traverse volontiers, l'échafaudeur grimpe. Une foule arrêtée coûte aussi : on passe ailleurs, ou l'on tape dans ce qu'on a devant soi. Les morts s'entassent en dunes ; assez haute, une dune fait passer par-dessus une barricade, et une explosion l'abaisse. Seul le boss va tout droit. Là où ils ne peuvent pas aller, le joueur n'est pas à l'abri.
- **Chaque ennemi a son rôle** : la goule fait le nombre ; la brute encaisse et casse ; la sprinteuse rattrape qui marche ; l'échafaudeur grimpe et arrive dans le dos ; le pêcheur au filet ralentit de loin, sans blesser ni immobiliser ; le chien surprend ; la goule aquatique sort de l'eau, après des bulles.
- **Boss.** Un par niveau. On l'entame morceau par morceau, il devient plus dangereux à mesure, toute arme en vient à bout, et aucun de ses coups ne tue un joueur en pleine vie. À court de balles face à lui, le joueur n'est jamais sans recours.
- **Score.** Il compte les ennemis tués et les vagues finies ; le meilleur de chaque difficulté est gardé sur la machine.
- **Confort.** Souris et volume réglables ; touches lues par position ; pause quand le jeu perd la souris, sauf à plusieurs ; image allégée si l'ordinateur ne suit pas.

### Niveau 1

- **Le calme dure tant qu'on veut.** Aucune vague ne part seule : le joueur sonne la cloche ou le gong. Attendre ne rapporte rien.
- **Le panier du câble.** On commande au pied de la grue, on reçoit au calme suivant : il faut prévoir une vague à l'avance. Une livraison non prise attend.
- **Zones.** Le quartier s'ouvre peu à peu, par des percées que les ennemis font tomber et des portes qu'on débarre de l'intérieur. Une zone fermée n'abrite jamais. Des accès scellés, au choix du joueur, rapportent plus de points contre plus d'ennemis.
- **Fin.** Une énorme porte blindée se voit du quai dès le début. À la dernière vague, la terre tremble, les constructions tombent et le boss, le soldat aux braises, la défonce, seul. Lui mort, on sort par là quand on veut, avec tout ce qu'on porte.

### Niveau 2

- **Le bout de la ville.** On y arrive à pied par le quai : d'un côté Canton, de l'autre la rivière où le soleil se couche. Trois façons de tenir : dans un bâtiment, le plus sûr ; sur les pontons, entouré ; sur le quai, qui porte autant de constructions qu'on veut, mais où ils sont les plus nombreux, venus des ruelles et de l'eau à la fois, sans distance minimale.
- **La pression ne s'arrête jamais tout à fait.** Les assauts montent, éclatent et retombent d'eux-mêmes. Le premier vaut la dixième vague du quartier.
- **On garde ses armes, pas sa fortune** : l'argent emporté est plafonné, et quelques tourelles au plus tiennent debout, comme au quartier.
- **Le bateau ravitailleur** accoste à chaque accalmie, jamais deux fois de suite au même endroit, sa cloche l'annonce ; on y achète et on reçoit aussitôt, le plein de balles compris ; un achat fait, l'assaut suivant ne tarde plus. Chaque ponton, mais pas le quai, ne porte qu'un certain poids de constructions. Rester retranché ne paie pas.
- **L'eau** ralentit, use vite la vie et empêche de tirer ; on se hisse sur n'importe quel bord.
- **Le compagnon.** On le trouve encerclé ; secouru, il garde ses distances, tire un peu, et dit où acheter. Il a une armure ; sa vie revient entre les assauts, jamais pendant, et ce que le joueur prend pour lui-même le soigne aussi. À terre, on a un moment pour le relever, sinon il meurt pour de bon, et le niveau reste gagnable. Vivant à la fin, il suit le joueur au temple. Mort, rien.
- **Les veilleurs** tirent de loin, depuis leurs bateaux : un coup de main, jamais assez pour gagner à la place du joueur.
- **Boss, le crabe ficelé** : il faut couper ses ficelles, dont chacune libère une pince, puis viser son ventre. Il lance des noyés et des rochers. Il brise des pontons, jamais le dernier chemin.

### Niveau 3

- **Tenir pendant que les bateaux emmènent les gens.** La ville morte s'est réveillée, le village ne passera pas la nuit, le canal est le seul chemin. Les assauts s'enchaînent seuls, un compte à rebours à l'écran.
- **Trois zones, un mur chacune, un seul front.** Chaque mur a une seule vie, montrée à l'écran. Ses portes s'ouvrent seules devant le joueur et les siens, jamais devant les ennemis. Le joueur le répare un peu, contre du bois. Quand il cède, tous se replient derrière le suivant ; la zone est perdue, avec les habitants qui n'ont pas eu le temps d'en sortir. On vise une fin où l'on survit à peine.
- **Des gens à garder**, une soixantaine, jusque dans des cabanes de fortune entre la salle et l'eau : ce sont eux qui font durer la nuit. Chacun vit sa vie tant que sa zone tient. Une goule qui en attrape un le traîne dehors ; on a quelques secondes pour l'abattre. Tes coups ne les blessent pas. **Perdu quand il ne reste personne à sauver**, ou quand le joueur meurt. Aucun enfant.
- **Les bateaux chargent et partent seuls**, à chaque assaut ; l'écran dit combien de gens il reste. Rien à choisir.
- **L'avenue d'où ils viennent est irradiée** : pas de mur invisible, on y va aussi loin qu'on l'ose, et la vie baisse de plus en plus vite. C'est là qu'est le gros du butin, et il y revient.
- **La boutique est dans la grande salle**, ouverte aussi pendant les assauts. On y achète des armes, ou un bateau de plus : la nuit finit plus tôt, et rapporte moins.
- **Des gardes** à vieux fusils tiennent le mur, se replient avec lui, et peuvent tomber pour de bon. Seuls, ils ne tiennent pas.
- **Tourelles sans limite**, chacune plus chère que celle d'avant.
- **La hallebarde**, prise au mur, remplace la mailloche : elle touche tout ce qui est devant et le repousse, sauf la brute et le boss.
- **La guirlande de pétards** attire les ennemis pendant qu'elle claque.
- **Le moine** marche derrière les autres ; autour de lui, un cercle au sol où les coups portent moitié moins. Il se tue le premier.
- **Les porteurs** montent un palanquin qui arrête les balles ; abattus, ils le laissent en travers.
- **Boss, le dragon de toile** : un costume de cortège porté par une file de goules. Sa tête arrête les balles ; chaque porteur tué le raccourcit et l'accélère, jusqu'à celui qui tient la tête. Le jour se lève.

**Hors périmètre** : jouer avec des inconnus, les uns contre les autres ou au-delà de quatre, classement en ligne, mobile, comptes, manette, tireur à tir instantané chez les ennemis, musique de fond en jeu, lampe torche, réparation (sauf les murs du temple). Les autres cartes et modes sont dans `IDEES.md`.

## 5. Technique

- **Moteur** : Three.js, TypeScript, Vite. Site statique. Physique : Rapier. Navigation : `recast-navigation`. Versions : `package.json`.
- **La partie tourne sans affichage, à pas fixe**, derrière une seule interface (`DECISIONS.md`, « Architecture ») : des robots jouent des centaines de parties pour régler l'économie et les vagues.
- **Un niveau se télécharge pendant qu'on joue le précédent**, jamais avant de jouer.
- **Préréglages** : trois par sujet à régler, que le porteur compare en jeu. Pas de curseurs pour régler le jeu.
- **Journal de partie** exportable en un clic, et **bouton de mesure** des images en retard, c'est-à-dire arrivées plus de 20 ms après la précédente.
- **Assets** : fabriqués par scripts Blender, d'après des références qui inspirent sans être copiées. Rien n'est acheté, aucun modèle tout fait. Bibliothèques libres (CC0 d'abord) pour les matières, les mouvements et les sons ; chaque licence est lue et inscrite avant l'intégration (`ASSETS.md`, `SONS.md`).
- **Lumière** : calculée d'avance, sauf l'éclair des tirs et des explosions. Ce qui bouge reçoit la lumière de l'endroit où il est. Un intérieur est sombre vu de dehors, lisible dedans.
- **Son** : le silence, un bruit du monde, de rares bruits inquiétants ; des pas selon le sol ; la voix des goules ; un écho selon l'endroit. Enregistrements libres, pas de synthèse. Des haut-parleurs publics jouent tous la même musique, sans que le joueur y puisse rien ; elle peut couvrir un râle, jamais le cri d'une goule qui va frapper. L'album du porteur n'entre en ligne qu'une fois sa licence relue (`SONS.md`) ; d'ici là, ils soufflent.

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

Les mesures de vagues et de difficulté portent sur le niveau 1 ; celles de signal, de blocage, de fluidité et de poids, sur tous.

### Bonne carte (testée en combat, sans mini-carte)

Un carrefour est un croisement de deux rues. Un repère est la silhouette propre à un lieu. Sauf mention contraire, ces critères se mesurent sur la carte nue : rien de posé, rien de cassé, toutes les zones ouvertes.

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

## 7. Étapes et travail avec le porteur

| Étape | Ce qu'elle livre | Ce que tu valides |
|---|---|---|
| E1 à E4, V1 | le jeu réuni | fait |
| **E5** | les niveaux, l'extension, l'équilibrage | journaux de 3 joueurs extérieurs face aux seuils ; l'un d'eux ou toi gagne au moins une partie ; tu poses chaque objet sans explication |
| **E6** | l'habillage et le son, lieu par lieu | « même jeu ? » à côté du style retenu ; tu écoutes et tu regardes en jeu |
| **E7** | la publication, avec 5 joueurs extérieurs | critères « joueurs extérieurs » du § 6 |

1. **Deux régimes de retours.** *Courts* pour tout ce qui est sensation ou goût : plusieurs tours dans la journée. *Groupés* à partir de E4 : une séance par livraison, un tour de corrections, puis seulement les bloquants.
2. **Tu choisis, tu ne règles pas.** Trois préréglages à comparer, jamais de curseurs pour régler le jeu.
3. **Des mesures plutôt que des avis.** Le journal tranche chaque fois qu'un seuil existe.
4. **Chaque remarque est classée** Bloquant, Gênant ou Idée. Est Bloquant ce qui t'empêche de valider l'étape, sensation et goût compris. Seul le Bloquant est traité dans l'étape en cours ; le reste va dans `IDEES.md`.
5. **Changer d'avis a un prix affiché.** Je chiffre ce qui est jeté et quelles étapes rouvrent ; une chose entre, une chose sort, sauf si tu acceptes que le projet s'allonge.
6. **Décisions écrites** dans `DECISIONS.md` : date, décision, raison.
7. **Je vérifie avant toi**, par simulation, mesures et relecture d'un agent sceptique (`WORKFLOW.md`). Ce que je ne peux pas juger : la sensation et la beauté. C'est ton rôle et celui des joueurs extérieurs.
8. **Une livraison s'ouvre sans rien installer** : un lanceur à double-cliquer sur ta machine, ou un lien. Tu recrutes les joueurs extérieurs (3 à E5, 5 à E7) ; chacun ne compte qu'une fois comme nouveau joueur.
