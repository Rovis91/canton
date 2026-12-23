# Canton — cahier des charges (v0.3, feuille de route revue par un panel)

FPS de survie par vagues, sur navigateur, solo, gratuit. Univers, lieux, créatures et visuels originaux.
**Ce document fait foi pour le quoi** : périmètre, critères, feuille de route. `WORKFLOW.md` fait foi pour le comment. `GUIDE_NIVEAUX.md` est une annexe pour la carte et le style.

## 1. Vision

Plusieurs décennies après la guerre nucléaire, dans le quartier de Xiguan du vieux Canton, l'eau contaminée décide des trajets. Tu défends seul le quartier contre des vagues de plus en plus dures. Entre deux vagues, un court répit pour rejoindre un point d'achat avec un argent qui ne suffit jamais à tout prendre. La partie se termine à ta mort ; le score est la vague atteinte.

**Style visé : réalisme rétro** (guide, § 2). Vert jade désaturé, gris béton, noir charbon, lumière ivoire, orange réservé aux interactions et aux dangers. Brume verte, chaleur humide. Pas de contours ni de tramage.

**Style atteignable** (avis du panel) : les images de concept sont des peintures ; le jeu en aura 10 à 20 % de la densité. Modules low-poly sur grille, textures répétées, brume épaisse qui masque le lointain, trois banians au plus. Le rendu réel se choisit sur captures à l'étape E3, pas sur les concepts.

## 2. Piliers

1. **Le tir est satisfaisant** dès la première balle, son compris.
2. **Chaque intermède est un dilemme** : quoi acheter, et par quel chemin.
3. **La pression monte sans tricher** : aucun dégât sans signal.
4. **La carte se lit sans mini-carte.**
5. **On rejoue** en un clic.

## 3. Boucle de jeu

`Vague → prime → intermède (trajet + achats, passable) → vague suivante → … → mort → score → rejouer`

## 4. Périmètre v1

On construit d'abord un **noyau**. L'**extension** n'entre que si le noyau amuse (étape E5).

| | Noyau (E1–E4) | Extension (E5) |
|---|---|---|
| Joueur | marche, sprint, saut, viser, recharger, 2 armes, vie + armure | — |
| Armes | pistolet, fusil à pompe, fusil d'assaut | PM, fusil de précision, arme lourde |
| Ennemis | rapide au corps à corps, blindé lent | explosif ; cracheur à projectile lent et visible ; élite = blindé agrandi |
| Points d'achat | armurerie ; infirmerie (soins, armure, 3 atouts) | atelier (3 atouts de plus) ; poste radio (tourelle) |
| Carte | Xiguan : arcades, marché noyé, balcons, station de pompage, tour | vanne qui vide la halle |
| Divers | munitions de base lâchées par les ennemis ; intermède de 45 s, écourtable | — |

**Retiré de la v1** (proposition issue du panel) : accroupi, musique, tireur à tir instantané (source de morts injustes), mains visibles et rechargements animés (l'arme sort du cadre), mines et frappe d'artillerie.

**Hors périmètre** : multijoueur, classement en ligne, mobile, comptes, autres cartes, missions, progression entre parties, manette.

## 5. Technique

- **Moteur** : Three.js + TypeScript + Vite. Site statique. Git dès le premier jour, une étiquette par étape validée.
- **Collisions et personnage** : bibliothèque de physique Rapier, pas de collisions maison. **Navigation des ennemis** : `recast-navigation` ; l'eau est une zone à coût. Versions à confirmer en début d'E1.
- **Simulation déterministe** : la logique tourne sans affichage, ce qui permet de jouer 1 000 parties automatiques avec des robots (campeur, coureur, économe).
- **Trois préréglages A/B/C** par sujet (déplacement, tir, difficulté), à comparer en jeu. Pas de panneau de curseurs.
- **Journal de partie** exportable en un clic : vague de mort, durée, achats, images par seconde.
- **Bouton de mesure** des images par seconde : le chiffre qui compte est celui de ta machine.
- **Assets** : Blender par scripts pour les modules de décor ; bibliothèques libres (CC0) pour matières, sons, bases d'armes et de créatures. Licences à relire avant toute intégration.
- **Lumière** : ambiance + brume + ombres rondes sous les personnages. Cuisson dans les couleurs de sommets évaluée à E3.
- **Sons** : fichiers de bibliothèques libres dès E1, pas de synthèse.

## 6. Critères de succès

### Bon jeu

| Critère | Seuil | Mesuré par | Étape |
|---|---|---|---|
| Tu relances une partie sans y être invité | oui | toi | E1, E2 |
| Aucun dégât reçu sans signal visuel ou sonore | 0 | journal | E2 |
| Vague de mort d'un nouveau joueur | entre 4 et 8 | journal de joueurs extérieurs | E5, E7 |
| Partie médiane | 10 à 20 min | journal | E5 |
| Jamais de quoi tout acheter avant la vague 10 | vrai | simulation | E2, E5 |
| Aucune arme choisie dans plus de 70 % des parties | vrai | simulation + journaux | E5 |
| Aucun robot campeur ni coureur ne survit indéfiniment | 0 | simulation | E2, E4 |
| Durée du dernier ennemi d'une vague | < 10 s | journal | E2 |
| Aucun ennemi replacé pour blocage | 0 par partie | simulation | E2, E4 |
| Images par seconde sur ta machine, 30 ennemis | ≥ 60 | bouton de mesure | chaque étape |
| Poids total | < 15 Mo | construction | E6 |
| Premier achat compris seul ; relance spontanée | 4 sur 5 ; 3 sur 5 | joueurs extérieurs | E7 |

### Bonne carte (testée en combat, sans mini-carte)

| Critère | Seuil | Mesuré par |
|---|---|---|
| Tour visible depuis chaque carrefour | 100 % | lancer de rayons |
| Trajet entre deux points d'achat voisins | ≤ 12 s | robot |
| Chaque point d'achat joignable par deux chemins | tous | graphe de navigation |
| Aucun point d'achat ne concentre plus de 70 % des achats | vrai | journaux |
| Tu retrouves chaque point d'achat sans aide | oui | toi |

### Signaux d'arrêt

Ennemis « sacs à points de vie » ; morts injustes ; économie cassée ; armes interchangeables ; recoin imprenable ; promenade infinie devant les ennemis ; assets dont on devine la provenance ; chutes d'images sous pression.

## 7. Feuille de route

Principe : prouver d'abord ce qui peut tuer le projet — le plaisir du tir, puis la boucle, puis la capacité à produire le style. La carte complète et le contenu viennent après.

| Étape | Livrable | Ce que tu valides | Ce que je vérifie seul avant | Retours |
|---|---|---|---|---|
| **E1 — Stand de tir** | Salle en blocs, déplacement, 1 arme avec son réel, 1 ennemi rapide en continu, préréglages, mesure. Un module d'arcade passé par Blender | Ton préréglage ; tu rejoues 10 min sans y être obligé ; chiffre de ta machine | Robot sur circuit : ni blocage ni mur traversé ; 0 erreur | courts |
| **E2 — Boucle en arène** | Arcades + marché en blocs : 10 vagues, argent, 2 points d'achat, 3 armes, 2 ennemis, mort, relance | 5 parties, journal exporté ; tu relances seul ; 1 joueur extérieur | 1 000 parties × 3 robots : économie, vagues jamais bloquées | courts |
| **E3 — Échantillon de style** | Un coin de rue en 3 traitements ; un ennemi final × 30 ; sons définitifs de 2 armes | Tu choisis un traitement et acceptes par écrit que le jeu fini ressemblera à ça | Poids, nombre de triangles | courts |
| **E4 — Xiguan en blocs, jeu dedans** | Le quartier entier sur la grille des modules, boucle incluse | Critères « bonne carte » | Trajets, visibilité de la tour, robot campeur partout | groupés |
| **E5 — Extension et équilibrage** | Ce que tu retiens de la colonne Extension | Journaux de 3 joueurs extérieurs face aux seuils | Simulation des stratégies d'achat | groupés |
| **E6 — Habillage et ambiance sonore** | Un lieu à la fois, cinq livraisons | Capture à côté de E3 : « même jeu ? » | Poids et images par seconde | groupés |
| **E7 — Publication** | 5 joueurs extérieurs, corrections, mise en ligne | Critères de rejouabilité | — | groupés |

### Règles de travail

1. **Deux régimes de retours.** *Courts* (E1 à E3, tout ce qui est sensation ou goût) : 20 minutes de jeu, plusieurs tours dans la journée. *Groupés* (E4 à E7) : une séance, tous les retours en une fois, un tour de corrections, puis seulement les bloquants.
2. **Tu choisis, tu ne règles pas.** Trois préréglages à comparer, jamais de curseurs.
3. **Des mesures plutôt que des avis.** Le journal de partie tranche chaque fois qu'un seuil existe.
4. **Chaque remarque est étiquetée** Bloquant, Gênant ou Idée. Seul le Bloquant est traité dans l'étape en cours ; le reste va dans `IDEES.md`.
5. **Changer d'avis a un prix affiché.** Je chiffre ce qui est jeté et quelles étapes rouvrent ; une chose entre, une chose sort. Univers et style restent libres jusqu'à E3 ; après, un changement refait E3 et E6.
6. **Décisions écrites** dans `DECISIONS.md` : date, décision, raison.
7. **Je vérifie avant toi**, par simulation, mesures et relecture d'un agent sceptique (`WORKFLOW.md`). Ce que je ne peux pas juger : la sensation et la beauté. C'est ton rôle et celui des joueurs extérieurs.

## 8. Points ouverts

- **Nature des ennemis** : machines rigides animées par code (le plus sûr sans animateur) ou créatures issues de bibliothèques libres. Décision à E3.
- **Vanne** : le panel est partagé ; décision à E5.
- **Hébergement** : avant E7.
