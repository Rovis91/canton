# Rendu de l'échantillon de style (E3) : cuisson Blender 5.3 et three 0.188

- **Date** : 2026-12-25
- **Versions vérifiées** : `three` 0.188.0 installé (`node_modules/three`, `REVISION` 188) ; Blender 5.3.1 (build du 2026-12-08), exportateur « Khronos glTF Blender I/O v5.3.43 ».
- **Méthode** : lecture du code du paquet installé ; deux scripts Blender lancés sans interface (`--background --factory-startup`) ; relecture des GLB par un script Node sans dépendance, puis par le `GLTFLoader` du paquet, dans Node. **Rien n'a tourné dans un navigateur** : aucun coût par image n'est mesuré, aucun rendu n'a été vu à l'écran.
- **Expériences** (scripts, journaux, fichiers produits) : `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\recherche-rendu\` (`exp.py`, `exp2.py`, `lire-glb.mjs`, `charger.mjs`, `exp.log`, `exp2.log`, dossier `sortie\`). Dossier temporaire : à recopier si on veut les garder.

Abréviations des sources :

- **[P]** fichier de `node_modules/three` (chemin donné). **[Exp1]**, **[Exp2]** : mes deux expériences Blender. **[B]** : propriétés lues dans Blender 5.3.1 par `get_rna_type().properties`, ou code de l'exportateur installé (`Blender 5.3\5.3\scripts\addons_core\io_scene_gltf2\`).
- **[ManuelB]** manuel de Blender, branche `blender-v5.3-release`, lu dans sa source (`https://projects.blender.org/blender/blender-manual`, fichier `manual/render/cycles/baking.rst`) : `docs.blender.org` a refusé la lecture automatique (403).
- **[Manuel]** manuel de three à l'étiquette r188 (`https://github.com/mrdoob/three.js/tree/r188/manual/pages/`) ; **[Migration]** <https://github.com/mrdoob/three.js/wiki/Migration-Guide>.
- **[three.md]** note `docs/recherche/three.md` (faits déjà établis, non revérifiés ici).

## 1. Cuisson dans les couleurs de sommets (Blender 5.3, sans interface)

Appels qui marchent en `--background` (Exp1 les a lancés en `POINT`/`FLOAT_COLOR`, Exp2 a cuit en `COMBINED` ; la forme exacte ci-dessous a été lancée par le relecteur du 2026-12-25 : sol min 0,000, max 0,162, moyenne 0,157, `COLOR_0` seul dans le GLB) :

```python
scene.render.engine = 'CYCLES'; scene.cycles.samples = 64
a = me.color_attributes.new('Cuisson', 'BYTE_COLOR', 'CORNER')   # nom, type, domaine
me.color_attributes.active_color = a                              # cible de la cuisson
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, target='VERTEX_COLORS')
```

- Contexte nécessaire : mode objet, objet sélectionné et actif. Aucune fenêtre, aucun `temp_override`. Après une erreur en mode édition, `object.select_all` échoue (« context is incorrect ») : toujours revenir en mode objet. [Exp1]
- La cuisson utilise les réglages de rendu de Cycles (échantillons, rebonds). [ManuelB] La cible « Active Color Attribute » écrit dans l'attribut de couleur actif du maillage actif. [ManuelB]
- `bpy.ops.object.bake` : `type` ∈ `COMBINED, AO, SHADOW, POSITION, NORMAL, UV, ROUGHNESS, EMIT, ENVIRONMENT, DIFFUSE, GLOSSY, TRANSMISSION` ; `pass_filter` ∈ `NONE, EMIT, DIRECT, INDIRECT, COLOR, DIFFUSE, GLOSSY, TRANSMISSION` ; `target` ∈ `IMAGE_TEXTURES, VERTEX_COLORS` ; aussi `margin` (16), `use_clear` (False pour l'opérateur), `uv_layer`, `save_mode`. Les mêmes réglages existent dans `scene.render.bake` (`target`, `use_pass_direct`, `use_pass_indirect`, `use_pass_color`, `margin`, `use_clear`…). [B]
- Passes utiles : `AO` (occlusion seule) ; `DIFFUSE` avec `DIRECT`+`INDIRECT` = lumière sans la couleur de la matière, en gris ; avec `COLOR` en plus = lumière × couleur de la matière ; `COMBINED` = tout, reflets compris. [ManuelB] Pour des aplats, `DIFFUSE` avec les trois filtres évite de cuire des reflets qui dépendent du point de vue (jugement de l'auteur).
- Domaine et type : les deux couples essayés passent (`CORNER`/`BYTE_COLOR` et `POINT`/`FLOAT_COLOR`). [Exp1] `CORNER` garde une couleur par coin de face (arêtes franches) mais l'export dédouble les sommets : la grille du sol passe de 1 681 sommets à 4 528–5 165 dans le GLB. `POINT` ne dédouble pas, mais lisse la lumière à travers les arêtes. [Exp1, Exp2]
- `BYTE_COLOR` plafonne à 1,0 : une lumière trop forte sature. [Exp1 : AO max 1,000]
- Durées (processeur, 64 échantillons) : 0,1 à 1,8 s par objet et par passe pour 3 200 triangles. [Exp1, Exp2]
- **La cuisson par sommet ne voit que les sommets** : l'ombre du cube n'apparaît sur le sol que parce que le sol est découpé (grille de 0,5 m dans Exp1, 1 m dans Exp2). Un mur d'un seul quadrilatère ne reçoit qu'un dégradé entre ses quatre coins.
- `World.use_nodes` et `Material.use_nodes` : avertissement « expected to be removed in Blender 6.0 » ; les arbres de nœuds existent sans les activer. [Exp1, Exp2]

### Export glTF 5.3 et `COLOR_0`

- Options [B] : `export_vertex_color` ∈ `MATERIAL` (défaut), `ACTIVE`, `NAME`, `NONE` ; `export_vertex_color_name` (« Color ») ; `export_all_vertex_colors` (défaut `True`) ; `export_active_vertex_color_when_no_material` (défaut `True`).
- **Piège 1, réglage par défaut** : avec `MATERIAL`, l'exportateur avertit que la couleur active « will not be exported, as it is not used in the node tree of the material », écrit un `COLOR_0` **tout blanc**, et range quand même les autres attributs en `COLOR_1`…`COLOR_4`. [Exp1, `defaut.glb`]
- **Piège 2, « ACTIVE » n'est pas l'attribut actif** : `ACTIVE` écrit dans `COLOR_0` l'attribut **de rendu** (`color_attributes.render_color_index`), pas `active_color`. [B `blender/exp/primitive_extract.py` l. 464-466 et 533-535] Constaté : quatre attributs cuits, le dernier actif, et `COLOR_0` contenait le premier (moyenne 0,544 = la passe AO). [Exp1, `active.glb`]
- **Règle simple, testée** : un seul attribut de couleur par maillage (il est alors l'index 0, donc celui de rendu) et `export_vertex_color='ACTIVE'` → `COLOR_0` seul, valeurs cuites (sol : min 0,000, max 0,226, moyenne 0,126, cuisson `COMBINED`). [Exp2, `coinA.glb`] Testé par le relecteur : `render_color_index = 1` posé à la main avec deux attributs écrit bien le second dans `COLOR_0` ; `export_all_vertex_colors=False` ne sort que `COLOR_0` ; `export_vertex_color='NAME'` marche aussi. Règle plus robuste que « un seul attribut » : `export_all_vertex_colors=False` et `render_color_index` posé explicitement.
- Format écrit : `COLOR_0` en `VEC4`, `UNSIGNED_SHORT` normalisé (8 octets par sommet), que l'attribut Blender soit octet ou flottant. [Exp1]
- **Espace de couleur : linéaire.** Témoin : 0,2140 linéaire écrit dans Blender (`.color`, soit 0,498 en `.color_srgb`) ressort 0,2122 dans le GLB. [Exp1] Le code de l'exportateur le dit aussi (« colors are already linear »). [B `blender/exp/primitive_extract.py` l. 1365]
- Lecture par `GLTFLoader` 0.188 : attribut `color` en `Uint16Array`, `itemSize` 4, `normalized` vrai, mêmes valeurs ; `material.vertexColors` passe à `true` seul ; le matériau créé est un `MeshStandardMaterial`. [Exp1, `charger.mjs`], [P `examples/jsm/loaders/GLTFLoader.js` l. 3580, 3639] three attend des couleurs de sommets linéaires [three.md § 3] : **aucune conversion à faire**. Ceci lève le « non vérifié » de [three.md § 7] pour la lecture d'un GLB de Blender 5.3, hors navigateur.
- Sans normales dans le fichier (`export_normals=False`), le chargeur met `flatShading = true`. [Exp1], [P même fichier l. 3581]

## 2. Lightmap (ombres précalculées dans une image)

- Second jeu d'UV : `me.uv_layers.active = me.uv_layers.new(name='UVLumiere')`, puis, les objets sélectionnés, `object.mode_set(mode='EDIT')`, `mesh.select_all(action='SELECT')`, `uv.smart_project(angle_limit=radians(66), island_margin=0.005)`, retour en mode objet. Marche en arrière-plan, et **range les îlots des deux objets dans le même carré sans chevauchement** (vu sur l'image cuite). [Exp2]
- `uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_MARGIN_DIV=0.2)` marche aussi en arrière-plan. [Exp2] Ses propriétés en 5.3 : `PREF_CONTEXT` (`SEL_FACES`, `ALL_FACES`), `PREF_PACK_IN_ONE`, `PREF_NEW_UVLAYER`, `PREF_BOX_DIV`, `PREF_MARGIN_DIV` ; **`PREF_IMG_PX_SIZE` n'existe plus** (erreur). [B, Exp1]
- Cuisson vers image : chaque matériau doit contenir un nœud « Image Texture » actif et sélectionné qui porte l'image, sinon rien n'est cuit pour lui. [ManuelB] Appel testé : `nt.nodes.active = noeud`, puis `bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT','INDIRECT'}, target='IMAGE_TEXTURES', uv_layer='UVLumiere', margin=4, use_clear=True)`. 1024×1024, 64 échantillons, processeur : **35 s** ; 60 % des pixels utilisés. [Exp2]
- Le maximum cuit atteint 1,000 : avec un soleil d'énergie 3, l'image 8 bits **sature**. Baisser les lampes à la cuisson et remonter par `lightMapIntensity`. [Exp2]
- Poids de la lightmap 1024 du coin de rue d'essai : PNG 894 Ko, **JPEG q85 151 Ko**, JPEG q70 114 Ko, **WebP q85 72 Ko** (`image.save_render`, vue « Standard »). [Exp2] Non vérifié : le débruitage à la cuisson, et l'effet des blocs JPEG aux bords d'ombre.
- Export : toutes les couches d'UV du maillage sortent, dans l'ordre (`TEXCOORD_0`, `TEXCOORD_1`…), même inutilisées par le matériau ; une couche de trop coûte (389 Ko au lieu de 139 Ko avec trois couches et le sol dédoublé). Ne garder que `UVMap` et `UVLumiere`. [Exp2] glTF n'a pas de champ « lightmap » : l'image voyage à côté et se branche par code.
- three 0.188 : `GLTFLoader` nomme `TEXCOORD_1` → `uv1` [P `GLTFLoader.js` l. 2335 ; Exp2]. `material.lightMap` et `lightMapIntensity` existent sur `MeshBasicMaterial`, `MeshLambertMaterial`, `MeshStandardMaterial`. [P `src/materials/`] Le jeu d'UV lu est `texture.channel` (défaut 0) : **poser `lightMap.channel = 1`**. [P `src/textures/Texture.js` l. 120, `src/renderers/webgl/WebGLPrograms.js` l. 284]
- Calcul : sur Lambert et Standard, `irradiance += texel × lightMapIntensity`, puis multiplication par `couleur / π` ; sur Basic, `texel × lightMapIntensity / π` remplace la lumière. [P `ShaderChunk/lights_fragment_maps.glsl.js`, `lights_lambert_pars_fragment.glsl.js`, `ShaderLib/meshbasic.glsl.js`] Conséquence (calcul de l'auteur) : un texel blanc rend la couleur de la matière divisée par π ; partir de `lightMapIntensity = Math.PI` et régler à l'œil.
- La lightmap s'ajoute à la lumière indirecte : sur Lambert et Standard elle ne retire ni la `DirectionalLight`, ni la `HemisphereLight`, ni l'environnement (`irradiance += getIBLIrradiance`, [P `lights_fragment_maps.glsl.js`]). Et `WebGLRenderer` n'exclut pas une lumière objet par objet : les lumières sont ramassées pour toute la scène, filtrées par les seules couches de la caméra [P `src/renderers/WebGLRenderer.js` l. 1425, 1443] ; essai du relecteur dans un navigateur : un décor en couche 1 est éclairé à blanc par une directionnelle de la couche 0. **Règle** : un décor dont la lightmap contient déjà le ciel, le soleil et l'occlusion ignore les lumières de la scène, donc `MeshBasicMaterial({ map, lightMap })`, sans `vertexColors` (sinon ciel compté deux à trois fois, occlusion deux fois). Les lumières de la scène n'éclairent alors que ce qui bouge (goules, barricades) et les flaques.
- Espace de couleur : une image JPEG/WebP 8 bits est en sRGB → `lightMap.colorSpace = SRGBColorSpace` (le défaut est `NoColorSpace`). [three.md § 3] À vérifier à l'écran : `flipY = false` sur cette texture chargée à part, comme le fait `GLTFLoader` pour les siennes [P `GLTFLoader.js` l. 3366].
- `ProgressiveLightMap` (cuisson dans le navigateur) est retiré en r188 : la lightmap vient de Blender. [Migration, 187 → 188]

## 3. Brume

- `new THREE.FogExp2(couleur, densité = 0.00025)` ; `new THREE.Fog(couleur, near = 1, far = 1000)` ; `scene.fog`. [P `src/scenes/FogExp2.js`, `Fog.js`, `Scene.js`]
- Formule de `FogExp2` : `fogFactor = 1 − exp(−densité² × distance²)`, la distance étant la profondeur vue de la caméra ; `Fog` : `smoothstep(near, far, distance)`. [P `ShaderChunk/fog_fragment.glsl.js`, `fog_vertex.glsl.js`]
- **Ce que vaut 0,009** (calcul sur cette formule) : il reste 88 % de visibilité à 40 m, **50 % à 92,5 m** (`√ln 2 / d`), 31 % à 120 m, **10 % à 169 m** (`√ln 10 / d`). C'est une brume légère : à l'échelle du coin de rue (40 m) elle se voit à peine. Pour 50 % à 40 m il faut environ 0,021 ; pour 10 % à 60 m, 0,025.
- Le fond n'est pas embrumé : les matériaux du fond sont créés avec `fog: false`. [P `src/renderers/webgl/WebGLBackground.js` l. 182, 260] Mettre `scene.background` à la couleur de la brume.
- `MeshBasicMaterial`, Lambert, Standard, `PointsMaterial`, `LineBasicMaterial`, `SpriteMaterial` : `fog = true` par défaut. [P `src/materials/*.js`] `ShaderMaterial` : `fog = false` par défaut ; un shader maison doit inclure les morceaux `fog_*` et les uniformes `fogColor`, `fogDensity`, `fogNear`, `fogFar` de `UniformsLib.fog`. [P `ShaderMaterial.js` l. 186, `shaders/UniformsLib.js` l. 109] Non testé.
- La brume est mélangée après le ton et la conversion de couleur du matériau ; three convertit la couleur de brume en conséquence. [P `meshbasic.glsl.js`, `WebGLMaterials.js` `refreshFogUniforms`] Un étalonnage placé dans le matériau ne touche donc pas la brume (§ 8).

## 4. Matériaux

| | `MeshBasicMaterial` | `MeshLambertMaterial` | `MeshStandardMaterial` |
|---|---|---|---|
| Lumières de la scène | non | oui, par pixel | oui, par pixel, avec reflets |
| `vertexColors` (× couleur) | oui | oui | oui |
| `map`, `lightMap`, `aoMap` | oui | oui | oui |
| `roughness`, `roughnessMap` | non | non | oui |
| `scene.environment` | non | oui | oui |
| `flatShading` | sans objet | oui | oui |

Sources : [P `src/materials/MeshBasicMaterial.js`, `MeshLambertMaterial.js`, `MeshStandardMaterial.js`, `ShaderChunk/color_fragment.glsl.js`, `ShaderLib/meshlambert.glsl.js`, `src/renderers/WebGLRenderer.js` l. 2239].

- **A : `MeshBasicMaterial({ vertexColors: true })`**, un seul matériau partagé, posé à la place de celui du fichier. La lumière est déjà dans les couleurs ; Lambert ou Standard la recompteraient, et le `MeshStandardMaterial` créé par le chargeur multiplierait en plus par la couleur de la matière Blender. Les normales ne servent plus : `export_normals=False` (228 → 151 Ko brut sur l'essai, mais gain nul une fois compressé : 43 → 42 Ko gzip). [Exp2]
- **B : `MeshLambertMaterial`** (`map` + `vertexColors` pour l'occlusion cuite). **C : `MeshBasicMaterial({ map, lightMap })` pour le décor** (§ 2 : la lightmap y remplace la lumière), et **`MeshStandardMaterial` pour les seules flaques** (seul à avoir la rugosité et le reflet), sombres et lisses. Polygones à part, sans lightmap, elles ne reçoivent pas les ombres cuites : diffus faible sur une couleur sombre, mais reflet possible de la directionnelle dans une flaque à l'ombre, à juger à l'écran (baisser la directionnelle ou monter la rugosité). Coût relatif : non mesuré ; Standard exécute en plus le calcul de reflet par lumière et la lecture de l'environnement.
- `aoMap` n'assombrit que la lumière indirecte ; l'occlusion par `vertexColors` assombrit tout. [P `ShaderChunk/aomap_fragment.glsl.js`, `color_fragment.glsl.js`]
- Facettes : soit les normales du fichier, soit `flatShading: true` (three les recalcule par pixel). Pour des modules à arêtes franches, les normales du fichier suffisent.
- r188 : `HemisphereLight` et `AmbientLight` ajoutent maintenant des reflets sur Standard ; les surfaces rugueuses s'éclaircissent en vue rasante. Régler B et C sur cette version. [Migration, 187 → 188]

## 5. Textures répétées et sources CC0

- Par texture : `wrapS = wrapT = THREE.RepeatWrapping` (défaut `ClampToEdgeWrapping`) ; `colorSpace = THREE.SRGBColorSpace` pour la couleur (défaut `NoColorSpace`), rien pour rugosité et masques ; mipmaps et filtrage déjà bons par défaut (`generateMipmaps = true`, `minFilter = LinearMipmapLinearFilter`, `magFilter = LinearFilter`) ; `anisotropy` vaut 1 par défaut, le maximum de la carte se lit par `renderer.capabilities.getMaxAnisotropy()`. [P `src/textures/Texture.js`, `src/renderers/webgl/WebGLCapabilities.js`] Une anisotropie de 4 à 8 pour le sol vu en rasant est un jugement de l'auteur.
- Format : JPEG et WebP sont décodés par le navigateur, sans rien à embarquer. KTX2/Basis demande `KTX2Loader` et le transcodeur : `basis_transcoder.wasm` 527 Ko + `.js` 58 Ko (**263 Ko en gzip**). [P `examples/jsm/libs/basis/`, mesure gzip] Son gain est la mémoire de la carte graphique, pas le téléchargement ; dix textures de 512 px pèsent environ 14 Mo en mémoire non compressée (calcul : 512² × 4 octets × 4/3 × 10). **Pas de KTX2 pour E3.** Gain réel non mesuré.
- Dans le GLB ou à côté : **à côté**. Un GLB embarque ses images ; quinze modules qui partagent six matières les porteraient chacun. Les matériaux Blender restent sans image, three associe par nom de matériau. L'exportateur a aussi `export_image_format` ∈ `AUTO, JPEG, WEBP, NONE`. [B]
- **ambientCG** : licence CC0 1.0 pour tous les assets, « provided under the Creative Commons CC0 1.0 Universal License » ; citation non exigée (appréciée) ; usage commercial permis. Page : <https://docs.ambientcg.com/license/>. API : `https://ambientcg.com/api/v2/full_json?id=Concrete034&include=downloadData` rend les liens, de la forme `https://ambientcg.com/get?file=Concrete034_1K-JPG.zip` ; tailles offertes pour cet asset : 1K à 16K, en JPG et PNG (le 1K-JPG : 3,7 Mo, toutes cartes comprises). Une API v3 existe (`https://ambientcg.com/api/v3/assets`, paramètres `id`, `type`, `include=downloads`). Aucune règle de débit trouvée ; le site dit son API peu adaptée à un usage « entreprise ». [Pages `docs.ambientcg.com/api/…`, appel fait ce jour]
- **Poly Haven** : tous les assets en CC0 ; citation non exigée ; usage commercial et redistribution permis. Page : <https://polyhaven.com/license>. Ses conditions interdisent l'aspiration du site sans accord : passer par l'API. API : `https://api.polyhaven.com/files/<id>` rend des adresses directes, par exemple `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_diff_1k.jpg` (776 Ko) ; tailles 1k, 2k, 4k, 8k ; formats jpg, png, exr ; cartes `Diffuse`, `Rough`, `nor_gl`, `AO`, `arm`, `Displacement`. Chaque requête doit porter un en-tête `User-Agent` au nom du projet ; un produit bâti sur l'API en ligne doit afficher « Powered by Poly Haven » (nous ne ferions que télécharger à la fabrication). [<https://github.com/Poly-Haven/Public-API>, appel fait ce jour]
- **Ni l'une ni l'autre n'offre du 512 px** : la plus petite taille est 1K. Réduire nous-mêmes (Blender : `image.scale(512, 512)` puis `save_render`, testé par le relecteur ; ou Pillow).
- Les phrases de licence ci-dessus sont rapportées par l'outil de lecture de pages : **à relire sur les deux pages avant toute intégration** (cahier § 5). Aucun fichier n'a été téléchargé. Aucune autre source CC0 n'a été vérifiée.

## 6. Sol mouillé

- `MeshStandardMaterial.roughness` (défaut 1) est multiplié par le canal **vert** de `roughnessMap`. [P `ShaderChunk/roughnessmap_fragment.glsl.js`] Chaque texture choisit son jeu d'UV : `roughnessMap.channel = 1` lit `uv1`. [P `WebGLPrograms.js` l. 291] Proposition d'un masque de flaques non répété sur les UV de la lightmap (vert = 0,25 dans les flaques, 0,8 au sec) : non testée, et **non retenue pour E3**, car elle mettrait tout le sol en Standard sous la lightmap et sous les lumières de la scène (lumière comptée deux fois, § 2). E3 pose les flaques en polygones à part.
- Environnement : `scene.environment` s'applique aux matériaux Standard, Lambert et Phong ; `scene.environmentIntensity` (défaut 1) règle sa force quand le matériau n'a pas son propre `envMap`. [P `src/scenes/Scene.js`, `WebGLRenderer.js` l. 2239, 2757-2759]
- `new THREE.PMREMGenerator(renderer)` ; `fromScene(scene, sigma = 0, near = 0.1, far = 100, options = {})`, `fromEquirectangular(texture, renderTarget = null)`, `fromCubemap(...)`, `dispose()` ; le résultat s'utilise par `.texture`. [P `src/extras/PMREMGenerator.js`] `RoomEnvironment` existe (`three/addons/environments/RoomEnvironment.js`, constructeur sans argument) : une pièce blanche éclairée, pas un ciel couvert. [P] **Proposition** : un ciel fabriqué par code (une grande sphère vue de l'intérieur, ivoire en haut, charbon en bas, en `MeshBasicMaterial`) passé à `fromScene`, une fois au chargement : aucun fichier. Le paquet en fournit le patron exact : `three/addons/environments/ColorEnvironment.js` (sphère `BackSide` en `MeshBasicMaterial`, faite pour `fromScene`). Non testé.
- Les PMREM ont changé en r181 et r187, `RoomEnvironment` en r183 : les réglages d'un tutoriel ancien ne donnent plus le même rendu. [Migration]
- **Limite** : le reflet d'environnement montre le ciel, pas les façades ni les lampes. Le vrai reflet d'écran (`SSRPass`) est retiré en r188, sans remplaçant pour `WebGLRenderer`. [three.md § 1] Le reflet d'une lampe dans une flaque ne vient que d'une vraie `PointLight` (reflet du matériau Standard), pas d'une lampe cuite.
- Coût : non mesuré. La fabrication du PMREM est faite une fois ; ensuite, des lectures de texture en plus par pixel du sol.

## 7. Pluie

- Faits : avec WebGL, une ligne fait toujours un pixel de large (`linewidth` est ignoré). [P `src/materials/LineBasicMaterial.js` l. 64-67] `PointsMaterial` dessine des carrés (`size`, `sizeAttenuation`, `map`), pas des traits. [P `PointsMaterial.js`, `ShaderLib/points.glsl.js`] `InstancedMesh` demande une matrice (16 nombres) par goutte. [three.md § 10]
- **Proposition, non testée** : un seul `LineSegments` de 3 000 traits (6 000 sommets, un appel de dessin), `LineBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false })`, embrumé par défaut. Chaque image, le processeur fait tomber les gouttes et les replie dans une boîte d'environ 30 × 20 × 30 m centrée sur la caméra, puis `geometry.attributes.position.needsUpdate = true`. Poser `frustumCulled = false` (propriété de `Object3D`, [P]) car la boîte englobante ne suit pas.
- Masquer sous un toit : three ne fournit rien. **Proposition** : une grille des hauteurs de toit du quartier (une valeur par mètre carré, sortie de Blender) ; une goutte qui passe sous la hauteur de sa case est renvoyée en haut. La pluie s'arrête alors sur les toits et tombe par la verrière brisée. Non testé.
- Coût : un appel de dessin et une boucle de 3 000 gouttes par image ; non mesuré.

## 8. Étalonnage des couleurs

- `EffectComposer` est toujours fourni et sans marque d'obsolescence : aucun `@deprecated` dans `examples/jsm/postprocessing/` ni `examples/jsm/shaders/`. [P] Imports : `three/addons/postprocessing/EffectComposer.js`, `RenderPass.js`, `ShaderPass.js`, `OutputPass.js`, `LUTPass.js` ; LUT par `three/addons/loaders/LUTCubeLoader.js`, `LUT3dlLoader.js`, `LUTImageLoader.js`. [P] Il n'existe pas pour `WebGPURenderer`. [three.md § 1]
- `new EffectComposer(renderer, renderTarget?)` : sans cible fournie, il crée une cible `HalfFloatType` **sans anticrénelage**. [P `EffectComposer.js` l. 72] Pour le garder : lui passer `new THREE.WebGLRenderTarget(l, h, { type: THREE.HalfFloatType, samples: 4 })`. Non testé.
- `OutputPass` applique `renderer.toneMapping`, `toneMappingExposure` et la conversion vers `renderer.outputColorSpace` ; il se place en dernier. [P `OutputPass.js`], [Manuel `post-processing`, `how-to-use-post-processing`]
- `new LUTPass({ lut, intensity })`, `lut` étant une `Data3DTexture`. [P `LUTPass.js`] « Noirs légèrement verts, hautes lumières peu saturées » se calcule : la table peut être fabriquée par code, sans fichier (jugement de l'auteur).
- **Nouveau, dans le cœur** : `renderer.setEffects([passe, …])`. Il exige `new WebGLRenderer({ outputBufferType: THREE.HalfFloatType })` (ou `FloatType`) ; `antialias: true` n'est pas exigé, il donne seulement 4 échantillons à la cible ; la scène est rendue dans une cible interne multi-échantillonnée (4 échantillons si `antialias`), les effets s'enchaînent, puis ton et conversion de couleur sont appliqués seuls : `OutputPass` y est inutile (avertissement). [P `src/renderers/WebGLRenderer.js` l. 754-785, `src/renderers/webgl/WebGLOutput.js`] Le guide le cite comme remplaçant de `GammaCorrectionShader`. [Migration, 187 → 188] Le manuel ne le décrit pas encore. Testé par le relecteur dans un navigateur : `setEffects([LUTPass])` avec une table 2×2×2 qui échange rouge et vert rend bien `[0,255,0]`.
- Ordre : avec `setEffects`, la LUT reçoit des valeurs linéaires (la conversion vient après) ; avec le composeur, on choisit de la placer avant ou après `OutputPass`. Une LUT du commerce attend des valeurs d'écran. À régler à l'écran.
- Sans passe du tout :
  - `renderer.toneMapping = THREE.CustomToneMapping` et remplacement de la fonction `CustomToneMapping` dans `THREE.ShaderChunk.tonemapping_pars_fragment` : l'étalonnage tourne dans chaque matériau, sans image intermédiaire. [P `ShaderChunk/tonemapping_pars_fragment.glsl.js` l. 199, `src/constants.js`] Limites, avec le tampon 8 bits par défaut : la brume et le fond n'y passent pas (§ 3 ; les choisir déjà étalonnés), et le ton ne s'applique pas dans une cible de rendu. Avec `outputBufferType: HalfFloatType`, le ton est appliqué en passe finale sur toute l'image, brume et fond compris [P `WebGLOutput.js`] (vu par le relecteur avec ACES, non essayé avec `CustomToneMapping`).
  - `onBeforeCompile` sur chaque matériau : même limite, plus de code.
  - Filtre CSS sur le canvas : ne sait pas teinter seulement les noirs avec les fonctions simples ; absent des captures prises par le canvas. Coût non vérifié.
- Coût d'une passe plein écran en 1920×1080 : **non mesuré**. Ordre de grandeur certain : chaque passe relit et réécrit 2 millions de pixels, sur des cibles en demi-flottants.

## 9. Ombres rondes et lampes

- Faux ombrage du manuel : un plan sous le personnage, texture de tache en niveaux de gris, `MeshBasicMaterial` transparent avec `depthWrite: false`, opacité qui baisse quand le personnage monte (`lerp(1, .25, hauteur)`). Les ombres en temps réel redessinent la scène pour chaque lumière qui en projette. [Manuel `shadows` : `manual/pages/shadows.html`]
- Lampes ponctuelles : pas de plafond fixe dans le code ; le nombre de lampes est écrit dans le shader (`NUM_POINT_LIGHTS`) et chaque pixel de chaque matériau éclairé les parcourt toutes. [P `ShaderChunk/lights_fragment_begin.glsl.js` l. 81-89, `src/renderers/webgl/WebGLProgram.js` l. 225] Changer le nombre de lampes recompile les shaders : garder un nombre fixe.
- **Proposition** : les lampes sodium sont fixes → les cuire dans la lightmap (coût nul à l'affichage), et garder 2 à 4 vraies `PointLight` sans ombre là où les goules et les flaques doivent les recevoir. Le chiffre est un jugement, à confirmer au bouton de mesure. Unités : candelas, `decay = 2`. [three.md § 3]

## 10. Compression des GLB

Mesures sur le coin de rue d'essai (3 788 triangles) [Exp2 ; gzip niveau 9 et brotli par Node] :

| Fichier | Brut | gzip | brotli |
|---|---|---|---|
| A, sans compression | 228 Ko | 43 Ko | 26 Ko |
| A, Draco | 35 Ko | 30 Ko | 29 Ko |
| A, Meshopt | 85 Ko | 23 Ko | 18 Ko |
| C (2 UV), sans compression | 139 Ko | 40 Ko | 18 Ko |
| C, Draco | 9 Ko | 6 Ko | 6 Ko |
| C, Meshopt | 45 Ko | 14 Ko | 12 Ko |

- Options de l'exportateur : `export_draco_mesh_compression_enable` (+ niveaux de quantification), `export_meshopt_compression_enable`, `export_meshopt_extension` (`EXT_` ou `KHR_meshopt_compression`), et un passage par `gltfpack` (`export_use_gltfpack`). [B] Les deux bibliothèques sont livrées avec Blender 5.3. [Exp1]
- Décodeurs à servir : Draco = `draco_decoder.wasm` 192 Ko + enveloppe 58 Ko + `DRACOLoader` (**81 Ko en gzip**) ; Meshopt = `meshopt_decoder.module.js` 29 Ko (**8 Ko en gzip**), branché par `loader.setMeshoptDecoder(MeshoptDecoder)`. [P `examples/jsm/libs/`, mesure gzip] `GLTFLoader` lit aussi `KHR_mesh_quantization` sans décodeur. [P `GLTFLoader.js` l. 658]
- **Conclusion** : l'hébergeur compresse déjà (gzip ou brotli) et ramène le fichier brut à 18–43 Ko. Sur cet échantillon, Draco gagne au mieux une trentaine de Ko et coûte 81 Ko de décodeur. **Rien pour E3.** Au quartier entier, Meshopt (8 Ko) se rentabilise le premier ; à rejouer à E6. Non vérifié : que l'hébergeur retenu compresse bien les `.glb`.

## 11. Mesurer

- `renderer.info.render` : `calls`, `triangles`, `frame` ; `renderer.info.memory` : `geometries`, `textures` ; `renderer.info.programs`. [P `src/renderers/webgl/WebGLInfo.js`]
- Par défaut les compteurs repartent de zéro à chaque `renderer.render()` (`info.autoReset = true`). Avec un composeur, chaque passe appelle `render()` : on ne lit que la dernière passe. Mettre `renderer.info.autoReset = false` et appeler `renderer.info.reset()` une fois par image, avant `composer.render()`. [P `WebGLRenderer.js` l. 554-558, 1755] Vérifié par le relecteur : le même piège existe avec `setEffects`, et même sans effet dès que `outputBufferType` est en demi-flottant avec un ton actif (3 maillages : `calls = 1`, `triangles = 1` ; avec `autoReset = false` et `reset()` : 5 appels, 8 triangles).
- Un maillage par matériau = un appel de dessin : fusionner dans Blender ce qui partage un matériau (`object.join`, testé [Exp2]).

## 12. À ne pas utiliser dans ces zones (r179 → r188)

| À éviter | Depuis | À la place |
|---|---|---|
| `SSRPass`, `SSAOPass`, `GTAOPass`, `SAOPass`, `TAARenderPass`, `SavePass` | retirés r188 | rien pour le reflet d'écran ; occlusion cuite ; `SSAARenderPass` |
| `GammaCorrectionShader` | retiré r188 | `OutputPass` ou `renderer.setEffects()` |
| `ACESFilmicToneMappingShader`, `ExposureShader`, `BlendShader` | retirés r188 | aucun remplaçant cité par le guide ; `renderer.toneMapping` pour le ton |
| `ProgressiveLightMap` | retiré r188 | lightmap cuite dans Blender |
| `LightProbe` | obsolète r188 | `scene.environment` |
| `CubeUVReflectionMapping` | retiré r187 | PMREM par `PMREMGenerator` |
| `RGBELoader` | r180 | `HDRLoader` |
| `PREF_IMG_PX_SIZE` de `uv.lightmap_pack` (Blender) | absent en 5.3 | `PREF_MARGIN_DIV` |
| `Material.use_nodes`, `World.use_nodes` (Blender) | à retirer en 6.0 | ne pas les écrire |

Sources : [Migration] ; [B] ; le reste de [three.md § 12] reste valable.

## Recommandation pour E3

Géométrie commune aux trois : un GLB sans compression, « Y Up », objets fusionnés par matériau. Les poids GLB ci-dessous viennent d'un coin de rue d'essai plus pauvre que le vrai (boîtes, 3 788 triangles) : compter le poids **par triangle**.

### A, aplats cuits

- Blender : matières en couleur unie ; sol découpé au mètre, murs découpés là où une ombre doit se lire ; un seul attribut `BYTE_COLOR`/`CORNER` ; cuisson `DIFFUSE` + `{'DIRECT','INDIRECT','COLOR'}` vers `VERTEX_COLORS` ; export `export_vertex_color='ACTIVE'`, `export_texcoords=False`, `export_normals=False`.
- three : `MeshBasicMaterial({ vertexColors: true })` partagé ; `FogExp2` ; `scene.background` de la couleur de brume ; aucune lumière.
- Poids : de 19 à 60 octets par triangle brut selon le découpage des ombres et les normales (60 = essai avec normales, 228 Ko pour 3 788 triangles ; 40 sans normales ; 19 mesurés par le relecteur sur la recette exacte, 3 212 triangles), environ **11 octets par triangle servi en gzip** sur l'essai ; à remesurer sur le vrai coin. Aucune image.
- Quartier : la lumière cuite dépend des voisins, donc chaque module posé porte ses propres couleurs : le poids suit **le nombre total de triangles du quartier**, pas les quinze modules. Neuf fois la surface de l'échantillon ≈ 2 Mo brut, 0,4 Mo servi, à densité égale.
- Coût par image : le plus bas des trois (pas de lumière, pas de texture, une passe). Non mesuré.
- Risques : ombres floues à la taille du découpage ; plus on découpe, plus le fichier grossit ; un module déplacé doit être recuit.

### B, matières répétées

- Blender : mêmes modules, UV à l'échelle du monde, matériaux nommés sans image ; cuisson `AO` dans l'attribut de couleur ; export `export_vertex_color='ACTIVE'`, UV et normales gardés.
- three : six textures de couleur 512 px chargées à part (`RepeatWrapping`, `SRGBColorSpace`, anisotropie 4 à 8) ; `MeshLambertMaterial({ map, vertexColors: true })` par matière ; `HemisphereLight` + `DirectionalLight` sans ombre ; `FogExp2` ; ombres rondes du manuel.
- Poids : GLB du même ordre que A. Textures : les six de l'échantillon, réduites à 512 px en JPEG qualité 82, pèsent de 24 à 82 Ko pièce, **334 Ko en tout** (`docs/ASSETS.md`), payés une fois.
- Quartier : ici les modules se réutilisent vraiment si l'occlusion est cuite module par module, isolé : poids = quinze modules + les textures, indépendant de la surface. Si l'occlusion est cuite quartier assemblé, même règle que A.
- Coût par image : une lecture de texture et deux lumières par pixel. Non mesuré.
- Risques : répétition visible sur les grandes surfaces ; sans ombres portées, le décor paraît plat (c'est ce que C corrige).

### C, pluie et sol mouillé

- Blender : B + couche `UVLumiere` (`smart_project`, deux couches d'UV seulement) ; cuisson `DIFFUSE` + `{'DIRECT','INDIRECT'}` vers une image 1024, lampes sodium comprises, lumières baissées pour ne pas saturer ; enregistrement en WebP q85 ; les flaques sont des polygones plats à part, d'une matière `flaque`.
- three : décor en `MeshBasicMaterial({ map, lightMap })` par matière, sans `vertexColors` (`lightMap.channel = 1`, `SRGBColorSpace`, `lightMapIntensity` à régler depuis π) : il ignore les lumières de la scène, la lightmap les remplace (§ 2, correction de la relecture) ; flaques en `MeshStandardMaterial` sombre et lisse ; `HemisphereLight` et `DirectionalLight` de B gardées, qui n'éclairent plus que les goules, les barricades et les flaques (lesquelles, comme tout objet mobile sous une lightmap, ne passent pas dans les ombres cuites) ; `scene.environment` fait par `PMREMGenerator.fromScene` d'un ciel codé, `environmentIntensity` vers 0,3 ; pluie en un `LineSegments` ; 2 à 4 `PointLight` orange ; étalonnage par `renderer.setEffects([lutPass])`, repli sur `EffectComposer` avec cible à 4 échantillons, ou sur `CustomToneMapping` si la passe coûte trop.
- Poids : B + lightmap 1024 (**72 Ko en WebP, 151 Ko en JPEG**). Le GLB peut être celui de B (son occlusion de sommets n'est pas lue en C) ; exporté sans couleurs pour C seul, il serait plus léger (« C (2 UV) » du § 10).
- Quartier : la lightmap suit la surface. À densité égale (environ 11 pixels par mètre au sol dans l'essai), neuf images 1024 ≈ 0,7 Mo en WebP et environ 50 Mo de mémoire graphique (calcul). Les modules restent réutilisables pour la géométrie, mais chaque module posé a besoin de ses propres UV de lumière : soit le quartier est exporté assemblé (poids selon les triangles, comme A), soit les UV de lumière sont un fichier par emplacement. À trancher sur l'échantillon.
- Coût par image : le plus haut (deux lectures de texture par pixel du décor, matériau Standard et environnement sur les flaques, lampes, une à deux passes plein écran, pluie). Non mesuré : c'est le traitement à passer au bouton de mesure.
- Risques : chaîne de fabrication la plus longue (35 s de cuisson par image 1024 sur l'essai, coutures aux bords d'îlots) ; reflets du ciel seulement ; lightmap figée, donc défenses mobiles et cloisons cassables hors de la texture, comme le dit le plan.

### Faisabilité avec `WebGLRenderer` 0.188

Les trois traitements sont atteignables sans changer de moteur. Seul manque : le vrai reflet du décor dans les flaques (reflet d'écran retiré en r188). Remplaçant : reflet d'un ciel fabriqué + reflet direct de quelques vraies lampes.

### Écart avec le plan V3

La densité de brume 0,009 du plan laisse voir à plus de 90 m (§ 3). Si « brume épaisse qui masque le lointain » est le but, essayer 0,02 à 0,025 sur l'échantillon, et vérifier depuis B que les goules se détachent.

## Non vérifié

- Tout ce qui se juge à l'écran ou se mesure dans un navigateur : coûts par image, appels de dessin réels, aspect des trois traitements, `flipY` de la lightmap, ordre de la LUT, PMREM d'un ciel codé, pluie et masque de toit, anticrénelage du composeur, `MeshBasicMaterial` + `lightMap` sur le vrai coin (essayé dans un navigateur sur un plan d'essai le 2026-12-25 ; reste à voir sur le vrai coin).
- Poids des textures 512 px (aucun téléchargement fait), gain de KTX2, débruitage de cuisson.
- Texte exact des licences : à relire sur les pages citées ; la page du manuel Blender sur l'export glTF n'a pas pu être lue (403), les options viennent de Blender lui-même.
- Depuis quelle version existe `setEffects`.
- Compression des `.glb` par l'hébergeur.

## Relectures

- **2026-12-25, sceptique : FAIL.** Un bloquant : la recette C comptait la lumière plusieurs fois (« B sans la directionnelle sur le décor » est inapplicable, les lumières ne s'excluent pas par objet ; hémisphère, environnement et occlusion des sommets s'ajoutaient à une lightmap qui les contient déjà). Corrigé ci-dessus : décor de C en `MeshBasicMaterial({ map, lightMap })`, flaques seules en Standard (§ 2, § 4, § 6, recette C). Onze mineurs, tous reportés dans le texte (forme exacte de l'appel de cuisson, deux couples et non quatre, octets par triangle, poids des textures, `antialias` non exigé par `setEffects`, compteurs avec `setEffects`, shaders retirés sans remplaçant, essais faits par le relecteur, `ColorEnvironment`, ton en demi-flottant). Vérifié sans défaut par le relecteur, dans le paquet et dans un navigateur : lignes citées de three 0.188, formule et chiffres de la brume, `lightMap.channel` et π, `setEffects` et `EffectComposer` avec `LUTPass`, retraits de r188, poids des décodeurs et du tableau du § 10, les deux pièges d'export de `COLOR_0`, licences d'ambientCG et de Poly Haven.
- **2026-12-25, vérification limitée n° 1 : PASS.** Constat levé, essai fait dans un navigateur (three 0.188) : `MeshBasicMaterial({ map, lightMap })` rend les mêmes valeurs avec ou sans lumières et environnement ; texel blanc à `lightMapIntensity = π` = la `map` ; `lightMap.channel = 1` lu ; l'attribut `color` ignoré sans `vertexColors`. Trois mineurs, reportés (flaques hors des ombres cuites, même limite pour goules et barricades, « non vérifié » précisé).
