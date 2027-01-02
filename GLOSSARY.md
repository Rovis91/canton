# Canton — glossaire

Un sens par mot du projet. Aucune valeur ici : les chiffres sont dans `src/partie/`, les règles en mots dans `docs/GDD.md`.

## Livraisons

**Porteur** : seul, la personne qui porte le projet et décide. Les goules qui portent une charge se nomment en entier : « porteur de palanquin », « porteur du dragon » ; dans le code, `porteur` est l'une d'elles.

**Étape** : une ligne du tableau des étapes (E1 à E7, et V1 ; `docs/GDD.md`), livrée au porteur et validée par lui.
_Éviter_ : jalon, sprint, phase

**V1** : le premier niveau complet : quartier habillé, goules, son, histoire, interface.

**Échantillon** : l'ancienne page à part de l'étape E3, où le porteur jugeait un style. On ne s'y bat pas.
_Éviter_ : démo, maquette, vitrine

**Numéro de version** : l'empreinte courte du commit dont le jeu a été construit, suivie de « + » si des fichiers avaient changé depuis ; « inconnue » sans git. Écrit en bas du panneau, dans chaque journal et dans `version.txt`.

**Lanceur** : le fichier à double-cliquer qui ouvre le jeu dans le navigateur, sur la machine du porteur.
_Éviter_ : script de démarrage, raccourci

## Décor

**Décor** : une liste de pavés et le point où le joueur commence, et recommence s'il en sort : le quartier, l'arène, le stand de tir ou un décor de test. Il porte son nom, que le journal recopie, ses surfaces marquées et ses endroits.

**Quartier** : Xiguan entier, rez-de-chaussée et étage : le décor du premier niveau, bâti par le jeu à partir du plan.
_Éviter_ : map

**Arène** : le morceau de Xiguan joué à l'étape E2. Il ne sert plus qu'aux essais et à la mesure.
_Éviter_ : niveau, map, carte (réservé au quartier entier)

**Stand de tir** : la salle fermée de l'étape E1, gardée comme décor de test.
_Éviter_ : bac à sable, arène

**Estrade** : la plate-forme du gong, au milieu de la place ; aussi celle du stand de tir, que l'on rejoint par la rampe ou en sautant.

**Plan** : le fichier du porteur, `docs/carte/Xiguan.json`, dont les blocs font foi : le jeu le lit tel quel, sans recopie.
_Éviter_ : pour le maillage de navigation ou pour une capture

**Écart** : ce que le jeu ne reprend pas tel quel du plan, et pourquoi. La liste est en tête de `src/partie/xiguan.ts`.

**Mur de pourtour** : un mur ajouté par le jeu au bord du sol que le plan laisse ouvert sur le vide.

**Lieu** : un des quatre espaces du plan qui porte un repère : quai et halle aux poissons, place du marché, cour au banian, marché et mezzanine. Les « ateliers » sont un bâtiment du plan.

**Repère** : la silhouette propre à un lieu, que le joueur reconnaît de loin : grue du quai, banian de la cour, bannière du marché, linge des logis.
_Éviter_ : landmark, point d'intérêt

**Halle** : le marché couvert à mezzanine, au centre du quartier. La « halle aux poissons » du quai est un autre bâtiment, toujours nommé en entier.

**Zone** : une partie nommée d'un décor : dans l'arène, une des cinq reliées par ses liaisons ; dans le quartier, une de celles qui s'ouvrent une à une (`src/partie/xiguan.ts`, `ZONES`). Le plan a aussi les siennes, plus petites, qui portent l'acoustique.
_Éviter_ : pour la surface d'un point d'achat (dire « carré »), pour un morceau du maillage (dire « surface marquée »)

**Fermeture** : ce qui sépare deux zones : porte, volets, rue barrée, ligne de soldats, trou bouché, baie, claies. Close, fendue quand sa zone va s'ouvrir, puis ouverte. Le joueur ne la casse pas. Quatre modes : **percée**, que les ennemis enfoncent à la vague de sa zone ; **barrée**, que le joueur ouvre de l'intérieur ; une qui suit, tombée d'elle-même une fois ses deux zones ouvertes ; ou qui ne s'ouvre jamais.
_Éviter_ : barricade (celle du joueur), cassable

**Éboulement** : un pan effondré qui barre une rue pour toute la partie.

**Passage à fabriquer** : un pont rompu dont le joueur refait le milieu avec du bois ; ce qui reste de chaque côté est un moignon.

**Liaison** : un passage entre deux zones : une porte, un escalier, un pont, le débouché d'une rue.

**Endroit** : un rectangle de sol d'un décor, avec son lieu et sa nature. Le jeu lit l'endroit où se tient un corps : le plus haut sol sous ses pieds.

**Nature** : ce qu'un endroit est pour l'habillage : couvert, ciel ouvert, rue, pont ou terrasse.

**Acoustique** : la façon dont une zone fait sonner un tir ou un pas : sa taille et sa matière, une de chaque par zone (`src/son/zones.ts`).

**Pénombre** : un endroit peu éclairé, jamais noir. On y voit bien ce qui est dans la lumière ; depuis la lumière, on ne voit pas ce qui s'y passe.
_Éviter_ : obscurité, noir, ombre (pour un endroit)

**Place** : un point du sol des ennemis où l'un d'eux peut apparaître.
_Éviter_ : entrée, point d'apparition, spawn, emplacement

**Couloir forcé** : un passage entre deux murs, ou deux bords que le joueur ne peut pas sauter, trop long d'une issue à la suivante. Le flanc plein d'une rampe compte comme un mur.

**Surface marquée** : un morceau du maillage de navigation, nommé, qui se ferme et se rouvre aux ennemis sans rien recalculer. Chaque partie a les siennes, même quand deux parties tournent sur le même décor.

**Sol des ennemis** : là où les ennemis peuvent marcher : le maillage de navigation relié au départ du joueur. Ni le dessus d'une caisse, d'un étal ou d'un toit, ni une bande étroite le long des murs.

**Groupe de navigation** : les ennemis en jeu tels que la navigation les fait avancer et s'éviter ; neuf à chaque partie. Dans le code : `groupe`.
_Éviter_ : foule

**Grille** : le pas sur lequel se posent les éléments du décor de l'arène et du stand.

**Module** : un élément de décor produit par un script Blender, aux dimensions multiples de la grille. Dans `src/jeu/modules.ts`, le mot désigne autre chose : une partie du jeu tenue par une session (décor, goules, son, interface) et branchée au démarrage.
_Éviter_ : asset, préfabriqué, brique

**Travée** : un module d'arcade posé : deux piliers, une poutre, une dalle, un mur de fond. Au village, un morceau de ponton, que le crabe peut briser.

**Garde-corps** : le muret au bord d'un vide de l'étage, que le joueur saute.
_Éviter_ : balustrade, barrière

**Étal** : un bloc bas posé sur la place du marché, qui coupe les lignes de tir.

**Braise** : la pile atomique de l'histoire, qui donne un peu de courant pendant plus d'une vie. Elle fait marcher la tourelle, les **lampes à braise**, l'horloge, et la radio qui fait jouer les haut-parleurs (`docs/EPOQUE.md`, § 5).
_Éviter_ : pile, batterie, réacteur

**Haut-parleurs** : les pavillons publics du quartier, d'où sort la musique, sans que le joueur y puisse rien.
_Éviter_ : enceinte, sono, mégaphone

**Radio** : le coffret du marché couvert, sous l'horloge, qui alimente les haut-parleurs. Un objet du décor : on n'y touche pas.

**Raison d'être** : ce qui explique la présence d'un objet du décor : d'où il vient, pourquoi il est là, de quel temps (`docs/EPOQUE.md`).
_Éviter_ : raison diégétique, lore

**Cassable** : un objet du décor que les balles, les explosions et les coups détruisent : intact, abîmé, détruit. Debout il arrête joueur, balles et ennemis ; il ne se pose pas, ne se répare pas, ne revient pas. Dans le quartier : les tas de caisses, et le mobilier du marché (jarres, corbeilles, cages, valises, malles), qui vole en pièces.
_Éviter_ : destructible, obstacle (trop large), barricade (elle, le joueur la pose)

**Tas de caisses** : un cassable en terrain ouvert, dont les ennemis font le tour.
_Éviter_ : caisse (le bloc du plan, qui ne se casse pas)

**Bidon** : un fût explosif posé au milieu d'un passage ; les ennemis en font le tour. Une balle ou une explosion l'allume ; il donne son signal pendant sa mèche, puis explose et blesse tout ce qui est à sa portée et en vue ; il allume les bidons voisins. Il ne revient pas.
_Éviter_ : baril, tonneau

## Commande et construction

**Câble** : la tyrolienne tendue de l'autre rive au mur de l'entrepôt, par où le joueur arrive. Le panier a le sien, qui descend à la grue du quai.
_Éviter_ : tyrolienne (à garder pour parler au porteur), téléphérique

**Panier** : le point d'achat du quartier, au pied de la grue. Il remonte dès que la commande est payée, au plus tard quand la vague commence, et la rapporte quand elle finit.
_Éviter_ : boutique, magasin

**Commande au panier** : ce que le joueur demande par le panier. Elle s'écrit sur un ticket et se paie d'un coup. À ne pas confondre avec les Commandes. Ce que le panier rapporte se dit « livraison du panier » ; « livraison » seul reste la remise d'une étape au porteur.
_Éviter_ : courses

**Ticket** : le papier où s'écrit la commande, avec son total. Non payé, il n'est pas envoyé.

**Kit** : une construction livrée par le panier ou fabriquée à l'atelier, que le joueur pose ensuite.

**Matériau** : ce que le joueur ramasse dans le quartier pour fabriquer : bois, ferraille ou poudre.
_Éviter_ : ressource, composant, loot

**Tas** : un matériau posé au sol ou sur un meuble, une unité par tas. **Secteur** : un coin du quartier ; les tas de la partie se partagent entre tous.
_Éviter_ : zone (celles du plan)

**Atelier** : l'établi du restaurant, où le joueur fabrique avec ses matériaux ce que le panier vend aussi. « Les ateliers », au pluriel, sont un bâtiment du plan.
_Éviter_ : forge, établi (l'objet)

**Accès scellé** : une bouche d'égout ou une porte vers l'extérieur que le joueur peut ouvrir entre deux vagues, sans retour. Ouvert, il ajoute des ennemis à chaque vague et le score est mieux compté. Toujours avec « scellé » : l'**accès** seul est une façon d'arriver au joueur.
_Éviter_ : portail, raccourci

**Score** : les points de la partie, par ennemi tué et par vague finie. **Record** : le meilleur de chaque difficulté, gardé dans le navigateur.
_Éviter_ : argent, prime (qui se dépensent)

**Point d'achat** : un endroit où le joueur dépense son argent. Dans le quartier, le panier. Dans l'arène, l'armurerie et l'infirmerie de l'étape E2, que seuls les essais utilisent encore.
_Éviter_ : boutique, magasin, shop, marchand

**Carré** : la surface au sol, sans marque, où E ouvre le panier ou l'atelier ; dans l'arène, autour d'une **borne**. « Dans le carré » : les pieds du joueur dedans, à son niveau.

**Article** : ce qui s'achète à un point d'achat.

**Construction** : ce que le joueur pose : barricade, tourelle, mine, barbelés, guirlande de pétards. Les deux premières sont intactes, abîmées ou détruites.
_Éviter_ : bâtiment (le décor, qui reste debout), défense, structure

**Barricade** : la construction qui laisse passer les balles et arrête les corps, ceux des ennemis et celui du joueur.
_Éviter_ : barrière, planche, mur (un mur est du décor ; on n'en pose plus)

**Tourelle** : la construction qui tire seule sur les ennemis. Dans l'histoire : la **vigie**.
_Éviter_ : robot, sentinelle

**Mine** : la construction posée au sol qui saute, après un signal, sous le premier ennemi qui marche dessus. Le joueur ne la déclenche pas, mais elle peut le blesser.
_Éviter_ : piège, bombe (celles du port)

**Barbelés** : la construction posée au sol qui freine les ennemis pris dedans, jusqu'à ce qu'ils l'aient écrasée. Ceux du port, eux, sont du décor.
_Éviter_ : fil, clôture

**Pose libre** : poser un kit où l'on veut, sur un sol plat, à tout moment. Elle remplace l'**emplacement**, l'endroit prévu par la carte, que seule l'arène garde.
_Éviter_ : craft

**Aperçu** : la construction montrée avant la pose, là où elle irait, en blanc transparent, ou en rouge si elle ne peut pas s'y poser.
_Éviter_ : fantôme (dans le jeu)

**Démonter** : retirer une barricade, à tout moment ; le kit est perdu. Une tourelle, elle, se **déplace**.

**Réparation** : remettre intacte une construction encore debout. Seulement dans l'arène ; dans le quartier, rien ne se répare.

**Atout** : un avantage acheté une seule fois et gardé jusqu'à la fin de la partie (`src/partie/achats.ts`, `ATOUTS`).
_Éviter_ : perk, bonus, amélioration

**Prime** : l'argent reçu à la fin d'une vague.
_Éviter_ : bonus, récompense

## Combat

**Joueur** : la personne qui joue, et son corps dans le jeu.

**Sonneur** : ce que le joueur est dans l'histoire : celui qui fait du bruit dans le quartier mort. D'autres l'ont été avant lui.

**Goule** : l'ennemi : un ancien habitant du quartier qui a muté. Seul, le mot désigne la goule de base, lente et dangereuse par le nombre.
_Éviter_ : boule, ennemi rapide, zombie, mort-vivant, monstre, mutant, mob

**Brute** : la goule plus grosse et plus lente, qui encaisse.
_Éviter_ : boule blindée, tank, boss, démolisseur (nom du plan), élite (un ennemi en option)

**Chien** : l'ennemi le plus rapide et le plus fragile, rare ; ce n'est pas une goule.

**Sprinteuse** : la goule la plus rapide, qu'on ne sème qu'en courant.
_Éviter_ : sprinter, coureuse

**Rampante** : ennemi vivant qui a perdu une jambe et avance à terre.

**Sonné** : ennemi vivant qui titube après un choc : il recule et ne peut pas frapper.

**Renversé** : ennemi vivant jeté à terre, qui se relèvera ; les balles le touchent là où il gît.
_Éviter_ : gisant (lui est mort)

**Gisant** : mort qui se relèvera.

**Revenant** : ennemi mort qui s'est relevé.

**Échafaudeur** : l'ennemi petit et fragile qui grimpe aux murs, entre par les fenêtres et passe par-dessus une construction.

**Passage** : ce qu'un ennemi fait hors du sol : un saut d'un étage, ou une escalade de l'échafaudeur. Il ne frappe pas tant qu'il dure.

**Pêcheur au filet** : la goule qui reste à distance et lance un filet qui ralentit.

**Boss** : l'ennemi qui ferme un niveau : le soldat aux braises, le crabe ficelé, le dragon de toile. Dans le code, `boss` est le premier.

**Soldat aux braises** : le boss du quartier, seul à la dernière vague. Un **séisme** l'annonce et rase les constructions du joueur.

**Grappin** : le crochet que le soldat aux braises lance au joueur pour le ramener peu à peu à lui ; assez de dégâts lui font lâcher prise.
_Éviter_ : crochet, filet (celui du pêcheur)

**Plaque** : une des pièces de plomb du soldat aux braises ; entière, elle arrête tout ce qui la touche.

**Cocktail molotov** : la bouteille que le joueur lance et qui laisse au sol une zone de feu.
_Éviter_ : grenade, bombe incendiaire

**Caisse scellée** : une caisse de l'armée, à l'étage, qu'on ouvre une fois pour son contenu.

**Horde** : les ennemis en jeu au même moment.
_Éviter_ : foule

**Coup** : l'attaque d'un ennemi au contact, sur le joueur ou sur une construction, toujours précédée de son signal.

**Signal** : ce que le joueur voit ou entend avant un coup, où que l'ennemi se trouve.

**Zone de touche** : la partie du corps d'un ennemi qu'une balle ou un coup atteint : tête, buste, bras, jambes.

**À portée de coup** : assez près pour donner le signal, à la même hauteur, sans pavé ni construction debout entre les deux.

**Hors d'atteinte** : le joueur qui se tient hors du sol des ennemis, là où un coup ordinaire ne le touche pas. Les ennemis viennent alors **au plus près** et frappent de plus loin.
_Éviter_ : abri, planque

**Allonge** : ce qu'un ennemi au plus près ajoute à sa portée. Jamais à travers un mur.

**Accès** : une des façons d'arriver à l'endroit où est le joueur (un escalier, un pont, une rue, un mur à grimper). Les ennemis se les partagent.
_Éviter_ : entrée, passage (un saut, un mur, un trou)

**Détour ou destruction** : la règle d'un ennemi devant une construction debout : il compare le **coût** du détour au temps de la casser, et prend le moins cher. Casser ne coûte presque rien à la brute.

**Coût** : ce que vaut un chemin pour un ennemi, compté en temps de marche ; un objet, un mur, une foule arrêtée ou des morts l'alourdissent.

**Dune** : le tas que font les morts, sur lequel les ennemis et le joueur marchent, sans le traverser.
_Éviter_ : rampe (celle d'un escalier)

**Percée** : le moins cher trajet d'un ennemi vers le joueur à travers les constructions debout, qu'il doit casser. Aussi le mode d'une fermeture.

**Replacement** : le retour à une place, comme une apparition, d'un ennemi bloqué, resté presque immobile sans attaquer ni attendre son tour.

**Cadavre** : le corps d'un ennemi tué. Il reste, avec son volume, et fait partie du décor.

**Arme payante** : une arme commandée au panier, toutes sauf le pistolet. La **paire** : un pistolet dans chaque main.
_Éviter_ : seconde arme, arme principale, arme secondaire

**Munitions lâchées** : la boîte qu'un ennemi tué laisse parfois au sol, dans l'arène seulement.
_Éviter_ : loot, drop, butin

**Mailloche** : le maillet du gong, qui sert aussi au corps à corps.

**Armure** : ce qui prend une part de chaque coup à la place de la vie, tant qu'il en reste.

## Déroulé

**Partie** : le jeu en cours, avancé pas à pas, à l'identique avec ou sans affichage. Elle va du premier intermède à la mort du joueur ou à la victoire ; à plusieurs, jusqu'à ce que plus personne ne soit debout.
_Éviter_ : session, monde, simulation

**Victoire** : la fin d'une partie dont la dernière vague est tenue. Mourir au même instant compte comme une mort.

**Vague** : un groupe d'ennemis annoncé par son numéro ; elle finit quand le dernier est tué.
_Éviter_ : round, manche, niveau

**Calme** : tout moment sans ennemis à combattre : l'intermède au quartier, l'accalmie aux niveaux suivants. Le mot à employer quand une règle vaut pour tous les niveaux.
_Éviter_ : répit

**Intermède** : le calme du quartier, avant la première vague puis entre deux vagues, le seul moment où l'on commande. Il dure jusqu'à ce que le joueur frappe la **cloche** du quai, ou le **gong** de la place.
_Éviter_ : pause (c'est autre chose), entracte, phase d'achat

**Pause** : l'état du jeu quand il n'a plus la souris : le temps s'arrête et le panneau s'affiche. À plusieurs, le panneau s'affiche mais rien ne s'arrête.

**Relance** : une nouvelle partie commencée depuis l'écran de fin, en un clic : même difficulté, nouvelle graine.
_Éviter_ : restart, retry

**Préréglage** : un des trois jeux de valeurs de la difficulté, A, B ou C (`src/partie/difficulte.ts`). En changer commence une nouvelle partie.
_Éviter_ : profil, configuration, mode

**Sensibilité** : un réglage du joueur : la vitesse de la vue pour un même geste de souris.

## Le village flottant

**Niveau** : un lieu du jeu avec son décor, sa règle et son boss : le quartier, le village flottant, le temple. On passe du premier au deuxième par la **porte blindée**, du deuxième au troisième par le bateau, avec son équipement.
_Éviter_ : monde, zone (c'est une partie du quartier)

**Assaut** : une vague du village flottant ou du temple. Il part seul. **Accalmie** : le calme entre deux assauts ; il finit de lui-même.

**Bateau ravitailleur** : le point d'achat du village, à quai pendant l'accalmie. **Escale** : un des endroits où il accoste.

**Ponton** : une plate-forme sur l'eau, qui ne porte qu'une **charge** limitée de constructions.

**Compagnon** : l'homme secouru à l'arrivée, qui suit et tire. **À terre** : tombé, il attend qu'on le relève, comme un coéquipier.

**Veilleur** : un tireur sur un bateau, au loin, du côté du joueur. Au temple, un survivant tient ce rôle.

**Goule aquatique** : la goule qui nage sous les pontons et grimpe par un **bord**, après des bulles. **Se hisser** : sortir de l'eau par un bord, elle ou le joueur.

**Crabe ficelé** : le boss du village. **Ficelle** : une des cordes qui tiennent ses pinces.

## Le temple

**Habitant** : quelqu'un qui vit au temple. **Emporté** : une goule le traîne dehors. **Zone** : ce que garde un mur ; lui tombé, on a quelques secondes pour la quitter ; un habitant qui y est encore est perdu. **Groupe** : trois ou quatre habitants, voisins ou du même métier. **Cabane** : l'abri de planches des derniers arrivés, entre la salle et l'eau.
_Éviter_ : otage, civil, PNJ

**Mur** : une des trois défenses, de la route au quai : le **premier mur**, l'enceinte de la cour, la grande salle. **Se replier** : passer derrière le mur suivant. **Garde** : un habitant armé, qui tient le mur.

**Air irradié** : ce qui règne sur l'avenue, au nord du champ ; il prend la vie, plus vite plus loin. _Éviter_ : zone interdite, mur invisible.

**Moine** : la goule à cloche du temple ; dans son **cercle**, les autres ennemis encaissent mieux.

**Cédé** : un mur dont la vie est à zéro ; ses portes, qui s'ouvraient seules devant les siens, restent béantes.

**Hallebarde** : l'arme de corps à corps du temple, à la place de la mailloche. Son coup **fauche**.

**Guirlande de pétards** : une pièce qu'on pose et qui attire les ennemis tant qu'elle claque.

**Porteur de palanquin**, **porteur du dragon** : une goule qui porte un coin de **palanquin**, ou un tronçon du **dragon de toile**, le boss du temple. **Volet** : ce qui, devant le palanquin, arrête les balles.

## Vérification

**Pas** : l'unité de temps de la partie, un soixantième de seconde.
_Éviter_ : tick, frame, image

**Commandes** : ce que le joueur ou un robot demande à la partie pendant un pas.
_Éviter_ : inputs, entrées

**Graine** : le nombre d'où sortent tous les tirages au sort d'une partie : même graine, même préréglage et mêmes commandes donnent la même partie.

**Journal** : le relevé d'une partie, vague par vague, avec de quoi la rejouer. Il s'exporte du panneau de pause et de l'écran de fin ; `npm run journal` en tire les mesures du GDD.
_Éviter_ : log, statistiques, replay

**Robot** : un programme qui joue à la place du joueur en donnant des commandes : l'**économe**, le **campeur**, le **coureur**, et le robot du circuit, qui ne fait que parcourir son circuit.
_Éviter_ : bot, IA

**Robot visible** : un robot qui joue à l'écran : `?robot` dans l'adresse. Sa partie n'entre pas dans les journaux gardés.

**Recoin** : l'endroit que tient le campeur pendant la vague.

**Circuit** : le parcours imposé au robot du même nom. **Blocage** : un point du circuit qu'il n'atteint pas à temps.

**Simulation** : une **série** de parties automatiques jouées par des robots, sans affichage, pour mesurer les seuils du GDD (`npm run simulation`). Une partie y est arrêtée à un **plafond de durée**, et compte alors comme un échec : le robot survit sans fin.

**Balayage** : des centaines de départs et de directions tirés à graine sur un décor, pour trouver les défauts de physique.

**Mur traversé** : un pas où le corps du joueur recoupe un élément du décor ou une construction debout, ou sort du décor.

**Mesure** : trente secondes avec trente ennemis, pendant lesquelles on compte les images en retard. Elle se lance du panneau de pause, dans une partie à part.
_Éviter_ : benchmark, test de performance

**Image en retard** : une image arrivée plus de 20 ms après la précédente.
_Éviter_ : frame drop, saccade, lag

## À plusieurs

**Coéquipier** : un autre joueur de la même partie. Dans le code, `equipier`, à son `rang` ; l'hôte a le rang 0.
_Éviter_ : allié (le compagnon du village en est un)

**Hôte** : celui qui a créé la partie ; son ordinateur la fait tourner, et elle s'arrête s'il s'en va.

**Invité** : celui qui a rejoint l'hôte par son code. Son ordinateur montre la partie de l'hôte et ne calcule que sa marche et ses tirs.

**Hors de combat** : à terre (« Compagnon »), personne ne l'a relevé à temps, il revient au calme.
