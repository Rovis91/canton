# three 0.188.0 et les API web de l'étape E1

- **Date** : 2026-12-23
- **Version vérifiée** : `three` 0.188.0 (r188), publiée le 2026-12-21 (`npm view three version time.modified`). `@types/three` 0.188.0 existe.
- **Méthode** : `npm pack` des deux paquets, lecture du code et des types (aucun script lancé) ; doc officielle, guide de migration, notes de version et MDN lus ce jour. Aucun code n'a été exécuté : rien ici n'est testé dans un navigateur. MDN et le guide de migration ont été lus dans leur texte source (dépôts `mdn/content`, `mdn/browser-compat-data` et wiki de three), pas sur les pages affichées.

Abréviations des sources :

- **[P]** fichier du paquet `three@0.188.0` (chemin donné) ; **[T]** fichier de `@types/three@0.188.0`.
- **[Manuel]** `https://threejs.org/manual/#<page>` ; **[Doc]** `https://threejs.org/docs/pages/<Classe>.html`.
- **[LLM]** <https://threejs.org/docs/llms.txt> (consignes officielles de three pour la version 0.188.0).
- **[Migration]** <https://github.com/mrdoob/three.js/wiki/Migration-Guide> ; **[r188]** <https://github.com/mrdoob/three.js/releases/tag/r188>.
- **[MDN]** `https://developer.mozilla.org/en-US/docs/Web/API/<page>` ; les versions de navigateurs viennent des tableaux de compatibilité MDN.

## 1. Moteur de rendu : `WebGLRenderer` ou `WebGPURenderer`

- `WebGPURenderer` vise WebGPU et **se replie seul sur WebGL 2** si WebGPU manque ; l'option `forceWebGL: true` force ce repli. [Manuel `webgpurenderer`], [P `src/renderers/webgpu/WebGPURenderer.js`]
- Son état, mot pour mot dans le manuel : le moteur est « still in an experimental state », et selon la scène on peut rencontrer des fonctions manquantes ou de meilleures performances avec `WebGLRenderer`. [Manuel `webgpurenderer`, « Migration »]
- `WebGLRenderer` reste maintenu et « the recommended choice for pure WebGL 2 applications », mais ne recevra plus de grosses nouveautés : l'effort du projet va à `WebGPURenderer`. [Manuel `webgpurenderer`, « State of WebGLRenderer »]
- Consigne officielle : `WebGLRenderer` par défaut (mûr, compatibilité maximale) ; `WebGPURenderer` si l'on a besoin de TSL, de shaders de calcul, de matériaux à nœuds ou du nouveau post-traitement. [LLM, § 2]
- Non portés sur `WebGPURenderer` : `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile()`, `EffectComposer`. [Manuel `webgpurenderer`, « Migration »]
- Signe de la direction prise : r188 retire des passes WebGL (`GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `TAARenderPass`) ; pour les trois passes d'occlusion ambiante, le guide renvoie vers `WebGPURenderer`, pour `TAARenderPass` vers `SSAARenderPass`, et il ne donne aucun remplaçant à `SSRPass`. [Migration, 187 → 188]
- WebGPU dans les navigateurs : Chrome 113 (Windows, macOS, ChromeOS ; Linux depuis Chrome 144), Firefox 141 (Windows ; macOS Apple silicon depuis 145/147), Safari 26. [MDN `GPU`]
- **Pour E1 : `WebGLRenderer`.** Salle en blocs, 30 ennemis et aucun post-traitement n'utilisent rien de ce que seul `WebGPURenderer` apporte. Brume (`Fog`, `FogExp2`), ombres rondes (un plan texturé sous le personnage, [Manuel `shadows`]) et couleurs de sommets (`material.vertexColors`) sont dans le cœur des deux moteurs.
- Pour garder E3 libre : dans E1, ni `ShaderMaterial`, ni `onBeforeCompile`, ni `EffectComposer` ; création du moteur dans un seul module ; boucle par `setAnimationLoop` (commune aux deux). Le choix se rejoue à E3, sur mesure.
- Non vérifié : aucune comparaison de performance des deux moteurs sur notre scène.

## 2. Chemins d'import et `@types/three`

- Champ `exports` du paquet : `three`, `three/addons/*` (= `examples/jsm/*`), `three/webgpu`, `three/tsl`. `three/examples/jsm/*` reste exporté, mais toute la doc écrit `three/addons/...`. [P `package.json`], [Manuel `installation`]
- Exemples : `import * as THREE from 'three'` ; `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'`. Avec `WebGPURenderer` : `import * as THREE from 'three/webgpu'` et TSL depuis `three/tsl`. [Manuel `installation`, `webgpurenderer`]
- Installation recommandée : npm + outil de build, Vite cité. [Manuel `installation`]
- **`@types/three` reste nécessaire** : le paquet `three` ne contient aucun fichier `.d.ts` et n'a pas de champ `types` [P] ; le manuel renvoie aux types communautaires `three-types/three-ts-types` [Manuel `installation`]. `@types/three@0.188.0` couvre les mêmes chemins, `three/webgpu` et `three/tsl` compris. [T `package.json`, `build/`]
- À savoir : `@types/three` installe en dépendances `@dimforge/rapier3d-compat ~0.21.0`, `meshoptimizer`, `fflate`, `@tweenjs/tween.js`, `@types/stats.js`, `@types/webxr`, et déclare `typeScriptVersion: "5.6"` (version minimale). [T `package.json`] La version de Rapier du jeu se décide dans sa propre note.

## 3. Couleurs et unités de lumière

- `ColorManagement.enabled` vaut `true` par défaut ; l'espace de travail est Linear-sRGB. [P `src/math/ColorManagement.js`], [Manuel `color-management`]
- `WebGLRenderer.outputColorSpace` vaut `SRGBColorSpace` par défaut ; `toneMapping` vaut `NoToneMapping`. [Doc `WebGLRenderer`], [P `src/renderers/WebGLRenderer.js`]
- Couleurs hexadécimales et CSS : converties automatiquement de sRGB. **Couleurs de sommets : à fournir en Linear-sRGB.** Textures de couleur : `texture.colorSpace = SRGBColorSpace` à poser soi-même (défaut `NoColorSpace`), sauf via `GLTFLoader` qui le fait. [Manuel `color-management`], [P `src/textures/Texture.js`, `examples/jsm/loaders/GLTFLoader.js`]
- Lumières : `intensity` vaut 1 par défaut. `PointLight` et `SpotLight` sont en candelas, avec `decay = 2` ; `power` est en lumens. Le manuel utilise 150 pour une `PointLight`. [P `src/lights/PointLight.js`, `SpotLight.js`], [Manuel `lights`]
- Nouveau en r188 : `AmbientLight` et `HemisphereLight` ajoutent des reflets sur `MeshStandardMaterial` et `MeshPhysicalMaterial` ; régler l'ambiance sur cette version. [Migration, 187 → 188]
- Obsolète : `PCFSoftShadowMap` (r182 selon [Migration] ; le code dit « @deprecated since r186 », [P `src/constants.js`] ; utiliser `PCFShadowMap`, désormais doux) ; `LightProbe` (r188, n'éclaire plus). [Migration]
- Disparus : `outputEncoding`, `useLegacyLights`, `physicallyCorrectLights` (0 occurrence dans `build/`). [P]

## 4. Boucle de rendu

- `renderer.setAnimationLoop(callback)` est la voie conseillée, plutôt que `requestAnimationFrame` à la main. [Doc `WebGLRenderer`]
- **`Clock` est obsolète depuis r183** et écrit un avertissement dans la console ; utiliser **`Timer`**, dans le cœur depuis r179. [P `src/core/Clock.js`], [Migration, 182 → 183 et 178 → 179]
- API de `Timer` : `update(timestamp?)` une fois par image (on lui passe l'argument du callback), puis `getDelta()` et `getElapsed()` en secondes ; `connect(document)` évite un delta énorme au retour d'un onglet caché ; `setTimescale()`, `reset()`, `dispose()`. [P `src/core/Timer.js`], [Doc `Timer`]
- Pas de temps fixe : three n'en fournit pas (`Timer` ne donne qu'un delta). L'accumulateur est à écrire dans la logique du jeu, sans three, ce qui sert aussi la simulation sans affichage du cahier § 5. [P `src/core/Timer.js`]
- `requestAnimationFrame` suit en général la fréquence de l'écran et s'arrête dans un onglet en arrière-plan : plafonner le delta. [MDN `Window/requestAnimationFrame`]

## 5. Vue à la première personne et verrou de la souris

- `PointerLockControls` : `import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'` ; `new PointerLockControls(camera, domElement)`. Propriétés `isLocked`, `pointerSpeed` (défaut 1 ; rotation = mouvement × 0,002 × `pointerSpeed`), `minPolarAngle`, `maxPolarAngle`. Méthodes `lock(unadjustedMovement = false)`, `unlock()`, `getDirection()`. Événements `lock`, `unlock`, `change`. [P `examples/jsm/controls/PointerLockControls.js`], [Doc `PointerLockControls`]
- Deux limites lues dans le code : `lock()` ne traite pas la promesse de `requestPointerLock` (un refus de `unadjustedMovement` devient une erreur non gérée), et `pointerlockerror` fait un `console.error`. Les deux heurtent le critère « 0 erreur dans la console ». `moveForward()` et `moveRight()` déplacent la caméra directement, hors physique : à ne pas utiliser. [P, même fichier]
- `unadjustedMovement: true` coupe l'accélération souris du système. Support : Chrome 88+ (Windows, macOS, ChromeOS ; **pas Linux**), Firefox 152+, Safari 18.4+. Sur plateforme non prise en charge, la promesse est rejetée avec `NotSupportedError` : redemander alors un verrou simple. [MDN `Element/requestPointerLock`, `Pointer_Lock_API`]
- `requestPointerLock` exige un geste de l'utilisateur. Juste après une sortie par Échap, un nouvel appel échoue même avec un geste : le bouton « Reprendre » doit gérer `pointerlockerror`. La promesse n'existe que depuis Chrome 92 et Safari 18.4 : prévoir un retour `undefined`. [MDN `Element/requestPointerLock`]
- Pause : `pointerlockchange` est émis sur `document` à chaque verrouillage ou libération (Échap compris) ; tester `document.pointerLockElement`. [MDN `Document/pointerlockchange_event`, `Pointer_Lock_API`] Le verrou est aussi relâché quand la fenêtre ou l'onglet perd le focus. [<https://www.w3.org/TR/pointerlock-2/>]
- **Conseil : gérer le verrou soi-même** (une quarantaine de lignes) : `requestPointerLock({ unadjustedMovement: true })` avec le repli de MDN, `pointerlockchange` pour la pause, `mousemove` avec `movementX/Y` appliqués à un `Euler` d'ordre `'YXZ'` comme le fait l'addon. Sensibilité du joueur = notre équivalent de `pointerSpeed`.

## 6. Touches par position physique

- `KeyboardEvent.code` désigne la touche physique, sans effet de la disposition du clavier ; MDN donne l'exemple d'un jeu « WASD (ZQSD on AZERTY) ». [MDN `KeyboardEvent/code`]
- **Confirmé** : `"KeyW"` = « w on a US keyboard. Labelled z on an AZERTY (e.g., French) keyboard » ; de même `"KeyA"` = Q et `"KeyQ"` = A sur AZERTY. [<https://www.w3.org/TR/uievents-code/>]
- `code` ne dit pas quelle lettre est gravée sur la touche : pour l'afficher au joueur, il faut `KeyboardEvent.key`. [MDN `KeyboardEvent/code`]

## 7. Chargement glTF

- `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'` ; `const gltf = await new GLTFLoader().loadAsync(url)` ; l'objet à ajouter est `gltf.scene` (un `Group`). `loadAsync(url, onProgress)` vient de `Loader`. [P `examples/jsm/loaders/GLTFLoader.js`, `src/loaders/Loader.js`], [T `examples/jsm/loaders/GLTFLoader.d.ts`]
- **GLB non compressé : rien d'autre à brancher.** `DRACOLoader`, `KTX2Loader` et le décodeur Meshopt ne servent que si le fichier utilise ces extensions ; sinon le chargeur lève une erreur explicite (« No DRACOLoader instance provided », etc.). [P, même fichier]
- Format recommandé par three : glTF (`.glb` ou `.gltf`). [Manuel `loading-3d-models`]
- Unités : glTF est en mètres, +Y vers le haut, repère main droite, face avant vers +Z. [<https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html>] three a +Y vers le haut par défaut (`Object3D.DEFAULT_UP`) et n'impose aucune unité : « 1 unité = 1 m » est notre convention, alignée sur glTF. [P `src/core/Object3D.js`]
- Blender 5.3 : l'option « Y Up » exporte selon la convention glTF ; la compression Draco est une case de l'export, à laisser décochée. [<https://docs.blender.org/manual/en/5.3/addons/import_export/scene_gltf2.html>]
- Un attribut `COLOR_0` du fichier active `vertexColors` sur le matériau, sans code. [P, même fichier]
- Draco ou Meshopt (géométrie) et KTX2 (textures) deviennent utiles quand le poids compte : budget de 15 Mo, étape E6. Il faudra alors servir les décodeurs de `examples/jsm/libs/draco` et `examples/jsm/libs/basis` comme fichiers statiques. `DRACOLoader.setDecoderConfig()` est obsolète (r185), `KTX2Loader.detectSupportAsync()` aussi (r181). [P], [Migration]
- Non vérifié : le chargement réel, dans three 0.188, d'un GLB sorti de Blender 5.3.

## 8. Son

- `const listener = new THREE.AudioListener(); camera.add(listener);` puis `const son = new THREE.Audio(listener);` et `son.setBuffer(await new THREE.AudioLoader().loadAsync(url));`. Ensuite `setVolume()`, `setPlaybackRate()`, `play(delay?)`, `stop()`. `PositionalAudio` pour un son placé dans la scène. [P `src/audio/Audio.js`, `src/loaders/AudioLoader.js`], [T `src/audio/Audio.d.ts`]
- Piège pour le tir : `play()` sur un `Audio` déjà en lecture ne joue rien et écrit un avertissement. Pour des tirs rapprochés, plusieurs `Audio` qui partagent le même tampon. [P `src/audio/Audio.js`, méthode `play`]
- Geste utilisateur : un contexte audio créé hors geste naît `suspended` ; règle des navigateurs : « Create or resume context from inside a user gesture ». three n'appelle jamais `resume()` (0 occurrence dans `src/`) : appeler `listener.context.resume()` dans le clic qui lance la partie. [MDN `Web_Audio_API/Best_practices`], [P]
- Formats : MP3 est lu par tous les grands navigateurs ; Ogg (Vorbis, Opus) n'est lu par Safari que depuis 18.4. [<https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_codecs>, <https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers>] Les exemples de three sont en `.ogg`. [P]
- WAV en PCM linéaire : les pages MDN ci-dessus ne le confirment que pour Firefox. caniuse le donne lu par Chrome 8+, Firefox, Safari 4+ et Edge 12+ [<https://caniuse.com/wav>], pour la balise `<audio>`. **Non vérifié** pour `decodeAudioData` : à prouver en jouant le son dans le navigateur à E1 (critère de la spec).
- Conseil E1 : WAV pour les sons courts, sous cette réserve ; repli MP3 si le son ne joue pas. Compression décidée à E6.
- Non vérifié : ces tableaux MDN décrivent la balise `<audio>` ; que `decodeAudioData` (utilisé par `AudioLoader`) accepte exactement les mêmes formats n'est écrit sur aucune page lue.

## 9. Tir instantané : ce que three propose

- `new THREE.Raycaster(origine, direction, near = 0, far = Infinity)` ; `set(origine, direction)` ; `setFromCamera(new Vector2(0, 0), camera)` pour le centre de l'écran ; `intersectObjects(objets, recursive)` rend les impacts **triés du plus proche au plus loin**, avec `distance`, `point`, `object`, `face`, et `instanceId` ou `batchId` pour les maillages instanciés. `far` borne la portée, `layers` filtre les cibles. [Doc `Raycaster`], [T `src/core/Raycaster.d.ts`]
- Coût : sphère englobante, puis boîte englobante, puis tous les triangles de chaque maillage ; pas de structure d'accélération dans le cœur. [P `src/objects/Mesh.js`, méthode `raycast`]
- Limite pour Canton : ce rayon lit la scène affichée, alors que la logique doit tourner sans affichage (cahier § 5). Le lancer de rayon côté physique relève de la note sur Rapier.

## 10. Trente ennemis à l'écran

- `InstancedMesh(geometry, material, count)` : même géométrie et même matériau, un seul appel de dessin. `setMatrixAt(i, m)` puis `instanceMatrix.needsUpdate = true` ; `setColorAt()` ; `computeBoundingSphere()` après déplacement. [Doc `InstancedMesh`], [P `src/objects/InstancedMesh.js`]
- `BatchedMesh(maxInstanceCount, maxVertexCount, maxIndexCount, material)` : même matériau, géométries différentes. `addGeometry()`, `addInstance()`, `setMatrixAt()`, `setVisibleAt()`, `deleteInstance()`. [Doc `BatchedMesh`]
- Aucune des deux classes n'est marquée expérimentale ou obsolète dans la doc 0.188. [Doc]
- **30 `Mesh` simples** : la doc ne donne aucun seuil ; son exemple de lenteur porte sur environ 19 000 objets. [Manuel `optimize-lots-of-objects`] Jugement de l'auteur, non vérifié par mesure : 30 appels de dessin suffisent à E1, et gardent un objet par ennemi. À confirmer par le bouton de mesure et `renderer.info.render.calls`. [Doc `WebGLRenderer`, `.info`]

## 11. Mesure

- Rendu en 1920×1080 quelle que soit la fenêtre : le ratio de pixels vaut 1 par défaut (ne pas appeler `setPixelRatio(devicePixelRatio)` dans ce mode) ; `renderer.setSize(1920, 1080, false)` fixe le tampon à `largeur × ratio` et, avec `false`, ne touche pas au style du canvas. Contrôle par `renderer.getDrawingBufferSize()`. Mettre `camera.aspect = 16 / 9` puis `updateProjectionMatrix()`. [P `src/renderers/WebGLRenderer.js`, `setSize` et `setPixelRatio`], [Manuel `responsive`]
- Non vérifié : la règle CSS qui affiche ce canvas à la taille de la fenêtre sans le déformer ; à valider à l'écran.
- Nom de la carte graphique : three ne le donne pas. `renderer.info` ne contient que `memory`, `render`, `programs`, et le paquet ne cite jamais `WEBGL_debug_renderer_info`. [P `src/renderers/webgl/WebGLInfo.js`]
- Le lire soi-même : `const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');` puis `gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)`. L'extension peut être absente selon les réglages de vie privée (désactivée dans Firefox avec `privacy.resistFingerprinting`), et le tableau de compatibilité la note pour Firefox « Deprecated, and may be removed in a future release ». Traiter `null` et écrire « inconnue » dans le journal. [MDN `WEBGL_debug_renderer_info`] Repli possible sans l'extension : `gl.getParameter(gl.RENDERER)`, **non vérifié**.
- Avec WebGPU : `adapter.info` (`vendor`, `architecture`, `device`, `description`, chaînes parfois vides). [MDN `GPUAdapterInfo`] Non vérifié : un accès public à l'adaptateur par l'API de three.
- Fréquence de l'écran : aucune propriété de `Screen` ne la donne. [MDN `Screen`] `requestAnimationFrame` suit « en général » le rafraîchissement de l'écran : l'estimer par la médiane des intervalles entre images, et l'écrire dans le journal. [MDN `Window/requestAnimationFrame`]
- Conséquence du seuil du cahier (image en retard = plus de 20 ms) : sur un écran à 50 Hz, chaque image arrive à 20 ms, à la limite du seuil. Calcul de l'auteur.

## 12. Ruptures et obsolescences, r179 à r188

Source unique : [Migration]. Seules les lignes qui touchent E1 à E3.

- **r179** : `Timer` passe dans le cœur (plus d'import en addon).
- **r180** : `RGBELoader` devient `HDRLoader`.
- **r181** : méthodes `renderAsync()`, `clearAsync()`, etc. de `WebGPURenderer` obsolètes (`await renderer.init()` ou `setAnimationLoop`). Matériaux PBR rugueux un peu plus clairs. Documentation refaite, en anglais seulement.
- **r182** : `PCFSoftShadowMap` obsolète avec `WebGLRenderer`.
- **r183** : **`Clock` obsolète, utiliser `Timer`**. `PostProcessing` devient `RenderPipeline` (WebGPU).
- **r184** : `FileLoader.load()` ne renvoie plus rien.
- **r185** : `DRACOLoader.setDecoderConfig()` obsolète. `Object3D.updateWorldMatrix()` respecte `matrixWorldNeedsUpdate` : avec `matrixAutoUpdate = false`, le lever à la main. `Matrix3.translate/scale/rotate` obsolètes.
- **r186** : `Object3D` gagne `dispose()` (appeler `super.dispose()` dans nos classes dérivées). `Source` devient `TextureSource`. `PCFSoftShadowMap` retiré de `WebGPURenderer`.
- **r187** : `setViewport()` et `setScissor()` ne multiplient plus par le ratio de pixels quand une cible de rendu est active. `iridescenceThicknessRange` obsolète.
- **r188** : `AmbientLight` et `HemisphereLight` ajoutent des reflets ; occlusion ambiante atténuée sur les surfaces claires ; `LightProbe` obsolète ; `Object3D.DEFAULT_MATRIX_AUTO_UPDATE` et `DEFAULT_MATRIX_WORLD_AUTO_UPDATE` obsolètes ; `GammaCorrectionShader`, `GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `TAARenderPass`, `Water2`, `ProgressiveLightMap` retirés.
- Les avertissements d'obsolescence durent 10 versions ; r189 est en cours et ne touche pas E1 à ce jour.

## Recommandation pour E1

1. `three` 0.188.0 et `@types/three` 0.188.0, versions exactes ; imports `three` et `three/addons/...`.
2. `WebGLRenderer`, réglages de couleur par défaut, boucle par `setAnimationLoop`. Ni `ShaderMaterial`, ni `onBeforeCompile`, ni `EffectComposer`, pour que E3 puisse encore passer à `WebGPURenderer`.
3. `Timer` (jamais `Clock`) pour le delta d'affichage ; logique du jeu à pas fixe dans notre code, sans three.
4. Verrou de la souris géré par nous : `unadjustedMovement` avec repli, pause sur `pointerlockchange`, reprise qui supporte un refus.
5. Touches lues par `KeyboardEvent.code` (`KeyW`, `KeyA`, `KeyS`, `KeyD`).
6. Module d'arcade en GLB non compressé, « Y Up », 1 unité = 1 m, chargé par `GLTFLoader.loadAsync`.
7. Son par `AudioListener`, `Audio`, `AudioLoader` ; `listener.context.resume()` dans le clic de démarrage ; plusieurs `Audio` pour le tir ; fichiers WAV en PCM linéaire, lecture à prouver dans le navigateur (§ 8).
8. Trente `Mesh` simples pour les ennemis ; `InstancedMesh` seulement si la mesure le demande.
9. Bouton de mesure : `setSize(1920, 1080, false)` sans ratio de pixels, nom de carte par `WEBGL_debug_renderer_info` avec repli « inconnue », fréquence estimée par la médiane des intervalles.

## API à ne pas utiliser (obsolètes)

| À éviter | Depuis | À la place |
|---|---|---|
| `Clock` | r183 | `Timer` |
| `PCFSoftShadowMap` | r182 selon le guide, r186 dans le code (WebGL) ; retiré r186 (WebGPU) | `PCFShadowMap` |
| `LightProbe`, `LightProbeGenerator`, `LightProbeHelper` | r188 | `Scene.environment` ou, avec `WebGLRenderer`, `LightProbeGridWebGL` |
| `Object3D.DEFAULT_MATRIX_AUTO_UPDATE`, `DEFAULT_MATRIX_WORLD_AUTO_UPDATE` | r188 | `matrixAutoUpdate` par objet |
| `Matrix3.translate()`, `.scale()`, `.rotate()` | r185 | `makeTranslation()`, `makeScale()`, `makeRotation()` |
| `Source` | r186 | `TextureSource` |
| `MeshPhysicalMaterial.iridescenceThicknessRange` | r187 | `iridescenceThicknessMinimum`, `iridescenceThicknessMaximum` |
| `DRACOLoader.setDecoderConfig()` | r185 | rien (WASM par défaut) |
| `KTX2Loader.detectSupportAsync()` | r181 | `detectSupport()` |
| `RGBELoader` | r180 | `HDRLoader` |
| `renderAsync()`, `clearAsync()`, `hasFeatureAsync()`… (`WebGPURenderer`) | r181 | versions synchrones après `await renderer.init()` |
| `PostProcessing` (`WebGPURenderer`) | r183 | `RenderPipeline` |
| `GammaCorrectionShader`, `GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `TAARenderPass` | retirés r188 | `OutputPass` ; `SSAARenderPass` pour `TAARenderPass` ; nœuds TSL avec `WebGPURenderer` pour l'occlusion ambiante ; aucun remplaçant donné pour `SSRPass` |
| `outputEncoding`, `useLegacyLights`, `physicallyCorrectLights` | absents du paquet | `outputColorSpace` ; unités physiques par défaut |
| WebGL 1 | r163 | WebGL 2 |

Revue note de recherche : FAIL le 2026-12-23 (lecture du WAV affirmée sans que les pages citées le disent). Corrigé ci-dessus.

Revue note de recherche : PASS le 2026-12-23, à la deuxième passe. Mineurs laissés ouverts :

- § 11 : `renderer.getDrawingBufferSize()` exige un `Vector2` cible en argument ;
- § 8 : que plusieurs `Audio` partagent un tampon est vrai, mais sourcé par MDN `AudioBufferSourceNode`, pas par le fichier cité ;
- § 8 : la page MDN `Audio_codecs` dit encore Vorbis « No » pour Safari ; seule la page `Containers` porte le 18.4+ ;
- § 1 : WebGPU dans Chrome 144 sous Linux est limité à certaines cartes Intel ;
- § 7 : « three n'impose aucune unité » est une convention, que `Object3D.js` ne prouve pas.
