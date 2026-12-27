# Canton

FPS de survie par vagues dans le navigateur. Ce glossaire fixe les mots du projet ; le périmètre est dans `docs/CAHIER_DES_CHARGES.md`.

## Langage

### Livraisons

**Étape** :
Une ligne de la feuille de route (E1 à E7), livrée au porteur et validée par lui.
_Éviter_ : jalon, sprint, phase

**Stand de tir** :
La salle fermée de l'étape E1, faite pour juger le déplacement et le tir. Depuis E2 on n'y joue plus : elle reste un décor de test.
_Éviter_ : niveau de test, bac à sable, arène

**Arène** :
Le morceau de Xiguan où se joue l'étape E2 : cinq zones (la halle, sa mezzanine, la rue du canal, la terrasse de l'auberge, la place du marché) reliées par sept liaisons, dont l'escalier A, le pont de l'auberge et l'escalier B.
_Éviter_ : niveau, map, carte (réservé au quartier entier)

**Zone** :
Une des cinq parties de l'arène.
_Éviter_ : pour le marquage au sol d'un point d'achat (dire « carré »), pour un morceau du maillage de navigation (dire « surface marquée »)

**Liaison** :
Un passage entre deux zones : une porte, un escalier, le pont, le débouché de la rue.

**Couloir forcé** :
Un passage entre deux murs, ou entre deux bords que le joueur ne peut pas sauter, où le plus court trajet à pied du milieu d'une issue au milieu de la suivante dépasse 10 m. Le flanc plein d'une rampe compte comme un mur.

**Échantillon** :
La page à part de l'étape E3, où le porteur juge le style, la barricade, les goules et les sons. Le premier, livré le 2026-12-25, comparait trois traitements ; le second se fabrique après la page de direction. On ne s'y bat pas pour un score : ni vagues, ni achats.
_Éviter_ : démo, maquette, vitrine

**Traitement** :
Une des trois façons de rendre le même décor dans le premier échantillon (matières, lumière, brume, pluie). Le porteur devait en choisir une pour tout le jeu ; il n'en a retenu aucune (rapporté par la session mère).
_Éviter_ : style (le style visé est le « réalisme rétro » du cahier), thème, filtre

**Version de test** :
Le jeu mis en ligne à partir de E2, que le porteur et un joueur extérieur ouvrent par un lien.
_Éviter_ : démo, bêta, préprod

**Numéro de version** :
L'empreinte courte du commit dont le jeu a été construit, suivie de « + » si des fichiers avaient changé depuis ; « inconnue » quand le jeu est construit sans git. Il est écrit en bas du panneau, dans chaque journal et dans le fichier `version.txt` servi avec le jeu.

**Lanceur** :
Le fichier à double-cliquer qui ouvre le jeu dans le navigateur sur la machine du porteur.
_Éviter_ : script de démarrage, raccourci

### Décor

**Grille** :
Le pas de 4 m sur lequel se posent tous les éléments du décor.

**Module** :
Un élément de décor produit par un script Blender, dont les dimensions sont des multiples de la grille.
_Éviter_ : asset, préfabriqué, brique

**Travée** :
Un module d'arcade posé : deux piliers, une poutre, une dalle, un mur de fond.

**Entrée** :
Un endroit marqué au sol où les ennemis apparaissent.
_Éviter_ : point d'apparition, spawn, emplacement (réservé aux constructions)

**Halle** :
Le marché couvert à mezzanine du plan, au centre du quartier, avec l'escalier A. La « halle aux poissons » du quai est un autre bâtiment, toujours nommé en entier.
_Éviter_ : marché noyé (ancienne carte)

**Lieu** :
Un des quatre espaces du plan qui porte un repère : quai et halle aux poissons, place du marché, cour au banian, marché et mezzanine. Les « ateliers » sont un bâtiment du plan ; l'« atelier » est un point d'achat de l'extension (ancien système, voir Point d'achat).

**Repère** :
La silhouette propre à un lieu, que le joueur reconnaît de loin : grue du quai, banian de la cour, bannière du marché, linge des logis.
_Éviter_ : landmark, point d'intérêt

**Emplacement** :
Dans l'arène de E2, un endroit prévu où le joueur peut poser une barricade, et nulle part ailleurs. Le quartier n'en a plus : on y pose où l'on veut (voir Pose libre).
_Éviter_ : slot, socle, entrée ; ce mot pour le quartier

**Construction** :
Ce que le joueur pose : une barricade, un mur ou une tourelle. Dans le quartier, où il veut et contre un kit (pose libre) ; dans l'arène de E2, sur un emplacement et contre de l'argent. Elle est intacte, abîmée ou détruite.
_Éviter_ : bâtiment (les bâtiments sont le décor et restent debout), défense, structure

**Barricade** :
La construction qui laisse passer les balles et arrête les corps : ceux des ennemis, qui doivent la casser pour passer ou pour frapper, et celui du joueur.
_Éviter_ : barrière, planche, mur (un mur arrête aussi les balles et la vue)

**Réparation** :
Dans l'arène de E2 seulement : remettre intacte une construction encore debout, pour une part de son prix. Dans le quartier, rien ne se répare.

**Mur** :
La construction qui arrête les corps, les balles, les souffles et la vue : deux panneaux de planches remplis de terre. La brute le casse, plus lentement qu'une barricade.
_Éviter_ : mur plein (sauf pour parler au porteur) ; mur seul quand le texte parle aussi d'un mur du décor (dire « mur posé »)

**Tourelle** :
La construction qui tire seule sur les ennemis, jamais sur le joueur, jusqu'à sa destruction. Deux debout au plus. Dans l'histoire : « la vigie ».
_Éviter_ : robot, sentinelle

**Démonter** :
Retirer une barricade ou un mur pendant l'intermède ; le kit est perdu. Une tourelle, elle, se **déplace** : elle se repose ailleurs, gratuitement, avec les coups déjà reçus.

**Panier** :
Le point d'achat du quartier, au pied de la grue du quai : le joueur y inscrit sa commande sur un ticket pendant l'intermède et la paie, le panier remonte aussitôt par le câble, au plus tard quand la vague commence, et rapporte la commande quand elle finit, avec des balles de pistolet selon la vague qui vient ; la livraison attend le joueur dans son carré. Il remplace l'armurerie et l'infirmerie, qui restent celles de l'arène de E2.
_Éviter_ : boutique, magasin

**Kit de barricade** :
Ce qui se commande au panier pour poser une barricade de 3 m de large : un kit par pose. Avec le panier, une barricade ne se répare pas.

**Kit de mur** :
De même, pour un mur plein de 3 m.

**Kit de tourelle** :
De même, pour une tourelle. Le panier n'en vend plus quand celles debout, en poche et commandées font deux.

**Pose libre** :
Poser une construction n'importe où sur un sol plat du quartier, entre deux vagues.
_Éviter_ : craft

**Aperçu** :
La construction montrée avant la pose, là où elle irait, à sa vraie taille : en blanc transparent, ou en rouge avec sa raison si elle ne peut pas s'y poser.
_Éviter_ : fantôme (dans le jeu)

**Point d'achat** :
Un endroit de la carte où le joueur dépense son argent, pendant l'intermède, debout dans son carré. Dans l'arène de E2 : l'armurerie et l'infirmerie, une construction se payant sur son emplacement. Dans le quartier : le panier, seul, où tout se commande, kits compris.
_Éviter_ : boutique, magasin, shop, marchand

**Câble** :
La tyrolienne tendue de l'autre rive au mur de l'entrepôt, sur le quai : le joueur arrive par elle. Le panier a le sien, qui descend de la grue du quai.
_Éviter_ : tyrolienne (mot du porteur, à garder pour lui parler), téléphérique

**Commande au panier** :
Ce que le joueur demande par le panier : armes, munitions, soins, armure, atouts, kits. Elle s'écrit sur un ticket, qui en fait le total, se paie d'un coup et arrive à l'intermède suivant ; un ticket oublié n'est ni payé ni envoyé. À ne pas confondre avec les Commandes, ce que le joueur ou un robot demande à la partie pendant un pas. Ce que le panier rapporte se dit « livraison du panier » ; « livraison » seul reste la remise d'une étape au porteur.
_Éviter_ : courses

**Kit** :
Une construction livrée par le panier, que le joueur pose ensuite où il veut : barricade, mur, tourelle. Un kit par pose ; un kit non posé se garde.

**Carré** :
Le marquage au sol d'un point d'achat, 4 m de côté autour de sa borne. « Dans le carré » : les pieds du joueur dedans, à son niveau.

**Article** :
Ce qui s'achète à un point d'achat. Sa liste s'affiche dans le carré, chaque article avec sa touche, son prix et son état : possédé, rien à remplir, trop cher.

**Décor** :
Une liste de pavés et le point où le joueur commence, et recommence s'il en sort : l'arène, le stand de tir, ou un décor de test. Il porte aussi son nom, que le journal recopie, ses entrées, ses surfaces marquées et ses endroits.

**Endroit** :
Un rectangle de sol d'un décor, avec le lieu auquel il appartient et sa nature. Le jeu lit l'endroit où se tient le joueur ou un ennemi : le plus haut sol sous ses pieds.

**Nature** :
Ce qu'un endroit est pour le son et la lumière de l'habillage : couvert, ciel ouvert, rue, pont ou terrasse.

**Surface marquée** :
Un morceau du maillage de navigation, nommé, qui se ferme et se rouvre aux ennemis sans rien recalculer. L'arène en a une par liaison ; trois d'entre elles sont les emplacements. Chaque partie a ses surfaces fermées, même quand deux parties tournent sur le même décor.

**Groupe de navigation** :
Les ennemis en jeu tels que la navigation les fait avancer et s'éviter entre eux sur le maillage : prévu pour 30, neuf à chaque partie, détruit à la fin. Dans le code : `groupe`.
_Éviter_ : foule

**Garde-corps** :
Le muret d'un mètre au bord d'un vide de l'étage, que le joueur saute.
_Éviter_ : rambarde, balustrade, barrière

**Étal** :
Un bloc bas d'un mètre posé sur la place du marché, qui coupe les lignes de tir.

**Borne** :
Le bloc orange au milieu du carré d'un point d'achat.

**Estrade** :
La plate-forme d'un mètre de haut du stand de tir, que l'on rejoint par la rampe ou en sautant.

**Quartier** :
Xiguan entier, sur ses deux niveaux : le décor de l'étape E4, bâti par le jeu à partir du plan.
_Éviter_ : niveau, map ; arène (le morceau de E2)

**Plan** :
Le fichier du porteur, `docs/carte/Xiguan.json`, dont les blocs font foi : le jeu le lit tel quel, sans recopie.
_Éviter_ : pour le maillage de navigation ou pour une capture

**Écart** :
Ce que le jeu ne reprend pas tel quel du plan, et pourquoi. La liste est en tête de `src/partie/xiguan.ts` et se montre au porteur.

**Mur de pourtour** :
Un mur ajouté par le jeu au bord du sol que le plan laisse ouvert sur le vide, pour que le joueur ne sorte pas du quartier.

### Jeu

**Joueur** :
La personne qui joue, et son corps dans le jeu.

**Goule** :
L'ennemi de base : debout, 1,80 m, moins rapide que la marche du joueur, dangereuse par le nombre. Elle frappe au corps à corps et casse les constructions. Jusqu'à E4 c'était une « boule », de même rayon et de même comportement ; les documents de E1 disent « ennemi rapide ». À l'écran : un ancien habitant du quartier qui a muté (d'autres sont restés humains), reconnaissable à ses vêtements, la peau craquelée en plaques claires, les yeux blancs (planches du porteur, 2026-12-25).
_Éviter_ : boule, ennemi rapide, zombie, mort-vivant, monstre, mutant, mob

**Brute** :
Le second ennemi : debout, 2,20 m, plus large, plus lente, elle encaisse beaucoup plus de balles. Jusqu'à E4 c'était une « boule blindée ». À partir de E5, elle va tout droit, comme si rien de cassable n'existait, et détruit ce qu'elle trouve : barricade, mur, tourelle, objets cassables. C'est le démolisseur du plan.
_Éviter_ : boule blindée, tank, boss, destructeur, démolisseur (nom du plan, à ne garder que pour y renvoyer), élite (réservé à l'extension)

**Goule de base** :
La goule qui prend la place de la boule : lente, dangereuse par le nombre.

**Sprinteuse** :
La goule la plus rapide, à partir de la vague 4 : plus que le joueur qui marche, moins que le joueur qui court. Elle a moins de vie qu'une goule de base. Elle entre à E5.
_Éviter_ : sprinter, coureuse

**Créature basse** :
Les deux ennemis du premier échantillon de E3 (« goule » et « goule blindée » dans ses fichiers), refusés par le porteur le 2026-12-25.

**Page de direction** :
La page à laquelle le porteur a répondu le 2026-12-25, avant toute fabrication du second échantillon ; ses réponses, en tête de la page, l'emportent sur son texte. Elle décrit : palette, listes de ce qui est détruit, usé, raconté, vivant, lumière et obscurité, ce que l'on verra des trois goules, leur chute, l'acoustique (`docs/DIRECTION_E3.html`).

**Acoustique** :
La façon dont un endroit fait sonner un tir ou un pas : écho, étouffement. Quatre types (rue ; ruelle ou cour ; petite pièce ; grand volume couvert), un par endroit de la carte. Ne pas la confondre avec les quatre lieux du plan.

**Cadavre** :
Le corps d'un ennemi tué. Il reste, avec son volume, et fait partie du décor : il peut arrêter les balles et les goules « s'ils prennent trop d'espace » (porteur, 2026-12-25). La règle exacte reste à écrire (cahier § 5 et § 8).

**Pénombre** :
Un endroit peu éclairé, jamais noir : un rez-de-chaussée que seules ses fenêtres éclairent, le dessous de l'escalier du marché, le coin sombre d'une salle à lampe. On y voit bien ce qui est dans la lumière ; depuis la lumière, on ne voit pas ce qui s'y passe.
_Éviter_ : obscurité, noir, ombre (pour un endroit)

**Braise** :
La pile atomique de l'histoire, qui donne un peu de courant pendant plus d'une vie. Elle fait marcher la tourelle, quatre **lampes à braise**, l'horloge et la radio (`docs/EPOQUE.md` § 5).
_Éviter_ : pile, batterie, réacteur

**Radio** :
Le poste fixe du marché couvert, que le joueur allume ou éteint. Elle joue une musique en boucle, découpée en morceaux et prise à un moment au hasard ; sans fichier de musique, elle souffle.

**Raison d'être** :
Ce qui explique la présence d'un objet du décor : d'où il vient, pourquoi il est là, et de quel temps (avant, pendant ou après la guerre). Aucun objet n'est posé sans elle (`docs/METHODE_DECORS.md`).
_Éviter_ : raison diégétique, lore

**Curseur d'aspect** :
Une variable de fabrication que l'on peut faire varier sans refaire un modèle : à quel point c'est détruit, sombre, de quelle teinte. Outil de direction, pas réglage du joueur.

**Horde** :
Les ennemis en jeu au même moment.
_Éviter_ : foule

**Coup** :
L'attaque d'un ennemi au contact, sur le joueur ou sur une construction, toujours précédée de son signal.

**Signal** :
Ce que le joueur voit ou entend avant un coup, où que l'ennemi se trouve. L'ennemi change de teinte et le bord de l'écran s'allume ; pour un coup sur une construction, la teinte seule.

**Détour ou destruction** :
La règle d'un ennemi devant une construction debout : il compare le temps du détour au temps qu'il mettrait à la casser, et prend le plus court.

**Percée** :
Le plus court trajet d'un ennemi vers le joueur à travers les constructions debout, qu'il doit casser pour passer : l'autre branche de « détour ou destruction ».

**Vague** :
Un groupe d'ennemis annoncé par son numéro ; elle finit quand le dernier est tué. Ses ennemis apparaissent un à un à ses entrées, à sa cadence, jamais à une entrée que le joueur voit tant qu'une autre est hors de sa vue, les goules avant les brutes ; au-delà de 30 en jeu, les suivants attendent leur tour. Le quartier en a quinze, toutes écrites ; dans l'arène de E2, dix, puis la dixième se répète en plus dur. Son numéro monte quand elle commence.
_Éviter_ : round, manche, niveau

**Prime** :
L'argent reçu à la fin d'une vague.
_Éviter_ : bonus, récompense

**Intermède** :
Le répit avant la première vague puis entre deux vagues, 45 s au plus, que le joueur écourte en frappant le gong, à côté de la grue du quai : le seul moment où l'on achète, construit, démonte et déplace.
_Éviter_ : pause (c'est autre chose), entracte, phase d'achat

**Arme payante** :
Une arme qui s'achète, au panier dans le quartier, à l'armurerie dans l'arène de E2 : le fusil de chasse ou le fusil d'assaut. Le joueur porte le pistolet et toutes les armes payantes qu'il a achetées, rangées dans l'ordre pistolet, fusil de chasse, fusil d'assaut ; en acheter une n'en retire aucune. Leur réserve de munitions est finie ; celle du pistolet l'est dans le quartier, où le panier la complète, pas dans l'arène.
_Éviter_ : seconde arme, arme principale, arme secondaire

**Atout** :
Un avantage acheté une seule fois, au panier dans le quartier, à l'infirmerie dans l'arène de E2, gardé jusqu'à la fin de la partie : « Mains sûres » (rechargement plus court), « Cuir épais » (vie maximale plus haute), « Bricoleur » (les kits coûtent moins cher ; dans l'arène, poser et réparer).
_Éviter_ : perk, bonus, amélioration

**Munitions lâchées** :
La boîte de munitions qu'un ennemi tué laisse parfois au sol, par tirage à graine, dans l'arène seulement si le joueur porte une arme payante. Elle se ramasse en passant à moins d'un mètre, au même niveau, rend une part de sa réserve à chaque arme payante portée et deux chargeurs au pistolet, et disparaît à la fin de l'intermède suivant.
_Éviter_ : loot, drop, butin

**À portée de coup** :
Assez près pour donner le signal. Du joueur : la distance au sol entre le bord de l'ennemi et le centre du joueur est sous la portée de son type, lue dans le code, 1,5 m au plus en hauteur, et ni pavé du décor ni construction debout entre eux. D'une barricade : la même distance, du bord de l'ennemi au volume de la barricade, au même niveau.

**Replacement** :
Le retour à une entrée d'un ennemi bloqué : il s'est déplacé de moins de 0,5 m en 5 s sans attaquer (le joueur ou une construction) et sans attendre son tour, c'est-à-dire sans avoir un chemin complet vers une cible qu'un ennemi a attaquée dans ces 5 s (ou, si le joueur est hors du maillage, vers le dernier point où il le visait). La mesure des 5 s repart pour tous quand une barricade est posée ou tombe.

**Préréglage** :
Un des trois jeux de valeurs de la difficulté, A « clément », B « tendu » ou C « rude », que le porteur compare en jeu : il porte les vagues, les gains et la prime, l'argent de départ, les prix, la chance de munitions lâchées, la solidité des constructions, la résistance et les dégâts des ennemis. Il se choisit sur l'écran de départ et dans le panneau de pause ; en changer commence une nouvelle partie. Le déplacement et le tir n'ont plus de préréglage depuis E2 : le jeu garde les réglages que le porteur a retenus à E1 (déplacement « vif », tir « nerveux »).
_Éviter_ : profil, configuration, réglage, mode

**Armure** :
Ce qui prend une part fixe de chaque coup à la place de la vie du joueur, tant qu'il en reste.

**Graine** :
Le nombre d'où sortent tous les tirages au sort d'une partie : même graine, même préréglage et mêmes commandes donnent la même partie. Le jeu en tire une nouvelle à chaque partie ; la partie d'un robot visible prend la graine 1, comme la première de chaque robot dans une série.

**Sensibilité** :
Un réglage du joueur : la vitesse de la vue pour un même geste de souris.

**Pause** :
L'état du jeu quand le joueur joue et que le jeu n'a plus la souris : le temps de la partie s'arrête et le panneau de pause s'affiche. À la mort du joueur, la souris est rendue aussi, mais c'est l'écran de fin qui s'affiche. La mesure et le robot visible, où personne ne joue, tournent sans la souris.

### Vérification

**Partie** :
Le jeu en cours, avancé pas à pas, qui tourne à l'identique avec ou sans affichage. Elle va du premier intermède à la mort du joueur ou, dans le quartier, à la victoire ; son score est la vague atteinte.
_Éviter_ : session, monde, simulation (réservé aux séries de parties automatiques)

**Victoire** :
La fin d'une partie dont la quinzième vague est tenue. Mourir au même instant compte comme une mort.

**Relance** :
Une nouvelle partie commencée depuis l'écran de fin, en un clic : même difficulté, nouvelle graine. Le journal de la partie finie la note.
_Éviter_ : restart, retry

**Journal** :
Le relevé d'une partie, tenu par la partie elle-même, vague par vague ; une vague du journal va de l'intermède qui la précède, où le joueur achète et construit pour elle, à sa fin. Il porte de quoi rejouer la partie avec ses commandes : son décor, son préréglage et sa graine. Le jeu y ajoute la relance et les images comptées et en retard, garde les journaux des 50 dernières parties dans le navigateur, et les enregistre tous dans un fichier par « Exporter le journal », sur le panneau de pause et l'écran de fin. `npm run journal` lit ce fichier et en tire les mesures du cahier.
_Éviter_ : log, statistiques, replay

**Simulation** :
Une série de parties automatiques jouées par des robots, sans affichage, pour mesurer les seuils du cahier. `npm run simulation` la joue sur plusieurs fils d'exécution : elle commence par rejouer la graine 1 de chaque robot, affiche un tableau par robot et sort en erreur, en nommant la graine de la première partie fautive, si un seuil est franchi.

**Série** :
Les parties d'une simulation : un nombre égal de parties par robot (1 000, graines 1 à 1 000), sur un seul préréglage de difficulté, B sauf demande. Chaque partie s'arrête à la mort du robot, à la fin de la dernière vague écrite (la quinzième dans le quartier, la dixième dans l'arène) ou au plafond de durée.

**Plafond de durée** :
Les 30 minutes de jeu au bout desquelles une partie de simulation est arrêtée. Une partie qui l'atteint compte comme un échec : le robot survit sans fin.

**Pas** :
L'unité de temps de la partie : un soixantième de seconde.
_Éviter_ : tick, frame, image

**Commandes** :
Ce que le joueur ou un robot demande à la partie pendant un pas : direction, sprint, saut, tir, visée, rechargement, coup au corps à corps, orientation de la vue, écourter l'intermède, prendre en main une arme portée, lancer une grenade ; au panier, ajouter un article au ticket, l'en ôter, payer ; montrer l'aperçu d'une construction et la poser. Dans l'arène de E2, acheter un article de la liste, et poser ou réparer la barricade de l'emplacement devant lui (touche tenue).
_Éviter_ : inputs, entrées (réservé au décor)

**Robot** :
Un programme qui joue à la place du joueur en donnant des commandes. Trois robots jouent les simulations : l'**économe**, qui ne construit rien, achète tout ce qu'il peut et recule devant les ennemis le long de la boucle ; le **campeur**, qui achète comme lui, met ce qui reste dans la barricade du pont et tient son recoin ; le **coureur**, qui tourne dans l'arène sans s'arrêter et n'achète que des soins et des munitions. Ils ont la même adresse, fixée par la spec : ils visent l'ennemi visible le plus proche, tournent de 360 degrés par seconde au plus, attendent un quart de seconde devant une nouvelle cible et tirent avec 2 degrés d'erreur au plus. Leurs trajets viennent de la navigation. Un quatrième, le robot du circuit, ne fait que parcourir son circuit.

**Robot visible** :
Un robot qui joue à l'écran, sans la souris : `?robot` dans l'adresse pour le circuit, `?robot=econome`, `campeur` ou `coureur` pour une partie entière jusqu'à l'écran de fin ; `&vitesse=8` l'accélère. Sa partie n'entre pas dans les journaux gardés par le navigateur.

**Recoin** :
L'endroit que tient le campeur pendant la vague : le coin nord-est de la terrasse de l'auberge, face au pont et au palier de l'escalier B.
_Éviter_ : bot, IA

**Circuit** :
Le parcours imposé au robot : dans le stand de tir, murs, rampe, estrade, dalle, travées ; dans l'arène, la boucle place, halle, escalier A, mezzanine, pont, terrasse, escalier B, rue du canal sous le pont, halle, place.

**Blocage** :
Un point du circuit que le robot n'atteint pas en 10 s.

**Balayage** :
Des centaines de départs et de directions tirés à graine sur un décor, sans affichage, pour trouver les défauts de physique : mur traversé, suspension (plus d'une seconde sans sol sous les pieds hors d'un saut ou d'une chute), pas sans déplacement en terrain libre.

**Mur traversé** :
Un pas où le corps du joueur recoupe un élément du décor ou une construction debout, ou sort de la salle ou de l'arène.

**Mesure** :
Trente secondes avec 30 ennemis, en rendu 1920×1080, pendant lesquelles on compte les images en retard. Elle se lance du panneau de pause et se joue dans l'arène, dans une partie à part : le robot du circuit y parcourt la boucle, vu par ses yeux, au milieu de trente goules qui ne lui retirent rien, et la partie du joueur attend, intacte. Son résultat se lit à l'écran. Dans l'échantillon de style (E3), la mesure a la même durée, le même rendu et le même compte, mais se regarde d'une caméra fixe au fond de la ruelle, devant trente ennemis qui défilent (les créatures basses du premier échantillon, dans le traitement en cours) ; la partie de mesure et son robot tournent en dessous, sans affichage.
_Éviter_ : benchmark, test de performance

**Image en retard** :
Une image arrivée plus de 20 ms après la précédente.
_Éviter_ : frame drop, saccade, lag

**Sol des ennemis** :
Là où les ennemis peuvent marcher : le maillage de navigation relié aux entrées. Le dessus d'une caisse, d'un étal ou d'un toit n'en est pas, ni une bande de 0,6 m le long des murs.

**Hors d'atteinte** :
Le joueur qui se tient hors du sol des ennemis, là où la règle de coup de E2 ne le touche pas (perché, coincé entre deux caisses). Les ennemis vont alors au point de leur sol le plus proche de lui d'où leur tête le voit (« au plus près »), et celui qui y est arrivé le frappe quand même, signal compris, à l'allonge.
_Éviter_ : abri, planque (pour dire que le joueur y serait en sûreté)

**Allonge** :
Ce qu'un ennemi au plus près ajoute à sa portée, en plan et sans regarder l'écart de hauteur, pour frapper un joueur hors d'atteinte : 2,2 m. Jamais à travers un mur.

**Cassable** :
Un objet du décor debout au début de la partie, que les balles, les explosions et les coups des ennemis détruisent : intact, abîmé (à la moitié de sa solidité), détruit. Debout il arrête le joueur, les balles et les ennemis ; il ne se pose pas, ne se répare pas, ne revient pas à l'intermède. Trois sortes : cloison fine, palissade, tas de caisses.
_Éviter_ : destructible, obstacle (trop large), barricade (elle, le joueur la pose)

**Cloison fine** :
Le cassable le plus fragile, qui ferme une porte du plan : cassée, elle ouvre un raccourci.

**Palissade** :
Le cassable le plus solide, en pieux, qui ferme une porte du plan.

**Tas de caisses** :
Un cassable de 2 m sur 2 m et 1,2 m de haut, en terrain ouvert : les ennemis en font le tour.
_Éviter_ : caisse (le bloc du plan, qui ne se casse pas)

**Bidon** :
Un fût explosif posé contre un mur. Une balle ou une explosion l'allume : il donne son signal pendant toute sa mèche (une seconde), puis explose et blesse ennemis, joueur, cassables et barricades à sa portée et en vue ; il allume les bidons voisins. Il ne revient pas.
_Éviter_ : baril, tonneau
