# Trois goules humaines animées, trente à l'écran : par quel moyen

- **Date** : 2026-12-25
- **Question** : quel est le moyen le plus sûr d'obtenir trois humains animés (la goule de base, la sprinteuse, la brute), ressemblants aux planches du porteur autant que possible, à trente à l'écran, dans le budget de poids, avec des droits propres, sans modeleur ni animateur ?
- **Versions de référence** : Blender 5.3.1 et son exportateur glTF, `three` 0.188.0 installé dans `node_modules` (mêmes versions que `animation-creature.md`, qui reste valable pour toute la chaîne squelette → GLB → `AnimationMixer` et n'est pas refait ici).
- **Méthode** : recherche documentaire seulement. Pages officielles lues ce jour (liste ci-dessous), code du paquet `three` installé, notes du dépôt. **Rien n'a été téléchargé, aucun script Blender lancé, rien affiché.** Tout ce qui touche à l'aspect et au rythme des images est une supposition tant que les essais de la fin ne sont pas faits.
- Les planches du porteur ne sont pas dans le dépôt : la ressemblance est jugée d'après leur description (cahier § 8, `DECISIONS.md` du 2026-12-25).

> **Depuis le 2026-12-25 (réponses du porteur à la page de direction)** : rien n'est acheté et aucun modèle 3D tout fait n'est téléchargé. La recommandation de cette note (corps de Quaternius) et son repli (Meshy) tombent donc. Restent utiles : les mesures (os, triangles, poids), ce que three 0.188 permet, la piste MakeHuman / MPFB (un générateur de corps, pas un modèle tout fait : à faire accepter par le porteur, non essayée), et la question des mouvements, qui ne sont pas des modèles. On fabrique d'abord la seule goule de base. Une nouvelle recherche est à faire avant la spec du second échantillon.

## Sources

Toutes lues le 2026-12-25. **[Lu]** = page ouverte et lue ; **[Second]** = fait rapporté par un tiers, la page d'origine n'ayant pas pu être lue ; **[P]** = fichier du paquet `three@0.188.0` installé ; **[Dépôt]** = note du dépôt.

Corps, vêtements, animations libres :

- **[Q-UBC]** <https://quaternius.com/packs/universalbasecharacters.html> [Lu]
- **[Q-UAL1]** <https://quaternius.com/packs/universalanimationlibrary.html> [Lu]
- **[Q-UAL2]** <https://quaternius.com/packs/universalanimationlibrary2.html> [Lu]
- **[Q-Tenues]** <https://quaternius.com/packs/modularcharacteroutfitsfantasy.html> [Lu]
- **[Q-FAQ]** <https://quaternius.com/faq.html> [Lu] ; **[Q-QAL]** <https://quaternius.com/license.html> [Lu]
- **[Godot-UAL1]** <https://store.godotengine.org/asset/quaternius/universal-animation-library/> [Lu]
- **[80lv-1]** <https://80.lv/articles/get-your-hands-on-over-120-ready-to-use-game-animations> [Lu] ; **[80lv-2]** <https://80.lv/articles/get-this-animation-asset-library-with-over-130-diverse-items> [Lu] ; **[DP]** <https://digitalproduction.com/2026/02/10/130-animations-one-rig-zero-drama/> [Lu]
- **[Cinevva-25]** <https://app.cinevva.com/blog/2026-05-10-open-world-browser-part-25-universal-characters> et **[Cinevva-17]** <https://app.cinevva.com/blog/2026-05-01-open-world-browser-part-17-animations-and-search> [Lu] : carnet d'un développeur qui emploie ces fichiers dans three.js. Source seconde, un seul auteur.
- **[M2M]** <https://mesh2motion.org/> et <https://github.com/scottpetrovic/mesh2motion-app> [Lu]
- **[MH-Licence]** <https://static.makehumancommunity.org/about/license.html> [Lu] ; **[MH-Packs]** <https://static.makehumancommunity.org/assets/assetpacks.html> [Lu] ; **[MPFB-Rig]** <https://static.makehumancommunity.org/mpfb/docs/characters/rig.html> [Lu] ; **[MPFB-Proxy]** <https://static.makehumancommunity.org/mpfb/docs/assets/concept_proxymeshes.html> [Lu] ; **[MPFB-Début]** <https://static.makehumancommunity.org/mpfb/docs/getting_started.html> [Lu] ; **[MPFB-2.0.17]** <https://static.makehumancommunity.org/mpfb/releases/release_2017.html> [Lu] ; **[MPFB-Git]** <https://github.com/makehumancommunity/mpfb2> [Lu]
- **[Mixamo-Forum]** <https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400> et <https://community.adobe.com/questions-617/creation-of-an-open-source-game-repository-with-mixamo-animations-568796> [Lu] : forum d'Adobe, réponses de membres, pas d'Adobe.

Modèles générés depuis une image :

- **[Meshy-Prix]** <https://www.meshy.ai/pricing> [Lu] ; **[Meshy-CGU]** <https://www.meshy.ai/terms-of-use> [Lu] (la page affiche « Last Updated: January 1, 2027 », date postérieure au jour de lecture) ; **[Meshy-API]** <https://docs.meshy.ai/en/api/image-to-3d>, <https://docs.meshy.ai/en/api/multi-image-to-3d>, <https://docs.meshy.ai/en/api/rigging-and-animation>, <https://docs.meshy.ai/en/api/pricing> [Lu]
- **[Rodin-Prix]** <https://hyper3d.ai/pricing> [Lu] (la page affichait « Prices can't be shown right now »)
- **[Hunyuan-Licence]** <https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2.1/main/LICENSE> [Lu]
- **[TRELLIS2]** <https://github.com/microsoft/TRELLIS.2> [Lu]
- **[UniRig]** <https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md> [Lu]

Affichage et compression :

- **[Doc-Skel]** <https://threejs.org/docs/pages/module-SkeletonUtils.html> ; **[Doc-Batched]** <https://threejs.org/docs/pages/BatchedMesh.html> ; **[Doc-Skinned]** <https://threejs.org/docs/pages/SkinnedMesh.html> [Lu]
- **[gltfpack]** <https://meshoptimizer.org/gltf/> [Lu]
- **[IM2]** <https://github.com/agargaro/instanced-mesh> [Lu]
- **[Dépôt]** `docs/recherche/animation-creature.md`, `mesures-e3.md`, `rendu-echantillon.md`, `three.md`.

**Pages qui ont refusé la lecture (403, barrage anti-robot ou coupure) et ne sont donc pas des sources** : les trois pages itch.io de Quaternius (contenu exact des versions gratuites, tailles, prix), les deux pages OpenGameArt des bibliothèques d'animations, `blender.org/download/demo-files` et le wiki Blender des « Human Base Meshes », `extensions.blender.org` (fiche de MPFB), la FAQ Mixamo d'Adobe (lue le même jour par `animation-creature.md`, pas relue), `mocap.cs.cmu.edu`, la page de prix de Tripo, `kenney.nl`. Ce que ces pages auraient dit est rangé dans « Non vérifié ».

## 1. Corps de base libres

### Quaternius, « Universal Base Characters » (août 2025)

- Licence affichée sur la page du kit : **CC0** (« Free to use in personal, educational and commercial projects. (CC0 License) »). [Q-UBC]
- Six corps : proportions « Superhero », « Regular », « Teen », homme et femme ; vingt coiffures ; **13 000 triangles en moyenne** ; rig « Humanoid », déclaré compatible avec la « Universal Animation Library » ; formats FBX et glTF ; fichiers `.blend` seulement dans la version payante « Source ». [Q-UBC]
- Deux versions : « Standard », gratuite, qui contient « a portion of the kit » sans que la page dise laquelle ; « Source », payante, tout le kit et les `.blend`. [Q-UBC] Prix de « Source » : 19,99 $, zip « Standard » : 122 Mo [Second : résultat de recherche citant la page itch.io, non lue].
- L'auteur déclare : « none of the assets have any AI usage at all, this is all handmade by a human using Blender ». Aucune citation due. [Q-FAQ]
- **Point de vigilance sur la licence.** Le site publie aussi une « Quaternius Asset License (QAL) v1.0 », mise à jour le 2026-08-28, qui **interdit de redistribuer les fichiers eux-mêmes** (« Resell or redistribute the Assets themselves ») [Q-QAL]. La FAQ dit que chaque kit est soit CC0 soit QAL, que la licence est indiquée sur la page du kit **et dans un fichier `.txt` du téléchargement** [Q-FAQ]. Les quatre kits cités ici affichent CC0 sur leur page. Le fichier `.txt` du zip n'a pas été lu : à lire avant qu'un octet n'entre dans le dépôt public.
- Squelette : **65 os, noms et pose de repos façon mannequin d'Unreal Engine 5, les mêmes pour les corps, les tenues et les deux bibliothèques d'animations**, dont 15 os de doigts par main ; pose de repos en T ; les clips s'appliquent sans reciblage par un `AnimationMixer` [Second : Cinevva-25, Cinevva-17]. La page officielle ne donne ni le nombre ni les noms des os.
- Style : corps « prêts pour le jeu » semi-stylisés, pas des corps réalistes (jugement d'après les intitulés « Superhero / Regular / Teen » ; aucune image n'a été regardée).

### Quaternius, « Modular Character Outfits – Fantasy » (novembre 2025)

- CC0 affiché ; 12 tenues en 62 pièces, homme et femme, trois couleurs chacune ; compatibles avec les corps et les animations ci-dessus ; une partie gratuite, le reste en « Source ». La page ne nomme ni les tenues ni les pièces. [Q-Tenues]
- Tenues de style « fantasy » : sans doute pas cantonaises. Utile au mieux comme patron pour un pantalon, un gilet, des bottes. Supposition.

### MakeHuman / MPFB 2 (fabrique de corps humains dans Blender)

- Greffon Blender ; dernière version 2.0.17 du 2026-07-22 [MPFB-2.0.17] ; demande Blender 4.2 ou plus [MPFB-Git, MPFB-Début]. Compatibilité avec Blender 5.3 : non écrite sur les pages lues.
- Licence : code en GPL ; « All core assets are shared under Creative Commons, CC0. You do not need to pay anything, include any copyright notices nor give attribution » [MH-Licence]. Les modèles produits sont vendables et réutilisables (FAQ « Can I sell models made with MPFB? » : « Yes » [Second : extrait de recherche]).
- Vêtements et accessoires : paquets à télécharger à part, **les uns CC0, les autres CC-BY** (par exemple « Shirts 01 », « Pants 01 », « Shoes 01 » en CC0 ; « Shirts 02 », « Pants 02 », « Shoes 03 » (bottes) en CC-BY). Aucun paquet de tablier ni de gilet. [MH-Packs]
- Rigs proposés : « Default », « GameEngine » (recommandé pour l'export), « CMU MB », « Mixamo », Rigify ; nombres d'os non donnés [MPFB-Rig]. Maillages allégés (« proxies »), par exemple « male1591 » (1 591 faces) [MPFB-Proxy].
- Intérêt : des corps **réalistes réglables** (âge, maigreur, carrure, taille), et depuis 2.0.17 un tirage au hasard reproductible par graine [MPFB-2.0.17]. Pilotage par script : la documentation lue ne le décrit pas (elle parle d'une « couche de services » sans exemple). Le squelette n'est pas celui de Quaternius : il faudrait recibler les animations ou reporter les poids.
- Non vérifié : installation sans interface, fonctionnement en `--background`, tenue sous Blender 5.3.

### Blender Studio, « Human Base Meshes »

- Lot officiel de maillages de base, CC0, version 1.2.0 disponible sur `blender.org` ; corps réalistes et stylisés pensés pour la sculpture [Second : extraits de recherche, pages officielles en 403]. Rien de lu ne dit qu'ils ont un squelette : supposés **sans rig**. Utilisables seulement comme forme, avec les poids reportés depuis un corps riggé.

### Écartés

- **Kenney, KayKit** : CC0, mais personnages cubiques ou « chibi » [Dépôt : `animation-creature.md`] ; trop loin d'un humain à taille d'homme.
- **Mesh2Motion** : application libre (code MIT, modèles, rigs et animations CC0, plus de 170 animations dont « many human animations from Quaternius ») qui pose un squelette sur un modèle envoyé et exporte un GLB avec plusieurs clips ; version hors ligne disponible [M2M]. Mais l'os se place **à la main dans une page web** : hors d'une chaîne par script. À garder comme outil de secours manié une fois.

## 2. Animations libres

### Quaternius, « Universal Animation Library » 1 et 2

- **UAL 1** (mars 2025) : CC0 affiché ; plus de 120 clips sur le rig humanoïde commun : déplacement dans huit directions, petite course, sprint, pousser, ramper, nager, s'asseoir, **morts**, **combat**, armes à feu, mimiques ; deux exports, avec et sans déplacement porté par la racine ; FBX, GLB. [Q-UAL1] La version gratuite « Standard » contient **45 clips** [80lv-1] ; 14,5 Mo [Godot-UAL1]. « Pro » 9,99 $, « Source » 14,99 $ [Second].
- **UAL 2** (janvier 2026) : CC0 affiché ; plus de 130 clips : enchaînements de coups au corps à corps découpés coup par coup, parkour, travaux, pêche, et **« zombie locomotion »** [Q-UAL2]. La version gratuite contient « environ 70 % » du kit [80lv-2, DP]. Prix de « Source » non lu.
- **Les noms des clips n'ont pu être lus nulle part** (la visionneuse officielle <https://quaternius.com/animviewer.html> est un dessin sans texte ; itch.io refuse la lecture). On ne sait donc pas si la marche de zombie, le sprint, un coup de poing et une mort sont dans les parties gratuites. De mémoire de l'auteur, non vérifié : la version gratuite de UAL 1 contient une marche, une petite course, un sprint, deux coups de poing, deux réactions à un coup et une mort. **C'est le premier essai à faire.**
- Les 262 clips des deux bibliothèques jouent sur le même squelette de 65 os que les corps, sans reciblage ; le déplacement est porté par l'os `root`, pas par le bassin [Second : Cinevva-17, Cinevva-25].

### Reciblage (porter un mouvement d'un squelette sur un autre)

- Dans three 0.188 : `SkeletonUtils.retargetClip(target, source, clip, options)` existe et est documenté ; options `names` ou `getBoneName` (table de correspondance des noms), `hip` (défaut `'hip'`), `hipInfluence`, `scale`, `preserveBoneMatrix`, `preserveBonePositions`, `useTargetMatrix`, `localOffsets` (décalage par os), `hipPosition`, `fps`, `trim`, `useFirstFramePosition`. [Doc-Skel], [P `examples/jsm/utils/SkeletonUtils.js`, l. 39-52 et 226-345]
- Ce que fait le code : il joue le clip sur la source, recopie pose par pose les orientations vers la cible, et ne garde la position que pour l'os de hanche [P, mêmes lignes]. Il ne corrige pas tout seul une différence de pose de repos (T contre A) : c'est le rôle de `localOffsets`, à régler os par os.
- Retour d'expérience d'un tiers, de UAL vers un squelette de 213 os : épaules et coudes vrillés de 30° (pose en T contre pose en A), pieds qui restent plantés, valeurs invalides sur l'os racine, doigts mous tant que 30 os de doigts ne sont pas dans la table ; trois étapes à écrire (table de noms, alignement des poses, mise à l'échelle des positions) [Second : Cinevva-17].
- **Conclusion : ne pas recibler.** Garder le squelette de Quaternius pour les trois goules ; les clips s'appliquent alors par nom. Le reciblage est le prix à payer de toute piste qui change de squelette (MPFB, rig de Meshy).

### Mixamo

- Usage libre de redevances dans un jeu, compte Adobe gratuit, bipèdes seulement [Dépôt : `animation-creature.md`, FAQ lue ce jour-là].
- Redistribution : le fil épinglé du forum d'Adobe, écrit par un membre, dit que la seule chose interdite est de distribuer les fichiers bruts de personnages et d'animations (« distribute the raw character and animation files »), gratuitement ou non, et que l'entraînement de modèles d'IA est exclu. À la question précise « puis-je les mettre dans un dépôt GitHub public ? », aucune réponse d'Adobe : « ask Adobe directly ». [Mixamo-Forum]
- **Écarté** : un dépôt public redistribue les fichiers ; rien de lu ne l'autorise, et la lecture commune des conditions l'interdit.

### Captures de mouvement libres

- **CMU** : le site n'a pas répondu. Texte de licence rapporté par des miroirs : usage libre, y compris dans des produits vendus, mais interdiction de revendre les données elles-mêmes [Second]. Ce n'est pas CC0, et des captures brutes demandent nettoyage et reciblage : un travail d'animateur. **Écarté.**
- **Bandai Namco Research** : CC BY-NC-ND (ni commercial ni modifiable) [Second]. **Écarté.**
- Aucune bibliothèque de captures CC0 avec des marches de zombie n'a été trouvée.

## 3. Modèle 3D généré depuis les planches

| Outil | Entrée | Sorties et droits | Prix lu | Rig | En local sur la machine du projet |
|---|---|---|---|---|---|
| **Meshy** (modèle « Meshy 7.5 ») | 1 à 4 images, la première = vue de face, puis gauche, dos, droite… ; pose en A ou en T sur demande (`pose_mode`) [Meshy-API] | Offre gratuite : **Meshy possède la sortie**, licence CC BY 4.0 avec crédit à Meshy. Offre payante : le client possède la sortie « to the extent possible under applicable law », modèles privés [Meshy-CGU, Meshy-Prix] | Gratuit : 100 crédits, 10 téléchargements par mois, **pas de vues multiples**. « Pro » : 19 € par mois, 1 000 crédits. Un modèle texturé : 30 crédits ; version allégée : +10 ; rig : 5 ; un mouvement : 3 [Meshy-Prix, Meshy-API] | Oui, bipèdes : squelette par défaut de **24 os**, ou gabarits `mixamo`, `ue5_mannequin`… ; marche et course fournies ; plus de 500 mouvements en offre payante. Refuse les maillages sans texture et les humanoïdes « with an unclear limb and body structure » [Meshy-API, Meshy-Prix] | Non, service en ligne |
| **Rodin** (Hyper3D) | plusieurs images en offre payante [Rodin-Prix] | « Unlimited export and any use » à partir de « Creator » ; propriété des sorties non écrite sur la page [Rodin-Prix] | « Creator » 30 $ par mois ; gratuit : 1,5 $ par modèle téléchargé [Rodin-Prix] | non mentionné | Non |
| **Tripo** | — | Sources secondes contradictoires sur l'offre gratuite (non commerciale selon la page de prix citée, CC BY selon d'autres) ; page officielle en 403 | non lu | non lu | Non |
| **Hunyuan3D 2.1** (Tencent, poids publiés) | image | Tencent ne revendique rien sur les sorties, **mais la licence ne s'applique pas dans l'Union européenne** : « THIS LICENSE AGREEMENT DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA » [Hunyuan-Licence] | gratuit | non | Non : usage non autorisé depuis la France, et carte Nvidia nécessaire |
| **TRELLIS.2** (Microsoft) | **une seule image** | code et modèle sous licence MIT, aucune restriction écrite sur les sorties [TRELLIS2] | gratuit | non | Non : Linux et carte Nvidia de 24 Go au moins [TRELLIS2] |
| **UniRig** (rig automatique) | maillage | licence non écrite dans le fichier lu ; prédit un squelette **à lui**, pas un squelette donné [UniRig] | gratuit | oui | Non : carte Nvidia de 8 Go au moins [UniRig] |

Faits qui comptent pour la décision :

- **Aucun de ces outils ne tourne sur la machine du projet** (puce graphique Intel intégrée). Seul un service en ligne est praticable ; Meshy est le seul dont la licence, les prix, les vues multiples, l'allègement et le rig ont pu être lus sur ses pages.
- **Droits avec Meshy.** En offre payante, le fichier appartient au client et rien de lu n'interdit de le publier ; les conditions interdisent seulement de retirer les marques d'IA des sorties (§ 2.4). Les mouvements de la bibliothèque de Meshy ne sont concédés qu'« incorporés » à la sortie (§ 3.1) : les publier dans un dépôt n'est pas écrit noir sur blanc. Les planches envoyées peuvent servir à l'entraînement, sauf refus par courriel à `support@meshy.ai` (§ 2.9). [Meshy-CGU] En offre gratuite, la sortie est à Meshy, à citer, et sans vues multiples : **inadaptée**.
- **Reproductibilité** : l'API de Meshy est ouverte à partir de « Pro » [Meshy-API], donc scriptable, mais deux générations ne donnent pas le même modèle. Le fichier généré devient une source figée, rangée dans le dépôt comme un fichier de tiers.
- **Qualité sur un personnage habillé** : aucune revue indépendante de Meshy 7.5 sur ce cas n'a été trouvée ; les avis d'utilisateurs citent des faiblesses sur les visages et les poses. Les planches montrent des postures (penchée, voûtée) : même avec la pose en A demandée, la forme de repos peut garder le dos rond, et les mouvements s'y ajouteraient. La brute au bras énorme est le cas à risque pour le rig automatique. Suppositions, à lever par l'essai 3 bis.
- **Poser le résultat sur le squelette commun** : les poids automatiques de Blender (`ARMATURE_AUTO`) marchent sans interface [Dépôt : `animation-creature.md`], mais leur calcul échoue sur une géométrie non étanche ou faite de coques emboîtées, cas fréquent des maillages générés (rapports de bogues de Blender [Second]). Voie plus sûre, à essayer : **reporter les poids du corps de Quaternius** (déjà bien pesé) vers le maillage généré, par proximité (modificateur « Data Transfer »). Supposition.

## 4. Tenir trente humains dans three 0.188

Faits établis :

- **Pas d'instanciation de maillages à squelette avec `WebGLRenderer`.** `InstancedMesh.js`, `BatchedMesh.js` et `LOD.js` ne contiennent aucune mention du squelette [P, recherche par motif refaite ce jour] ; la page de `BatchedMesh` n'en parle pas [Doc-Batched]. Il faut trente `SkinnedMesh`, copiés par `SkeletonUtils.clone` (géométrie et matériau partagés, squelette propre) [Doc-Skel ; Dépôt].
- **Un appel de dessin par maillage et par matériau** : un personnage fait d'un seul maillage et d'un seul matériau coûte un appel ; chaque pièce rigide ou matériau de plus en ajoute un par copie [Dépôt : `animation-creature.md` § 2, `mesures-e3.md` § 2 : 66 appels pour trente goules et leurs ombres rondes].
- **Coût du squelette côté processeur**, trente créatures, mesuré dans le dépôt : 15 os, 0,28 à 0,37 ms par image ; 25 os, 0,65 à 1,01 ms, et 0,5 à 2,8 ms machine chargée selon son relecteur, qui recommandait 12 à 16 os [Dépôt : `animation-creature.md` § 3]. Par prolongement (calcul de l'auteur, non mesuré) : environ 1 à 1,6 ms à 35 os, jusqu'à 4 ms machine chargée ; 2,5 à 4 ms à 65 os.
- Texture d'os : 12 × 12 pixels pour 35 os, 20 × 20 pour 65 (formule de `Skeleton.js` [Dépôt]) ; quatre os par sommet au plus.
- La sphère englobante d'un `SkinnedMesh` animé se fixe une fois, large, avant les copies ; ne jamais la recalculer par image (5 ms pour trente créatures) [Doc-Skinned ; Dépôt].
- Compression : `GLTFLoader` 0.188 lit `EXT_texture_webp`, `EXT_meshopt_compression` et `KHR_meshopt_compression` [P `GLTFLoader.js`, l. 99-106 et 661-664] ; le décodeur Meshopt pèse 8 Ko compressé, Draco 81 Ko, le transcodeur KTX2 263 Ko [Dépôt : `rendu-echantillon.md` § 5 et § 10] ; l'exportateur de Blender 5.3 sait écrire Meshopt et des images WebP [Dépôt, même note]. `gltfpack` (licence MIT) ajoute la quantification, le ré-échantillonnage des animations et une simplification des maillages [gltfpack].
- Repères du dépôt : la goule actuelle (644 triangles, 15 os, 5 clips) pèse 100 Ko, 28 Ko compressée ; trente goules font 20 472 triangles ; 1,2 à 1,5 % d'images en retard [Dépôt : `mesures-e3.md` ; taille compressée mesurée ce jour par `gzip`].

Jugements de l'auteur, à confirmer par l'essai 2 :

- **Os** : retirer les 30 os de doigts (leurs poids reportés sur la main) et viser **35 os au plus**. Les mains restent raides, ce qui ne se voit pas à la distance de jeu.
- **Triangles** : viser **4 000 à 6 000 par goule** (le corps de départ en a 13 000), soit 120 000 à 180 000 pour trente, six à neuf fois l'échantillon actuel. Le coût côté carte graphique n'a jamais été mesuré dans le projet à cette échelle. Si la mesure le demande : un second maillage de 1 500 à 2 000 triangles au-delà d'une quinzaine de mètres, sur le même squelette.
- **Un maillage, un matériau, une image** par goule : corps, vêtements, cheveux et plaques fondus ensemble, une seule image de couleur de 1 024 pixels en WebP. Trente goules = trente appels, plus les ombres rondes, comme aujourd'hui.
- **Clips partagés** : même squelette et mêmes noms d'os pour les trois goules, donc un seul fichier de mouvements pour les trois. Deux précautions : ne garder des clips que les rotations (et la position du bassin), sinon les longueurs d'os du corps d'origine écraseraient les proportions retaillées ; et choisir l'export « sans déplacement de la racine », le jeu décidant seul de la position.
- **Postures** (penchée, voûtée) : un décalage constant ajouté aux os du dos après la mise à jour du mixer, ou cuit dans les clips par le script Blender. Quelques lignes.
- **KTX2, Draco** : non (décodeurs trop lourds pour le gain). **Meshopt** : oui si le poids le demande. **Textures d'animation de sommets, instanciation par une bibliothèque tierce** (`@three.ez/instanced-mesh` 0.3.16, licence MIT, `peerDependencies: three >=0.159.0` lu par `npm view`, qui annonce des squelettes par instance [IM2]) : dernier recours, seulement si l'essai 2 montre que trente appels de dessin à squelette ne tiennent pas.

Poids estimé (calcul de l'auteur, aucun fichier fabriqué) :

| Élément | Brut | Compressé |
|---|---|---|
| Maillage d'une goule, 5 000 triangles, environ 4 000 sommets (position, normale, UV, os, poids) | 240 Ko | 60 Ko avec Meshopt, 120 Ko sans |
| Image de couleur 1 024 px, WebP | 100 à 180 Ko | idem |
| Mouvements communs, 10 clips de 1 à 2 s, 35 os, rotations seules | 450 Ko | 100 à 200 Ko |
| **Trois goules et leurs mouvements** | **1,5 à 1,7 Mo** | **0,7 à 1,2 Mo, soit 5 à 8 % des 15 Mo** |

## 5. Les pistes comparées

| Piste | Droits | Par script | Ressemblance aux planches | Poids et rythme | Risque principal |
|---|---|---|---|---|---|
| **A + B. Corps et mouvements de Quaternius, retaillés, habillés et peints par script** | CC0 affiché, sans citation, auteur qui déclare ne pas utiliser d'IA ; fichier de licence du zip à lire | Oui, de bout en bout (import, proportions, vêtements, peau, export), aucun reciblage | Silhouettes, couleurs, peau, yeux : oui. Visages, tissus, réalisme : non | 0,7 à 1,2 Mo ; 35 os, 5 000 triangles | Aspect : corps semi-stylisé et vêtements « tirés de la peau » face à des planches réalistes |
| **C. Modèle généré par Meshy depuis les planches, posé sur le squelette de A** | Offre payante : fichier au client, publiable ; contenu généré par IA, à déclarer ; planches envoyées à un tiers | Non : un geste du porteur (ou l'API payante), résultat non rejouable à l'identique ; la suite (poids, export) par script | La meilleure attendue : vêtements, visage et volumes tirés de ses dessins | Même squelette, mêmes clips ; maillage allégé à 5 000 triangles | Poids reportés sur un maillage généré, brute asymétrique ; 19 € ; qualité non vérifiée |
| C bis. Meshy de bout en bout (son rig de 24 os et ses mouvements) | Mouvements concédés « incorporés à la sortie » : publication dans un dépôt non écrite | Non | Comme C | 24 os : le moins cher à animer | Trois squelettes différents, mouvements choisis à la main sur un site, droits des mouvements flous |
| MPFB (corps réalistes réglables) + mouvements de Quaternius | CC0 pour le cœur ; vêtements CC0 ou CC-BY selon le paquet | Non vérifié sans interface ni sous Blender 5.3 | Corps réalistes (âge, maigreur, carrure) : mieux que A pour le corps nu | Reciblage ou report de poids nécessaire | Trop d'inconnues à la fois ; à rouvrir si le corps de A fait « dessin animé » |
| Mixamo | Fichiers bruts non redistribuables | — | — | — | Interdit par le dépôt public |
| Captures de mouvement (CMU…) | Pas de CC0 trouvé | Nettoyage manuel | — | — | Travail d'animateur |
| Créatures écrites à la main (`goule.py`) | Création propre | Oui | Refusée par le porteur | — | Déjà jugée |

## Recommandation

**Piste principale : A + B.** Les trois goules partent du corps « Regular » homme et femme de Quaternius et des clips de ses deux bibliothèques, sur leur squelette commun réduit à 35 os. Un script Blender par goule retaille les proportions, tire les vêtements de la surface du corps, cuit la peau craquelée dans une image, allège le maillage et exporte ; three joue les clips par nom, comme aujourd'hui. C'est la seule piste où tout est lisible aujourd'hui : droits (CC0 affiché, sans IA déclarée), chaîne rejouable sans geste manuel, squelette unique donc aucun reciblage, poids estimé à 0,7 à 1,2 Mo.

**Repli : C**, si le porteur juge le résultat trop loin de ses planches. Le maillage et son image viennent alors de Meshy (offre « Pro », un mois, 19 €, planches envoyées par lui) ; **le squelette, les mouvements, le code du jeu et le budget ne changent pas**. C'est ce qui rend le choix réversible : on peut montrer au porteur la même goule dans les deux versions, côte à côte, avant de fabriquer les deux autres.

La pièce commune aux deux pistes, à fabriquer d'abord : le squelette de 35 os et le jeu de clips (marche traînante, marche lourde, course penchée, attente, signal, frappe, mort).

Recette supposée du script (rien n'est essayé ; chaque ligne est à prouver par l'essai 3) :

1. Importer le GLB des animations (il apporte l'armature et les clips) et le GLB du corps ; rattacher le corps à cette armature (mêmes noms d'os), supprimer la seconde.
2. Fondre les groupes de poids des doigts dans celui de la main, supprimer les os de doigts.
3. Proportions : mettre des os à l'échelle (jambes et tronc pour 1,65 m ; bras allongés ; bras et épaule de la brute), puis figer cette pose comme nouvelle pose de repos.
4. Vêtements : dupliquer les faces du corps par zone, les écarter de 1 à 3 cm, élargir le pantalon autour de l'axe des jambes, descendre le tablier ; supprimer la peau cachée dessous. Les vêtements gardent les poids du corps : ils le suivent, sans tissu qui flotte.
5. Plaques de la brute : relief ajouté sur le bras et l'épaule, pesé sur les os du bras (pas de pièces rigides : elles ajouteraient des appels de dessin).
6. Peau : matière procédurale (motif de Voronoï en trois dimensions, donc sans couture) limitée par zones à la joue, au cou et aux avant-bras ; yeux blancs ; pièce orange ; le tout cuit dans une image de 1 024 pixels, couleur seule, sans lumière (les goules sont éclairées en jeu, `ambiance-lumiere-corps-son.md`) (la cuisson sans interface est déjà prouvée dans `rendu-echantillon.md`).
7. Allègement par le modificateur « Decimate » jusqu'à 5 000 triangles ; export GLB avec les options de `animation-creature.md`, image en WebP.
8. Mouvements : choisir les clips, régler leur vitesse sur celle du jeu (règle du pied qui ne glisse pas, `animation-creature.md` § 5) ; le **signal** se tire du début d'un clip de frappe (l'élan), ralenti et tenu ; la course penchée et la marche voûtée par le décalage du dos.

### Ressemblance aux planches : ce qu'on peut promettre

Avec la piste principale, à la distance de jeu (3 à 15 m), **on verra** :

- trois silhouettes qu'on ne confond pas : le vieil homme maigre et petit, la femme sèche penchée aux bras longs, la brute voûtée de 2 m au bras et à l'épaule énormes ;
- les pièces de vêtement par leurs couleurs et leurs bords : chemise, tablier, pantalon large, chaussons ; gilet et bottes de la brute ; la pièce de tissu orange ;
- la peau gris-olive craquelée en plaques claires sur la joue, le cou et les avant-bras, les yeux blancs ;
- les plaques en écailles de la brute, en relief simple ;
- trois démarches : traînante, courue penchée, lourde ; un signal avant la frappe, une frappe, une mort.

**On n'aura pas** :

- les visages des planches : un visage générique, vieilli ou durci au mieux par la peinture ;
- le rendu réaliste : un corps de jeu semi-stylisé, pas un corps de planche anatomique ;
- des plis, des boutons-nœuds en relief, un tablier ou un pantalon qui bougent : les vêtements collent au corps, les détails sont peints ;
- des mains expressives (doigts figés), des cheveux fins ;
- une brute sans défaut : un bras grossi par l'échelle des os peut étirer l'image et plisser à l'épaule.

Avec le repli (C), on gagnerait les vêtements, le visage et les volumes tirés de ses dessins, vus de près ; on n'aurait toujours ni tissu qui bouge ni doigts, et la qualité des plis aux articulations reste à voir.

### Fichiers de tiers à récupérer pour la piste principale

Rien n'a été téléchargé. Les tailles viennent de sources secondes ; les noms exacts des fichiers à l'intérieur des archives sont inconnus.

| Fichier | Adresse | Licence affichée | Citation due | Taille | Ce qu'on en garde |
|---|---|---|---|---|---|
| « Universal Base Characters », version Standard (gratuite) | <https://quaternius.com/packs/universalbasecharacters.html> (bouton « Download », ou la page itch.io liée) | CC0 | non | zip de 122 Mo [Second] | les GLB du corps « Regular » homme et femme, leurs images de peau |
| « Universal Animation Library », version Standard (gratuite) | <https://quaternius.com/packs/universalanimationlibrary.html> | CC0 | non | zip de 13 à 14,5 Mo [Second ; Godot-UAL1] | le GLB sans déplacement de racine : marche, sprint, coup, mort |
| « Universal Animation Library 2 », version Standard (gratuite) | <https://quaternius.com/packs/universalanimationlibrary2.html> | CC0 | non | non lue | le GLB : marche de zombie, coups au corps à corps |
| En option : « Modular Character Outfits – Fantasy », version Standard | <https://quaternius.com/packs/modularcharacteroutfitsfantasy.html> | CC0 | non | non lue | un pantalon, un gilet, des bottes, seulement si les vêtements tirés du corps déçoivent |

- Si un clip nécessaire manque dans les parties gratuites : versions « Source », payantes une fois (UAL 1 : 14,99 $ ; corps : 19,99 $ ; UAL 2 : prix non lu) [Second], annoncées sous la même licence.
- Avant d'entrer dans le dépôt : lire le fichier de licence de chaque zip (CC0 attendu ; si c'est la licence QAL, qui interdit de redistribuer les fichiers comme ressource autonome, modifiés ou non, ni le fichier brut ni les GLB qui en dérivent ne peuvent être rangés dans le dépôt public, seul le jeu fini est couvert : la piste est à revoir, d'autant que le cahier demande du CC0), puis inscrire chaque fichier gardé dans `docs/ASSETS.md`. Ne ranger dans le dépôt que les GLB réellement lus par les scripts, pas les archives.
- Pour le repli : aucun fichier de tiers, mais un service : Meshy « Pro », 19 € pour un mois, sorties au client, contenu généré par IA à déclarer dans `docs/ASSETS.md`.

### Les trois essais avant de fabriquer

1. **Ouvrir les archives** (une demi-heure). Télécharger les trois versions gratuites dans un dossier temporaire ; lire leurs fichiers de licence ; faire lister par un script Blender 5.3 sans interface : os (nombre, noms), clips (noms, durées), triangles, images. Répond à : la licence est-elle bien CC0 ? les corps et les deux bibliothèques ont-ils le même squelette ? la marche de zombie, le sprint, une frappe et une mort sont-ils dans le gratuit ? Blender 5.3 importe-t-il et réexporte-t-il ces fichiers sans casser les clips ?
2. **Trente humains à l'écran** (avant tout habillage). Le corps de départ, tel quel puis allégé à 5 000 triangles, à 65 puis 35 os, trente copies qui marchent dans la page de l'échantillon ; bouton de mesure existant. Répond à : combien de triangles et d'os tiennent sous 5 % d'images en retard sur l'Intel Arc 140T ? faut-il un second maillage pour le lointain ? À rejouer sous le décor éclairé et les quatre lumières de `ambiance-lumiere-corps-son.md` : les deux notes puisent dans la même marge d'images.
3. **Une goule de base de bout en bout**. Le script complet pour le vieil homme (proportions, vêtements, peau, yeux, pièce orange, quatre clips), montré au porteur à 3 m et à 10 m, à côté de sa planche. Répond à la seule question que la lecture ne tranche pas : l'aspect est-il acceptable ? **3 bis, seulement s'il dit non et accepte le repli** : le même personnage généré par Meshy depuis sa planche, poids reportés depuis le corps de Quaternius, mêmes clips, montré à côté du premier.

### Ce que le porteur devrait trancher

1. **Corps de départ venu d'ailleurs.** Les goules partiraient d'un corps humain libre de droits dessiné par un artiste (Quaternius), que nos scripts retaillent, habillent et peignent d'après tes planches ; les mouvements viennent du même artiste. Le cahier le prévoit (§ 5), à une condition : des bases « retravaillées jusqu'à ne plus être reconnaissables ». Le corps est retaillé, habillé et repeint ; les mouvements, eux, restent ceux d'une bibliothèque publique, à peine ralentis ou penchés : quelqu'un qui la connaît pourrait les reconnaître. D'accord, ou veux-tu que rien de visible ne vienne d'ailleurs ?
2. **Service en ligne en repli.** Si la goule fabriquée par script te paraît trop loin de tes planches, acceptes-tu d'envoyer toi-même tes trois planches à un service payant (Meshy, 19 € pour un mois) qui en tire un modèle 3D ? À savoir : le modèle serait produit par une IA, ce qui serait écrit dans la liste des fichiers du projet ; tes planches pourraient servir à entraîner leur outil, sauf si tu le refuses par courriel. Oui ou non ?
3. **Mouvements payants.** Si la marche de zombie n'est pas dans la partie gratuite, acceptes-tu un achat unique de 15 à 20 dollars pour la bibliothèque complète ? Oui ou non ?

## Non vérifié

- Le contenu exact des versions gratuites de Quaternius (quels corps, quels clips, quelles tenues), les noms des clips, le nombre et les noms des os (une seule source seconde), les tailles, les prix, et le fichier de licence à l'intérieur des archives.
- Toute la recette du script : import et réexport de ces fichiers par Blender 5.3, suppression des os de doigts, proportions par échelle d'os, vêtements tirés du corps, cuisson de la peau sur ce maillage, tenue des poids et des UV après allègement.
- Le coût côté carte graphique de trente humains de 5 000 triangles, et les chiffres d'os au-delà de 25 (prolongement de mesures, pas mesure).
- Les estimations de poids (calcul, aucun fichier fabriqué).
- La qualité de Meshy 7.5 sur un personnage habillé vu de face, de profil et de dos, sa pose en A, le report de poids sur un maillage généré.
- MPFB sous Blender 5.3 et sans interface ; les « Human Base Meshes » de Blender (pages en 403).
- Mixamo : la FAQ d'Adobe n'a pas été relue ce jour (403), les conditions générales d'Adobe non plus ; la réponse sur le dépôt public vient de membres du forum.
- CMU, Tripo, Kenney, OpenGameArt, itch.io : pages non lues.
- L'aspect, entièrement : aucune image de ces corps, de ces tenues ni de ces mouvements n'a été regardée.

## À ne pas faire

| À éviter | Pourquoi | À la place |
|---|---|---|
| Fichiers Mixamo dans le dépôt | redistribution des fichiers bruts interdite selon la lecture commune de ses conditions [Mixamo-Forum] | clips CC0 de Quaternius |
| Offre gratuite de Meshy | sortie propriété de Meshy, CC BY, pas de vues multiples [Meshy-CGU, Meshy-Prix] | offre payante un mois, ou rien |
| Hunyuan3D depuis la France | licence qui ne s'applique pas dans l'Union européenne [Hunyuan-Licence] | — |
| Changer de squelette d'une goule à l'autre | reciblage à écrire et à régler os par os [Cinevva-17 ; P `SkeletonUtils.js`] | un seul squelette, celui des clips |
| Garder les 65 os | 2,5 à 4 ms par image pour trente (prolongement de mesure) | 35 os, doigts fondus dans la main |
| Vêtements ou plaques en pièces séparées | un appel de dessin de plus par pièce et par copie [Dépôt] | tout fondu dans un maillage, un matériau |
| Rejouer sur un autre corps les positions d'os des clips | les longueurs d'os d'origine écrasent les proportions retaillées | ne garder que les rotations et la position du bassin |
| Mettre un fichier de Quaternius dans le dépôt sans lire son fichier de licence | deux licences coexistent sur le site, dont une interdit la redistribution [Q-QAL] | lire le `.txt` de l'archive, puis `docs/ASSETS.md` |
| KTX2, Draco | décodeurs de 263 et 81 Ko pour un gain moindre [Dépôt] | WebP, Meshopt si besoin |

## Relectures

Revue note humains-animes : PASS le 2026-12-25 (`14c505f`). Sept mineurs, corrigés ci-dessus sauf le prix de Meshy (19 € par mois lus le 2026-12-25, en promotion de Noël ; 11,4 € en facturation annuelle) : la condition du cahier sur les bases « retravaillées » et les mouvements gardés tels quels ; la fourchette de coût des os machine chargée ; la portée de la licence QAL ; la cuisson de la peau sans lumière ; la compatibilité de `@three.ez/instanced-mesh` ; l'essai 2 à rejouer sous les lumières. Vérifié sans défaut par le relecteur : les quatre pages de Quaternius (CC0 affiché), la licence QAL, Meshy (prix, conditions, API), Hunyuan3D, Mixamo, les lignes de three 0.188.0, les repères du dépôt. Non vérifié : le contenu des archives de Quaternius (fichier de licence, clips du gratuit, 65 os), tout coût d'affichage, l'aspect.
