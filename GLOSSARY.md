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
Le morceau de Xiguan où se joue l'étape E2 : la place du marché, la halle avec l'escalier A et sa mezzanine, le pont de l'auberge, la terrasse et l'escalier B, la rue du canal qui passe sous le pont.
_Éviter_ : niveau, map, carte (réservé au quartier entier)

**Version de test** :
Le jeu mis en ligne à partir de E2, que le porteur et un joueur extérieur ouvrent par un lien.
_Éviter_ : démo, bêta, préprod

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
Un des quatre espaces du plan qui porte un repère : quai et halle aux poissons, place du marché, cour au banian, marché et mezzanine. Les « ateliers » sont un bâtiment du plan ; l'« atelier » est un point d'achat de l'extension.

**Repère** :
La silhouette propre à un lieu, que le joueur reconnaît de loin : grue du quai, banian de la cour, bannière du marché, linge des logis.
_Éviter_ : landmark, point d'intérêt

**Emplacement** :
Un endroit prévu par la carte où le joueur peut poser une construction, et nulle part ailleurs.
_Éviter_ : slot, socle (réservé aux tourelles), entrée

**Construction** :
Ce que le joueur pose sur un emplacement avec son argent : une barricade à E2, un mur ou une tourelle à E5. Elle est intacte, abîmée ou détruite.
_Éviter_ : bâtiment (les bâtiments sont le décor et restent debout), défense, structure

**Barricade** :
La construction qui laisse passer les balles et arrête les corps : ceux des ennemis, qui doivent la casser pour passer ou pour frapper, et celui du joueur.
_Éviter_ : barrière, planche, mur (un mur arrête aussi les balles et la vue)

**Réparation** :
Remettre intacte une construction encore debout, pour une part de son prix ; détruite, elle se rachète plein prix.

**Point d'achat** :
Un endroit de la carte où le joueur dépense son argent en armes, munitions, soins, armure et atouts : l'armurerie et l'infirmerie. Une construction, elle, se paie sur son emplacement.
_Éviter_ : boutique, magasin, shop, marchand

**Estrade** :
La plate-forme d'un mètre de haut du stand de tir, que l'on rejoint par la rampe ou en sautant.

### Jeu

**Joueur** :
La personne qui joue, et son corps dans le jeu.

**Boule** :
L'ennemi de base depuis E2 : lent, moins rapide que la marche du joueur, dangereux par le nombre. Elle frappe au corps à corps et casse les constructions. Le code et les documents de E1 l'appellent encore « ennemi rapide ».
_Éviter_ : ennemi rapide, zombie, monstre, mob

**Boule blindée** :
Le second ennemi de E2 : plus grosse, plus lente, elle encaisse beaucoup plus de balles.
_Éviter_ : tank, boss, élite (réservé à l'extension)

**Horde** :
Les ennemis en jeu au même moment.

**Coup** :
L'attaque d'un ennemi au contact, sur le joueur ou sur une construction, toujours précédée de son signal.

**Signal** :
Ce que le joueur voit ou entend avant un coup, où que l'ennemi se trouve. L'ennemi change de teinte et le bord de l'écran s'allume.

**Détour ou destruction** :
La règle d'un ennemi devant une construction debout : il compare le temps du détour au temps qu'il mettrait à la casser, et prend le plus court.

**Vague** :
Un groupe d'ennemis annoncé par son numéro ; elle finit quand le dernier est tué. Les dix premières sont écrites, les suivantes répètent la dixième en plus dur.
_Éviter_ : round, manche, niveau

**Prime** :
L'argent reçu à la fin d'une vague.
_Éviter_ : bonus, récompense

**Intermède** :
Le répit entre deux vagues, 45 s au plus, que le joueur peut écourter : le seul moment où l'on achète, construit et répare.
_Éviter_ : pause (c'est autre chose), entracte, phase d'achat

**Atout** :
Un avantage acheté à l'infirmerie, gardé jusqu'à la fin de la partie.
_Éviter_ : perk, bonus, amélioration

**Munitions lâchées** :
Les munitions de base qu'un ennemi tué laisse parfois au sol, à ramasser en passant dessus.
_Éviter_ : loot, drop, butin

**À portée de coup** :
Assez près du joueur pour donner le signal : 1,6 m au plus au sol, 1,5 m au plus en hauteur, et aucun pavé du décor entre eux. Le coup, lui, porte jusqu'à 2 m au sol à la fin du signal.

**Replacement** :
Le retour à une entrée d'un ennemi bloqué : il s'est déplacé de moins de 0,5 m en 5 s sans être à portée de coup du joueur, sans attaquer une construction et sans attendre derrière un ennemi qui en attaque une.

**Préréglage** :
Un des trois jeux de valeurs A, B ou C d'un sujet (déplacement, tir, difficulté), que le porteur compare en jeu. Le préréglage de difficulté porte les vagues, les prix, la solidité des constructions et la résistance des ennemis.
_Éviter_ : profil, configuration, réglage, mode

**Sensibilité** :
Un réglage du joueur, avec le bouton « Ennemi » : la vitesse de la vue pour un même geste de souris.

**Pause** :
L'état du jeu quand le joueur joue et que le jeu n'a plus la souris : le temps de la partie s'arrête et le panneau de pause s'affiche. La mesure et le robot visible, où personne ne joue, tournent sans la souris.

### Vérification

**Partie** :
Le jeu en cours, avancé pas à pas, qui tourne à l'identique avec ou sans affichage. Depuis E2 elle va du premier intermède à la mort du joueur ; son score est la vague atteinte.
_Éviter_ : session, monde, simulation (réservé aux séries de parties automatiques)

**Relance** :
Une nouvelle partie commencée depuis l'écran de fin, en un clic.
_Éviter_ : restart, retry

**Journal** :
Le relevé d'une partie, vague par vague, que le joueur exporte en un clic.
_Éviter_ : log, statistiques, replay

**Simulation** :
Une série de parties automatiques jouées par des robots, sans affichage, pour mesurer les seuils du cahier.

**Série** :
Les parties d'une simulation : un nombre égal de parties par robot et par préréglage de difficulté, chacune avec sa graine.

**Pas** :
L'unité de temps de la partie : un soixantième de seconde.
_Éviter_ : tick, frame, image

**Commandes** :
Ce que le joueur ou un robot demande à la partie pendant un pas : direction, sprint, saut, tir, visée, rechargement, orientation de la vue, changement de préréglage.
_Éviter_ : inputs, entrées (réservé au décor)

**Robot** :
Un programme qui joue à la place du joueur en donnant des commandes. Trois robots jouent les simulations : l'**économe**, qui ne construit rien et achète tout ce qu'il peut ; le **campeur**, qui tient un recoin derrière ses barricades ; le **coureur**, qui tourne dans l'arène sans s'arrêter.
_Éviter_ : bot, IA

**Circuit** :
Le parcours imposé au robot : dans le stand de tir, murs, rampe, estrade, dalle, travées ; dans l'arène, la boucle place, escalier A, pont, escalier B, rue sous le pont.

**Blocage** :
Un point du circuit que le robot n'atteint pas en 10 s.

**Mur traversé** :
Un pas où le corps du joueur recoupe un élément du décor ou une construction debout, ou sort de la salle ou de l'arène.

**Mesure** :
Trente secondes avec 30 ennemis, en rendu 1920×1080, pendant lesquelles on compte les images en retard.
_Éviter_ : benchmark, test de performance

**Image en retard** :
Une image arrivée plus de 20 ms après la précédente.
_Éviter_ : frame drop, saccade, lag
