# La partie tourne à pas fixe, sans affichage, derrière une seule interface

Le cahier (§ 5) demande une logique qui tourne sans affichage, pour jouer 1 000 parties automatiques à E2, et un robot sur circuit dès E1. Toute la logique du jeu (déplacement, physique, arme, ennemis, navigation) vit donc dans une **partie** qui avance d'un **pas** d'un soixantième de seconde à partir de **commandes**, sans rien connaître de three.js ni du navigateur. Le rendu, le son, le clavier et la souris lisent l'état de la partie et lui donnent des commandes ; les robots font de même. Les tests passent tous par cette interface.

## Conséquences

- Le tir se calcule par un lancer de rayon de la physique (Rapier), pas par le `Raycaster` de three.js, qui lit la scène affichée.
- Les bibliothèques de physique et de navigation doivent se charger sous Node : `@dimforge/rapier3d-compat` et `recast-navigation`, qui embarquent leur WebAssembly (`docs/recherche/rapier.md`, `docs/recherche/navigation.md`).
- Aucun tirage par `Math.random` dans la partie : un générateur à graine, pour que deux parties aux mêmes commandes donnent le même résultat.
- Chaque bibliothèque n'est appelée que depuis un module de la partie (un pour la physique, un pour la navigation) : en changer ne touche qu'un fichier.
