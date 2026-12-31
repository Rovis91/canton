# Bibliothèques : les pièges que le code ne montre pas

Établi en lisant le code des paquets et par essais, entre le 2026-12-23 et le 2026-12-26 : `@dimforge/rapier3d-compat` 0.21.0, `recast-navigation` 0.44.0, `three` 0.188.0, Vite 8.4, TypeScript 7.1, Vitest 5.1, Blender 5.3.1. À relire quand une de ces versions monte. Un piège nouveau et durable s'ajoute ici ; une recherche ponctuelle reste en commentaire de l'issue (`WORKFLOW.md`, « Technologies à jour »). Les notes complètes d'origine : étiquette git `docs-avant-nettoyage`, `docs/recherche/`.

## Rapier

**Démarrage et mémoire.**

- `await init()` avant tout. Avant le premier `world.step()`, ni le contrôleur ni les rayons ne voient le décor ; après un déplacement, un rayon voit l'ancienne position jusqu'au pas suivant.
- `world.free()` à la fin de chaque partie : sans lui, 64 Mo de plus en 1 500 parties. `EventQueue.free()` aussi.
- Dans une fonction de rappel de Rapier, ne pas relire ni modifier le monde (« recursive use of an object ») : noter, puis agir après `step`. Dans le prédicat d'une requête (`filterPredicate`), ne lire que `c.handle`.
- **Une référence à un objet retiré casse tout le monde** : `translation()`, `isEnabled()`, `setEnabled()`, `setCollisionGroups()` sur un collider retiré lèvent « unreachable », puis plus rien ne marche, `free()` compris. Seuls `isValid()` et `handle` sont sûrs. `world.getCollider(ancienHandle)` rend plus tard un autre collider.
- Le rejeu à l'identique demande que les objets soient ajoutés et retirés dans le même ordre. Pour ce qui apparaît et disparaît à une place connue, `setEnabled` évite ce piège et le précédent.

**Groupes de collision.** 16 bits hauts : ce qu'est le volume ; 16 bits bas : ce qu'il accepte. Il faut l'accord dans les deux sens, requête comprise. Une requête sans `filterGroups` voit tout. Les constantes s'écrivent en hexadécimal.

**Contrôleur de personnage.**

- **Sols en dalles de 4 m, jamais un grand pavé d'un seul tenant** : la capsule s'enfonce de quelques centimètres au centre d'un grand pavé (rapier, issue 1066). Sans défaut dans nos essais : carrés jusqu'à 6 m, dalle de 4 × 8 m. Un mur d'un seul pavé de 100 m a le même défaut.
- `computedGrounded()` ne veut pas dire « posé » : il est vrai contre le flanc d'une rampe, en l'air. Ne pas s'en servir pour un saut (`physique.ts`, `porte`).
- `castShape` avec `targetDistance` égal à l'écart du contrôleur rend une normale fausse au centre d'une dalle ; avec 0, elle est juste.
- La marche automatique joue aussi en l'air : sauter contre un bloc fait monter plus haut que le saut. Elle franchit 0,36 m, pas 0,40 m.
- Demander un déplacement droit vers le bas fait perdre un pas sur soixante, et laisse parfois entrer dans un mur en biais : `physique.ts` contourne les deux. À revérifier à chaque version.
- Le déplacement rendu n'est pas la demande : sur une rampe, le cosinus au carré de la pente en montée, tout en descente ; sur le plat, jusqu'à 0,3 mm d'écart. Une règle ne compare jamais au micron près. Immobile sur une rampe, le joueur glisse de moins de 3 mm par seconde.
- Tête contre un plafond, la vitesse verticale n'est pas remise à zéro.
- Un ennemi en corps cinématique que le contrôleur voit colle, pousse et piège le joueur (issue 1072) : nos ennemis n'ont pas de collider pour lui.

**Escaliers et étages.** Une rampe sous des marches dessinées : de vraies marches font décoller le joueur qui descend au sprint. Pente de 26,6° (4 m sur 8 m) ; au-dessus de 30°, il glisse à l'arrêt ; au-dessus de 45°, il ne monte pas. Sur une rampe, les pieds se lisent 5 cm au-dessus du pavé : c'est le bas arrondi de la capsule. Un pavé ne se penche qu'autour d'un axe ; autour de x, un angle positif fait monter le nord (-z). Un tablier de pont laisse sauter dessous à partir de 3,30 m libres.

**Corps qui tombent.** Les butées ne sont offertes par les types que sur les articulations à un axe ; le moteur en a sur les sphériques, par un accès non documenté (`src/goules/monde.ts`, essai `outils/essais/butee-rapier.mjs`). À l'impact, les os s'écartent jusqu'à 12 cm avec 4 itérations du solveur. Le sommeil ne vient pas seul : figer un cadavre par un délai.

**Corps empilés** (mesuré sous Node le 31 décembre 2026). Un corps ne se touche pas lui-même, donc deux corps du même groupe de collision se traversent : 20 cm l'un dans l'autre, contre 2 cm au pire avec un groupe chacun. Il y a 16 groupes : 13 corps tombent à la fois. Figés (`Fixed`) dès qu'ils sont calmes, 60 corps coûtent 1,6 ms par pas, contre 11 ms sans figer. En figer un d'office pour faire de la place en laisse un sur quatre en l'air ; trop freinés, ils restent raides en travers du tas. `ColliderDesc.convexHull` ne rend pas null pour des points à plat : c'est `createCollider` qui jette.

**Obsolète** : `newDynamic()`, `newStatic()`… (`dynamic()`, `fixed()`), `hit.toi`, `world.updateSceneQueries()`, `setTranslation()` pour déplacer (c'est une téléportation), les imports profonds dans le paquet.

## recast-navigation

**Fermer un passage.** Le préréglage `generateSoloNavMesh` n'offre aucune zone : le projet a son propre générateur. Un polygone laissé au drapeau 0 est infranchissable pour tous. Les numéros de zone vont de 1 à 62 : 63 se fond dans le sol, 64 disparaît, 65 devient 1. Les drapeaux restent dans le maillage : les remettre à neuf au début de chaque partie, sinon la suivante diffère. Les obstacles temporaires (`TileCache`) marchent, mais ne donnent pas de chemin « à travers ».

**Chercher un chemin.**

- `computePath` rend « succès » avec un chemin tronqué quand la cible est injoignable. Pour le savoir : `findPath`, puis `statusDetail` avec `DT_PARTIAL_RESULT` et `DT_BUFFER_TOO_SMALL`.
- `findPath` et `findStraightPath` se libèrent à la main ; `new QueryFilter()` ne se libère pas : deux par carte, pas un par requête.
- `requestMoveTarget` cherche avec le filtre par défaut, pas celui de l'agent : lui donner un point déjà posé sur le maillage.
- Vers un autre niveau, la foule garde un trajet partiel : `navigation.ts` écrit `agent.raw.targetReplan`, un champ non documenté de Detour. À relire à chaque version.

**Groupe d'ennemis.**

- **Trente au plus** : au-delà, des agents se superposent, dès 35 quand le joueur est dans un coin. Le calcul, lui, suivrait.
- Passé `maxAgents`, `addAgent` rend un agent d'indice -1 sans erreur. Ajouté hors du maillage, il existe et ne bouge pas. À une hauteur entre deux étages, il s'accroche à celui du haut.
- Un agent ne revient pas seul vers un passage rouvert : redemander sa cible. Sans route, il va au point joignable le plus proche et y reste, sans erreur.
- Arrêté par `resetMoveTarget()`, il bouche une porte de 2 m ; arrêté sur sa propre position par `requestMoveTarget`, il cède le passage.
- Régler `agent.maxSpeed`, jamais `updateParameters` à chaque pas (mémoire perdue). `crowd.getFilter(i)` au-delà de 15 rend un filtre sans effet. Toujours un pas de temps fixe.
- Le rayon d'un agent ne sert qu'entre agents : contre les murs, c'est celui du maillage.

**« Joignable par deux chemins »** se vérifie en fermant chaque passage un par un, pas en cherchant un second chemin sans polygone commun : cette méthode répond faux dans une pièce vide.

## three

**Lumière.** Changer le nombre de lumières, en cacher une ou basculer son ombre recompile tous les matériaux : en garder un nombre fixe et jouer sur `intensity`. Chaque pixel parcourt toutes les lumières, `distance` n'épargne rien. Une lumière ponctuelle à ombre redessine la scène six fois. `LightProbe` n'éclaire plus depuis la 188.

**Couleurs et images.** Les couleurs de sommet sont lues en linéaire, sans conversion. Une image de lumière : `lightMap.channel = 1`, `colorSpace = SRGBColorSpace`. Une passe d'écran perd l'anticrénelage sauf cible à `samples: 4`, et coûte cher : l'étalonnage se fait dans chaque matériau. `DataArrayTexture` est au plus proche et sans mipmaps par défaut. Une image WebP ne dépasse pas 16 383 pixels de côté. Agrandir une case d'une planche par `drawImage` mélange le bord de la voisine : découper d'abord par `createImageBitmap`. `Image.decode()` traîne dans un onglet en arrière-plan ; `fetch` puis `createImageBitmap`, non.

**Modèles.** `GLTFLoader` supprime `[ ] . : /` des noms et remplace l'espace par `_` : nommer les os sans point ni espace. Copier un corps articulé par `SkeletonUtils.clone`, jamais `clone()` seul. Sa sphère de tri n'est calculée qu'une fois, dans la pose du moment : le corps disparaît au bord de l'écran si on ne la fixe pas assez large. `WebGLRenderer` ne sait pas instancier des corps articulés. Avec `matrixAutoUpdate = false`, lever `matrixWorldNeedsUpdate` à la main. `BatchedMesh` n'a pas d'attribut par exemplaire : le nôtre passe par une petite image de nombres.

**Mesurer.** `renderer.info` repart de zéro à chaque `render()` : `autoReset = false` dès qu'il y a plusieurs passes. Un écran à 50 Hz rend chaque image à 20 ms, pile le seuil : sous 55 Hz, la part d'images en retard n'est pas fiable. Le navigateur ne donne pas la fréquence de l'écran : l'estimer par la médiane des intervalles.

**Souris.** Le verrou se gère à la main, pas par `PointerLockControls`, qui laisse des erreurs non traitées et écrit dans la console. `unadjustedMovement` est refusé sur certaines machines : redemander un verrou simple. Juste après Échap, un nouveau verrou échoue même sur un clic. `requestPointerLock` peut rendre `undefined`.

**Obsolète** : `Clock` (`Timer`), `PCFSoftShadowMap` (`PCFShadowMap`), `RGBELoader` (`HDRLoader`), `Source` (`TextureSource`), `GammaCorrectionShader`, `SSAOPass`, `GTAOPass`, `SSRPass`, `ProgressiveLightMap` (retirés).

## Son du navigateur

- Le contexte audio ne démarre que sur un geste du joueur.
- La réponse d'un `ConvolverNode` doit avoir la fréquence du contexte, sinon exception. Il coûte cher : un par type d'acoustique, fabriqué au premier besoin. `PositionalAudio` de three prend par défaut le mode le plus cher (`HRTF`).
- `setTargetAtTime` pour tout réglage en cours de route : pas de claquement.
- L'Ogg Vorbis n'est complet dans Safari que depuis la 18.4 ; jamais essayé sur un vrai Safari.

## Vite, TypeScript, Vitest, Node

- `three`, Rapier et recast ne passent les types de TypeScript 7 qu'avec `skipLibCheck`, `module: esnext` et `moduleResolution: bundler`. Pas d'`enum` ni de propriété déclarée dans un constructeur (`erasableSyntaxOnly`).
- Vite ne vérifie pas les types : `npm run typecheck` à part. `build.rollupOptions` s'appelle `build.rolldownOptions`. En minifiant, Vite retire les commentaires de licence : d'où `build.license`, dans un fichier sans point initial, que GitHub Pages n'enverrait pas. Ce fichier ignore ce qui est compilé dans les `.wasm` : `public/licences-autres.txt` le complète à la main.
- Node lance le TypeScript du projet sans Vite : un `import` de `.json` y demande `with { type: 'json' }`, sinon la partie ne se charge pas dans la simulation.
- Vitest : `clearMocks` vrai par défaut ; une promesse non attendue fait échouer le test ; options en deuxième argument.
- L'adresse `blob:` d'un fichier exporté ne se libère qu'à l'export suivant : trop tôt, le téléchargement échoue.

## Blender 5.3, par script

- **Export glTF : `COLOR_0` sort blanc** avec le réglage par défaut. Un seul attribut de couleur par maillage, et `export_vertex_color='ACTIVE'` (qui prend l'attribut de rendu, pas l'actif). Valeurs en linéaire.
- La seconde coordonnée de **toutes** les couches d'UV est retournée (1 − v) : remettre à l'endroit celles qui portent des nombres.
- La cuisson par sommet ne voit que les sommets : découper les grandes faces. Une image de lumière en 8 bits sature vite : baisser les lampes, remonter par `lightMapIntensity`.
- Les opérateurs veulent le mode objet, l'objet sélectionné et actif ; certains, `temp_override`.
- `action.fcurves` n'existe plus : `bpy_extras.anim_utils.action_get_channelbag_for_slot`. Clés à partir de l'image 0 et `export_anim_slide_to_zero=True`, sinon chaque mouvement commence en retard. Quatre os par sommet au plus.
- `outils/blender/style/glb.py` écrit les modèles du décor en nombres courts (`KHR_mesh_quantization`, lu sans réglage) : au millimètre, et 32 m au plus par modèle.
- Mêmes valeurs, mêmes fichiers à l'octet près : une différence dans git est une vraie différence.
