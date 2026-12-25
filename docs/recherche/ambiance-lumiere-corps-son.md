# Ambiance : lumière dynamique, corps qui tombent, son par lieu

- **Date** : 2026-12-25
- **Question** : le porteur met l'ambiance en premier (lumière et obscurité, corps qui tombent, son qui change selon le lieu). Qu'est-ce qui tient dans un navigateur, sur la machine du projet (Intel Arc 140T, 1920 × 1080, écran 120 Hz), avec trente ennemis à squelette et 15 Mo ?
- **Versions vérifiées** : `three` 0.188.0 (dernière publiée, modifiée le 2026-12-21) ; `@dimforge/rapier3d-compat` 0.21.0 (dernière publiée, étiquette `latest`, modifiée le 2026-09-25). Les deux par `npm view … version time.modified` ce jour ; ce sont les versions installées.
- **Méthode** : lecture du code des deux paquets installés ; documentation officielle lue ce jour ; deux essais lancés sous Node 24 sur la machine du projet (physique des corps, cuisson d'une pose). **Rien n'a tourné dans un navigateur** : aucun coût d'affichage n'est mesuré ici, aucun rendu n'a été vu, aucun son n'a été écouté. Les seuls chiffres d'affichage mesurés sont ceux de `mesures-e3.md`.
- **Essais** (scripts) : `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\recherche-ambiance\` (`corps.mjs`, `corps2.mjs`, `pose.mjs`). Dossier temporaire : à recopier si on veut les garder.

Abréviations des sources (toutes lues le 2026-12-25) :

- **[P]** fichier de `node_modules/three` 0.188.0 (chemin donné). **[R]** fichier de `node_modules/@dimforge/rapier3d-compat/dist` 0.21.0.
- **[Manuel]** manuel de three à l'étiquette r188 : `https://raw.githubusercontent.com/mrdoob/three.js/r188/manual/pages/shadows.html` et `…/webgpurenderer.html`. **[Migration]** <https://github.com/mrdoob/three.js/wiki/Migration-Guide>. **[Doc]** `https://threejs.org/docs/pages/<Classe>.html`. **[Ex]** exemples officiels à l'étiquette r188 : `https://raw.githubusercontent.com/mrdoob/three.js/r188/examples/files.json`, `…/webgl_lightprobes_sponza.html`, `…/physics_rapier_joints.html`.
- **[R-guide]** <https://rapier.rs/docs/user_guides/javascript/joints> et `…/joint_constraints`, pages étiquetées « JavaScript 0.21 ». **[R-CL]** <https://raw.githubusercontent.com/dimforge/rapier/master/bindings/typescript/CHANGELOG.md>. **[R-1087]** <https://github.com/dimforge/rapier/issues/1087>.
- **[E-corps]**, **[E-pose]** : mes deux essais Node.
- **[MDN]** `https://developer.mozilla.org/en-US/docs/Web/API/<page>` (date de modification donnée à chaque citation). **[Spec]** Web Audio API 1.1, brouillon de travail du W3C du 22 septembre 2026, <https://www.w3.org/TR/webaudio-1.1/>. **[Perf]** « Web Audio API performance and debugging notes », Paul Adenot (Mozilla), <https://padenot.github.io/web-audio-perf/>, page sans date.
- **[FS]** pages publiques de freesound.org. **[Vox]** <https://www.voxengo.com/impulses/>. **[Echo]** <http://www.echothief.com/downloads/>. **[RG]** <https://github.com/adelespinasse/reverbGen>. **[Deadline]** <https://recoil-group.github.io/deadline-modding/making-mods/mapping/reverb_zones> (documentation de création de cartes d'un jeu de tir).
- **[mesures]**, **[rendu]**, **[three.md]**, **[rapier.md]**, **[sons]**, **[anim]** : notes du dépôt (`mesures-e3.md`, `rendu-echantillon.md`, `three.md`, `rapier.md`, `sons-v1.md`, `animation-creature.md`), non revérifiées ici.

> **Depuis le 2026-12-25 (réponses du porteur à la page de direction)** : la lumière est précalculée, sauf l'éclair des tirs ; pas de lampe torche ; pas de brume générale (la brume plus claire que les ombres ne peut donc plus détacher les silhouettes) ; la pénombre cache des goules, que le son doit annoncer. Les cadavres et les débris ont un volume, et des cadavres peuvent arrêter balles et goules : la partie B (« un cadavre n'arrête rien », second monde purement visuel) est à reprendre face aux trajets et à la simulation déterministe. Le son gagne les pas selon le sol et les bruits rares. Ce qui tient : le décor éclairé par une image de lumière, les goules éclairées par la lumière cuite du lieu, les mesures Rapier, la réverbération par lieu.

## En bref

| | Atteignable (chiffres prudents) | Voie principale | Repli |
|---|---|---|---|
| **A. Lumière** | 4 lumières dynamiques sans ombre, en nombre fixe (lampe torche, éclair de bouche, deux lampes qui clignotent) : **estimation à mesurer**. 0 projecteur à ombre probablement, 1 si un maillage allégé sert aux ombres, les ennemis seuls projetant l'ombre : **estimation**. Aucune ombre de lumière ponctuelle. | Décor passé en matériau éclairé sous son image de lumière cuite ; ennemis éclairés par une grille de sondes cuite au chargement | Décor laissé tel qu'à E3 ; torche et éclair calculés dans les matériaux ; vraies lumières sur les seuls ennemis |
| **B. Corps** | 30 corps articulés actifs coûtent 0,6 ms de calcul par pas (**mesuré**, Node). Choix prudent : 8 actifs à la fois, une vingtaine de cadavres figés au moins, 40 si la mesure le permet, en maillage allégé (**estimation**, refaite pour des humains) | Chute courte animée, puis corps articulé simplifié à 6 corps dans un monde physique à part, figé au bout de 3 s et cuit en maillage fixe | Deux ou trois chutes animées selon la direction du tir, sans articulation |
| **C. Son** | 3 ou 4 types de lieu, 1 réverbération active (2 pendant un passage de porte), 8 à 12 sons placés à la fois : **estimations** ; moins de 0,1 Mo de fichiers en plus des ambiances | Réverbération du lieu où se trouve le joueur, réponses fabriquées par code, fondu d'une demi-seconde ; passe-bas pour ce qui est derrière un mur | Une seule réverbération légère partout, plus un écho de rue par ligne à retard |

Le point dur n'est dans aucun des trois cas la puissance de calcul de la physique ou du son. C'est, pour A, le nombre d'ombres en temps réel et toute passe d'écran ; pour B, l'aspect des articulations (les butées des articulations sphériques ne s'atteignent que par un accès non documenté, § B.2) ; pour C, le temps de réglage à l'oreille.

---

## A. Lumière dynamique et obscurité

### A.1 Ce que le dépôt sait déjà

- Le décor de l'échantillon est non éclairé : `MeshBasicMaterial({ map, lightMap })`. **Aucune lumière de la scène ne l'atteint**, ni lampe torche ni éclair. [rendu § 2], `src/echantillon/affichage.ts`
- Mesuré à E3, 1920 × 1080, trente goules : décor non éclairé (A) 1,4 % d'images en retard ; **décor en `MeshLambertMaterial` sous deux lumières (B) 1,5 %** ; une passe d'écran en plus : 67,7 %, 38 images par seconde. [mesures § 3]
- À 120 Hz, une image arrive à 8,3, 16,7 ou 25 ms. « En retard » (plus de 20 ms) veut donc dire « a manqué deux rafraîchissements ». Aujourd'hui environ une image sur dix en manque un. [mesures § 3] **Calcul de l'auteur** : le budget réel est 16,7 ms par image, dont un peu moins de 8,3 sont pris ; il reste environ 8 ms, à condition d'accepter 60 images par seconde au lieu de 120, et cette marge est partagée avec `humains-animes.md` (trente humains de 35 os et 5 000 triangles au lieu de trente créatures de 15 os et 644 triangles).

### A.2 Faits établis (lus dans three 0.188)

**Les chiffres d'appels et de triangles de cette partie sont ceux des créatures du premier échantillon (644 à 836 triangles).** Pour les trois goules humaines de `humains-animes.md` (4 000 à 6 000 triangles), multiplier les triangles par six à neuf : une carte d'ombre de projecteur redessinerait 120 000 à 180 000 triangles déformés, autant que tous les vivants une seconde fois. Le « 0 ou 1 projecteur à ombre » de la conclusion devient donc « probablement 0 » tant qu'un maillage allégé ne sert pas aux ombres.

**Lumières sans ombre**

- Le nombre de lumières est écrit dans chaque programme (`NUM_POINT_LIGHTS`, `NUM_SPOT_LIGHTS`…) et **chaque pixel de chaque matériau éclairé les parcourt toutes**, même celles qui sont trop loin. [P `src/renderers/webgl/WebGLProgram.js` l. 214-232, `ShaderChunk/lights_fragment_begin.glsl.js`] `WebGLRenderer` n'a aucun tri des lumières par objet ou par zone d'écran ; les exemples d'éclairage « en grappes » n'existent que pour `WebGPURenderer` (`webgpu_lights_clustered`). [Ex]
- `light.distance` coupe la portée mais n'épargne aucun calcul. [P `src/lights/PointLight.js`, même boucle]
- **Changer le nombre de lumières change de programme.** L'empreinte de l'état des lumières compte les lumières par type, celles qui ont une ombre et les projecteurs à image. [P `src/renderers/webgl/WebGLLights.js` l. 169-183, 471-520] Une lumière rendue invisible n'est plus comptée (`projectObject` s'arrête sur `visible === false`) [P `src/renderers/WebGLRenderer.js` l. 1886] : la cacher ou l'ajouter fait compiler de nouveaux programmes pour tous les matériaux éclairés, au premier passage. Basculer `castShadow` aussi.
- **Parade** : garder un nombre fixe de lumières toujours présentes et visibles, et jouer sur `intensity` (0 = éteinte). Une lumière à 0 coûte autant qu'allumée. `renderer.compileAsync(scene, camera)` existe pour compiler d'avance. [P `WebGLRenderer.js` l. 1530]
- `SpotLight` : `angle`, `penumbra`, `decay`, `distance`, `target` (un `Object3D` à ajouter à la scène ou à la caméra), `map` (image projetée, comptée dans l'empreinte). [P `src/lights/SpotLight.js`]

**Ombres portées**

- « for every light that casts shadows all objects marked to cast shadows are rendered from the point of view of the light » ; une lumière ponctuelle : « the scene has to be drawn 6 times just for that light ». Le manuel conseille : une seule lumière à ombre, des ombres cuites, ou de fausses ombres. [Manuel `shadows`]
- En 0.188 : carte de 512 × 512 par défaut (`shadow.mapSize`) ; `PCFShadowMap` par défaut, cinq lectures filtrées par pixel éclairé et par lumière à ombre ; `PCFSoftShadowMap` retiré (remplacé d'office, avec avertissement) ; pas de VSM pour une lumière ponctuelle. [P `src/lights/LightShadow.js` l. 126, `src/renderers/webgl/WebGLShadowMap.js` l. 89-103, 222, `ShaderChunk/shadowmap_pars_fragment.glsl.js` l. 171-184]
- Lumière ponctuelle : cible en cube, **six rendus**. [P `WebGLShadowMap.js` l. 289]
- Ce qui limite le coût, tout lu dans le code :
  - `renderer.shadowMap.autoUpdate = false` puis `needsUpdate = true` quand il faut : toutes les cartes d'un coup [P `WebGLShadowMap.js` l. 86-95] ;
  - **par lumière** : `light.shadow.autoUpdate = false` et `light.shadow.needsUpdate = true` [P `LightShadow.js` l. 171-181, `WebGLShadowMap.js` l. 170, 372] ;
  - **par objet** : seul ce qui a `castShadow = true` est dessiné dans la carte [P `WebGLShadowMap.js` l. 528] : décor à `false`, ennemis à `true` ;
  - par couches : si la caméra d'ombre a une couche autre que 0, c'est elle qui choisit les objets dessinés (`shadow.camera.layers`) [P `WebGLShadowMap.js` l. 293] ; lu dans le code, non trouvé dans la documentation ;
  - `shadow.mapSize`, et pour un projecteur `light.distance` qui borne la profondeur de la carte. [P `src/lights/SpotLightShadow.js` l. 51-59]
- Une carte figée (`autoUpdate = false`) ne peut pas contenir à la fois le décor (fixe) et les ennemis (mobiles) : three n'a qu'une carte par lumière. Déduction de la lecture du code.
- **Trente maillages à squelette dans une carte d'ombre** : les matrices d'os sont calculées une fois par image [P `src/renderers/webgl/WebGLObjects.js` l. 52] ; chaque vue d'ombre redessine les maillages avec leur déformation. Les goules font aujourd'hui 36 appels de dessin et 20 472 triangles [mesures § 2] et ne sont jamais écartées du champ (`frustumCulled = false`, `affichage.ts`). Donc : **+36 appels et +20 000 triangles déformés par projecteur à ombre, +216 appels et +123 000 triangles par lumière ponctuelle à ombre**, pour une image qui en compte aujourd'hui 86 à 98 et 34 000. Calcul de l'auteur ; durée en millisecondes non mesurée.

**Sondes de lumière**

- `LightProbe` est obsolète depuis r188 et **n'éclaire plus** ; `LightProbeGenerator` et `LightProbeHelper` aussi. Remplaçant : « Use `Scene.environment`, or a `LightProbeGrid` ». [Migration, 187 → 188], [P `src/lights/LightProbe.js` l. 15-31]
- **`LightProbeGridWebGL`** (addon, `three/addons/lighting/LightProbeGridWebGL.js`) : grille 3D de sondes qui donne aux matériaux éclairés une lumière diffuse **selon la position**. `new LightProbeGridWebGL(largeur, hauteur, profondeur, nx, ny, nz)`, par défaut une sonde par mètre ; `grid.bake(renderer, scene, { cubemapSize = 8, near, far, bounces, start, count, pass })` rend la scène en cube à chaque sonde, sur la carte graphique ; `scene.add(grid)` ; `intensity` héritée de `Light` ; `priority` quand deux grilles se recouvrent. Réservée à `WebGLRenderer`. [Doc `LightProbeGridWebGL`], [P le fichier]
- Trois exemples officiels WebGL : `webgl_lightprobes`, `webgl_lightprobes_complex`, `webgl_lightprobes_sponza`. Ce dernier cuit **quatre sondes par image**, cubes de 32 pixels, sans bloquer le chargement. [Ex]
- Coût à l'affichage : sept lectures d'une texture 3D par pixel éclairé situé dans la grille. [P `ShaderChunk/lightprobes_pars_fragment.glsl.js`]
- La grille s'applique à **tous** les matériaux éclairés situés dans son volume ; rien ne permet d'en exclure un objet. [P `ShaderChunk/lights_fragment_begin.glsl.js` l. 238-262, `WebGLRenderer.js` l. 2801-2826]
- Les inclusions de morceaux de shader sont résolues après `onBeforeCompile` [P `WebGLProgram.js` l. 747-752, `WebGLRenderer.js` l. 2283] : un matériau peut donc remplacer `#include <lights_fragment_begin>` par sa propre copie. La clé de cache d'un programme inclut le texte de `onBeforeCompile` (`customProgramCacheKey`). [P `src/materials/Material.js` l. 552]

**`WebGPURenderer`**

- « still in an experimental state », et l'on peut y trouver « missing features or a better performance with WebGLRenderer ». `ShaderMaterial`, `onBeforeCompile` et `EffectComposer` n'y existent pas. `WebGLRenderer` reste « the recommended choice for pure WebGL 2 applications », sans grosse nouveauté prévue. [Manuel `webgpurenderer`]

### A.3 Ce que ces faits entraînent (raisonnement de l'auteur)

- **Pour qu'une torche ou un éclair éclaire un mur, le décor doit passer en matériau éclairé.** `MeshLambertMaterial({ map, lightMap })` donne en principe le même rendu cuit que le `MeshBasicMaterial` actuel (même formule, [rendu § 2]), **à condition de retirer de la scène la `HemisphereLight` et la `DirectionalLight`**, déjà contenues dans l'image de lumière. Coût attendu : celui du traitement B, mesuré à 1,5 %.
- Les goules perdent alors leur ciel et leur soleil. La grille de sondes les remplace, et fait mieux : cuite au chargement à partir du décor affiché, elle **assombrit une goule qui entre dans l'ombre**. Mais elle éclairerait aussi le décor une seconde fois. Parade à essayer : le matériau du décor retire le bloc des sondes de sa copie de `lights_fragment_begin`. Non testé.
- **Une lampe attachée à l'œil n'a presque pas d'ombre visible** : l'ombre d'un objet éclairé depuis l'œil tombe derrière lui. L'ombre de la torche ne se verrait que par le petit décalage entre la main et l'œil. La torche sans ombre est donc presque juste, et c'est l'ombre la plus chère (elle bouge à chaque image, tout le décor visible devrait être redessiné).
- Sans ombre, une lumière traverse les murs : une lampe placée dans une pièce éclaire le sol de la pièce voisine. À contenir par la portée (`distance`), par des projecteurs orientés, et par l'emplacement des lampes.
- Les ombres qui font l'ambiance sont celles des lampes fixes derrière les ennemis (l'ombre d'une goule qui s'allonge sur le sol). C'est le seul cas où une ombre en temps réel se justifie : **un projecteur, ennemis seuls à `castShadow`**, les ombres du décor restant cuites.

### A.4 Comparaison

| Moyen | Ce qu'on voit | Coût | État |
|---|---|---|---|
| Lampes fixes cuites dans l'image de lumière | lumière et ombres fixes du décor | nul à l'affichage | fait à E3 |
| Clignotement par `lightMapIntensity` d'une zone | toute la zone pulse ensemble | nul | proposition |
| Lumière ponctuelle ou projecteur sans ombre | éclaire décor et ennemis, traverse les murs | une lumière de plus dans la boucle de chaque pixel éclairé | à mesurer : 0, 2, 4, 8 |
| Lampe torche (projecteur sur la caméra) sans ombre | cône qui suit le regard | idem | à mesurer |
| Lampe torche avec ombre | fines ombres décalées | +1 rendu du décor visible et des ennemis par image | déconseillé |
| Éclair de bouche (lumière ponctuelle 40 à 60 ms) | murs et ennemis proches flashent | une lumière de plus, toujours présente | à mesurer ; une seule image à 120 Hz dure 8 ms et ne se verrait pas |
| Projecteur fixe à ombre, ennemis seuls | ombres des goules sur le sol | +36 appels, +20 000 triangles (créatures ; 120 000 à 180 000 pour des humains), 5 lectures par pixel | à mesurer |
| Lumière ponctuelle à ombre | ombres dans toutes les directions | ×6 | exclu |
| Grille de sondes | ennemis sombres dans l'ombre, clairs sous une lampe | cuisson au chargement, 7 lectures par pixel d'ennemi | à mesurer |
| Ombres rondes sous les ennemis | ancrage au sol | 30 appels, déjà là | fait à E3 |
| Passe d'écran (halo, occlusion, reflets, rayons de lumière) | — | 38 images par seconde mesurées pour une seule passe | exclu |

### A.5 Obscurité lisible

Tous ces moyens sont des propositions non essayées ; leur coût est négligeable par construction.

- **Brume plus claire que les ombres.** La brume s'ajoute après la lumière [rendu § 3] : un ennemi dans le noir se détache en silhouette sombre sur une brume un peu plus claire. C'est le moyen le moins cher et il existe déjà (`FogExp2`) ; il suffit que la teinte de brume reste au-dessus du noir des zones sombres.
- **Liseré.** Quelques lignes dans le shader des goules (le dépôt modifie déjà tous les shaders par `onBeforeCompile`) : une teinte ajoutée là où la surface fuit le regard. `vViewPosition` et la normale sont disponibles dans le shader Lambert. [P `ShaderLib/meshlambert.glsl.js`]
- **Yeux.** Deux points clairs non éclairés par goule ; les soixante dans un seul objet `Points` (un appel de dessin). Pas de halo par passe d'écran.
- **Plancher de lumière** : l'intensité de la grille de sondes, ou une émission faible, pour qu'aucun ennemi ne soit jamais tout à fait noir.

### A.6 Conclusion A

**1. Atteignable**

| | Chiffre | Nature |
|---|---|---|
| Décor éclairé sous deux lumières, 30 goules, 1080p | 1,5 % d'images en retard | **établi** [mesures] |
| Lumières dynamiques sans ombre, en nombre fixe | **4** (torche, éclair, deux lampes vivantes) | estimation à mesurer ; 8 à essayer |
| Projecteur à ombre | **0 probablement, 1 si un maillage allégé sert aux ombres**, carte de 1024, ennemis seuls | estimation à mesurer |
| Lumière ponctuelle à ombre | **0** | établi pour le nombre de rendus (6), estimation pour le verdict |
| Ennemis qui s'assombrissent dans l'ombre | oui, par grille de sondes | fonction établie ; coût et temps de cuisson à mesurer |
| Poids | 0 octet | établi : tout est du code |

**2. Pas atteignable, dit franchement**

- Des ombres en temps réel pour chaque lampe, ou une ombre de torche sur tout le décor.
- Des dizaines de lumières : ce moteur fait payer chaque lumière à chaque pixel.
- Tout effet d'écran : halo des lampes, rayons de lumière dans la brume, occlusion, reflets du décor. Une seule passe a fait tomber l'échantillon à 38 images par seconde.
- Une lumière qui s'arrête aux murs sans ombre. Elle fuit ; on le cache par le placement.
- Un éclairage indirect qui change en cours de partie (une cloison cassée ne laisse pas entrer la lumière cuite).

**3. Recommandation**

- **Voie principale, « décor éclairé »** : décor en `MeshLambertMaterial({ map, lightMap })` sans les sondes ; plus de lumière globale dans la scène ; quatre lumières toujours présentes, éteintes par `intensity = 0` ; torche sans ombre ; ennemis, barricades et arme éclairés par une `LightProbeGridWebGL` cuite au chargement ; brume claire, liseré et yeux pour la lisibilité ; aucune ombre en temps réel au départ, puis un seul projecteur à ombre si la mesure le permet.
- **Repli, « tout cuit »** : le décor reste comme à E3. La torche et l'éclair deviennent un calcul ajouté à chaque matériau, comme l'étalonnage de E3 (même mécanisme, coût mesuré nul) : un cône autour du centre de l'écran, affaibli par la distance (`gl_FragCoord`, `vFogDepth`). Les vraies lumières n'éclairent que les ennemis, donc ne coûtent que sur leurs pixels. Limites : la torche ignore l'orientation des murs, et une lampe qui clignote ne clignote pas sur le décor (sauf pulsation de zone). Non testé.
- **`WebGPURenderer` : un risque, pas une option aujourd'hui.** Il apporterait l'éclairage en grappes, mais le manuel le dit expérimental et l'échantillon repose sur `onBeforeCompile`, qu'il n'a pas. À rejouer seulement si la voie principale échoue à la mesure.

**4. Essais courts avant de fabriquer** (dans l'échantillon, bouton de mesure de 30 s, 1920 × 1080, trente goules)

1. **Décor éclairé** : passer C en Lambert sous image de lumière, sans ciel ni soleil. On vérifie : même image qu'avant (capture comparée), et images en retard.
2. **Nombre de lumières** : 0, 2, 4, 8 lumières ponctuelles fixes. On mesure : images en retard pour chaque cas. C'est l'essai qui fixe le chiffre.
3. **Torche** : projecteur sur la caméra, sans ombre, puis avec (carte 1024, ennemis seuls, puis décor compris). On mesure : images en retard ; on regarde : les fuites à travers les murs.
4. **Éclair** : lumière à 0, montée à chaque tir. On vérifie : `renderer.info.programs.length` ne bouge pas, et la plus longue image pendant une rafale.
5. **Sondes** : grille sur le coin de rue (par exemple une sonde tous les 2 m, deux étages). On mesure : durée de la cuisson, images en retard ; on vérifie : une goule s'assombrit sous la galerie, et le décor n'est pas éclairé deux fois.
6. **Lisibilité** : captures d'une goule dans la zone la plus sombre, avec et sans liseré, yeux, brume claire. C'est le porteur qui juge.

---

## B. Corps qui tombent

### B.1 Ce que le dépôt sait déjà

**Les chiffres de cadavres de cette partie sont calculés sur les créatures du premier échantillon.** Avec des humains de 4 000 à 6 000 triangles, quarante cadavres cuits feraient 160 000 à 240 000 triangles, plus que tous les vivants : le nombre de cadavres est à refaire, sur un maillage allégé (1 500 à 2 000 triangles, que `humains-animes.md` n'envisage pour le lointain que si la mesure le demande, et que les cadavres rendent nécessaire : vingt cadavres = 30 000 à 40 000 triangles, quarante = 60 000 à 80 000), et un `BatchedMesh` n'ayant qu'un matériau, trois goules à trois images demandent trois lots ou une image commune. Les essais B-1 et B-2 se font avec un maillage humain de 5 000 triangles, pas avec la créature ; l'essai B-3 avec le maillage allégé.

- La goule a 15 os (lu dans `goule.glb`), 644 triangles (836 pour la blindée), cinq mouvements dont `mort` (0,8 s), fabriqués par script Blender. [anim], `src/echantillon/goule.ts` Le corps disparaît aujourd'hui après un temps de repos.
- La logique tourne sans affichage, à pas fixe ; le monde Rapier du jeu doit rester rejouable à l'identique (`world.takeSnapshot()`). [rapier.md § 2]
- Animer trente squelettes de 12 os (le GLB d'essai de `animation-creature.md`) coûte 0,2 ms de calcul par image (Node). [anim § 3]

### B.2 Faits établis sur Rapier 0.21.0

- Articulations : `JointData.fixed`, `spherical`, `revolute`, `prismatic`, `generic(ancre1, ancre2, axe, masque)`, `rope`, `spring` ; `world.createImpulseJoint(données, corps1, corps2, réveil)` ou `world.createMultibodyJoint(…)` ; `joint.setContactsEnabled(false)` coupe les contacts entre les deux corps reliés. [R `dynamics/impulse_joint.d.ts`, `pipeline/world.d.ts` l. 288-297]
- **La classe typée n'offre de butée que sur les articulations à un axe ; le moteur, lui, en a sur les sphériques, par un accès non documenté** (corrigé après relecture, essai `outils/essais/butee-rapier.mjs`). `world.createImpulseJoint(JointData.spherical(…))` rend un `GenericImpulseJoint` (`type()` vaut `Generic`), pas un `SphericalImpulseJoint` : ses moteurs ne répondent qu'en enveloppant la poignée (`new RAPIER.SphericalImpulseJoint(joint.rawSet, joint.bodySet, joint.handle)`). `joint.rawSet.jointSetLimits(joint.handle, axe, min, max)` sur `AngX`, `AngY`, `AngZ` pose une butée par axe : en torsion, un membre pendu lancé à (6, 3, 5) rad/s atteint 179,5° sans butée, 31,9° avec ±0,5 rad ; en balancement, lancé à (40, 0, 0) rad/s, 78,3° sans butée, 29,2° avec (Node 24, 0.21.0, rejoué par l'auteur). Sous un lancer très violent (60, 20, 40), un relecteur a vu un axe atteindre 51,8° pour une butée de 28,6° : les butées cèdent un instant. Sur les corps articulés des essais, butées de ±0,8 rad (mesures de deux relecteurs, aucun script du dépôt ne les produit) : aucune valeur invalide ; à dix corps complets, écart d'ancre maximal passé de 12,0 à 7,1 cm, mais à 5, 20 et 30 corps il reste de 12 à 13 cm ; sur le corps simple, celui que cette note recommande, l'écart monte de 3 à 5 cm à 7 cm ; le sommeil vient à dix corps simples (pas 787), pas à 5, 20 ni 30. Les butées n'améliorent donc pas la tenue : elles ne servent qu'à l'aspect. Limites : `rawSet` est déclaré `protected` (transtypage et commentaire `shortcut:` en TypeScript) ; les butées sont par axe, pas un cône ; non essayé dans un navigateur ; aspect non jugé. Ce que disent les types : `setLimits(min, max)` est une méthode de `UnitImpulseJoint` (pivot et glissière). `SphericalImpulseJoint` n'a que des moteurs par axe (`configureMotorPosition(axe, cible, raideur, amorti)`, exposés depuis 0.18.2 puis 0.20.0). `GenericImpulseJoint` n'a aucune méthode. Dans le code livré, `JointData.limitsEnabled` n'est lu que pour la glissière. [R `dynamics/impulse_joint.d.ts` l. 168-255, `rapier.mjs`], [R-CL] Le guide ne décrit de butée que pour la glissière. [R-guide `joints`]
- Les articulations multi-corps (`MultibodyJoint`) n'ont ni butée ni moteur dans les types. [R `dynamics/multibody_joint.d.ts`]
- Deux familles, d'après le guide [R-guide `joint_constraints`] :

| | Par impulsions (`ImpulseJoint`) | Multi-corps (`MultibodyJoint`) |
|---|---|---|
| Tenue | « Joints can be violated if the solver does not converge » | « Joints cannot be violated at all » |
| Forme | n'importe quel graphe | un arbre, sans boucle |
| Ajout et retrait | rapide | « Adding/removing a joint is slow » |
| Usage dit | ce que font les moteurs de jeu | préféré en robotique |

- Sommeil et gel : `body.isSleeping()`, `body.sleep()`, `body.wakeUp()`, `body.setBodyType(type, réveil)`, `body.setEnabled(false)`, `world.removeRigidBody(body)`, amortis `setLinearDamping` et `setAngularDamping`. [R `dynamics/rigid_body.d.ts`] Le sommeil a été réécrit en 0.20.0 (îlots persistants). [R-CL]
- Itérations du solveur : `world.numSolverIterations` (4 par défaut) ; par corps, `setAdditionalSolverIterations`. [R `pipeline/world.d.ts` l. 132-154, `rigid_body.d.ts` l. 166]
- Un signalement ouvert, sans réponse, sur le moteur Rust 0.36.1 : une articulation générique à cône et torsion laisse la torsion dépasser sa butée de 155°. [R-1087] Il redevient pertinent si l'on pose des butées par `rawSet` : la tenue en torsion est à regarder à l'essai.
- three ne fournit aucun exemple de corps articulé : `physics_rapier_joints` est une chaîne de trois capsules à articulations sphériques, sans butée ni squelette. [Ex] Un exemple tiers existe (dépôt `mattvb91/rapierjs-ragdoll`, article du 2026-05-05, <https://dev.to/mattvb91/realistic-ragdoll-physics-in-threejs-1pko>) : chaque partie du corps est un corps dynamique, recopié sur son os à chaque image ; ni mesure ni licence lues.

### B.3 Mesuré ici [E-corps]

Rapier 0.21.0 sous Node 24, machine du projet, pas de 1/60 s, 900 pas (15 s), sol en dalles de 4 m, corps lâchés debout et poussés à 4 m/s sur le torse. « Complet » : 11 corps, 10 articulations (sphériques au cou, à la taille, aux épaules et aux hanches ; pivots à butée aux coudes et aux genoux). « Simple » : 6 corps (torse, tête, deux bras, deux jambes), 5 articulations sphériques. Les membres ne touchent que le décor, sauf mention.

| Cas | Corps articulés | Temps moyen par pas | 95 % des pas sous |
|---|---|---|---|
| Complet, impulsions | 1 | 0,09 ms | 0,17 ms |
| Complet, impulsions | 10 | 0,24 ms | 0,49 ms |
| Complet, impulsions | 30 | **0,62 ms** | 1,45 ms |
| Simple, impulsions | 10 | 0,23 ms | 0,34 ms |
| Simple, impulsions | 30 | 0,62 ms | 0,97 ms |
| Complet, tout touche tout | 30 | 0,91 ms | 1,63 ms |
| Complet, multi-corps | 10 | 1,01 ms | 2,73 ms |
| Complet, multi-corps | 30 | 2,15 ms | 8,04 ms |

D'une passe à l'autre, ces temps varient d'environ ±15 % ; deux relecteurs ont obtenu, pour « tout touche tout » à 30 corps, 1,03 ms et 2,01 ms, puis 0,85 ms et 1,53 ms.

- **Le calcul n'est pas la limite** : trente corps complets actifs en même temps prennent moins d'un dixième du budget d'une image.
- **Tenue** : aucune valeur invalide, aucun corps passé sous le sol. À l'impact au sol, les ancres d'une articulation par impulsions s'écartent jusqu'à **11 à 12 cm** (4 itérations), 7,7 cm à 8 itérations, puis moins de 1 cm après deux secondes. Corps simple : 3 à 5 cm. Sur un os de 30 cm, 12 cm se verraient si le maillage suivait exactement les corps ; à juger à l'écran.
- **Le sommeil ne vient pas tout seul** : dans la plupart des cas par impulsions, des corps bougent encore à 0,02 à 0,18 m/s après 15 s. Les multi-corps dorment tous après 3,5 s. Conséquence : **geler le cadavre par un délai**, ne pas attendre le sommeil.
- Limites de l'essai : Node et non un navigateur (même moteur WASM, à confirmer) ; pas de cloison fine, pas d'escalier ; l'aspect n'est pas jugé ; un écart de 5,7 cm lu sur les multi-corps, que le guide dit impossibles, n'est pas élucidé (lecture des positions en cours de pas, probablement).

Cuire une pose en maillage fixe [E-pose] : `SkinnedMesh.getVertexAttribute('position' | 'normal', i, cible)` rend le sommet déformé [P `src/objects/SkinnedMesh.js` l. 213] ; 1,1 ms pour 1 312 triangles et 12 os, une seule fois par cadavre ; le coût suit les sommets, pas les triangles (l'essai fabrique une géométrie non indexée de 3 936 sommets : environ 0,2 à 0,3 ms pour 1 000 sommets ; un humain indexé de 4 000 sommets, environ 1 ms). `BatchedMesh.setGeometryAt(id, géométrie)` remplace une géométrie en place, tous les cadavres en un appel de dessin. [P `src/objects/BatchedMesh.js` l. 668, 753]

### B.4 Les moyens comparés

| Moyen | Ce qu'on voit | Calcul | Travail et risque |
|---|---|---|---|
| Une chute animée (aujourd'hui) | toujours la même chute | nul | fait |
| Deux ou trois chutes selon la direction du tir | le corps part du bon côté ; ignore murs, marches, pentes | nul | deux clips de plus par script Blender ; sûr |
| Chute animée + un seul corps rigide poussé | le corps recule ou glisse d'un bloc, sans se plier | 1 corps | faible |
| Corps articulé simplifié, 6 corps | membres qui ballottent, épouse marches et murs ; pas de coude ni de genou | 0,02 ms par corps actif | réglage des masses et amortis ; butées d'épaules et de hanches par axe, par l'accès non documenté, aspect à juger |
| Corps articulé complet, 11 corps | le plus vivant | 0,02 ms | le plus long à régler ; écarts d'articulation à l'impact ; sans butée, les membres peuvent se retourner ; avec butées par axe, à juger |
| Animation puis physique | réaction au tir lisible, puis chute libre | idem | passage de l'un à l'autre à soigner |

Piloter les os : pour chaque corps, la matrice monde de son os = matrice du corps × décalage mesuré au repos ; puis position locale = inverse de la matrice monde du parent × matrice monde de l'os, en traitant les parents avant les enfants. Les os sans corps (35 os pour une goule humaine, 6 corps) suivent leur parent. C'est le schéma de l'exemple tiers ; non essayé ici.

Cadavres qui restent :

| Forme | Coût par cadavre | Remarque |
|---|---|---|
| Maillage à squelette arrêté | 1,2 appel de dessin, squelette recalculé chaque image | 40 cadavres = +48 appels sur 86 à 98 |
| **Pose cuite, tous dans un `BatchedMesh`** | 644 à 836 triangles, **un appel pour tous** | 40 cadavres = +26 000 à 33 000 triangles sur 34 000 pour les créatures ; 60 000 à 80 000 pour des humains allégés ; à mesurer |
| Instances d'une même pose | une matrice | tous les cadavres identiques : à éviter |

Comment d'autres jeux de navigateur bornent le nombre de cadavres : **aucune source trouvée.** La pratique générale (un plafond, le plus ancien disparaît) est connue mais non sourcée ici.

### B.5 Garder la physique des cadavres hors des règles

- **Un second monde Rapier, créé par l'affichage seulement**, avec une copie des pavés fixes du décor et les corps des cadavres. Le monde du jeu n'en sait rien ; la simulation sans affichage ne le crée jamais.
- Rien ne revient vers le jeu : les règles ne lisent jamais ce monde. Un cadavre n'arrête ni une balle ni un ennemi. **C'est une conséquence visible, à faire accepter au porteur.**
- Dans les règles, l'ennemi meurt comme aujourd'hui. L'affichage reçoit, en lecture, la direction et la force du tir fatal (à ajouter à ce que la partie expose).
- Ce monde avance au rythme de l'affichage, avec son propre tirage au hasard, jamais celui de la partie.
- Preuve à écrire : un test qui joue la même partie avec et sans le monde des cadavres et compare les condensés du monde du jeu.
- Mémoire : créer et libérer un monde est sans fuite avec `world.free()` (4 000 parties). [rapier.md]

### B.6 Conclusion B

**1. Atteignable**

| | Chiffre | Nature |
|---|---|---|
| Calcul de 30 corps articulés complets actifs | 0,62 ms par pas en moyenne, 1,45 ms pour 95 % des pas | **mesuré** (Node, machine du projet) |
| Corps articulés actifs à la fois | **8** | choix prudent : au-delà rien ne casse, mais personne ne les regarde |
| Cadavres figés au sol | **une vingtaine au moins, 40 si la mesure le permet**, en maillage allégé, un appel de dessin par type de goule | estimation à mesurer, refaite pour des humains |
| Cuisson d'une pose | environ 1 ms, une fois | mesuré (Node) |
| Poids | 0 octet pour la physique ; quelques Ko par clip de chute en plus | estimation |

**2. Pas atteignable, dit franchement**

- Des cadavres qui comptent dans le jeu (obstacle, couverture, appui) : cela ferait entrer la physique des corps dans les règles et dans les 1 000 parties automatiques.
- Des articulations d'épaule et de hanche garanties réalistes : les butées par axe existent par un accès non documenté (§ B.2), mais ce n'est pas un cône anatomique et leur aspect n'est pas jugé. Le corps articulé peut garder un côté pantin.
- Des cadavres articulés qui restent actifs toute la partie : ils ne s'endorment pas seuls.
- Un résultat sûr sans essai : aucun corps articulé n'a été vu à l'écran.

**3. Recommandation**

- **Voie principale** : à la mort, 0,15 à 0,25 s de chute animée (la réaction au tir), puis **corps articulé simplifié à 6 corps**, par impulsions, membres ne touchant que le décor, amortis forts, poussé dans la direction du tir, dans un monde physique à part ; **gel au bout de 3 s**, pose cuite dans un lot (`BatchedMesh`) par type de goule, une vingtaine de places au départ, 40 si la mesure le permet, où le plus ancien cède la sienne ; 8 corps actifs au plus, le neuvième tombe par animation.
- **Repli** : deux ou trois chutes animées tirées selon la direction du tir, puis la même pose cuite. Aucune physique, aucun monde en plus. C'est aussi le premier pas de la voie principale : rien n'est perdu.
- Ne pas viser les 11 corps ni les multi-corps au départ : plus de réglage pour un gain que l'essai doit d'abord montrer.

**4. Essais courts avant de fabriquer**

1. **Vingt morts à l'œil** : le corps à 6 corps sur un maillage humain de 5 000 triangles, avec et sans butées aux épaules et aux hanches ; tir de face, de côté, dans le dos, contre un mur, sur les marches de la galerie. Le porteur juge ; on note les membres retournés et les corps coincés.
2. **Coût dans le navigateur** : 8 corps actifs et trente humains vivants, sous le décor éclairé et les quatre lumières. On mesure : durée de `world.step()` du monde des cadavres, images en retard.
3. **Vingt puis quarante cadavres cuits** (maillage allégé) dans le champ. On mesure : images en retard, appels de dessin.
4. **Séparation** : le test des condensés (B.5).

---

## C. Son par lieu

### C.1 Ce que le dépôt sait déjà

- Le son passe par `THREE.AudioListener`, `THREE.Audio` et `AudioLoader`, six sources qui tournent pour les tirs. `src/echantillon/son.ts`
- Tirs : The Free Firearm Sound Library (CC0), avec pour la plupart des armes une prise au micro proche et une **à mi-distance**. Format visé : Ogg Vorbis ; 14 Ko la seconde en mono, 271 à 360 Ko les 30 s en stéréo. [sons § 2.1, § 3]
- Boucles d'ambiance CC0 déjà relevées. [sons § 2.8]

### C.2 Faits établis

**Ce que three fournit**

- `AudioListener` : un gain général branché sur la sortie, et `setFilter(nœud)` qui insère **un** nœud entre ce gain et la sortie. [P `src/audio/AudioListener.js` l. 49-143]
- `Audio` : `setFilter` et `setFilters([nœuds])` posent une chaîne de filtres entre la source et sa sortie ; `setLoop`, `setVolume`, `setPlaybackRate`, `play(délai)`. [P `src/audio/Audio.js` l. 430-581]
- `PositionalAudio` : ajoute un `PannerNode` dont la position suit l'objet ; `setRefDistance`, `setRolloffFactor`, `setDistanceModel`, `setMaxDistance`, `setDirectionalCone`. [Doc `PositionalAudio`]
- **`PositionalAudio` règle son panoramique sur `'HRTF'`**, le mode le plus cher. [P `src/audio/PositionalAudio.js` l. 59] Il se change par `son.panner.panningModel = 'equalpower'`.
- **À brancher à la main** : la réverbération, les zones, l'étouffement derrière un mur, les fondus d'ambiance, la limite du nombre de sons, les queues de tir. Rien de tout cela n'est dans three. [Doc], [P]

**Réverbération**

- `ConvolverNode` : applique une réponse impulsionnelle, tampon mono, stéréo ou à 4 canaux. [MDN `ConvolverNode`, modifiée le 2025-07-28] Le tampon doit avoir **la fréquence d'échantillonnage du contexte**, sinon `NotSupportedError` ; `normalize` vaut `true` par défaut ; le nœud continue de sonner, sans entrée, pendant la durée du tampon. [Spec § 1.17]
- Coût : « Very expensive, and depending on the duration of the convolution impulse » ; un fil d'arrière-plan en prend une partie, avec des à-coups possibles selon le navigateur ; le nœud garde une copie du tampon. « Cheaper reverb can be created using delay lines, all-pass and low-pass filters. » [Perf] Aucun chiffre publié.
- Réponse fabriquée par code : du bruit blanc à décroissance exponentielle « makes a surprisingly good sounding reverb response » ; la bibliothèque reverbGen y ajoute une montée et un passe-bas qui se ferme (paramètres `decayTime`, `fadeInTime`, `lpFreqStart`, `lpFreqEnd`). [RG] Licence de reverbGen non lue : on n'en reprend que l'idée, une dizaine de lignes. Formule (calcul de l'auteur) : `échantillon = bruit × exp(−6,91 × t / durée)`, qui donne −60 dB à `t = durée`.

**Réponses impulsionnelles en fichier**

| Source | Licence lue | Verdict |
|---|---|---|
| Freesound, filtre CC0, recherche « impulse response » | 1 008 sons affichés CC0 [FS, page de recherche] | **Utilisable**, son par son, avec la règle d'origine de [sons § 5] |
| ↳ « Little Basement (iR - Impulse Response).wav », Uzbazur, <https://freesound.org/people/Uzbazur/sounds/382908/> | « Creative Commons 0 » ; enregistrée par l'auteur (« my basement », Zoom H4N) ; 0,6 s, stéréo 48 kHz 24 bits, 170,6 Ko | candidat « petite pièce » |
| ↳ « IR_ST_Parking_Garage_01.wav », Tim_Verberne, <https://freesound.org/people/Tim_Verberne/sounds/537675/> | « Creative Commons 0 » ; « A digitally modelled impulse response » ; 6,35 s, stéréo 48 kHz 32 bits, 2,3 Mo | candidat « grand volume », à raccourcir |
| Voxengo, « IM Reverbs Pack » | licence maison : usage libre, mais interdit de tirer profit de leur distribution ; 38 réponses, 6,9 Mo [Vox] | **À écarter** (pas une licence libre, règle de [sons § 5]) |
| EchoThief | « Copyright 2013-2026 Dr. Chris Warren… For commercial licensing, please contact… » [Echo] | **À écarter** |
| OpenAIR (université de York) | page non lue : certificat du site expiré | **Non vérifié** ; réputée en Creative Commons avec attribution, donc pas CC0 |

- Poids (calcul sur [sons § 3.2]) : une réponse de 1,5 s en stéréo pèse 288 Ko en WAV 16 bits, environ 20 à 30 Ko en Ogg Vorbis ; 576 Ko en mémoire une fois décodée. Quatre réponses : une centaine de Ko. Une réponse fabriquée par code : 0 octet.

**Étouffement et placement**

- `BiquadFilterNode` de type `lowpass` : « Standard second-order resonant lowpass filter with 12dB/octave rolloff » ; `frequency` est la coupure. [MDN `BiquadFilterNode`, modifiée le 2025-06-23] Coût : « relatively cheap (five multiplication and four additions per sample) ». [Perf]
- `PannerNode` : `equalpower` est la valeur par défaut du navigateur, « simple and efficient » ; `HRTF` rend « a stereo output of higher quality » par convolution avec des réponses mesurées. [MDN `PannerNode/panningModel`, modifiée le 2023-04-07] HRTF : « Very expensive », et quand la source bouge il fond entre l'ancienne et la nouvelle position, jusqu'à quatre convolutions à la fois pour une source ; `equalpower` : « Rather cheap », sans mémoire. [Perf]
- `DelayNode` : retard maximal à fixer à la création, moins de trois minutes, 1 s par défaut ; dans une boucle de retour, le retard ne descend pas sous un bloc de rendu. [Spec § 1.18 et `createDelay`] Coût : une copie de tampon. [Perf]
- Mesurer les décrochages : `audioContext.playbackStats` rend `underrunEvents` et `underrunDuration`, mis à jour chaque seconde ; marqué expérimental. [MDN `AudioContext`, modifiée le 2026-05-16 ; `AudioPlaybackStats`]

**Pratique des jeux de tir**

- Un jeu de tir documente ainsi ses cartes : des volumes invisibles nommés « priorité, jeu de queues de tir, préréglage de réverbération » ; quand la caméra entre dans un volume, le jeu applique le préréglage et choisit les queues de tir enregistrées pour ce lieu (`field`, `forest`, `urban`, `urban_small`, `indoor_large`, `indoor_small`) ; les volumes intérieurs étouffent les ambiances du dehors ; en cas de recouvrement, la plus haute priorité gagne. [Deadline] La page ne décrit aucun fondu.
- Plusieurs guides de conception sonore séparent le tir « sec » de sa queue d'environnement (résultats de recherche, pages non lues une à une : à tenir pour une indication).

### C.3 Le montage proposé (non essayé)

```
chaque son ──(passe-bas s'il est derrière un mur)──> panoramique equalpower ──> gain général ──> sortie
                                                                                     │
                                                    gain d'envoi de la zone A ──> réverbération A ──┐
                                                    gain d'envoi de la zone B ──> réverbération B ──┴─> sortie
ambiances (boucles) ──> leur gain ──> sortie          (elles ne passent pas par la réverbération : à rebrancher à la main, un `THREE.Audio` se branchant sur `listener.getInput()` d'où part l'envoi ; elles échappent alors au volume général, à leur redonner)
```

- **La réverbération est celle du lieu où se trouve le joueur**, appliquée à tous les sons du jeu d'un coup : une branche en parallèle depuis le gain de l'`AudioListener`. Quatre nœuds, pas un par son.
- **Passage de porte** : les deux gains d'envoi se croisent en 0,3 à 0,5 s (`linearRampToValueAtTime`). Deux réverbérations ne travaillent ensemble que pendant le fondu.
- **Lieu** : la zone du joueur vient des données du niveau (rectangles au sol, comme `RUE` et `RUELLE` de l'échantillon), pas d'un calcul d'acoustique.
- **Derrière un mur** : si la source et le joueur ne sont pas dans la même zone ni dans deux zones reliées par une ouverture, un passe-bas vers 800 à 1 200 Hz et un volume réduit sur cette source, par `setFilter`. Affinage possible : un rayon lancé dans le monde physique, en lecture seule.
- **Tir en extérieur** : le tir sec, plus une queue. Trois moyens, du moins cher au plus riche : une ligne à retard (un écho de façade à 120 à 250 ms, filtré, à faible volume) ; une réponse « rue » fabriquée par code ; la prise à mi-distance de la même arme, mêlée à faible volume (CC0, déjà dans l'archive décrite par `docs/SONS.md`, 15 à 25 Ko par arme en Vorbis).
- **Ambiances** : une boucle par type de lieu, toutes lancées, leurs gains croisés en 0,5 à 1 s. Économie de poids : dedans, la pluie du dehors est la même boucle passée dans un passe-bas, à laquelle s'ajoute la boucle du toit.
- **Trente ennemis** : 8 à 12 sons placés à la fois, les plus proches, en `equalpower`.

Candidats d'ambiance déjà relevés en CC0 [sons § 2.8] :

| Lieu | Candidat | Durée |
|---|---|---|
| Sous la tôle | « Indoors_Shed_RainOnTinRoof_01.wav », MrFossy | 95 s |
| Sous la tôle | « Rain Droplets on Tin Roof », moviebuffgavin ; « rain light on tin roof soft.flac », kyles | 47 s |
| Dehors, pluie | « Slowly Raining Loop », unfa ; « Heavy_Rain_Loop.wav », Rubaoliva | 73 s ; 15,5 s |
| Intérieur, pluie entendue du dedans | « Rain from Indoors - Perfect loop », samesamesame | 48 s |
| Dehors, vent | « WIND_loop », kevinklang | 19,4 s |
| Gouttes en intérieur | **aucun relevé** : à chercher (Freesound, CC0) | — |

Poids : quatre boucles de 20 à 30 s en stéréo, 1,1 à 1,5 Mo en Vorbis [sons § 3.2] ; moitié moins en mono.

### C.4 Conclusion C

**1. Atteignable**

| | Chiffre | Nature |
|---|---|---|
| Types de lieu sonores | **3 ou 4** (rue, ruelle ou cour, petite pièce, grand volume sous tôle) | choix de conception |
| Réverbérations actives | **1**, 2 pendant un fondu, réponses de 2 s au plus | estimation à mesurer ; la source dit seulement « très cher, selon la durée » |
| Sons placés à la fois | **8 à 12** en `equalpower` | estimation ; « rather cheap » établi |
| Passe-bas par source étouffée | autant que de sons | établi : coût négligeable |
| Poids ajouté | 0 Ko (réponses par code) à 100 Ko (quatre fichiers) ; ambiances 1,1 à 1,5 Mo, déjà comptées dans le budget des sons | calcul |

**2. Pas atteignable, dit franchement**

- Une acoustique calculée : le son ne contourne pas les angles, ne passe pas par les portes, chaque source n'a pas la réverbération de sa propre pièce. Tout vient de zones dessinées à la main.
- Le placement HRTF pour trente sources.
- Un résultat sans écoute : tout ici se règle à l'oreille, et personne n'a encore rien écouté.

**3. Recommandation**

- **Voie principale** : le montage C.3, réponses fabriquées par code (aucun fichier, aucune licence), trois lieux pour commencer ; passe-bas par zone ; tir sec plus ligne à retard dehors ; ambiances en boucles croisées. Des réponses enregistrées en CC0 seulement si le porteur trouve les fabriquées trop artificielles.
- **Repli** : une seule réverbération légère partout et l'écho de rue par ligne à retard ; le changement de lieu n'est alors porté que par les ambiances et l'étouffement.

**4. Essais courts avant de fabriquer**

1. **Deux lieux dans l'échantillon** (rue et galerie) : réverbération par code, fondu au passage. Le porteur écoute des tirs des deux côtés. On mesure : `playbackStats.underrunEvents` sur une minute avec deux réverbérations et douze sons.
2. **Queue de tir dehors** : sec, sec + retard, sec + prise à mi-distance. Le porteur choisit.
3. **`equalpower` contre `HRTF`** sur douze sources mobiles : décrochages, et différence à l'oreille au casque.
4. **Ambiances** : pluie ouverte, puis sous la tôle, fondu au passage ; raccord des boucles en Vorbis (resté non vérifié dans [sons]).

---

## Non vérifié

- **Tout coût d'affichage** : nombre de lumières, ombre d'un projecteur, grille de sondes, quarante cadavres. Aucun essai dans un navigateur.
- Que le décor en Lambert sous image de lumière rende la même image que le décor actuel ; que retirer le bloc des sondes d'un matériau marche ; que la cuisson des sondes voie bien le décor non éclairé tel qu'il est affiché.
- La torche et l'éclair calculés dans les matériaux (repli de A).
- L'usage de `shadow.camera.layers`, lu dans le code, absent de la documentation lue.
- Les corps articulés dans un navigateur, leur aspect, leur tenue contre une cloison fine ou dans un escalier ; l'écart de 5,7 cm lu sur les multi-corps.
- Le pilotage des os par les corps : décrit, non essayé.
- Le coût réel d'un `ConvolverNode` sur cette machine ; le support de `playbackStats` par navigateur (tableau non lu).
- La licence d'OpenAIR (site inaccessible), celle de reverbGen, le fichier de licence de l'exemple tiers de corps articulé.
- L'origine réelle des deux réponses impulsionnelles Freesound citées : licence lue sur la page, rien de plus.
- Les guides de conception sonore des tirs : résultats de recherche, pages non lues (une a refusé la lecture).
- La pratique des autres jeux de navigateur pour borner les cadavres : aucune source.
- Depuis quelle version existe `LightProbeGridWebGL` (renommée en r186, donc antérieure).

## Relectures

Revue note ambiance-lumiere-corps-son : FAIL le 2026-12-25 (`14c505f`). Un bloquant : la conclusion « pas de butée sur les articulations sphériques » était réfutée par essai (`jointSetLimits` par `rawSet` tient : 179,5° sans butée, 31,9° avec), et `createImpulseJoint` rend un `GenericImpulseJoint`. Six mineurs : chiffres d'ombres et de cadavres calculés sur la créature refusée et non sur les humains ; 12 os au lieu de 15 ; marge d'images partagée avec l'autre note ; coût de cuisson par sommet ; rebranchement des ambiances ; dispersion des mesures. Corrigés ci-dessus, les restes ayant été relevés puis corrigés à la vérification limitée ; l'essai du relecteur est dans `outils/essais/butee-rapier.mjs`. Vérifié sans défaut par le relecteur : toutes les lignes citées de three 0.188.0 et de Rapier 0.21.0, les deux essais Node rejoués, les licences sonores citées. Non vérifié : tout coût d'affichage, la grille de sondes en vrai, les pages Web Audio.

Vérification limitée n° 1 (`796f6a8`) : PASS le 2026-12-25, neuf mineurs corrigés ensuite (l'essai ne prouvait que la butée de torsion : un second lancer y ajoute le balancement ; mesures à ±0,8 rad valables à dix corps seulement ; restes de « 30 à 40 » et de « 0 ou 1 projecteur à ombre » ; dispersion du tableau B.3). Non vérifié : les butées dans un navigateur et leur aspect, tout coût d'affichage.
