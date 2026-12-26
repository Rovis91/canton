# Animer la goule sans animateur : Blender 5.3 par script, three 0.188

- **Date** : 2026-12-25
- **Versions vérifiées** : Blender 5.3.1 (build du 2026-12-08), exportateur glTF `io_scene_gltf2` 5.3.43 livré avec lui ; `three` 0.188.0 installé dans `node_modules` ; Node 24.19.0.
- **Méthode** : trois expériences lancées ce jour (scripts Blender sans interface, lecture du JSON des GLB, banc de mesure Node), lecture du code du paquet `three` et de l'exportateur, guide de migration de three, pages de licence des bibliothèques. **Rien n'a été affiché** : ni image rendue par Blender, ni page dans un navigateur. Tout ce qui touche à l'aspect (qualité des poids, raideur, lisibilité) reste à voir à l'œil.
- Les scripts sont dans le dossier temporaire `C:\Users\antoi\AppData\Local\Temp\claude\s\540973918458\scratchpad\recherche-anim\` (`sonde.py`, `sonde2.py`, `goule.py`, `lire-glb.mjs`, `banc.mjs`) ; ce dossier peut disparaître, les appels utiles sont recopiés ici.

Abréviations des sources :

- **[B]** expérience Blender 5.3.1 en `--background --factory-startup` (résultat imprimé par le script).
- **[RNA]** texte de description intégré à Blender 5.3.1, lu par `bl_rna` / `get_rna_type()` (c'est la référence Python de la version installée).
- **[X]** code de l'exportateur : `C:\Program Files\Blender Foundation\Blender 5.3\5.3\scripts\addons_core\io_scene_gltf2\` (chemin donné).
- **[G]** JSON des GLB produits, lu par `lire-glb.mjs`.
- **[P]** fichier du paquet `three@0.188.0` (chemin donné). **[N]** expérience Node `banc.mjs` sur ce paquet.
- **[Migration]** <https://github.com/mrdoob/three.js/wiki/Migration-Guide> (sections 178 → 179 à 187 → 188, lues ce jour).
- **[L]** page de licence lue ce jour (adresse donnée).

## 1. Blender 5.3 sans interface : ce qui marche

### Fabriquer le corps

- **Modificateur Skin** (un sommet par articulation, une arête par os, un rayon par sommet) : `ob.modifiers.new("Skin", "SKIN")`, rayons par `mesh.skin_vertices[0].data[i].radius = (r, r)`, racine par `.use_root = True` : marche. [B]
- Appliquer un modificateur : `bpy.ops.object.modifier_apply(modifier="Skin")` marche **à condition de donner l'objet** par `with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):`. [B]
- `bpy.ops.object.skin_armature_create(modifier="Skin")` (« Create an armature that parallels the skin layout » [RNA]) :
  - sans objet actif : **échec**, `RuntimeError: Operator bpy.ops.object.skin_armature_create.poll() failed, context is incorrect` ; [B]
  - dans le même `temp_override` : `{'FINISHED'}`, crée l'armature, les groupes de sommets et un modificateur Armature ; les 42 sommets sont pesés. [B]
  - mais les os s'appellent `Bone`, `Bone.00`, `Bone.01`… : inutilisable pour écrire des clips par nom. [B]
- **Armature écrite à la main** : `bpy.data.armatures.new`, objet lié à la scène, rendu actif, `bpy.ops.object.mode_set(mode="EDIT")`, `arm.edit_bones.new(nom)` avec `head`, `tail`, `parent`, puis `mode_set(mode="OBJECT")` : marche en `--background`. [B]
- **Poids automatiques** : sélectionner le maillage et l'armature, armature active, `bpy.ops.object.parent_set(type="ARMATURE_AUTO")` : `{'FINISHED'}`, tous les sommets pesés (100/100, puis 380/380 avec une subdivision). Marche aussi par `temp_override(object=…, active_object=…, selected_objects=[…], selected_editable_objects=[…])`. [B]
- Primitives jointes (`primitive_uv_sphere_add` ×2 puis `bpy.ops.object.join()`) + `ARMATURE_AUTO` : marche aussi. [B]
- **Retenu** : une seule table d'os (nom, tête, queue, parent, rayon) qui fabrique à la fois le maillage Skin et l'armature nommée, puis `ARMATURE_AUTO`. Résultat mesuré pour 12 os : 100 sommets et **184 triangles** ; avec un modificateur Subdivision de niveau 1 : 380 sommets et **744 triangles**. [B]
- Avertissement de l'exportateur au premier export : `WARNING: Mesh goule is not valid, and may be exported wrongly`. Il vient de `blender_object.data.validate()` appelé par l'exportateur, qui corrige le maillage au passage [X `blender/exp/nodes.py`, l. 305-310]. `mesh.validate()` appelé juste après l'application du Skin rendait pourtant `False` (rien à corriger) [B] : la correction porte donc sur l'état après le parentage. Le GLB se charge dans three [N]. Cause trouvée par le relecteur du 2026-12-25 : les poids automatiques produisent un poids supérieur à 1 (`Vertex 99 deform group 9 has invalid weight 1.027873`) ; un `me.validate()` placé **après** `parent_set` le corrige et fait taire l'avertissement.

### Le modèle de données des animations en 5.3

- Toutes les Actions sont « à couches » : `is_action_layered` vaut toujours vrai ; `is_action_legacy` n'est vrai que pour une Action vide (« Since Blender 4.4 actions are automatically updated to layered actions »). [RNA `Action`], [B]
- Une Action contient des **slots** (`action.slots`) : le slot dit quelle partie de l'Action anime quel bloc de données ; son `identifier` est le nom affiché précédé de deux lettres selon le type (`OBsquelette` pour un objet). [RNA `ActionSlot.identifier`], [B]
- Limites actuelles : une seule couche par Action, une seule bande par couche (« Currently an Animation can only have at most one layer », « a layer can only have one strip »). [RNA `ActionLayers.new`, `ActionStrips.new`]
- **Ce que ça change pour un script** :
  - **Rien pour poser des clés** : `anim_data.action = bpy.data.actions.new(nom)` puis `pose_bone.keyframe_insert("rotation_euler", frame=f)` crée tout seul le slot `OB<nom de l'objet>` et l'assigne (`anim_data.action_slot`). Vérifié sur cinq Actions à la suite. [B]
  - **Lire les courbes a changé** : `action.fcurves` n'existe plus — `AttributeError: 'Action' object has no attribute 'fcurves'`. À la place : `action.layers[0].strips[0].channelbag(action.slots[0]).fcurves`, ou les aides `bpy_extras.anim_utils.action_get_channelbag_for_slot` / `action_ensure_channelbag_for_slot`. [B]
  - Une bande NLA porte aussi un slot (`strip.action_slot`), rempli tout seul par `track.strips.new(nom, début, action)`. [B], [RNA `NlaStrip.action_slot`]
- Entre deux clips, remettre les os au repos (position 0, rotation 0, échelle 1) avant de poser les clés du suivant : sinon la pose du clip précédent traîne dans la scène. À l'export, l'option `export_reset_pose_bones` (vraie par défaut) s'en charge (« This is needed when some bones are not keyed on some animations »). [RNA]

### L'exportateur glTF de 5.3 : noms exacts des options

Liste lue par `bpy.ops.export_scene.gltf.get_rna_type().properties` (116 propriétés). Celles qui comptent ici, avec leur valeur par défaut : [B], [RNA]

| Option | Défaut | Rôle (description de Blender) |
|---|---|---|
| `export_animations` | `True` | exporter les animations |
| `export_animation_mode` | `'ACTIONS'` | `ACTIONS` (« actives and on NLA tracks, as separate animations »), `ACTIVE_ACTIONS`, `BROADCAST`, `NLA_TRACKS`, `SCENE` |
| `export_anim_single_armature` | `True` | « Export all actions, bound to a single armature. WARNING: Option does not support exports including multiple armatures » |
| `export_force_sampling` | `True` | échantillonne toutes les animations |
| `export_frame_step` | `1` | pas d'échantillonnage, en images |
| `export_frame_range` | `False` | limite à la plage de lecture de la scène |
| `export_anim_slide_to_zero` | `False` | fait commencer chaque clip à 0 s (« useful for looping animations ») |
| `export_negative_frame` | `'SLIDE'` | images négatives glissées ou coupées (`CROP`) |
| `export_optimize_animation_size` | `True` | retire les clés en double |
| `export_optimize_animation_keep_anim_armature` | `True` | garde un canal minimal par os |
| `export_reset_pose_bones` | `True` | remet les os au repos entre deux Actions |
| `export_rest_position_armature` | `True` | pose de repos de l'armature = pose de repos des joints |
| `export_skins` | `True` | exporte le skinning |
| `export_influence_nb` | `4` | nombre d'os par sommet ; `export_all_influences` (`False`) : « Models may appear incorrectly in many viewers » |
| `export_def_bones` | `False` | seulement les os déformants |
| `export_armature_object_remove` | `False` | retire le nœud de l'armature |
| `export_extras` | `False` | propriétés personnalisées → `extras` du glTF |
| `export_yup` | `True` | +Y vers le haut |
| `export_nla_strips`, `export_merge_animation`, `export_nla_strips_merged_animation_name`, `export_action_filter`, `export_bake_animation`, `export_current_frame`, `export_sampling_interpolation_fallback` | — | existent, non utilisées ici |

Ce que donnent ces options sur la même créature (12 os, 184 triangles, 5 Actions, sans plaque ; avec la plaque ajoutée ensuite au script, 1 940 octets de plus) : [B], [G]

| Variante | Clips dans le GLB | Poids |
|---|---|---|
| `ACTIONS`, Actions seulement créées (`use_fake_user`), une seule assignée, rien en NLA | **les 5, à leur nom** (`frappe`, `marche`, `mort`, `signal`, `touche`) | 67 348 octets |
| `ACTIONS`, chaque Action rangée dans une piste NLA | les 5, identiques | 67 348 |
| `NLA_TRACKS`, mêmes pistes | les 5, identiques | 67 348 |
| `ACTIVE_ACTIONS` | un seul clip, nommé « Animation » | 33 352 |
| `ACTIONS` + `export_force_sampling=False` | les 5, en `CUBICSPLINE`, seulement les canaux réellement animés (11 pour la marche au lieu de 36) | 35 772 |
| `ACTIONS` + `export_optimize_animation_size=False` | les 5, toutes les clés | 103 004 |
| `ACTIONS` + `export_frame_step=2` | les 5, mais `frappe` (9 images) finit à 0,267 s au lieu de 0,300 | 64 220 |
| même chose avec 744 triangles | les 5 | 119 820 |

- Par défaut, chaque clip porte 36 canaux (position, rotation, échelle pour chacun des 12 os), en `LINEAR` ou `STEP`, une clé par image. Les animations pèsent ici 12 820 octets de binaire sur 67 348 ; le JSON pèse 37 476 octets, surtout à cause des 180 canaux décrits. [G]
- **Piège du départ à l'image 1** : un clip dont les clés vont de l'image 1 à 7 sort de 0,033 s à 0,233 s. Avec `export_anim_slide_to_zero=True`, il sort de 0 à 0,200 s. [G] Poser les clés à partir de l'image 0 **et** mettre l'option.
- Durée d'un clip = images / `scene.render.fps` (30 images/s dans l'essai : 30 images → 1,000 s). [B], [G]
- Le GLB contient 1 `skin` de 12 joints, les attributs `POSITION NORMAL JOINTS_0 WEIGHTS_0` ; même quand Blender pèse jusqu'à 6 os par sommet (cas subdivisé), le fichier n'a qu'un jeu `JOINTS_0` (4 influences). [G], [B]
- Une propriété personnalisée posée sur l'objet armature (`ao["vitesse_marche"] = 0.4379`) sort dans `extras` avec `export_extras=True` et arrive dans three dans le `userData.vitesse_marche` **du nœud de l'armature** (`gltf.scene.getObjectByName(<nom de l'armature>)`), ni sur `gltf.scene` ni sur le maillage ; avec `export_armature_object_remove=True` elle disparaît. [G], [N], [P `examples/jsm/loaders/GLTFLoader.js`, l. 2419]
- **Pièce rigide sur un os** : `plaque.parent = armature ; plaque.parent_type = "BONE" ; plaque.parent_bone = "torse"` (puis remettre `matrix_world`) → dans le GLB, le nœud `plaque` est un enfant du joint `torse`. [B], [G]
- La page du manuel Blender sur l'export glTF (`docs.blender.org/manual/en/5.3/addons/import_export/scene_gltf2.html`) a répondu 403 à l'outil de lecture : **non lue**. Les descriptions ci-dessus viennent du programme installé.

## 2. three 0.188 : jouer les clips

- Chargement : `GLTFLoader.parse` lit le GLB de Blender 5.3 sans rien d'autre ; `gltf.animations` contient 5 `AnimationClip` nommés, de 36 pistes chacun, durées 0,300 / 1,000 / 0,800 / 0,400 / 0,233 s. [N]
- **Noms des os** : le chargeur passe chaque nom par `PropertyBinding.sanitizeNodeName`, qui remplace les espaces par `_` et **supprime** les caractères `[ ] . : /`. Un os `av_bas.G` de Blender s'appelle donc `av_basG` dans three. Nommer les os sans point ni espace. [P `examples/jsm/loaders/GLTFLoader.js`, l. 3840 ; `src/animation/PropertyBinding.js`, l. 3 et 188]
- **Copies** : `import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'` ; `SkeletonUtils.clone(source)` (un seul argument ; le module exporte `retarget`, `retargetClip`, `clone`). [P `examples/jsm/utils/SkeletonUtils.js`]
  - Vérifié sur 30 copies : géométrie partagée, matériau partagé, squelette et os propres à chaque copie, matrices inverses des os partagées. [N]
  - `Object3D.clone()` seul ne suffit pas : `SkinnedMesh.copy` garde `this.skeleton = source.skeleton`, donc toutes les copies suivraient le même squelette. [P `src/objects/SkinnedMesh.js`, `copy`]
- **Mixer** : un `new THREE.AnimationMixer(copie)` par créature ; `mixer.clipAction(clip, optionalRoot, blendMode)` ; `mixer.update(deltaEnSecondes)` à chaque image ; `stopAllAction()`, `uncacheRoot(root)`. [P `src/animation/AnimationMixer.js`]
- **Action** (valeurs par défaut lues dans le code) : `loop = LoopRepeat`, `repetitions = Infinity`, `timeScale = 1`, `weight = 1`, `clampWhenFinished = false`. Méthodes : `play()`, `stop()`, `reset()`, `setLoop(mode, repetitions)`, `fadeIn(durée)`, `fadeOut(durée)`, `crossFadeTo(actionQuiEntre, durée, warp = false)`, `crossFadeFrom(actionQuiSort, durée, warp = false)`, `setEffectiveTimeScale(v)`, `setDuration(durée)` (règle `timeScale = durée du clip / durée`), `syncWith(action)`, `warp()`, `halt()`. [P `src/animation/AnimationAction.js`]
- **Mort** : `action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play()` → après la fin, temps figé à 0,800 s, `paused` vrai, `enabled` vrai, et le mixer émet `'finished'` avec `e.action`. Vérifié. [N] Il existe aussi un événement `'loop'`. [P `AnimationAction.js`, l. 780, 833, 859]
- Rejouer une action à lecture unique : `action.reset().play()` (`reset` remet `paused = false`, `enabled = true`). [P `AnimationAction.js`, l. 202-205]
- `skeleton.update()` est appelé par le moteur, une fois par image et par squelette : rien à appeler soi-même. [P `src/renderers/webgl/WebGLObjects.js`, l. 48-56]
- **Texture d'os** : les matrices vont dans une texture flottante carrée de côté `max(4, ceil(sqrt(os × 4) / 4) × 4)` — 8×8 pixels pour 12 à 16 os ; le code n'a pas de plafond d'os fixe. Quatre os par sommet au plus (le shader lit `skinIndex.xyzw`). [P `src/objects/Skeleton.js`, l. 275-282 ; `src/renderers/shaders/ShaderChunk/skinbase_vertex.glsl.js`] `GLTFLoader` appelle `normalizeSkinWeights()`. [P `GLTFLoader.js`, l. 4012]
- **Le piège du maillage qui disparaît** :
  - le tri hors champ teste `object.boundingSphere` quand la propriété existe (c'est le cas de `SkinnedMesh`) ; si elle est `null`, elle est calculée **une seule fois**, dans la pose du moment ; [P `src/math/Frustum.js`, `intersectsObject`]
  - le code le dit : « If the skinned mesh is animated, the bounding sphere should be recomputed per frame » ; `computeBoundingSphere()` et `computeBoundingBox()` repassent tous les sommets par les os, côté processeur ; [P `src/objects/SkinnedMesh.js`, l. 104-160]
  - mesuré sur le GLB à 744 triangles : sphère de la géométrie au repos r = 0,450 m, sphère recalculée en pose de mort r = 0,349 m, centre déplacé (0,495 m et 0,408 m sur le GLB à 184 triangles) ; [N]
  - la sphère est dans le repère du maillage et `SkinnedMesh.copy` la clone : on peut la fixer une fois sur le modèle, avant les copies (`mesh.boundingSphere = new THREE.Sphere(centre, rayon)`), assez large pour tous les clips. Autre solution : `mesh.frustumCulled = false`. [P `Frustum.js`, `SkinnedMesh.js` `copy`] Coût de `computeBoundingSphere()` à chaque image, mesuré par le relecteur : **5,19 ms par image pour 30 créatures de 1 488 sommets** (Node), près d'un tiers d'une image : ne jamais la recalculer par image.
- **Instancier des maillages à squelette** :
  - `WebGLRenderer` : non. Le skinning est activé par `object.isSkinnedMesh === true`, l'instanciation par `isInstancedMesh`, et il n'y a qu'une texture d'os par objet. `InstancedMesh.js` et `BatchedMesh.js` ne contiennent aucune mention du skinning. [P `src/renderers/webgl/WebGLPrograms.js`, l. 211-215 et 339 ; `src/renderers/WebGLRenderer.js`, l. 2708-2722]
  - `Mesh.count` existe en 0.188 (« The number of instances of this mesh. Can only be used with WebGPURenderer »). [P `src/objects/Mesh.js`, l. 106-113] Non essayé ; le projet est en `WebGLRenderer`.
  - Aucun fichier de `src/` ni de `examples/jsm/` ne contient `InstancedSkinned`, `VertexAnimationTexture` ou `VAT`. [P, recherche par motif]
- **Pièce rigide sur un os** : un `Bone` est un nœud comme un autre ; le nœud `plaque` du GLB arrive comme enfant du joint. `SkeletonUtils.clone` part de `source.clone()`, récursif. [P `SkeletonUtils.js`, `clone`] Essayé par le relecteur dans un `WebGLRenderer` : après `SkeletonUtils.clone`, la plaque est l'enfant de l'os de sa propre copie et le suit. **Chaque plaque rigide ajoute un appel de dessin par créature** (30 copies avec une plaque : 60 appels) ; pour l'éviter, fondre les plaques dans le maillage à squelette, pesées à 100 % sur un os (piste non essayée).
- **Teinter une seule copie** : les copies partagent le matériau [N] ; le skinning se décide par objet, pas par matériau [P `WebGLPrograms.js`, l. 339]. On peut donc préparer deux ou trois matériaux communs (normal, signal, touché) et changer `mesh.material` de la seule copie concernée. Essayé par le relecteur dans un `WebGLRenderer` avec 30 copies : seule la copie visée change de couleur, et elle se déforme toujours par son propre squelette.

## 3. Coût mesuré pour 30 créatures

Banc Node (`banc.mjs`), three r188, 3 000 images après 300 de chauffe, pas de 1/60 s, sur la machine du projet. Par image, pour les 30 créatures ensemble : `mixer.update` + `scene.updateMatrixWorld` + `skeleton.update`. [N]

| Cas | Temps par image |
|---|---|
| GLB de l'essai, 12 os, 1 clip | 0,21 ms |
| GLB de l'essai, 12 os, fondu marche/frappe relancé deux fois par seconde | 0,23 ms |
| squelette synthétique 15 os, 1 clip / 2 clips mélangés | 0,28 / 0,37 ms |
| squelette synthétique 25 os, 1 clip / 2 clips mélangés | 0,65 / 1,01 ms |

- Une image à 60 par seconde dure 16,7 ms : l'animation de 30 créatures en prend 1 à 6 %. Machine chargée, le relecteur a mesuré jusqu'à 0,5 ms à 12 os et de 0,5 à 2,8 ms à 25 os : « moins de 1 ms » tient pour les 12 à 16 os recommandés, pas pour 25.
- **Non mesuré** : le coût côté carte graphique (30 appels de dessin, 30 textures d'os envoyées, déformation des sommets), et tout chiffre dans un navigateur.

## 4. Les cinq moyens comparés

| Moyen | Par script seul | Licence | Poids | Coût pour 30 | Risque |
|---|---|---|---|---|---|
| 1. Squelette + clips écrits en Python dans Blender, `AnimationMixer`, `SkeletonUtils.clone` | **oui, prouvé de bout en bout** [B], [G], [N] | création propre | 67 Ko (184 triangles) à 120 Ko (744), 5 clips compris [G] | 0,2 à 1 ms par image [N] ; 30 appels de dessin | mouvement « sinus » un peu mécanique ; à juger à l'œil |
| 2. Squelette bougé par le code du jeu à chaque image | oui : un `Bone` se règle comme tout nœud [P] | création propre | même fichier sans les clips (environ 13 Ko de binaire et 27 Ko de JSON en moins [G]) | non mesuré ; pas de mixer, mais matrices et squelettes restent | les poses vivent dans le code du jeu : fondus, signal, mort à écrire à la main, sans `crossFadeTo` |
| 3. Pièces rigides, sans skinning | oui (parentage à un os prouvé [B], [G]) | création propre | non mesuré | un appel de dessin par pièce et par créature (8 pièces → 240), non mesuré | aspect d'insecte ou de machine : contraire à « créature » ; bon pour les plaques de blindage |
| 4a. Bases CC0 retravaillées | fichiers prêts, retouche par script possible | Quaternius : CC0 ou licence QAL selon le pack ; Kenney : CC0 ; KayKit : CC0 [L] | non mesuré | comme 1 | **on devine la provenance** ; contraire à la règle du projet « tout ce qui entre dans le jeu est une création propre » (`CLAUDE.md`) |
| 4b. Rig et animation automatiques | pas d'automatisation officielle trouvée pour Mixamo [L] | voir ci-dessous | — | comme 1 | pensés pour bipèdes ou quadrupèdes classiques |
| 5. Textures d'animation de sommets, instanciation | rien de prêt dans three 0.188 avec `WebGLRenderer` [P] | — | — | gain visé : moins de 1 ms [N] | travail de shader sur mesure (`ShaderMaterial` / `onBeforeCompile`, écartés par `docs/recherche/three.md`) |

Licences lues le 2026-12-25 : [L]

- **Quaternius** : chaque kit est CC0 ou sous licence QAL (indiqué sur sa page) ; usage commercial sans attribution ; QAL interdit la revente directe. <https://quaternius.com/faq.html> « Ultimate Monsters » (50 monstres animés) et « Animated Monster Pack » sont CC0 ; « Bestiary - Dungeon Monsters Kit » est sous QAL ; « Universal Animation Library » est CC0 et faite sur un squelette humanoïde. <https://quaternius.com/packs/ultimatemonsters.html>, <https://quaternius.com/packs/bestiarydungeonmonsterskit.html>, <https://quaternius.com/packs/universalanimationlibrary.html>
- **Kenney** : tous les assets des pages d'assets sont CC0. <https://kenney.nl/support> Les packs marqués « Animated » sont surtout des personnages et des animaux cubiques ; présence d'un squelette non indiquée sur les pages.
- **KayKit** : « Skeletons » et « Adventurers » sont CC0, riggés et animés, en FBX et glTF ; personnages humanoïdes. <https://kaylousberg.com/game-assets/characters-skeletons>
- **Mixamo** : compte Adobe gratuit ; personnages et animations libres de redevances, jeux compris ; et, mot pour mot, « the auto-rigger and animation libraries are for bipedal humanoids only ». <https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html> Aucune phrase officielle lue sur la redistribution des fichiers bruts ni sur une automatisation. **Inadapté** à une bête basse à quatre appuis.
- **Meshy** : sorties de l'offre gratuite en CC BY 4.0 (attribution obligatoire), propriété du client en offre payante ; rig pour bipèdes et quadrupèdes seulement. <https://www.meshy.ai/pricing>, <https://docs.meshy.ai/en/api/rigging-and-animation>
- **Tripo**, **DeepMotion** : offre gratuite réservée à l'usage non commercial. <https://www.tripo3d.ai/pricing>, <https://www.deepmotion.com/pricing-animate3d>
- **Rigify** est livré avec Blender 5.3 (`scripts\addons_core\rigify`, présent sur la machine [B]) avec des méta-rigs d'animaux (chat, cheval, loup…) [L <https://github.com/blender/blender/tree/blender-v5.3-release/scripts/addons_core/rigify>]. Il fabrique un rig, pas des mouvements. Non essayé.
- **Non lus** : la page de licence de Blender (<https://www.blender.org/about/license/>, barrage anti-robot), les conditions générales d'Adobe, les pages itch.io de KayKit, Cascadeur.

Le moyen 5 ne se justifie pas : l'animation de 30 créatures coûte entre 0,2 et 1 ms de processeur par image [N], et three 0.188 n'offre rien de prêt avec `WebGLRenderer` [P]. À rouvrir seulement si la mesure en jeu montre que les 30 appels de dessin pèsent.

## 5. Accorder la marche à la vitesse (pas de glissade)

- **Règle** : un pied posé au sol recule, par rapport au corps, à la vitesse du corps. Donc `vitesse de référence du clip = distance parcourue par le pied pendant l'appui / durée de l'appui`. Le script Blender la mesure et l'écrit dans le fichier : pour chaque image, `scene.frame_set(f)` puis `armature.matrix_world @ pose_bone.tail`. [B] En jeu : `marche.timeScale = vitesseRéelle / userData.vitesse_marche`. [P `AnimationAction.js`, `timeScale`]
- Le clip d'essai (pattes de 0,3 m, balancement de ±0,5 rad, cycle de 1 s) donne une course du pied de 0,219 m et 0,44 m/s de référence. [B] Le jouer à 4 m/s demanderait `timeScale` ≈ 9, soit 9 cycles par seconde : illisible. **Le clip doit être écrit pour la vitesse du jeu.**
- Calcul de l'auteur (géométrie, non vu à l'écran) pour la goule de 0,8 m à 4 m/s : avec une course du pied de 0,30 m, l'appui dure 0,30 / 4 = 0,075 s.
  - En trot (chaque patte au sol la moitié du temps) : cycle de 0,15 s, près de 7 cycles par seconde. Trop nerveux.
  - **En course par bonds** (chaque patte au sol un quart du temps, le reste en l'air) : cycle de 0,30 s, 1,2 m par bond. En l'air, un pied ne peut pas glisser. C'est l'allure à écrire.
- Blindée (1,4 m, 2,5 m/s) : même squelette agrandi de 1,75 ; course du pied 0,52 m, appui 0,21 s ; un trot de 0,42 s par cycle convient. Calcul de l'auteur.
- Le signal dure 0,4 s dans la règle du jeu : `signal.setDuration(0.4)` cale le clip dessus, quelle que soit sa longueur dans Blender. [P `AnimationAction.js`, `setDuration`]

## Recommandation

**Moyen 1 : maillage à squelette, clips écrits par script dans Blender, joués par `AnimationMixer`.** C'est le seul prouvé de bout en bout aujourd'hui, il pèse moins de 120 Ko, coûte moins de 1 ms par image pour 30 créatures, et garde tout dans un script relançable. Les plaques de la blindée sont des pièces rigides attachées aux os (moyen 3, pour ce seul usage).

Recette Blender (un script, relancé à chaque retouche) :

1. `bpy.ops.wm.read_factory_settings(use_empty=True)` ; `scene.render.fps = 30`.
2. Une table d'os : nom **sans point ni espace**, tête, queue, parent, rayon. Avant de la bête vers −Y de Blender (+Z du glTF). Un os `racine` au sol, `use_deform = False`.
3. Maillage : un sommet par articulation, une arête par os, `modifiers.new("Skin", "SKIN")`, rayons, `use_root`, éventuellement `SUBSURF` niveau 1 ; `modifier_apply` sous `temp_override(object=…, active_object=…, selected_objects=[…])`. L'aspect se choisit ici : en facettes, le GLB porte quatre fois plus de sommets (1 488 pour 744 triangles, 122 Ko) ; avec `me.shade_smooth()`, 374 sommets et 73 Ko (mesures du relecteur).
4. Armature par `edit_bones` depuis la même table ; `parent_set(type="ARMATURE_AUTO")`, puis `me.validate()`.
5. Pour chaque clip : os au repos, `bpy.data.actions.new(nom)`, `use_fake_user = True`, `anim_data.action = action`, clés par `pose.bones[nom].keyframe_insert(...)` **à partir de l'image 0**.
6. Mesurer la course du pied du clip de marche pendant son appui et la diviser par la durée de l'appui **de ce clip** (un quart de cycle pour la course par bonds, un demi pour le trot ; le script d'essai divisait par un demi-cycle, ce qui donnerait 2 m/s au lieu de 4 pour des bonds) ; l'écrire dans `armature["vitesse_marche"]`.
7. Plaques de la blindée : `parent_type = "BONE"`, `parent_bone = …`.
8. `bpy.ops.export_scene.gltf(filepath=…, export_format="GLB", export_yup=True, export_extras=True, export_animations=True, export_animation_mode="ACTIONS", export_anim_slide_to_zero=True)` ; laisser `export_force_sampling`, `export_frame_step`, `export_optimize_animation_size`, `export_influence_nb` à leurs défauts. Un seul squelette par fichier : un GLB pour la goule, un pour la blindée.
9. Contrôle automatique après export : lire le JSON du GLB et exiger 1 `skin`, le nombre de joints attendu, les clips attendus à leur nom, chacun commençant à 0 s.

Recette three :

1. `GLTFLoader.loadAsync` une fois par fichier ; clips rangés par nom ; fixer `boundingSphere` du `SkinnedMesh` du modèle (rayon large) avant toute copie.
2. Une réserve de 30 copies faites une fois par `SkeletonUtils.clone(gltf.scene)`, un `AnimationMixer` par copie, les actions créées d'avance par `clipAction`.
3. Marche : `LoopRepeat`, `timeScale = vitesse / userData.vitesse_marche`. Signal : `reset().setDuration(0.4).play()` avec `crossFadeFrom(marche, 0.1)`. Frappe : `LoopOnce`. Mort : `LoopOnce` + `clampWhenFinished`, puis retour à la réserve sur l'événement `'finished'`.
4. Signal et touche : changer `mesh.material` de la copie pour un matériau commun, le temps voulu.
5. Delta du mixer fourni par `Timer` (pas `Clock`). L'animation ne décide de rien : les durées (0,4 s de signal, moment du coup) restent dans la logique du jeu, qui tourne sans affichage.

Tailles conseillées (jugement de l'auteur, appuyé sur les mesures) :

- **12 à 16 os** : racine, bassin, torse, tête (une mâchoire si la frappe est une morsure), deux os par patte.
- **400 à 800 triangles** par goule (l'essai : 184 sans subdivision, 744 avec).
- Clips : `marche` (boucle, 0,30 s pour la goule ; 0,42 s pour la blindée), `signal` (0,4 s), `frappe` (0,3 s), `mort` (0,8 s). La touche : d'abord un simple éclair de matériau de 0,1 s ; un clip `touche` de 0,2 s seulement si l'œil le réclame.

À juger à l'œil par le porteur du projet, sur un échantillon affiché dans le jeu :

- la silhouette : « créature » ou « boudin » ? (le modificateur Skin fait des tubes arrondis) ;
- les plis aux articulations (poids automatiques jamais regardés) ;
- la course par bonds à 4 m/s : lisible, menaçante, sans pieds qui glissent ?
- le signal de 0,4 s : se voit-il à 10 m, de face ?
- la mort : tombe-t-elle de façon crédible, ou trop raide ?
- la blindée : même bête agrandie avec plaques, ou faut-il une silhouette à elle ?

Non vérifié :

- tout rendu à l'écran (Blender ou navigateur) ;
- le coût graphique ;
- le manuel en ligne de Blender 5.3 (403) et la licence de Blender ;
- l'agrandissement de 1,75 de la blindée (calcul seulement) ;
- la fin du guide de migration (les 19 000 derniers caractères, versions les plus anciennes, non lus).

## API à ne pas utiliser

| À éviter | Constat | À la place |
|---|---|---|
| `action.fcurves` (Blender) | `AttributeError` en 5.3.1 [B] | `action.layers[0].strips[0].channelbag(slot).fcurves`, ou `bpy_extras.anim_utils.action_get_channelbag_for_slot` |
| Opérateurs Blender sans contexte (`skin_armature_create`, `modifier_apply`) | `poll() failed, context is incorrect` [B] | `bpy.context.temp_override(object=…, active_object=…, selected_objects=[…])` |
| `skin_armature_create` pour le squelette du jeu | os nommés `Bone.00`… [B] | armature écrite par `edit_bones` |
| Os nommés avec un point ou un espace (`patte.G`) | nom changé par three [P] | `patte_G` |
| Clés à partir de l'image 1 | clip décalé de 0,033 s [G] | image 0 et `export_anim_slide_to_zero=True` |
| `export_frame_step=2` | fin de clip tronquée [G] | `1` (défaut) |
| `export_animation_mode="ACTIVE_ACTIONS"` | un seul clip « Animation » [G] | `"ACTIONS"` |
| `export_all_influences=True` | « Models may appear incorrectly in many viewers » [RNA] ; le shader de three lit 4 os [P] | `export_influence_nb=4` (défaut) |
| `Object3D.clone()` sur un modèle à squelette | squelette partagé entre copies [P] | `SkeletonUtils.clone` |
| `Mesh.count` avec `WebGLRenderer` | « Can only be used with WebGPURenderer » [P] | 30 copies |
| `InstancedMesh` / `BatchedMesh` pour des maillages à squelette | pas de skinning dans ces classes [P] | 30 `SkinnedMesh` |
| `Clock` pour le delta du mixer | obsolète depuis r183 [Migration] | `Timer` |
| Compter sur la sphère englobante automatique d'un `SkinnedMesh` animé | calculée une fois, dans la pose du moment [P] | sphère fixée large, ou `frustumCulled = false` |

Dans `src/animation/`, `Skeleton.js`, `SkinnedMesh.js`, `Bone.js`, `SkeletonUtils.js` et `GLTFLoader.js` de 0.188, aucune mention `deprecated`, `removed` ou `renamed` [P, recherche par motif] ; le guide de migration ne cite aucune rupture d'animation ou de skinning de r179 à r188, hors une ligne de r185 propre aux matériaux à nœuds (`positionLocal` et `SkinnedMesh`). [Migration]

## Relectures

- **2026-12-25, sceptique : PASS.** Aucun bloquant. Sept mineurs, reportés dans le texte : lissage et poids du fichier, cause de l'avertissement de l'exportateur et `validate()`, coût de `computeBoundingSphere()` mesuré, durée d'appui de la course par bonds, appels de dessin des plaques, chiffres précisés, nœud qui porte `vitesse_marche`. Vérifié par le relecteur : la recette Blender rejouée de bout en bout (1 `skin`, 12 joints, 5 clips nommés), les pièges de l'exportateur, les lignes citées de three 0.188, `SkeletonUtils.clone` contre `Object3D.clone`, et, dans un vrai `WebGLRenderer`, la plaque après copie, le changement de matériau d'une seule copie et la sphère fixée avant les copies. Non vérifié : pages en 403 (Mixamo, Kenney, Tripo), aspect, coût graphique.
