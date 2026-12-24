# Canton

FPS de survie par vagues dans le navigateur. Ce glossaire fixe les mots du projet ; le périmètre est dans `docs/CAHIER_DES_CHARGES.md`.

## Langage

### Livraisons

**Étape** :
Une ligne de la feuille de route (E1 à E7), livrée au porteur et validée par lui.
_Éviter_ : jalon, sprint, phase

**Stand de tir** :
La salle fermée de l'étape E1, faite pour juger le déplacement et le tir.
_Éviter_ : niveau de test, bac à sable, arène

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
Un emplacement marqué au sol où les ennemis apparaissent.
_Éviter_ : point d'apparition, spawn

**Estrade** :
La plate-forme d'un mètre de haut du stand de tir, que l'on rejoint par la rampe ou en sautant.

### Jeu

**Joueur** :
La personne qui joue, et son corps dans le jeu.

**Ennemi rapide** :
L'ennemi au corps à corps du noyau. Depuis le 2026-12-24 il est plus lent que la marche du joueur (choix du porteur) : le nom est à revoir à l'ouverture de E2.
_Éviter_ : zombie, monstre, mob

**Coup** :
L'attaque d'un ennemi rapide au contact, toujours précédée de son signal.

**Signal** :
Ce que le joueur voit ou entend avant un coup, où que l'ennemi se trouve. À E1 : l'ennemi change de teinte et le bord de l'écran s'allume.

**À portée de coup** :
Assez près du joueur pour donner le signal : 1,6 m au plus au sol, 1,5 m au plus en hauteur, et aucun pavé du décor entre eux. Le coup, lui, porte jusqu'à 2 m au sol à la fin du signal.

**Replacement** :
Le retour à une entrée d'un ennemi qui s'est déplacé de moins de 0,5 m en 5 s sans être à portée de coup.

**Préréglage** :
Un des trois jeux de valeurs A, B ou C d'un sujet (déplacement, tir, plus tard difficulté), que le porteur compare en jeu.
_Éviter_ : profil, configuration, réglage, mode

**Sensibilité** :
Un réglage du joueur, avec le bouton « Ennemi » : la vitesse de la vue pour un même geste de souris.

**Pause** :
L'état du jeu quand le joueur joue et que le jeu n'a plus la souris : le temps de la partie s'arrête et le panneau de pause s'affiche. La mesure et le robot visible, où personne ne joue, tournent sans la souris.

### Vérification

**Partie** :
Le jeu en cours, avancé pas à pas, qui tourne à l'identique avec ou sans affichage.
_Éviter_ : session, monde, simulation (réservé aux séries de parties automatiques)

**Pas** :
L'unité de temps de la partie : un soixantième de seconde.
_Éviter_ : tick, frame, image

**Commandes** :
Ce que le joueur ou un robot demande à la partie pendant un pas : direction, sprint, saut, tir, visée, rechargement, orientation de la vue, changement de préréglage.
_Éviter_ : inputs, entrées (réservé au décor)

**Robot** :
Un programme qui joue à la place du joueur en donnant des commandes.
_Éviter_ : bot, IA

**Circuit** :
Le parcours imposé au robot dans le stand de tir : murs, rampe, estrade, dalle, travées.

**Blocage** :
Un point du circuit que le robot n'atteint pas en 10 s.

**Mur traversé** :
Un pas où le corps du joueur recoupe un élément du décor ou sort de la salle.

**Mesure** :
Trente secondes avec 30 ennemis, en rendu 1920×1080, pendant lesquelles on compte les images en retard.
_Éviter_ : benchmark, test de performance

**Image en retard** :
Une image arrivée plus de 20 ms après la précédente.
_Éviter_ : frame drop, saccade, lag
