# Décisions

Les choix encore valables, par sujet, avec leur raison. Une décision remplacée sort de ce fichier dans le commit qui la remplace ; l'historique git garde l'ancienne (avant le 2026-12-26 : étiquette `docs-avant-nettoyage`, puis `63c52f6`). Les mots entre guillemets sont ceux du porteur. Une valeur chiffrée n'est ici que lorsqu'il l'a fixée lui-même ; celle qui s'applique est dans le code.

## Le jeu

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-23 | FPS 3D, ordinateur, site statique, mode vagues et achats sur la carte de Xiguan, style réalisme rétro | Choix du porteur ; la mission d'extraction et le tramage monochrome ne sont pas retenus |
| 2026-12-23 | Construction et destruction entrent dans le jeu, payées avec le même argent ; la barricade laisse passer les balles, pas les corps ; les bâtiments restent debout ; constructions entre 10 et 50 % de l'argent dépensé | Son idée, ses huit réponses ; le projet s'allonge d'autant |
| 2026-12-31 | Des niveaux qui se suivent ; le deuxième est un village flottant, ouvert d'emblée. Le plaisir de jeu passe avant l'histoire. Tous ses choix sont dans #121 | « on va faire un niveau beaucoup plus ouvert » ; « c'est un jeu arcade » |
| 2026-12-31 | Le troisième est un temple habité, à garder mur après mur contre un seul front, le temps que les bateaux emmènent tout le monde. Assauts, portes et bateaux vont seuls : ni cloche, ni porte à barrer, ni groupe à désigner. Le quai reste simple, tout l'effort va à la vue sur la ville. Tourelles sans limite, hallebarde, porteurs, dragon. Tous ses choix sont dans #123 | « simplifier au maximum les mécaniques » ; « même moi qui ai développé avec toi la carte ne comprends pas comment ça fonctionne » ; « il faut que la vue vers la ville soit vraiment belle » |
| 2026-12-31 | À plusieurs, jusqu'à quatre, chez soi ou par internet, par un code court : à terre et relevé, bourse commune, ennemis plus nombreux, tout blesse, sur les trois niveaux (#124) | Ses réponses |
| 2026-12-31 | Un document de conception remplace le cahier des charges ; ni nombre d'objets ni plan de niveau dans les documents : le code et les tickets les portent | « On s'en fout qu'il y ait 5 ou 6 lumières » |
| 2026-12-24 | Déplacement : préréglage B, « vif », sprint à 11 m/s | Choisi en jouant ; à 8,5 m/s, « beaucoup trop lent » |
| 2026-12-24 | Les ennemis sont lents et arrivent en nombre ; la goule de base va moins vite que la marche du joueur : 4 m/s en clément, un peu plus en normal et en rude | « il faut qu'ils soient assez lents ». Le danger vient du nombre |
| 2026-12-24 | Les ennemis barrent le passage du joueur, qui ne monte pas dessus | « Oui ». Écartés : monter dessus, les traverser |
| 2026-12-25 | La barricade reste cassable ; trois états, intacte, abîmée, détruite | « Cassable, plus solide » |
| 2026-12-25 | Le joueur porte toutes les armes qu'il a achetées. Un seul article de munitions les sert toutes, pistolet compris (2026-12-30) | « On doit pouvoir avoir plusieurs armes sur nous » ; « acheter juste des munitions et pas différents types » |
| 2026-12-30 | Au quartier, les ennemis apparaissent partout, à plus de 20 m, toujours cachés par un mur (#112) ; plus d'entrées (#107) | « toujours avec un mur au moins entre le joueur et lui » |
| 2026-12-30 | Le quartier s'ouvre zone par zone, et c'est le jeu normal ; une fermeture ne se confond ni avec un mur ni avec une pièce du joueur (#113). Une percée par zone, enfoncée par de vrais ennemis, sous les yeux du joueur ; le reste se débarre de l'intérieur (#122) | « Le jeu normal » ; « il faut vraiment qu'il y ait des zombies derrière » |
| 2026-12-30 | Les morts des vagues passées restent (#122) | « Ils devraient faire partie du décor » |
| 2026-12-30 | Le chien (#111) | « un ennemi peu resistant, rare, mais tres rapide » |
| 2026-12-25 | La goule de base et la brute, debout, remplacent les boules, avec le même comportement ; 1,80 m et 2,20 m de haut pour les déplacements | Sa réponse à la page de propositions de E4 |
| 2026-12-25 | Hors d'atteinte ne veut pas dire à l'abri : les ennemis viennent au plus près et frappent de plus loin | Sa réponse à la page de propositions de E4 |
| 2026-12-25 | La sprinteuse est plus rapide que les autres ; la brute va tout droit et détruit les barricades (son coût : ligne du 2026-12-31). Elle tient le rôle du démolisseur du plan | « il prend le pathfinding en ignorant les barricades et détruit les barricades » |
| 2026-12-25 | Un ennemi ou une mécanique de plus doit avoir sa raison dans l'histoire | « Quelle est la raison diégétique ? » |
| 2026-12-27 | Le quatrième ennemi est l'échafaudeur : petit, rapide, fragile, il grimpe aux façades et entre par les fenêtres. Écartés : les crabes, les rats | « des petits ennemis rapides qui grimpent partout » ; « L'échafaudeur » |
| 2026-12-27 | Le cinquième ennemi est le pêcheur au filet : il reste à distance et lance un filet qui ralentit sans blesser, qu'on voit venir et qu'on esquive. Écartés : la crieuse, le batteur de cuivre. Pris dedans, on est plus lent que tous les ennemis (2026-12-28) | « Le pêcheur au filet » ; « il faut que ça nous ralentisse plus » |
| 2026-12-27 | Le boss est le soldat aux braises : des plaques de plomb à faire sauter une à une, plus rapide à chaque plaque perdue, il casse les murs. L'abattre fait gagner. Il vient seul, après la quinzième vague, dans un tremblement de terre qui rase les constructions (2026-12-30). Écartés : le sonneur perdu, le grutier | « Le soldat aux braises » ; « la vague 16/15 en 1vs1 » |
| 2026-12-27 | Butin aux étages : six caisses de l'armée, dans trois anciens postes de repli ; chacune s'ouvre une fois, en quelques secondes sans tirer ; trois sortes, munitions, vie, explosifs (grenade ou mine) ; son contenu change à chaque partie et se prend soi-même (#109, #110). | « Ajouter du loot dans les étages » |
| 2026-12-27 | De petits trous au bas des murs, où l'on passe accroupi : des passages de contrebande, et des murs à moitié tombés. L'échafaudeur et la sprinteuse y passent, les autres non (lecture de l'auteur) | « les gros et tout ils passent pas » |
| 2026-12-25 | Les points d'achat sont remplacés par la commande au panier du câble, livrée à l'intermède suivant ; ce qui se construit s'achète en kit | « comme si tu faisais tes courses » ; « Oui, on remplace », après avoir vu le prix (la moitié de E2 à refaire) |
| 2026-12-25 | Une relance démarre au pied de la grue | Ses réponses sur l'histoire |
| 2026-12-26 | Pistolet : 8 balles, coup par coup. Fusil de chasse à deux canons à la place du fusil à pompe : deux coups rapprochés, puis rechargement | « on passe a 8, je veux une vraie arme qui a existé » ; « fusil de chasse à deux canons, ou autre arme chinoise d'epoque si c'est plus logique » |
| 2026-12-26 | L'ouverture est une seule phrase, « Vous avez été désigné comme le sonneur » ; le câble arrive contre le mur de l'entrepôt, la vue suit le câble | Après sa première partie (#61) |
| 2026-12-27 | Aucune vague ne part seule. Le gong est sur la place, qui a toujours eu le sien (#85) ; une cloche au poste du quai fait de même dès le début (#113) ; une balle les sonne aussi | « enleve le debut automatique des vagues » ; « remettre un autre objet comme ça pour aussi lancer les vagues depuis le quai » |
| 2026-12-30 | La première vague : deux ou trois morts du quai qui se relèvent devant le joueur | « Oui, devant moi » |
| 2026-12-26 | Corps à corps avec la mailloche du gong, touche F ; l'arme s'efface pendant le geste | « Oui, la mailloche » ; « il faut enlever l'arme pendant l'animation » (#62) |
| 2026-12-26 | La tête compte double, pour une balle comme pour un coup ; un ennemi touché dit sa zone (tête, buste, bras, jambes) | « dégât ×2 à la tête, obligatoire » (#63) |
| 2026-12-26 | Une balle ne touche que le corps dessiné, pas le gabarit des déplacements | #63, « là où le corps se voit » : une voisine prenait les tirs à la tête |
| 2026-12-26 | La commande est un ticket de caisse : molette, on ajoute, on enlève, total en bas, l'argent part en payant. Le ticket oublié attend l'intermède suivant (auteur) | « ça mette une somme totale à la fin, comme un ticket de caisse » (#65) |
| 2026-12-26 | Sur le papier de commande, le clic gauche coche et Espace paie ; pas d'animation d'envoi ; tout tient en quatre sections, sans défilement | « clic gauche pour cocher et espace pour lancer la commande » |
| 2026-12-26 | Le panier vend à poser : barricade, tourelle. Pas de bidon : ceux de la carte restent s'ils ont une raison d'y être | « pour les barricades et les murs pleins, oui. Par contre pour les bidons explosifs, non » |
| 2026-12-28 | La tourelle se commande au plus tôt dans le calme avant la vague 10 ; les améliorations (les trois atouts, lecture de l'auteur) coûtent moitié moins ; la tourelle tire un cinquième moins vite | « Rends disponibles les tourelles qu'à partir du tour 10 et divise par 2 le prix des améliorations. […] réduit de 20 % la cadence de tir des tourelles. » |
| 2026-12-31 | Trois tourelles au plus au quartier, cinq au village ; chacune plus chère que celle d'avant | Son retour du 31 après avoir rejoué le village (#121) |
| 2026-12-31 | Chaque chemin a un coût, propre à chaque ennemi, foule comprise ; les morts s'entassent en dunes que les goules gravissent | « chaque zone a un coût […] chaque type d'ennemi en est différent » ; « ceux qui sont contre le mur […] ont intérêt à taper le mur » ; « les corps devraient être plus ou moins sous la forme de dunes. Donc pour moi, ça devrait faire une rampe » (#125) ; remplace la brute qui ignore les barricades (25) |
| 2026-12-26 | Quinze vagues à tenir (#69), puis le boss | « 15 vagues » |
| 2026-12-28 | Un joueur qui connaît le jeu gagne une partie sur cinq en normal, une sur vingt en rude ; clément inchangé. Remplace « une sur deux ». Non mesuré : ses parties jugent (#103) | « fais-les vraiment beaucoup plus difficiles » |
| 2026-12-26 | Pose libre : les kits se posent où l'on veut ; une tourelle posée se déplace | « Fais un système de craft complet où on peut poser les barricades, les tourelles et tous les objets absolument là où on veut » ; « on peut les déplacer une fois qu'elles sont posées » (#66) |
| 2026-12-26 | On sème la sprinteuse en courant, pas en marchant ; courir empêche de tirer | « Oui, en courant » (#73) |
| 2026-12-26 | Des grenades qui volent, rebondissent et explosent pour de vrai, d'après un modèle chinois de l'époque, achetées au panier | « Ajoute un système de grenade avec vraiment un système physique où ça la lance réellement » (#67) |
| 2026-12-26 | La mort du joueur se voit par ses yeux : il tombe, puis vient l'écran de fin | « Ma propre mort » (#83) |
| 2026-12-28 | Aucun texte d'histoire à l'écran pendant le jeu ; restent les consignes. Avant la première vague, une consigne dit où sonner | « Il y a un texte, ton ticket n'est pas payé. […] enlève-le. Enlève en fait tous les textes de lore qui s'affichent comme ça » |
| 2026-12-27 | Le panier part dès que la commande est payée | « Le panier devrais partir dés qu'on fait une commande » |
| 2026-12-30 | Le pistolet se trouve sur un soldat mort, un second au restaurant. Ses balles se comptent : achat, atelier, caisses scellées, plus rien d'offert ni de lâché (#113) | « il faut que les ennemis arrêtent de looter des munitions » ; « une deuxième arme à la main pour faire un akimbo » |
| 2026-12-27 | Fusil de chasse et grenades plus forts : un coup de près tue une brute ; la grenade porte plus loin, explose plus vite et blesse le joueur moitié moins (valeurs de l'auteur) | « il devrait pouvoir tuer les brutes d'un seul coup » ; « pareil pour les grenades, il faudrait plus de zone d'effet et qu'elle explose un peu plus vite » |
| 2026-12-27 | Vagues refaites : goules seules aux vagues 1 à 3, sprinteuses dès la 4, brutes dès la 7, quelques ennemis de plus par vague. Sans série de robots : sa partie juge | « les 3 premières vagues, avoir que des normaux, et ensuite avoir les brutes qu'à partir de la 6e ou 8e » |
| 2026-12-27 | Barricades et tourelles se posent, se démontent et se déplacent à tout moment, pendant une vague aussi | « Je vois pas pourquoi on pourrait pas poser pendant une vague » |
| 2026-12-31 | Plus de mur à poser : une seule pièce, la barricade, au prix et à la solidité du mur, presque intacte sous les coups des goules ordinaires comme lui ; elle laisse toujours passer les balles | « fais juste des barricades, mais donne aux barricades le prix et la quantité de vie des murs » ; « Oui, renforce-les » |
| 2026-12-31 | Tout soin rend toute la vie, tout achat de balles remplit toutes les armes | « tous les soins juste ramènent tous les points de vie, de la même raison que les munitions donnent toutes les munitions » |
| 2027-01-02 | Une zone ne s'atteint plus avant sa vague : un pont se refait quand ses deux bouts sont ouverts, et la ligne des sacs de sable tombe seule au lieu de se débarrer | « on réussit à accéder aux hébergements avant qu'ils soient débloqués » ; « ça fait pas de sens de débarrer des murs en ciment » |
| 2027-01-02 | Les trois derniers ennemis sont marqués dans tous les niveaux ; rien ne montre plus une balle en chemin ; armes plus précises, réserves rapprochées : moins de pistolet, plus de cartouches et de balles d'assaut | « que ça soit actif dans tous les niveaux par défaut » ; « enlève ces petites boules » ; « réduis le spread » ; « 500 balles de pistolet, mais que 50 balles de mitrailleuse » |
| 2027-01-02 | Le temple dure autant que les autres niveaux : quinze assauts, forts dès le premier, soixante habitants ; fusil de précision à l'arrivée ; air irradié, plein de butin, au lieu de murs invisibles ; boutique toujours ouverte ; moine ; murs à réparer ; rien n'explique le palanquin. Pêcheurs : beaucoup aux niveaux 1 et 2, aucun au temple | « je l'ai fini en 10 minutes » ; « un système de radiation » ; « par exemple des moines » |
| 2027-01-02 | Les tas de morts sont solides pour tous : on marche dessus, on ne les traverse pas (#125) | « Nous ou les ennemis ne devraient pas pouvoir passer à travers » |
| 2026-12-31 | Au village : le quai porte tout ce qu'on veut et c'est là qu'il y a le plus de monde ; plus de distance minimale d'apparition, seulement hors de vue ; la vie du compagnon revient entre les assauts ; sa cadence et celle des tourelles sont irrégulières | « Enlève la restriction de ça doit spawner à plus de 20 mètres » ; « C'est des beton au sol » |
| 2026-12-31 | Au village, le soleil se couche côté rivière, la carte est plus sombre ; sur l'eau, des épaves de fer et quelques pirogues, rien d'autre en bois | « la vue vers l'eau, elle est moche » ; « ça peut être des petites pirogues peut-être, alors des bateaux en métal » |
| 2026-12-27 | Ctrl accroupit | « la touche s'accroupir, c'est contrôle » |
| 2026-12-27 | Le danger se marque d'un arc autour du viseur, du côté d'où il vient : jaune, un coup se prépare ; rouge, il est reçu. Au trait de l'interface (2026-12-29) | « Plutôt que faire tout le contour de l'écran, [en avoir] un qui montre la direction du dégât » |
| 2026-12-27 | Plus de recul sur toutes les armes, surtout le fusil de chasse | « Ajouter du recul sur les armes. Sur le fusil de chasse, surtout » |
| 2026-12-27 | Les sauts enchaînés prennent de l'élan, et le joueur peut s'accroupir | « Ajouter du bunny hop, ajouter le fait de pouvoir s'accroupir » |
| 2026-12-27 | Les mines, au panier avec les autres kits ; elles partent aussi quand un ennemi passe tout près | « Ajouter les mines » ; « plus généreux sur le périmètre d'activation » |
| 2026-12-27 | Tous les ennemis sautent d'un étage, garde-corps compris, quand c'est plus court que l'escalier ; ils ne remontent que par l'escalier, sauf l'échafaudeur | « Ajouter le fait que les ennemis puissent sauter des étages plutôt que redescendre par les escaliers » |
| 2026-12-28 | Des barbelés à poser, au panier avec les autres kits : ils freinent les ennemis. Rien ne se pose en nombre limité (#109) | « ajoute des barbelés qui peuvent être posés et qui ralentissent les ennemis. Comme ceux qu'il y a dans le port, mais posables » |
| 2026-12-28 | Les ennemis se partagent les accès du joueur au lieu de tous prendre le plus court, et les échafaudeurs montent par la brèche du mur nord de l'auberge | « éviter que tous les ennemis arrivent par le même endroit » ; « les grimpeurs devraient pouvoir arriver par derrière sur ce mur qui manque » |
| 2026-12-30 | Trois matériaux à ramasser avec E, posés une fois par partie (#109), un atelier au restaurant (2026-12-28) où l'on fabrique sans argent, pendant les vagues aussi, sur son propre écran ; le panier vend toujours tout, en double (#103, #106) | Aller là où personne ne va ; « on paye uniquement en objet et pas avec de l'argent » |
| 2026-12-28 | Des accès scellés que le joueur ouvre lui-même : un dixième d'ennemis en plus chacun, contre des points et des matériaux ; un score (#103) | Ses réponses |
| 2026-12-28 | Une sulfateuse, avec laquelle on ne court pas (#104) | Sa demande |
| 2026-12-28 | Les ennemis perdent des membres vivants ; plus de sang et de boyaux ; un mort sur vingt revient une ou deux vagues plus tard (#102) | Sa demande |
| 2026-12-28 | Un cocktail molotov, au panier : lancé à la main, il laisse un feu au sol | « Rajoute un cocktail molotov » |
| 2026-12-28 | Le boss a un grappin | « il a un grappin, il t'attrape et te ramène progressivement vers lui, il faut lui faire un certain nombre de dégâts pour nous libérer du grappin » |

## La carte

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-24 | Son plan V3, `carte/Xiguan.md`, fait foi pour la forme de la carte et sert de planche d'ambiance ; un repère par lieu, l'eau ne décide pas des trajets. Ses images de référence restent sur sa machine | Elles viennent de tiers : elles servent à l'étude, n'entrent ni dans le jeu ni dans un dépôt public |
| 2026-12-25 | La carte se retouche en architecte : plafonds et toits, ponts qui tiennent, pas de cul-de-sac, on peut sauter en bas « mais pas trop » | Premier essai, 6/10 : « réfléchis d'un point de vue architectural sur pourquoi les choses sont là » |
| 2026-12-25 | Entre les logements hauts et le marché, une planche et non un balcon. Le reste de la carte est validé | « juste une planche, parce que c'est un appartement » ; « le reste, tu peux le valider » (#48) |
| 2026-12-26 | Escaliers étroits, ouverts dessous, à rambardes (la largeur, 2,6 m, est de l'auteur : deux ennemis s'y croisent) | « beaucoup trop larges, ça fait des blocs de béton » (#64) |

## Ambiance, décor, lumière

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-25 | L'ambiance est le premier pilier (le rang est une lecture de la session mère) | « Pour moi, le point très important, c'est l'ambiance. […] via le sound design, via évidemment le décor, mais aussi via le jeu de lumière, d'obscurité, quelle zone on montre, quelle zone on montre pas. […] C'est pas pour faire du photoréalisme, mais c'est ça qui rend le jeu vivant » |
| 2026-12-25 | Très vert, très détruit, usé, avec des détails qui racontent. Le quartier reste cantonais ; son identité ne se copie sur aucun jeu | Premier échantillon refusé : « ça manque d'âme » |
| 2026-12-25 | Le vert vient du filtre de couleurs et d'une végétation revenue, plus verte que brûlée | « Il y a eu les radiations, mais la nature a quand même muté et repris ses droits » |
| 2026-12-25 | Chaque objet du décor a une raison d'être, d'avant, de pendant ou d'après la guerre (`EPOQUE.md`) | « tous les objets de texture ou de décor doivent avoir une raison diégétique » |
| 2026-12-25 | Les objets sont recréés d'après des images de la Chine des années 50, puis abîmés ; ni anachronisme, ni objet occidental | « ça fait trop européen occidental » ; « je ne veux pas trouver une bouteille de coca dans la Chine des années 50 » |
| 2026-12-25 | Style et ambiance des objets gardés ; destruction et usure au maximum | « Moi perso j'adore ce design » ; « je les mettrais à fond » |
| 2026-12-25 | La verdure va par zones : très verte au bord de l'eau et dans les endroits éclairés, presque absente ailleurs | « beaucoup de mousse, beaucoup d'arbres qui poussent […]. Et pour les autres zones, non » |
| 2026-12-25 | La radiation ne se voit pas. Pas de brume générale ; au plus une brume au loin, sur l'eau | « pourquoi il est là ? » ; « une solution de facilité » ; « je vais éviter de faire un jeu à la Silent Hill » |
| 2026-12-25 | Lumière précalculée, sauf l'éclair des tirs. Jamais de noir complet | « On fait de la lumière dynamique pour les tirs. Et on fait tout le reste des lumières en précalculé » |
| 2026-12-25 | Lumière et pénombre comptent dans le jeu. Lecture de l'auteur : une goule cachée s'entend, c'est le son qui tient « aucun dégât sans signal » | « Dans la pénombre, on voit bien ce qui se passe dans la lumière, mais on peut être pris par surprise. Dans la lumière, on a beaucoup de visibilité, mais on ne voit pas ce qui se passe dans la pénombre » |
| 2026-12-25 | Les corps tombent par la physique et restent, avec leur volume ; ils peuvent arrêter balles et goules « s'ils prennent trop d'espace ». Débris et objets ont eux aussi un volume et une physique | « ils deviennent une partie du décor » ; « un vrai modèle physique où tous les objets ont leur volume, ont leur physique propre » |
| 2026-12-25 | Modèles et matières modulaires, pilotés par des variables (détruit, sombre, teinte), à terme par des curseurs d'aspect | « des curseurs avec lesquels on peut jouer » ; « pour qu'on n'ait pas à refaire toutes les textures et tous les modèles 3D » |
| 2026-12-25 | Rien n'est acheté ; pas de modèle 3D tout fait | « ça collera pas à notre style » |
| 2026-12-26 | Un fichier de réglages de style commun à tout ce qui se voit, tenu par la session des objets (`STYLE.md`) | « Le style des personnage vs des objets ne colle pas » ; « un fichier de token » pour « qu'on reste uniforme » |
| 2026-12-29 | L'orange est sur l'objet utile (liste : `HISTOIRE.md`, règle 6), ni sol peint, ni fanion ; une lampe sur l'établi, les caisses dans la lumière ; des squelettes ; à l'auberge, du matériel d'armée qui se reconnaît (#108) | « si l'objet est important, alors c'est orange » ; « on a l'impression juste que le monde a disparu » |
| 2026-12-29 | Le sang est fait de dessins animés (#107) | « ça ressemble trop à des formes géométriques » |
| 2026-12-26 | Les affiches dessinées par script sont retirées ; celles du jeu sont les images qu'il a générées, vieillies par script | « pas du tout dans le look de l'époque » |
| 2026-12-26 | L'effet de gravure, en version légère, est dans le jeu bien qu'il dépasse parfois la limite d'images en retard ; coupé en image allégée. Adouci dans le noir le 2026-12-27 | « Garder la légère » ; « Mets-le quand même, on pourra faire des optimisations internes » ; « trop fort sur les texture sombre » |
| 2026-12-26 | La lumière calculée d'avance ne traverse plus les barrières | « il faut trouver une solution » |

## Les goules

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-25 | Des humains debout qui ont muté, anciens habitants du quartier ; d'autres sont restés humains. Une normale, une rapide, une résistante. Rien du dessin d'un jeu existant n'entre | « un peu zombie, les humains avec la peau un peu brûlée » ; « il y a plusieurs factions » |
| 2026-12-25 | On fabrique d'abord la goule de base ; les autres en dérivent une fois validée | « Parce que sinon on fera 3 fois certaines corrections » |
| 2026-12-26 | Premier lot refusé, refait au style des objets. Le chapeau conique sort ; les tenues suivent `EPOQUE.md` ; ses planches ne valent plus que pour l'attitude et l'état des corps | « on dirait des trucs en bas polygone de PS1 […] il n'y a aucune conformité » |
| 2026-12-26 | On part d'animations libres existantes ; un fichier dont la licence ne permet pas la redistribution n'entre pas dans le dépôt | « trouver des animations pour les goules […] afin d'avoir une base de travail » |
| 2026-12-26 | Des goules toutes différentes, corps et mouvements | « pour éviter d'avoir devant soi 10 fois le même ennemi » |

## Le son

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-25 | Pas de musique de fond, « jamais » ; la seule est celle des haut-parleurs du quartier. Un monde silencieux, le bruit du vent et de l'eau, de rares bruits inquiétants | « bruit voulait dire danger » |
| 2026-12-25 | Des pas selon le sol, pour le joueur et les goules ; la voix des goules. Pas de bruit de verre | « sur quelle texture on marche » ; aucun bruit de verre ne lui a plu |
| 2026-12-25 | Bruitages de bibliothèques gratuites, pas de synthèse ; armes de l'armée chinoise des années 50 | « il faut qu'on utilise des bibliothèques de bruitage gratuites » |
| 2026-12-25 | La goule au repos souffle de temps en temps ; quand il tire, les bruits rares se taisent jusqu'au prochain long silence ; au loin, un seul animal, le hibou | Ses trois réponses après la première écoute |
| 2026-12-26 | L'écho se règle par zone, selon la taille et la matière, et par type de bruit, pas et goules compris, sans calcul en temps réel. Ni noyé, ni absent : chaque zone doit se reconnaître | Sur la page d'écoute, « 100 fois trop d'écho » ; puis « inexistants » ; « type d'echo par zone ( taille des espace et type de surface) ». Remontés : « c'est super » |
| 2026-12-26 | Pistolet A ; ses propres pas plus lents et moins forts | « trop bruit de pistolet à bille » ; « bien trop rapide et fort » |
| 2026-12-27 | La musique sort des haut-parleurs publics du quartier, qui jouent seuls tout l'album, morceau après morceau, en boucle, à partir d'un instant tiré au hasard ; plus de poste qu'on allume. Cette musique, l'album du porteur, entre dans le dépôt et en ligne une fois sa source et sa licence inscrites dans `SONS.md`, si la licence permet de la redistribuer ; sans elle, ils soufflent | « La radio doit passer par des enceintes qui a l'epoque servait pour la propagande et maintenant joue la meme musique en boucle » ; « La musique que je t'ai donné est libre de droit » ; le 2026-12-28, audible dans la moitié de la carte : « augmente énormément le volume des musiques » (#82) |
| 2026-12-26 | Budget de poids relevé ; la musique des haut-parleurs est découpée et ne se télécharge qu'une fois la partie commencée (GDD § 5 et § 6). Les deux seuils sont de la session mère | « relève le budget » ; « tu peux découper la musique en différents morceaux » (#82) |
| 2026-12-26 | Les deux voix de la sprinteuse sont gardées, chacune a la sienne ; le claquoir de la tourelle, imité avec du bois, aussi. Le coup sur le mur est refait sans terre | Après écoute : « Il me va » ; « un bruit de pas dans le sable » (#77) |
| 2027-01-01 | Plus de voix parlée : ce que disent le compagnon, le sonneur et les habitants se lit à l'écran, en attendant mieux. Écartées ce jour-là : des voix cantonaises fabriquées sur sa machine (VoxCPM2, Apache-2.0, 8,5 Go), un acteur | « Il ne faut pas utiliser les voix par défaut […] c'est absolument horrible » ; entre les trois, il a choisi « Couper les voix ». Une phrase dite pendant un achat ne se voit pas : « Laisse comme ça » |

## Histoire, textes, interface

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-25 | Le joueur vient de l'autre rive par un câble et sert de leurre. Ni barque, ni niveau d'eau qui change | « il faut que tu fasses du bruit dans la zone de l'autre côté » ; « un canal normal » |
| 2026-12-25 | Aucune date ni événement réel dans le jeu | « Garde-la, sans date ». L'histoire ressemble à un vrai bombardement de 1950 sur cette berge et à la crue de 1915 (`EPOQUE.md`) |
| 2026-12-26 | L'histoire est validée. Son rétro-futurisme est l'atome : des piles atomiques rares, les braises. L'ambiance seule est reprise du jeu qu'il cite | « elle est validée » ; « L'atome, je veux garder la vibe énergie et guerre nucléaire […] » |
| 2026-12-26 | L'atome se voit dans le quartier : lampes à braise, supports et coffre vides, horloge, radio, consignes en dessins, pièce murée ; la tourelle marche à braise. Aucune règle ne change | « Oui, tout ». Il demandait que chaque objet ait sa logique et raconte quelque chose, sans mare radioactive (#81) |
| 2026-12-27 | La tourelle est refaite : une sphère et une charpente de bambou, bricolées autour de machines d'avant qui font l'énergie, le calcul et le mouvement ; en version légère. Remplace le fusil sur trépied (`EPOQUE.md` § 5) | « c'est juste un pistolet attaché à du bambou » ; « j'aime bien l'idée bricolée avec d'anciennes pièces » |
| 2026-12-27 | Le marché couvert reçoit des piliers et huit scènes (`HISTOIRE.md`) | « ajouter plus de décors et surtout à ajouter des piliers, parce que c'est pas logique que […] le premier étage tienne tout seul » |
| 2026-12-27 | Trois scènes sur la place du marché (`HISTOIRE.md`) : ceux qui écoutaient, les clefs ; les bols alignés sont ôtés (« beaucoup de gens m'ont dit que c'était bizarre ») ; le 28, Les condamnés, et l'avant-poste à l'auberge (#90) | « repense la place , elle ne raconte rien » ; « Les trois » |
| 2026-12-27 | Six scènes au quai de la grue (`HISTOIRE.md`), dont une a suivi le gong sur la place, et trois lambeaux orange, exception à la règle 6. L'amarre tranchée est gardée, sans objection de sa part au rappel du raid de 1950 | « Il faut que les décors raconte des histoires » ; « Toutes les scenes me vont » ; « Oui, orange » |
| 2026-12-26 | Interface gravée, vieux papiers, sans chiffres en pause, sans le nombre de goules restantes, icônes en jeu, numéro de vague au lancement seulement | « Oui, vas-y » ; « enlève le truc de encore X » |
| 2026-12-26 | L'accueil est une planche gravée ; les menus ont des bruits. La tyrolienne ne se dessine plus, même pendant la descente (2026-12-27) ; son bruit est refait | « Fait moi un beau menu en gravure » ; « Les bruits de menu me vont » ; « Enleve la tirolienne 2d en haut de l'ecran et change le son » |
| 2026-12-26 | Le chinois de l'interface et du décor n'est pas relu, même avant publication ; il a été prévenu des mots douteux. Les écritures gratuites de l'interface sont acceptées | « la relecture ça sera pas fait » ; « Je ne ferais pas relire le chinois » |

## Méthode

| Date | Décision | Raison, ses mots |
|---|---|---|
| 2026-12-23 | Specs et tickets en issues GitHub sur `Rovis91/canton`, dépôt public | Choix du porteur |
| 2026-12-23 | Un agent sceptique relit spec, tickets, mécaniques et livraisons ; une revue complète, puis des vérifications limitées ; seul un bloquant donne FAIL | Sa demande ; à E1, les revues avaient pris plus de temps que le code |
| 2026-12-23 | Dernière version stable de chaque dépendance, vérifiée avant installation | Sa demande ; les connaissances du modèle sont plus anciennes |
| 2026-12-24 | L'agent livre les valeurs de sensation en préréglages et le porteur choisit ; une valeur changée à sa demande ne passe ni par un ticket ni par le sceptique | « Elle peut juger qu'il y a des bugs, mais elle ne peut pas juger de la jouabilité » |
| 2026-12-24 | Le porteur ne reçoit que du travail terminé et vérifié ; exception, un ticket arrêté à la troisième vérification, livré avec son défaut annoncé | Le moins d'allers-retours possible |
| 2026-12-25 | Les pages pour le porteur sont courtes ; on lui donne à essayer plutôt qu'à lire | « tu m'as fait un roman » ; « Je préfère que tu me donnes un truc à tester » |
| 2026-12-25 | On corrige ce qui est structurel, pas les détails qui risquent de changer | « Évite de faire de la surcorrection » |
| 2026-12-25 | Le projet peut s'allonger pour ce qu'il a demandé à la page de direction de E3 ; le prix d'un changement lui est quand même montré | « tu peux allonger le projet » |
| 2026-12-25 | Les sessions travaillent en autonomie ; la mise en ligne attend son mot | « Pour l'instant, on travaille en complète autonomie » |
| 2026-12-27 | Tout arrive sur `main`, seule branche d'assemblage, avec un seul lanceur du jeu | « Merge tout sur une seule branche, sur main, que je teste avec toutes les fonctionnalités » ; « Pour les lanceurs de jeu, oui, j'en veux un seul » |
| 2026-12-27 | Le contrôle suit ce qui change : on ne rejoue que pour une mécanique, un son ou une texture se vérifie sans jouer. Une série de robots ne part qu'à sa demande (`WORKFLOW.md`, « Quel contrôle ») | « quand je demande le changement d'un son ou le changement d'une texture, il n'y a pas besoin de rejouer le jeu » ; « arrête de faire des tests en boucle » |
| 2026-12-27 | Les essais restent sur sa machine, pas sur GitHub ; la règle « un critère sans preuve bloque » est gardée pour les mécaniques | « je suis limité sur mon nombre de tests sur GitHub » ; « 5 refus, c'est pas tant que ça » |
| 2026-12-31 | Lumière calculée aux grosses réunions ou à sa demande ; essais longs une fois par tournée | « uniquement lors de gros merge ou d'une demande manuelle » |
| 2026-12-26 | Une information vit à un seul endroit ; les documents permis sont ceux de la table de `CLAUDE.md`, gardée par un essai | « qu'on ait bien une seule information à un seul endroit » ; « éviter justement cette surcréation de documentation ». Écarté : un blocage automatique dès l'écriture (« Seulement la règle ») |

## Architecture et dépendances

Versions installées : `package.json`. Pièges : `recherche/bibliotheques.md`.

| Date | Décision | Raison |
|---|---|---|
| 2026-12-23 | Toute la logique (déplacement, physique, arme, ennemis, navigation) vit dans une **partie** qui avance d'un pas fixe d'un soixantième de seconde à partir de commandes, sans connaître three.js ni le navigateur. Rendu, son, clavier et robots passent par cette seule interface, comme les tests. Aucun `Math.random` dedans : un générateur à graine. Le tir se calcule par la physique, pas par la scène affichée. Chaque bibliothèque n'est appelée que depuis un module | Jouer des centaines de parties sans affichage, et rejouer la même partie à l'identique |
| 2026-12-23 | `three`, moteur `WebGLRenderer` | `WebGPURenderer` était dit expérimental par le manuel |
| 2026-12-23 | `@dimforge/rapier3d-compat` pour la physique | Seule variante qui se charge aussi sous Node ; écartées, `rapier3d` et des collisions maison |
| 2026-12-23 | `recast-navigation` pour les ennemis | Entretenue ; écartée, `navcat`, alors en version alpha |
| 2026-12-23 | `vite`, `typescript`, `vitest` ; `@types/node` reste sur la ligne 24 de Node ; `skipLibCheck: true` ; `module: esnext`, `moduleResolution: bundler` | Les types de Rapier et de recast ne passent pas TypeScript 7 autrement |
| 2026-12-23 | Hook pre-commit par `core.hooksPath`, sans dépendance | Écartée : husky |
| 2026-12-23 | Un lanceur à double-cliquer reconstruit le jeu à chaque fois ; en échec, il sert la dernière version construite et le dit | Le porteur ne doit pas essayer une vieille version sans le savoir |
| 2026-12-24 | Un joueur qui se déplace au sol n'est pas poussé vers le bas, sauf sans sol à moins de 5 cm ; la position visée est vérifiée à chaque pas | Rapier perdait un pas de déplacement sur soixante, et laissait parfois entrer dans un mur en biais |
| 2026-12-24 | Un ennemi qui recoupe un ennemi plus proche du joueur s'arrête ; il n'entre pas dans le corps du joueur | Sans cela, trente ennemis se fondent en un |
| 2026-12-25 | L'étalonnage des couleurs est calculé par chaque matériau, sans passe d'écran | La passe d'écran faisait tomber à 38 images par seconde |
| 2026-12-31 | PeerJS relie les joueurs (`src/reseau/liaison.ts`) : son service public ne fait que les présenter, un STUN de Google sert au besoin ; ils voient les adresses internet. Ses relais n’existent plus : le nôtre, `coturn`, sert quand la liaison directe échoue (2027-01-01, demandé par le porteur). Il est sur son VPS, réglé dans `/etc/turnserver.conf` : ports 3478 et 49160 à 49200, débit limité, réseaux privés interdits | Sur un même Wi-Fi, deux appareils peuvent ne pas se trouver. Écartés : Trystero (relais tiers changeants), WebRTC seul (un code trop long à dicter), un relais loué (un compte de plus) |

## Décidé sans le porteur, à lui montrer

Seulement ce qu'il peut accepter ou refuser en jouant ; les valeurs et le détail sont dans les fichiers cités. Tout est réversible. Une ligne sort quand il l'accepte (elle passe plus haut) ou la refuse.

| Sujet | Décision | Pour la défaire |
|---|---|---|
| Ouverture | Elle ne passe qu'à la première partie de chaque visite ; on commence face au quartier, dos à l'eau | `src/jeu/main.ts` |
| Image | L'image allégée se met seule si le jeu saccade | `src/jeu/mesure.ts` |
| Fin de vague | Les trois derniers ennemis courent plus vite et vont au plus court : sinon on attendait le dernier trop longtemps | `src/partie/ennemis.ts` |
| Valeurs | Armes, grenades, cocktails, boss, grappin, recettes de l'atelier, vagues de chaque ennemi : les chiffres que le porteur n'a pas fixés | `src/partie/`, `src/grenade/grenade.ts` |
| Pose libre | Sol plat seulement ; un maximum de kits par commande ; une goule arrêtée un moment casse la pièce la plus proche d'elle, pour qu'aucune place ne soit intouchable | `src/partie/pose.ts`, `src/partie/achats.ts` |
| Enclos fermé | La goule et la sprinteuse cassent la barricade qui le ferme : aucune vague ne reste bloquée sans fin. Un passage long et étroit, ouvert aux deux bouts, n'abrite pas | `src/partie/ennemis.ts` |
| Sauts, accroupi | Espace tenue suffit à enchaîner ; en l'air, tirer ne ralentit pas ; accroupi, on ne se relève pas sous un obstacle. Ctrl et W ferment l'onglet : en jeu, le navigateur demande d'abord | `src/partie/deplacement.ts`, `src/jeu/touches.ts` |
| Tourelles | Une tourelle détruite compte encore dans le prix de la suivante ; ses balles ne comptent pas double à la tête ; murée, elle n'attire personne | `src/partie/achats.ts`, `src/partie/zones.ts`, `src/partie/ennemis.ts` |
| Mines | Elle ne se reprend pas, un mur du décor en protège ; son plateau est rouge pour que le joueur la retrouve | `src/partie/pose.ts` |
| Apparition | Derrière le joueur de préférence ; sans place cachée, l'ennemi attend. Les revenants se relèvent où ils sont tombés, même près de lui | `src/partie/apparition.ts`, `src/partie/revenants.ts` |
| Chemins | L'échafaudeur cherche le dos du joueur ; la brute saute aussi des étages ; aucun dégât à l'atterrissage | `src/partie/acces.ts`, `src/partie/liens.ts` |
| Boss du quartier | Une explosion ne fait sauter qu'une plaque ; il ne rapporte pas d'argent ; tout ce qui le blesse, tourelles comprises, fait lâcher son grappin | `src/partie/boss.ts`, `src/partie/grappin.ts`, `src/partie/difficulte.ts` |
| Corps des ennemis | Boss : une feuille de plomb, visage nu, car un casque aurait fait soldat d'un autre jeu ; il n'a que la hauteur d'une porte. Pêcheur et échafaudeur : tenues de métier, un chiffon orange. Goules : pieds nus, crâne parfois nu, rien d'orange hors le chiffon, qui les fait reconnaître de loin | `outils/blender/` |
| Démontage | Le kit est perdu | `src/partie/construction.ts` |
| Haut-parleurs | Leurs places ; leur musique couvre les pas et le râle des goules, jamais le cri de celle qui va frapper ; ils n'attirent pas les goules | `HISTOIRE.md`, « Les objets de l'atome » ; `src/son/banque.ts` |
| Bidons | Au milieu des passages, roulés là par d'anciens sonneurs, comme pièges, rayés d'orange ; de loin, une balle qui les frôle suffit | `src/partie/xiguan.ts`, `src/partie/partie.ts` |
| Décor | Un seul état de destruction, le plus abîmé ; boutiques murées et maisons closes au bord, pour ne pas voir le vide ; les traces des sonneurs (couchages, comptes de nuits, flèches vers le gong) ; les huit scènes du marché, qu'il n'a pas choisies une par une | `outils/blender/decor/`, `HISTOIRE.md` |
| Mains du joueur | Gants de travail en coton, manches d'une veste bleue | `outils/blender/decor/mains.py` |
| Histoire | L'année des bombes (vers 1959, jamais dite dans le jeu), ce qu'était chaque lieu, l'orange expliqué par le minium ; les braises, la vigie et l'émetteur sans personne | `EPOQUE.md`, `HISTOIRE.md` |
| Son | Gong au début d'une vague et nappe à la fin ; la plupart des bruits choisis sur mesures, sans écoute | `src/son/jeu.ts` |
| Interface | Écran de fin ; atouts en sceaux, kits en planches ; volume de départ | `src/interface/`, `src/jeu/main.ts` |
| Feu et explosions | Le cocktail épargne constructions et cassables, mais une pièce posée dessus l'éteint ; un seul effet d'explosion pour tout ce qui souffle ; elle éclaire un instant autour d'elle, une seule à la fois, fait trembler l'image (réglage « Secousses ») et assourdit le joueur tout proche | `src/grenade/grenade.ts`, `src/objets/effets.ts`, `src/jeu/secousse.ts` |
| Corps et débris (#125) | Tout ce qui tombe ou vole est de l'affichage, sans dégât ; seul le tas de morts porte les vivants, par un relief à part (`src/partie/dunes.ts`). Un mort est figé dès qu'il est calme. Un pan de mur entier ou une feuille sans épaisseur passe dans la poussière au lieu de tomber. Les vivants restent menés par la partie, pas par la physique | `src/goules/monde.ts`, `src/objets/debris.ts` |
| Goules bousculées (#125) | Ce qui survit à une explosion titube et perd son coup, ou tombe si elle est forte ; fauchée aux jambes en pleine course, une goule s'étale, se laisse tirer à terre, se relève. La brute, touchée, ne recule pas. Penché et regard s'effacent pendant un signal | `src/partie/membres.ts`, `RENVERSE` ; `src/goules/vivant.ts` |
| Coûts des chemins (#125) | Terrain 1, objet, mur grimpé ou morts 2, foule arrêtée jusqu'à 8 ; construction : le temps de la casser, vingt fois moindre pour la brute. Un mur presque gratuit faisait tourner l'échafaudeur en rond. | `src/partie/navigation.ts`, `src/partie/ennemis.ts`, `src/partie/dunes.ts` |
| Mobilier du marché (#125) | Jarres, corbeilles, cages, valises et malles du rez-de-chaussée se cassent et arrêtent le joueur tant qu'elles sont debout ; à l'étage, non : un échafaudeur y restait coincé | `src/partie/xiguan.ts`, `src/objets/mobilier.ts` |
| Sang et membres | Le même sang rouge sombre pour tous, qui s'efface vite ; en clément, un membre part parfois dès la première balle | `src/objets/effets.ts`, `src/objets/traces.ts`, `src/partie/membres.ts` |
| Revenants | Jamais un ennemi tué à la tête ou par une explosion : viser la tête protège des retours. Aussi en clément | `src/partie/revenants.ts` |
| Sulfateuse | Très forte sur une foule, chère, gourmande, peu précise ; pas d'élan des sauts | `src/partie/arme.ts` |
| Zones | L'ordre et la vague de chacune, ce qui n'ouvre jamais ; la percée tombe sans lui après un temps | `src/partie/xiguan.ts`, `src/partie/ouvertures.ts` |
| Accès scellés | Ouvrir ne compte que pour la suite : le risque se prend tôt | `src/partie/scelles.ts` |
| Difficulté | La brute meurt toujours d'un coup de près ; vagues 2 et 3 espacées en rude | `src/partie/difficulte.ts`, `src/partie/decors.ts` |
| Caisses, petits trous | Leurs places ; ce que chaque caisse donne ; la sprinteuse ralentit dans un trou | `src/partie/caisses.ts`, `src/partie/xiguan.ts`, `src/partie/navigation.ts` |
| Niveau 2 | Longueur et force des assauts ; argent emporté, tourelles sans usure ; prix et escales du bateau ; force du compagnon et des veilleurs ; munitions lancées au joueur presque à sec face au crabe ; équipement type quand on y entre sans avoir fini le premier | `src/partie/lagune.ts`, `src/partie/village.ts`, `src/partie/decors.ts`, `src/jeu/niveaux.ts` |
| Niveau 3 | La carte ; nombre et force des assauts ; calme ; le prix et le nombre des bateaux ; argent emporté ; secondes pour libérer quelqu'un ; portes ; gardes ; dragon ; hallebarde | `src/partie/sanctuaire.ts`, `src/partie/temple.ts`, `src/partie/decors.ts`, `src/partie/corpsACorps.ts` |
| À plusieurs | Pas de pause ; à terre, on ne prend plus rien et les ennemis se détournent ; une balle amie ne retire qu'une part ; armes, kits, vie et pistolets à chacun ; qui part retrouve sa place, l'hôte parti la partie s'arrête ; deux versions du jeu ne se mélangent pas ; on sort ensemble ; pas d'ouverture au câble | `src/partie/equipe.ts`, `src/reseau/` |
