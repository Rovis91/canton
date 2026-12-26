# Objets 3D : images en couches, objets groupés, reflets (three 0.188, Blender 5.3)

- **Date** : 2026-12-25
- **Versions** : `three` 0.188.0 et `vite` 8.4.6, dernières versions stables ce jour (`npm view <paquet> version time.modified`) ; Blender 5.3.1.
- **Méthode** : pages officielles lues ce jour (par un agent, qui les a toutes chargées ; le guide de migration n'a été lu en entier que des versions 156 à 189) ; code du paquet installé (`node_modules/three`, noté **[P]**) ; page du lot ouverte dans un navigateur.
- **Ordre réel** : cette note a été écrite après le premier jet du code, et non avant comme le demande `WORKFLOW.md`. Les appels ont ensuite été vérifiés un par un ci-dessous ; aucun n'a dû changer.
- Cuisson, image de lumière, export glTF : `rendu-echantillon.md`, non repris ici.

## 1. Un seul programme pour tout le décor : `ShaderMaterial`

- Attributs et uniformes intégrés sont ajoutés au code (`position`, `uv`, `instanceMatrix`…) ; ne marche qu'avec `WebGLRenderer`. <https://threejs.org/docs/pages/ShaderMaterial.html>
- Le code est compilé en GLSL ES 3.00 (`#version 300 es`), `gl_FragColor` et `attribute` restent acceptés par des définitions. La page ne le dit pas : lu dans `src/renderers/webgl/WebGLProgram.js`. **[P]**
- `instanceMatrix` est déclaré par three quand l'objet est un `InstancedMesh`. `uv1`, `uv2` et `color` ne le sont que si la matière a une image ou des couleurs de sommet qui s'en servent : ici, déclarés à la main. **[P]**
- `#include <colorspace_fragment>` convertit la sortie vers l'espace de l'écran, ou n'y touche pas dans une cible de rendu. **[P]**
- Pourquoi pas `MeshBasicMaterial` avec `onBeforeCompile`, comme l'échantillon : la matière est lue par sommet dans un tableau d'images, l'usure mélange deux couches et l'eau reflète la scène ; il ne resterait rien de la matière d'origine.

## 2. Les matières : `DataArrayTexture`

- `new DataArrayTexture(données, largeur, hauteur, étages)`. Par défaut : filtres au plus proche, pas de mipmaps, `flipY` faux, `unpackAlignment` 1. Il faut donc demander `LinearFilter`, `LinearMipmapLinearFilter` et `generateMipmaps`. <https://threejs.org/docs/pages/DataArrayTexture.html>
- Depuis la version 170, `generateMipmaps` à vrai suffit, quel que soit le filtre. <https://github.com/mrdoob/three.js/wiki/Migration-Guide>
- Une image WebP ne dépasse pas 16 383 pixels de côté (constaté : l'écriture d'une bande de 18 432 px échoue dans Blender) : les couleurs sont empilées (768 × 16 128 pour 21 matières, le maximum), les reliefs rangés sur deux colonnes.
- Les couleurs sont stockées telles quelles et décodées dans le programme par une puissance 2,2 : approximation de la courbe sRGB, la même des deux côtés (`outils/blender/style/matieres.py` calcule ses moyennes ainsi).
- Agrandir une case d'une planche par `drawImage`, même avec un rectangle de départ, mélange le bord de la case voisine (constaté : première colonne à 82 au lieu de 107, une rayure dans le ciel). Découper d'abord la case par `createImageBitmap(image, x, y, l, h)`.
- `Image.decode()` a mis 7 s dans un onglet qui n'était pas au premier plan ; `fetch` puis `createImageBitmap` : 1,4 s jusqu'à la première image (navigateur intégré, fichiers sur la machine).

## 3. Les objets répétés : `BatchedMesh` (depuis le quartier entier)

- Un seul maillage pour les 151 modèles et leurs 2 700 poses environ : `new BatchedMesh(poses, sommets, indices, matière)`, puis `addGeometry` par modèle, `addInstance` et `setMatrixAt` par pose. Même matière pour tous, c'est la condition. <https://threejs.org/docs/pages/BatchedMesh.html>
- Il n'a pas d'attribut par exemplaire : le rectangle de lumière et la teinte de chaque pose sont dans une petite image de nombres, lue par le rang de la pose. **[P]**
- Ce qui est hors champ est écarté pose par pose par three ; ce qui est trop petit pour l'écran, par la page (`setVisibleAt`).
- Remplace les `InstancedMesh` du premier lot : un appel par modèle en aurait fait 151.

## 4. Le reflet : `CubeCamera`

- `update(moteur, scène)` rend la scène dans une cible à six faces ; l'exemple officiel prend `WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter })` et cache l'objet qui reflète pendant la prise. Rien d'obsolète. <https://threejs.org/docs/pages/CubeCamera.html>
- Ici : une prise au démarrage, puis une seule quand un réglage change. L'eau ne se reflète pas elle-même pendant la prise. Le reflet est ramené sur une boîte aux dimensions de la scène, sinon il glisse quand on marche.
- `WebGLCubeRenderTarget` ne marche pas avec `WebGPURenderer` (depuis la version 183). Sans effet tant que le jeu reste sur `WebGLRenderer`.

## 5. Tourner autour : `OrbitControls`

- `enableDamping` demande un `update()` à chaque image. <https://threejs.org/docs/pages/OrbitControls.html>

## 6. Export depuis Blender 5.3

- L'export glTF retourne le second nombre de **toutes** les couches d'uv (1 − v). Une couche qui porte des nombres (rang de matière, rang de teinte) doit être remise à l'endroit à la lecture ; oublié d'abord ici, toutes les teintes étaient fausses.
- Même valeurs, même fichier : deux fabrications donnent des GLB identiques à l'octet (`sha256sum`), une autre destruction un fichier différent.

- Depuis le quartier entier, l'exportateur de Blender n'est plus employé : `outils/blender/style/glb.py` écrit le fichier, en nombres courts (`KHR_mesh_quantization`, lue par `GLTFLoader` sans réglage). <https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_mesh_quantization> Pas de position : un millimètre. Un modèle de plus de 32 m ne tient pas, d'où le câble dessiné quatre fois plus petit.

## 7. Migration 186 → 188

Rien dans le guide ne touche `ShaderMaterial`, `InstancedMesh`, `DataArrayTexture`, `CubeCamera`, `OrbitControls` ni `GLTFLoader`. Les changements de lumière (hémisphère, occlusion, sondes) ne concernent pas ce lot, qui n'a aucune lumière en direct.

Revue objets-3d.md : PASS le 2026-12-25, avant l'ajout des paragraphes sur `BatchedMesh`, la découpe des planches et `glb.py`
