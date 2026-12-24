# Rapier : constructions, ennemis, étage — note de recherche pour E2

Date : 2026-12-24. Rien n'a été installé ni modifié dans le dépôt. Tout ce qui est marqué **[exéc]** a été exécuté ce jour contre le paquet installé du dépôt (`node_modules/@dimforge/rapier3d-compat`, 0.21.0), sous Node v24.19.0, Windows 11, processeur Intel Core Ultra 7 255H. Cette note complète `rapier.md` (E1) et la corrige sur un point : son § 10 et sa recommandation 6 proposaient un corps cinématique pour l'ennemi ; dès que le joueur doit buter dessus, c'est à écarter (§ 3).

## Versions vérifiées

`npm view @dimforge/rapier3d-compat version time.modified dist-tags` du jour : `0.21.0`, modifié le 2026-09-25, étiquette `latest` = 0.21.0 (une étiquette `canary` existe, pas de version stable plus récente). `RAPIER.version()` rend `0.21.0` [exéc].

Sources, citées entre crochets :

- **[types]** : fichiers `.d.ts` de `node_modules/@dimforge/rapier3d-compat/dist/` (le paquet `-compat` ne livre pas de dossier `src/`).
- **[guide page]** : `https://rapier.rs/docs/user_guides/javascript/<page>`, pages étiquetées « User Guide: JavaScript (0.21) », lues ce jour.
- **[CL-js]** : `bindings/typescript/CHANGELOG.md` du dépôt `dimforge/rapier`. **[CL-moteur]** : `CHANGELOG.md` à sa racine.
- **[issue n]** : `github.com/dimforge/rapier/issues/n`, état lu ce jour par l'API publique de GitHub.
- **[exéc qN]** : script `qN-….mjs`, décrit en annexe.

## Méthode

- Les essais du joueur passent par un portage ligne à ligne de `src/partie/physique.ts` (mêmes réglages : écart 0,05, montée 45°, glissade 30°, marche automatique 0,3 / 0,2, accroche 0,3, capsule de 1,8 m et de rayon 0,35, pas de 1/60 s, les deux contournements compris), qui expose en plus le monde et accepte des groupes de filtre. Le joueur est celui de `partie.ts` au préréglage B : 6 et 11 m/s, élan immédiat, saut de 1,4 m, gravité 25 m/s².
- **Fidélité du portage** : sur 1 800 pas de commandes variées dans une salle fermée (murs, estrade, rampe, dalle basse), l'écart de position entre le vrai `physique.ts` (importé tel quel, Node 24 retire les types) et le portage est **0** [exéc q0].
- Les scripts sont déterministes : les relancer rend les mêmes chiffres, sauf les durées.

## 1. « Balles oui, corps non »

### Signatures [types `geometry/interaction_groups.d.ts`, `geometry/collider.d.ts`, `pipeline/world.d.ts`, `control/character_controller.d.ts`]

```ts
type InteractionGroups = number
ColliderDesc.setCollisionGroups(groups: InteractionGroups): ColliderDesc
collider.setCollisionGroups(groups: InteractionGroups): void      // collider.collisionGroups(): InteractionGroups
world.castRay(ray, maxToi, solid, filterFlags?, filterGroups?, filterExcludeCollider?, filterExcludeRigidBody?, filterPredicate?)
world.intersectionWithShape(shapePos, shapeRot, shape, filterFlags?, filterGroups?, filterExcludeCollider?, filterExcludeRigidBody?, filterPredicate?): Collider | null
controller.computeColliderMovement(collider, desiredTranslationDelta, filterFlags?, filterGroups?, filterPredicate?): void
```

### Comment se fait le test pour une requête de scène

- Un groupe est un nombre de 32 bits : **appartenance dans les 16 bits hauts, filtre dans les 16 bits bas** [guide colliders, « Collision groups and solver groups » ; types].
- Le test écrit dans les types : `((a >> 16) & b) != 0 && ((b >> 16) & a) != 0`. Le guide dit qu'une requête « ne considère que les colliders dont les groupes sont compatibles avec ce groupe (le test bit à bit de la section des groupes) » [guide scene_queries, « Query filters »]. Le `filterGroups` de la requête joue donc le rôle d'un collider : **il faut les deux sens à la fois**, l'appartenance de la requête dans le filtre du collider, et l'appartenance du collider dans le filtre de la requête.
- Vérifié sur dix couples [exéc q1], tous conformes à cette règle. Les trois qui comptent :

| Collider | Requête | Touché | Pourquoi |
|---|---|---|---|
| `0x0002FFFF` | `0xFFFF0001` | non | l'appartenance `0x0002` du collider n'est pas dans le filtre `0x0001` de la requête |
| `0x00020002` | `0x00010002` | non | le filtre de la requête convient, mais le collider n'accepte que l'appartenance `0x0002` et la requête a `0x0001` |
| `0x0002FFFF` | `0xFFFF0003` | oui | les deux sens passent |

- Un collider sans réglage vaut `0xFFFFFFFF` (membre de tout, accepte tout) [exéc q1]. Une requête sans `filterGroups` ne teste pas les groupes du tout : elle voit même un collider au filtre vide (`0x00020000`) [exéc q1].
- Un groupe écrit avec `<<` est un entier négatif en JavaScript (`(0xffff << 16) | 1` vaut -65535) : Rapier le lit comme le non signé, mêmes résultats [exéc q1c]. Écrire quand même les constantes en littéral hexadécimal.

### Le schéma proposé

| Rôle | Valeur | Sens |
|---|---|---|
| collider du décor (sol, mur, pilier ; à E5 le mur posé) | `0x0001FFFF` | « je suis du décor », accepte toute requête |
| collider d'une barricade | `0x0002FFFF` | « je suis une barricade » |
| collider d'un ennemi, s'il en a un (§ 3) | `0x0004FFFF` | « je suis un ennemi » |
| requête « balle », et lecture des pieds d'un ennemi | `0xFFFF0001` | ne voit que le décor |
| requête « corps » : ligne de vue du coup d'un ennemi, capsule témoin, rayon « sol dessous » | `0xFFFF0003` | décor et barricades |
| contrôleur du joueur | `0xFFFF0003`, ou `0xFFFF0007` si les ennemis ont un collider | |

### Preuves [exéc q1]

Couloir vers le nord : joueur en z = 0, barricade de 2 × 2 × 0,4 m dont la face est à 2,80 m, mur dont la face est à 5,50 m.

| Essai | Résultat |
|---|---|
| rayon sans filtre | 2,800 |
| rayon « balle » `0xFFFF0001` | **5,500** : traverse la barricade, s'arrête au mur |
| rayon « corps » `0xFFFF0003` | **2,800** : s'arrête à la barricade |
| contrôleur, filtre « corps », 6 puis 11 m/s pendant 2 s | z final **-2,400** les deux fois : bute (face à 2,80 moins rayon 0,35 et écart 0,05) |
| contre-épreuve : contrôleur avec le filtre « balle » | z final -5,100 : traverse la barricade, bute sur le mur |
| `intersectionWithShape`, capsule au milieu de la barricade | sans filtre : la voit ; filtre « corps » : la voit ; filtre « balle » : `null` |
| E5, mur posé en groupes du décor devant la barricade (face à 1,30 m) | rayon « balle » **1,300**, rayon « corps » 1,300, joueur arrêté à z = -0,900 |

Le mur posé de E5 n'ajoute donc rien : il prend les groupes du décor. Si E5 veut distinguer « arrête la vue » de « arrête les balles », il reste 13 bits.

### Les autres moyens

| Moyen | Ce que l'exécution montre | Verdict |
|---|---|---|
| `filterPredicate` | Rayon avec `(c) => c.handle !== barricade.handle` : 5,500. Coût égal aux groupes : environ 1 µs par rayon dans les deux cas, sur 200 000 rayons (0,93 et 0,94 µs à une exécution, 1,05 et 0,96 à une autre) [exéc q1]. Dans un rayon, le prédicat peut relire le collider (`c.translation()`, `c.collisionGroups()`, `c.parent()`) sans dégât. **Dans le contrôleur, non** : un prédicat qui lit `c.translation()`, `c.collisionGroups()`, `c.isEnabled()` ou la position du corps du joueur laisse le monde impossible à libérer (`world.free()` lève « attempted to take ownership of Rust value while it was borrowed ») ; un `castRay` dans ce prédicat fait aussi échouer le `world.step()` suivant [exéc q1b]. | Utile en appoint, en ne lisant que `c.handle`. Demande une table des barricades à tenir à la main. |
| `QueryFilterFlags` | Ils trient par nature du corps : `EXCLUDE_FIXED` fait disparaître décor et barricade ensemble (rayon `null`). Ruse du capteur : barricade en `setSensor(true)`, rayon avec `EXCLUDE_SENSORS` : 5,500 ; et le contrôleur appelé sans drapeau **bute sur un capteur** (z = -2,400). Ça marche, mais ne s'étend pas au mur de E5 et détourne le sens de « capteur ». `EXCLUDE_KINEMATIC` (2) retire bien les corps cinématiques et `EXCLUDE_DYNAMIC` (4) les dynamiques : ce sont les commentaires des types qui sont intervertis [exéc q1 ; types `pipeline/query_pipeline.d.ts`]. | À écarter pour ce besoin. |
| Groupes | Un même nombre sert au rayon, au contrôleur et à la forme. Un changement par `collider.setCollisionGroups` est vu par le rayon, le contrôleur et la forme sans attendre de pas [exéc q2c]. | **Retenu.** |

### Conséquence pour `physique.ts`

`lancerRayon` se dédouble selon ce que le rayon voit : « décor seul » pour les balles et pour la lecture des pieds d'un ennemi (une barricade qui apparaît ne doit pas changer la hauteur lue), « décor et barricades » pour la ligne de vue du coup. Le contrôleur, la capsule témoin (`recoupe`) et le rayon `solDessous` prennent « décor et barricades ».

## 2. Colliders créés et retirés en cours de partie

Signatures [types `pipeline/world.d.ts`, `geometry/collider.d.ts`] : `world.createCollider(desc, parent?)`, `world.removeCollider(collider, wakeUp: boolean)`, `collider.setEnabled(enabled: boolean)`, `collider.isEnabled()`, `ColliderDesc.setEnabled(enabled)`, `collider.isValid()`. `setEnabled` existe depuis 0.11.0 [CL-js 0.11.0]. Le guide ne dit rien du moment où une requête voit un changement [guide scene_queries, page lue en entier] ; `world.updateSceneQueries`, ajouté en 0.11.0 [CL-js], est absent des types et du code 0.21.0.

### À partir de quel pas [exéc q2]

Après 60 pas de partie, pour un rayon, pour le contrôleur et pour `intersectionWithShape`, qui donnent toujours la même réponse :

| Action | Sans aucun pas | Après 1 `world.step()` |
|---|---|---|
| `createCollider` | pas vu | **vu** |
| `ColliderDesc.setEnabled(false)` à la création | pas vu | pas vu |
| `setEnabled(true)` | pas vu (`isEnabled()` dit déjà `true`) | **vu** |
| `setEnabled(false)` | encore vu (`isEnabled()` dit déjà `false`) | **disparu** |
| `removeCollider(c, false)` | **disparu tout de suite**, `isValid()` rend `false` | disparu |
| `setCollisionGroups` | **pris en compte tout de suite**, dans les deux sens | inchangé |
| `collider.setTranslation` sur un collider sans corps | **état mixte**, voir ci-dessous | vu à sa nouvelle place |

- **Collider sans corps déplacé** [exéc q2c] : jusqu'au pas suivant, les requêtes le testent à sa nouvelle place mais le cherchent dans son ancienne boîte. Bille de 0,4 m déplacée de 6,7 cm (un pas d'ennemi à 4 m/s, dans un sens ou dans l'autre) : rayon et contrôleur la voient tout de suite à la nouvelle place (2,533 et 2,133 m pour 2,533 et 2,133 attendus). Déplacée de 0,5 m : le rayon et le contrôleur qui passent par l'ancienne place la voient à la nouvelle (3,100 et 2,701 m), un rayon tiré de côté sur la nouvelle place la manque. Déplacée de 2 m : le contrôleur ne la voit plus du tout (il avance des 6,00 m demandés) et le rayon de côté la manque. Après un pas, tout est juste. Un déplacement continu de 6,7 cm par pas est donc vu sans retard (au-delà, voir la conclusion du § 3) ; **une téléportation (apparition, replacement) n'est vue qu'au pas suivant**.

- Dans un pas de la partie, `deplacerJoueur` calcule le déplacement puis fait `world.step()`. Une barricade posée au début du pas n'arrête donc le joueur qu'au pas suivant : posée à 0,55 m devant lui en plein sprint, il avance encore de 0,183 m ce pas-là puis reste arrêté, 1,7 cm devant elle au lieu de 5, sans y entrer [exéc q2].
- Coût : 0,014 ms pour un cycle créer, pas, retirer, pas ; 0,011 ms pour le même cycle avec `setEnabled`, deux pas compris [exéc q2].

### Une référence morte tue le monde [exéc q2b]

Après `removeCollider(b, …)`, un monde neuf par essai :

| Appel sur `b` | Effet |
|---|---|
| `b.isValid()`, `b.handle`, `world.getCollider(b.handle)` (rend `null`), `removeCollider(b)` une seconde fois | sans danger |
| `b.translation()`, `b.isEnabled()`, `b.setEnabled(…)`, `b.setCollisionGroups(…)` | lève « unreachable », puis **`step`, `createCollider`, `castRay` et même `free` de ce monde échouent** (« recursive use of an object detected… », « attempted to take ownership… »). Un autre monde du même processus continue de marcher. |

Autre piège : après un retrait puis une création, le nouveau collider a un autre `handle` (9e-323 puis 2,12e-314 dans l'essai), mais `world.getCollider(ancienHandle)` **rend le nouveau collider** [exéc q2].

### `setEnabled` est-il plus simple que créer et retirer ?

Oui, parce que les barricades vont sur des emplacements prévus : un collider par emplacement, créé avec le décor, désactivé, puis `setEnabled(true)` à la pose et `setEnabled(false)` à la destruction. Rien n'est jamais retiré, donc aucune référence morte ni `handle` réutilisé, et l'ordre de création ne dépend plus de la partie (§ 5). Le délai est le même qu'avec `createCollider` : un pas. Seule différence : une barricade détruite reste vue un pas de plus (avec `removeCollider`, zéro).

### Le joueur est dans le volume quand le collider apparaît [exéc q2]

Barricade de 2 × 2 × 0,4 m et mur de 2 × 3 × 1 m, joueur à trois endroits du volume, 2 s par essai (30 essais) :

- **Il n'est pas éjecté** : immobile, il reste dedans (120 pas sur 120).
- **Il n'est pas coincé non plus, en général** : il ressort en marchant en 2 à 13 pas, y compris en traversant toute l'épaisseur. Un cas reste bloqué : parti à 0,3 m du centre, vers la face la plus lointaine, il s'arrête après 9 cm et n'avance plus (dans les deux volumes) ; il ressort par l'autre côté.
- Un saut sur place monte à 1,40 m et le fait retomber dedans.
- Tant qu'il est dedans, `joueurDansLeDecor()` est vrai : le compteur `mursTraverses` de `partie.ts` monterait à chaque pas.

Conclusion : refuser la pose tant que la capsule du joueur recoupe le volume. La garde tient en un appel, `world.intersectionWithShape(centre, rotation, new RAPIER.Cuboid(…), undefined, undefined, undefined, undefined, (c) => c.handle === capsule.handle)` : vrai jusqu'à 0,54 m du centre, faux à 0,56 m, pour un contact attendu à 0,55 m [exéc q2]. Pour un ennemi sans collider, le même test se fait par distance dans la partie.

## 3. Le joueur bute-t-il contre des ennemis mobiles ?

Deux façons de donner une bille à l'ennemi ont été essayées :

- **« cin »**, la piste demandée : `RigidBodyDesc.kinematicPositionBased()` + `ColliderDesc.ball(rayon)`, déplacée à chaque pas par `body.setNextKinematicTranslation` [types `dynamics/rigid_body.d.ts`].
- **« fixe »** : `ColliderDesc.ball(rayon)` **sans corps**, déplacée à chaque pas par `collider.setTranslation({x, y, z})` [types `geometry/collider.d.ts` : « Sets the translation of this collider » ; guide colliders, « Position », qui montre cet appel après la création]. Pour le contrôleur c'est du décor qui change de place.

Contact attendu entre les axes : rayon du joueur 0,35 + rayon de la bille + écart 0,05, soit 0,80 m (bille de 0,4) et 1,10 m (bille de 0,7).

### (a) Le joueur avance vers une bille immobile [exéc q3 a]

3 s à 6 ou 11 m/s, bille de 0,4 ou 0,7 m, joueur décalé de 0, 5, 20 ou 50 cm de l'axe : 16 cas par façon.

- **Il n'entre jamais dans la bille** : distance minimale 0,795 à 0,803 m (bille de 0,4) et 1,100 à 1,101 m (bille de 0,7), dans les 32 cas.
- **« cin » : il reste collé.** Dans 4 des 12 cas décalés, il ne contourne pas la bille : 138 à 161 pas sur 180 sans aucun déplacement, et autant de pas où le contrôleur atteint sa limite de 20 collisions. Dans 3 des 4 cas dans l'axe il est encore arrêté contre elle à la fin des 3 s (137 à 151 pas sans avancer). Les cas collés ne sont pas les mêmes selon le sol posé autour (un sol de 32 × 32 m au lieu de 16 × 80 m en colle d'autres, observé une fois) : le défaut est là, son déclenchement est capricieux.
- **« fixe » : il contourne.** 0 pas sans avancer dans les 12 cas décalés. Dans l'axe exact à 6 m/s, il pousse 64 ou 65 pas (1,1 s) puis glisse sur le côté (autour de la bille de 0,7 m, le tour n'est pas fini à 3 s) ; à 11 m/s, 8 à 13 pas.

### (b) Une bille avance à 4 m/s vers le joueur immobile [exéc q3 b]

| | « cin » | « fixe » |
|---|---|---|
| la bille s'arrête au contact | joueur déplacé de 0,07 m | joueur déplacé de 0,00 m |
| la bille continue tout droit | **joueur poussé sur 6,90 m** (7,22 m pour la bille de 0,7), jamais recoupé | joueur déplacé de 0,002 m, **la bille le traverse** (distance minimale 0,002 m) |
| ensuite, 1 s de marche dans 8 directions | 5,8 à 6,0 m parcourus sur 6,0, sauf vers la bille (0,1 m) et, une fois, en biais vers elle (0,6 m) | 4,9 à 6,0 m dans toutes les directions une fois la bille passée ; vers la bille quand elle est au contact : 0,0 m |

Avec « cin », c'est le contrôleur qui déplace le joueur avec le corps cinématique qu'il touche (lecture de [issue 1072], qui cite le code du moteur). Avec « fixe », rien ne pousse : c'est à la partie d'arrêter l'ennemi avant le contact, comme la règle de E1 (arrêt à 1 m).

### (c) Joueur dos à un mur, entouré de billes de 0,4 m [exéc q3 c, q3c]

Mur dont la face est à 5 cm du joueur ; les billes arrivent à 4 m/s en demi-cercle et s'arrêtent au contact (0,80 m) ou à 0,50 m (elles recoupent alors le joueur de 30 cm). Six billes à 30° d'écart se recouvrent entre elles ; trois billes à 60° ne se recouvrent pas.

- **Mur** : 0 pas dans le mur, dans tous les essais des deux façons.
- **Encerclé au contact, il ne peut plus marcher** dans les trois directions essayées, vers les billes, vers le mur, le long du mur (attendu : il est enfermé). Reste le saut :

| | « cin » | « fixe » | « fixe » + billes recoupantes ignorées |
|---|---|---|---|
| 6 billes au contact, saut seul | **pieds à 0,00 pendant 3 s : le saut ne part pas** (237 pas à 20 collisions) | monte à 1,40 m | 1,40 m |
| 6 billes au contact, saut en avançant | ne part pas | **sort** par-dessus les billes | sort |
| 3 billes au contact, saut seul / en avançant | ne part pas / sort (1,18 m) | 1,40 m / sort | 1,40 m / sort |
| 6 billes à 0,50 m, saut seul / en avançant | 0,09 m / 0,25 m, enfermé | 1,40 m puis posé sur les billes / **ne part pas** (237 pas à 20 collisions) | 1,40 m / **sort** |
| 3 billes à 0,50 m, saut seul / en avançant | 1,39 m / ne part pas | 1,40 m / sort | 1,40 m / sort |

« Ignorées » : avant chaque appel, la partie liste les billes qui recoupent déjà la capsule de plus de 5 mm, et le prédicat du contrôleur les écarte par leur `handle`.

### (d) Le joueur saute sur une bille [exéc q3 d]

- Lâché au-dessus de la bille, 3 s sans commande : **« au sol » et immobile** tant que son axe est à 30 cm ou moins de celui de la bille (pieds à 0,80 m sur la bille de 0,4, à 1,40 m sur celle de 0,7 ; 168 pas « au sol » sur 180, les 12 autres sont la chute). À 45 cm ou plus sur la bille de 0,4, il glisse et retombe au sol. Sur la bille de 0,7 il tient jusqu'à 45 cm ; à 60 cm il glisse avec « fixe » et reste accroché au flanc, pieds à 1,18 m, avec « cin ».
- Vrai saut : en course à 6 m/s, saut pris à 3,3 m de la bille, touche lâchée au-dessus : posé à 0,80 m, « au sol ». Il peut **ressauter de là : pieds à 2,20 m**. Dans l'épreuve de foule, le robot atteint 2,80 m en ressautant de la bille de 0,7.
- La bille qui roule sous lui à 4 m/s ne l'emporte pas : il reste sur place et retombe au sol (les deux façons).

### (e) Coût de 30 billes déplacées à chaque pas [exéc q3 e]

Salle fermée de 24 m, 6 000 pas mesurés, deux séries :

| | Moyenne par pas | 99e centile |
|---|---|---|
| 0 bille | 0,030 ms | 0,14 à 0,17 ms |
| 30 billes « cin » | 0,072 à 0,078 ms | 0,33 à 0,40 ms |
| 30 billes « fixe » | 0,056 à 0,061 ms | 0,28 à 0,40 ms |

Déplacer les 30 billes prend 0,003 ms de ce total. Des pas isolés montent à 1 à 14 ms dans les trois cas, sans bille aussi. Le budget d'un pas est de 16,7 ms.

### Épreuve d'ensemble [exéc q3f]

30 ennemis (29 billes de 0,4 m, une de 0,7 m) vont droit sur le joueur à 4 m/s dans une salle fermée de 24 m à deux piliers ; un joueur-robot change de cap et d'allure (6 ou 11 m/s) toutes les 0,3 à 1,5 s et saute en moyenne tous les 45 pas ; 5 graines × 60 s = 18 000 pas par ligne. Les ennemis ne s'écartent pas les uns des autres. « Marge » : ils s'arrêtent à (rayon + marge) de l'axe du joueur ; 0,6 m redonne la règle de E1 (1,0 m pour la bille de 0,4). « Pas gelé » : une commande de déplacement, et moins de 0,1 mm parcouru (pousser droit dans un mur en fait partie : c'est la ligne « rien »). « Piège » : pas gelé où, en plus, ni les 8 directions ni le haut ne donnent 1 cm.

| Marge | Façon | Pas gelés | Dont pièges | Plus longue série gelée | Pas où une bille recoupe le joueur de plus de 2 cm | Pieds max |
|---|---|---|---|---|---|---|
| 0,6 m | rien (E1) | 29 | 0 | 0,07 s | 682 | 1,43 m |
| 0,6 m | « cin » | **555** | 0 | **1,72 s** | 0 | 2,78 m |
| 0,6 m | « fixe » | 88 | 0 | 0,18 s | 0 | 2,71 m |
| 0,6 m | règle de jeu | 28 | 0 | 0,05 s | 486 | 1,42 m |
| 0,45 m | « cin » | 406 | 0 | 0,55 s | 0 | 2,80 m |
| 0,45 m | « fixe » | 118 | 0 | 0,22 s | 0 | 2,72 m |
| 0,50 m | « fixe » (essai de la revue) | 95 | 0 | 0,37 s | — | — |
| 0,44 m | « fixe » (revue) | 242 | 0 | 0,68 s | — | — |
| 0,42 m | « fixe » (revue) | 293 | 0 | 0,58 s | — | — |
| **0,40 m, le contact** | « fixe », avec ou sans recoupantes ignorées (revue) | **1 059** | **534** | **1,83 s** | — | — |
| aucun arrêt | « cin » | **2 869** | **2 107** | **34,00 s** | 3 112 | 2,70 m |
| aucun arrêt | « fixe » | 95 | 0 | 0,20 s | 1 372 | 2,80 m |
| aucun arrêt | « fixe » + recoupantes ignorées | 61 | 0 | 0,13 s | 1 360 | 2,80 m |
| aucun arrêt | règle de jeu | 36 | 0 | 0,05 s | 1 759 | 1,43 m |

**Au contact exact (marge 0,40 m, arrêt à 0,80 m d'axe à axe), « fixe » piège le joueur, et plus que « cin » à la même marge** : 534 pas piégés contre 35, 1,83 s gelé (`node q3f-foule.mjs 60 0.40`, relancé par la revue). Le piège n'apparaît qu'à 0,40 m : 0 piège à 0,41, 0,42, 0,43, 0,44, 0,45 et 0,50 m (0,41 : 283 pas gelés, 0,65 s ; 0,43 : 329, 0,92 s) ; les pas gelés passent de 242 à 118 entre 0,44 et 0,45 m, d'où la recommandation du contact plus 5 cm. Le seuil n'a pas été situé pour la bille de 0,7 m. 0 pas dans un mur sur toutes les lignes. Avec une marge, « fixe » et « fixe » + ignorées donnent les mêmes chiffres (aucune bille ne recoupe le joueur). « Règle de jeu » : aucun collider ; la partie retire du déplacement voulu la part qui rapproche d'un ennemi dont l'axe est à moins de la distance de contact, quand les pieds du joueur sont sous le sommet de la bille. Elle ne gèle jamais, mais laisse entrer : le joueur retombe dans les billes après un saut (recoupement jusqu'à 0,92 m).

### Où en sont les issues (lues le 2026-12-24)

| Issue | État | Ce qu'elle dit | Pour Canton |
|---|---|---|---|
| [issue 1072] | ouverte depuis le 2026-11-11, un commentaire de son auteur, aucune réponse des mainteneurs, aucune PR liée | Sur un corps cinématique à l'arrêt le personnage n'avance presque plus : 0,50 m en 1 s au lieu de 5,00 en 0.21.0, 20 collisions par appel. Reprend [issue 747], fermée le 2024-10-14, sans correctif lié selon l'auteur de 1072. | **C'est le défaut reproduit en (a), (c) et dans l'épreuve.** |
| [issue 488] | ouverte depuis le 2023-05-04, dernière activité le 2025-06-02 (un utilisateur demande des nouvelles) | Le personnage s'enfonce dans une plateforme cinématique qui monte, et peut la traverser. | Même famille : corps cinématique sous le contrôleur. |
| [issue 1009] | ouverte depuis le 2026-09-19 | Plantage en poussant un corps dynamique. Un commentaire (pas d'un mainteneur) dit que la PR 1004, sortie dans le moteur 0.36.0, le corrige. | Sans objet : il faut `setApplyImpulsesToDynamicBodies(true)`, que Canton n'active pas. |
| [issue 1020] | ouverte depuis le 2026-09-26, sans commentaire | La poussée d'un corps dynamique léger peut le lancer à 44 fois la vitesse du personnage. | Sans objet, même raison. |
| [issue 1066] | ouverte ; un commentaire du 2026-12-24 la reproduit en JavaScript 0.21.0 sur un pavé de 29 × 71 m | Capsule qui s'enfonce dans un grand pavé. | Voir § 4, dalles. |

### Conclusion

- **Avec un corps cinématique par ennemi (la piste demandée) : non fiable.** Le joueur n'est jamais traversé tant que les ennemis s'arrêtent, mais il reste collé à la bille qu'il touche (jusqu'à 1,72 s sans bouger dans une foule ordinaire, saut impossible quand il est encerclé), une bille qui avance le pousse (6,90 m), et si les ennemis ne s'arrêtent pas il est piégé 34 s. Le défaut est connu, ouvert, sans correctif annoncé [issue 1072].
- **Avec une bille sans corps déplacée par `collider.setTranslation` : fiable dans ces essais**, à trois conditions que la spec doit écrire :
  1. l'ennemi s'arrête **à 5 cm au moins du contact** : arrêt réel à 0,85 m d'axe à axe au moins pour la bille de 0,4 m et à 1,15 m au moins pour celle de 0,7 m, dépassement de la navigation compris (E1 a relevé 0,9 m pour 1 m demandé). À 0,80 m exactement le joueur est piégé (534 pas sur 18 000). La règle de E1, 1 m, ne suffit pas à la blindée ;
  2. le contrôleur ignore toute bille qui recoupe déjà le joueur (liste faite avant l'appel, prédicat sur `c.handle`) : sans cela, un cas construit à 6 billes le prive de son saut ;
  3. on accepte que le joueur monte sur les billes et en ressaute (pieds à 2,20 m, 2,80 m depuis la blindée), ou on l'interdit par une règle.
  Déplacée de 6,7 cm par pas (4 m/s), la bille est vue sans retard ; téléportée (apparition, replacement), elle n'est vue qu'au pas suivant [§ 2]. **Essayé à 4 m/s seulement** : à 8 m/s, 11 appels du contrôleur sur 21 finissent dans la bille (7,1 cm), à 12 m/s 13 sur 21 (13,1 cm), ce qui la ferait ignorer par la condition 2 (déduit ; non observé dans la foule à 8 m/s, marge 0,45 m : 0 recoupement, 0 piège). Mais le joueur reste collé plus longtemps dès que l'ennemi accélère : foule à 5 m/s, 362 pas gelés et 1,03 s ; à 6 m/s, 636 et 1,80 s ; à 8 m/s, 685 et 1,05 s, contre 118 et 0,22 s à 4 m/s (essais de la vérification). La vitesse de l'ennemi est une valeur de sensation : 4 m/s est la seule vitesse où la bille est essayée sans réserve, et tout changement demande de relancer l'épreuve.
- **Alternative sans aucun corps** : la règle de jeu de l'épreuve (une dizaine de lignes dans la partie, aucun appel à Rapier). Elle ne gèle jamais et ne dépend d'aucun défaut du contrôleur, mais le joueur entre dans les ennemis d'un pas de déplacement, et de toute leur hauteur quand il leur retombe dessus.

## 4. Escaliers et étage

### (a) Rampe et (b) vraies marches [exéc q4 a, b]

Même dénivelé : 4 m sur 8 m. Rampe : un pavé de 8,94 × 0,2 × 4 m incliné de 26,57°. Marches : 20 pavés pleins de 0,2 m de haut et 0,4 m de profondeur. Palier haut en dalles de 4 m. Mesures prises entre 0,5 et 7,5 m du pied.

| | Rampe | Vraies marches |
|---|---|---|
| montée à 6 m/s : vitesse horizontale réelle | 4,80 m/s (80 %) | 4,63 m/s (77 %) |
| montée à 11 m/s | 8,80 m/s (80 %) | 8,83 m/s (80 %) |
| montée lente, 1 / 2 / 4,2 m/s | 80 % à toute allure | 56 % / 65 % / 70 % |
| montée en biais à 6 m/s | 80 % | 71 % |
| descente à 6 m/s | 100 %, 0 pas « en l'air » sur 71 | 100 %, 0 pas « en l'air » sur 70 |
| descente à 11 m/s | 100 %, **0 pas « en l'air » sur 38** | 100 %, **15 pas « en l'air » sur 38 : il décolle**, jusqu'à 0,80 m au-dessus des marches, sur ce départ ; la revue a balayé 101 départs : 1 seul décolle dans l'axe z = 0, aucun à z = -1 |
| descente à 7,5 / 8 / 9 / 10 m/s | — (revue : 0 départ sur 404 à 10 et 11 m/s) | 0 pas « en l'air » sur le départ essayé ; la revue en trouve à 10 m/s sur 2 départs sur 101 (22 pas, pieds à 0,67 m), aucun à 9 m/s sur 202 |
| pas sans avancer, pas à 20 collisions, pas dans le décor | 0, 0, 0 | 0, 0, 0 (un repli du contournement de `physique.ts` à 8 m/s) |
| plus grand saut des pieds en un pas, à 6 / 11 m/s | 0,05 / 0,09 m | 0,08 / 0,16 m (les pieds oscillent de 0 à 0,20 m au-dessus du profil) |
| à l'arrêt 5 s | glisse de 1,3 cm puis ne bouge plus | ne bouge pas ; posé à cheval sur la contremarche suivante, il recule de 15 cm jusqu'à ne plus la toucher |
| arrêt net en pleine descente au sprint | glisse de 0,8 cm en 3 s | — |

- Les 80 % de la rampe sont le carré du cosinus de la pente (0,894²) : le contrôleur couche le déplacement demandé sur la pente. Vérifié de 10° à 26,57° [exéc q4 g]. En descente, l'accroche au sol rend 100 %.
- Sur la rampe, les pieds lus sont 4,7 cm au-dessus de la surface : c'est le bas arrondi de la capsule.
- Saut pris en descente au sprint sur la rampe : retombe sur la rampe, 0 cm sous la surface, pas dans le décor.
- Sous la rampe il reste un coin vide : le joueur y entre par le côté haut, bute là où le dessous est à 1,95 m, et ressort ; 0 pas dans le décor.
- La marche automatique réglée à 0,3 m franchit sans sauter un ressaut jusqu'à 0,36 m et bute à 0,40 m [exéc q4 b].

### Quelle pente [exéc q4 g]

Rampe de 8 m au sol, 6 m/s :

| Pente | Montée | À l'arrêt 3 s |
|---|---|---|
| 10° à 26,57° | vitesse = 6 × cos² (5,82 à 4,80 m/s), 0 pas sans avancer | glisse de moins de 1 cm |
| 29° | 4,41 m/s (4,59 attendus) | glisse de moins de 1 cm |
| 31° à 44° | 4,22 à 2,90 m/s, 20 cm/s sous le cos² | **glisse de 0,43 à 0,64 m** (au-dessus du réglage de glissade, 30°) |
| 46° | ne monte pas (réglage de montée, 45°) | glisse |

En descente, 0 pas « en l'air » à toutes ces pentes. Explication probable de la perte au-delà de 27° : le rayon `solDessous` de `physique.ts` porte à 1,00 m sous le centre, et sur une pente le sol est à 0,55 + 0,40 / cos(pente) sous lui, soit 0,997 m à 26,57° et plus de 1,00 m à partir de 27,3° ; la poussée vers le bas revient alors (calcul, non vérifié par un essai dédié).

### Rotation autour de x [exéc q4 c]

`{ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }`. **Un angle positif fait monter le côté nord (-z)** : avec a = +26,57°, le dessus du pavé est à 3,612 m à z = -3, 2,112 m à z = 0, 0,612 m à z = +3, pente mesurée 0,5000. La même rampe tournée nord-sud se monte comme l'autre : 2,52 s à 6 m/s, 1,37 s à 11 m/s, 0 pas « en l'air », écart à la surface 5 cm au plus. Le champ `pente` de `Pave` ne suffit plus : il faut un second angle ou un axe.

### Dalle de pont ou de mezzanine [exéc q4 d]

Dalle seule, dessus à 4 m. Capsule lâchée de 0,3 m sur 73 positions (centre, diagonales, axes, grille), 2 s ; puis traversées par le centre à 6 et 11 m/s, sur les deux axes et la diagonale. « Défaut » : pieds à plus de 1 cm de la surface à la fin.

| Dalle | Épaisseur 0,4 m : défauts, pire enfoncement (lâcher ou traversée) | Épaisseur 1 m : idem |
|---|---|---|
| 2 × 2, 4 × 4, 6 × 6 | 0 défaut, 0,1 cm au plus | 0 défaut, 0,2 cm au plus |
| 4 × 8, 6 × 12 | 0 défaut, 1,0 cm au plus | 0 défaut, 0,1 cm |
| 8 × 8 | 0 défaut, 0,3 cm | 0 défaut à la fin, 1,4 cm pendant la chute |
| 10 × 10 | 0 défaut, 0,9 cm | **4 défauts**, 2,8 cm |
| 12 × 12 | 0 défaut, 0,2 cm | **3 défauts**, 5,7 cm |
| 16 × 16 | **5 défauts**, 5,9 cm | **11 défauts**, 5,9 cm |
| 4 × 12 | **1 défaut**, 2,9 cm | 0 défaut, 1,1 cm |
| 4 × 16 | 0 défaut, 0,2 cm | **3 défauts**, 4,8 cm |
| 4 × 24 | 0 défaut à la fin, 3,2 cm en traversée | 0 défaut, 1,3 cm |
| 8 × 16 | 0 défaut, 0,2 cm | **4 défauts**, 3,4 cm |

Le défaut dépend de l'endroit plus que de la taille : la série n'est pas régulière, et 73 positions ne sont pas une preuve. **Sans défaut ni enfoncement de plus de 2 mm dans ces essais : les carrés jusqu'à 6 m et la dalle de 4 × 8 m.** La dalle de 4 m de E1 garde la meilleure preuve (360 essais dans `rapier.md`). Un pont se pave donc en dalles de 4 m, jamais d'une seule dalle de 4 × 12 m. Le commentaire du jour sur [issue 1066] lie le défaut à un lancer de forme capsule contre pavé qui rend une distance fausse quand on lui demande de s'arrêter à l'écart du contrôleur.

### Passer et sauter sous un pont [exéc q4 e]

Tablier de 4 m de large et 0,4 m d'épaisseur ; le joueur passe dessous de -6 à +6 m et saute au milieu.

| Dessous du tablier | Pieds au plus haut | Durée en l'air | Trajet à 6 m/s / 11 m/s |
|---|---|---|---|
| pas de pont | 1,40 m | 0,65 s | 2,02 s / 1,10 s |
| 3,60 m (tablier dont le dessus est à 4 m) et 3,30 m | 1,40 m | 0,65 s | 2,02 s / 1,10 s : **aucune gêne** |
| 3,25 m / 3,20 m / 3,00 m | 1,35 / 1,30 / 1,10 m | 0,65 / 0,65 / 0,62 s | inchangé |
| 2,60 m / 2,20 m | 0,70 / 0,30 m | 0,55 / 0,47 s | inchangé |
| 1,90 m | ne passe pas | | |

0 pas dans le décor partout. Sous 3,30 m, la tête touche et le saut est rogné ; `partie.ts` ne remet pas la vitesse verticale à zéro au plafond (lecture du code), le joueur reste donc sous le tablier le temps que sa vitesse s'inverse.

### Chute depuis la mezzanine [exéc q4 f]

Le joueur quitte un palier en marchant ou en sprintant. Gravité 25 m/s².

| Hauteur | Vitesse verticale atteinte (théorie √(2gh)) | Déplacement vertical par pas | Pieds au plus bas, à la fin |
|---|---|---|---|
| 4 m, à 6 et 11 m/s | 13,33 m/s (14,14) | 0,22 m | 0,000 ; 0,000 |
| 8 m | 19,58 m/s (20,00) | 0,32 m | 0,000 ; 0,000 |
| 20 m / 50 m / 100 m | 31,25 / 50,00 / 70,42 m/s | 0,51 / 0,83 / 1,17 m | 0,000 ; 0,000 |
| 200 m | 100,00 m/s | 1,66 m | 0,000 ; 0,000 |

Mêmes résultats sur un sol de 1 m, 0,4 m, 0,2 m et 0,1 m d'épaisseur ; 0 pas dans le décor. Le joueur atterrit sans traverser, avec une large marge.

## 5. Rejeu à l'identique

- Le guide : mêmes conditions de départ = mêmes paramètres, corps et colliders construits de la même façon, et **« ajoutés et retirés exactement dans le même ordre »** ; le condensé de `world.takeSnapshot()` pris après le même nombre de pas doit alors être le même ; `Math.sin` et `Math.cos` ne sont pas sûrs d'une plateforme à l'autre [guide determinism]. La réserve de `rapier.md` § 2 sur le déterminisme entre machines reste entière.
- Essai [exéc q5] : 1 800 pas, joueur-robot à graine, 30 billes sans corps déplacées à chaque pas, barricades posées, retirées, désactivées, réactivées, reposées à dix moments ; aucune fonction trigonométrique. Condensé SHA-256 de l'instantané (19 506 octets, 72 colliders à la fin) tous les 300 pas :
  - deux exécutions dans le même processus : les six condensés sont identiques (`5b4cbe92dade6ac4` au pas 300, `1b76c94a6834b38e` au pas 1 800), position finale identique au bit près ;
  - deux processus séparés : mêmes six condensés, même position ;
  - contre-épreuve : deux barricades créées dans l'ordre inverse au même pas : **les six condensés changent**, alors que la position finale du joueur reste la même ;
  - autre graine des commandes : condensés différents.
- L'ordre de création compte donc, même quand le jeu ne le voit pas. Avec un collider par emplacement créé à la construction (§ 2), cet ordre est fixé une fois pour toutes.

## 6. Mémoire

Une partie : salle fermée, 30 billes déplacées à chaque pas, 600 pas, 60 barricades créées et 60 retirées, contrôleur, puis `world.free()`. Mesure par `process.memoryUsage()` après un ramasse-miettes forcé (`node --expose-gc`) et 20 parties d'échauffement [exéc q6].

| | `external` (où V8 compte la mémoire WebAssembly) | `rss` | `heapUsed` |
|---|---|---|---|
| départ | 9,1 Mo | 86,4 Mo | 12,6 Mo |
| après 100 / 200 / 300 parties avec `world.free()` | 9,1 / 9,1 / 9,1 Mo | 99,7 / 103,9 / 121,5 Mo | 12,6 Mo |
| après 100 / 200 / 300 parties **sans** `world.free()` | 17,7 / 26,4 / 35,1 Mo | 109,1 / 128,0 / 137,6 Mo | 12,7 puis 7,7 Mo |
| 1 500 parties avec `world.free()` (autre série) | 9,1 Mo du début à la fin | 225 Mo au départ, puis 127, 131, 180, 180 Mo | 7,4 Mo |

- `external` ne bouge pas avec `world.free()` et gagne 87 ko par partie sans : c'est l'indicateur à suivre. `rss` monte et descend sans lien avec le nombre de parties (elle baisse de 45 Mo sur la série de 1 500) : elle ne prouve ni fuite ni absence de fuite.
- Un seul monde, 200 000 cycles créer / retirer : `external` vaut 9,0 Mo aux quatre relevés, il reste 41 colliders, l'instantané fait 12 320 octets [exéc q6, mode usure].

## Recommandation pour E2

1. **Groupes** : décor `0x0001FFFF`, barricade `0x0002FFFF`, ennemi `0x0004FFFF` ; requêtes `0xFFFF0001` (balles, pieds des ennemis), `0xFFFF0003` (ligne de vue du coup, capsule témoin, rayon « sol dessous »), contrôleur du joueur `0xFFFF0003` ou `0xFFFF0007`. Le mur posé de E5 prend les groupes du décor [§ 1].
2. **Barricades** : un collider par emplacement, créé avec le décor et désactivé ; `setEnabled` à la pose et à la destruction ; pose refusée tant que le joueur est dans le volume ; ne jamais `removeCollider` en cours de partie. Effet au pas suivant [§ 2].
3. **Ennemis** : pas de corps cinématique. Si le joueur doit buter : une bille sans corps par ennemi, déplacée par `collider.setTranslation`, aux trois conditions du § 3, dont un arrêt réel à 5 cm au moins du contact ; essayée à 4 m/s, à relancer si la vitesse de l'ennemi change. Sinon, aucun collider et la règle de jeu. Le choix entre les deux est une décision de jeu (monter sur les ennemis), pas de technique.
4. **Étage** : escaliers en rampe (pavé incliné, 27° au plus) plutôt qu'en marches : sur des marches, le joueur décolle en descente à 10 et 11 m/s, rarement et selon son point de départ (1 à 2 départs sur 101, vus seulement dans l'axe z = 0), jamais sur la rampe (0 sur 404) ; un second angle dans `Pave` pour les rampes nord-sud ; ponts et mezzanine en dalles de 4 m ; dessous d'un pont à 3,30 m au moins du sol pour ne pas rogner le saut [§ 4].
5. **Rejeu et mémoire** : rien à changer ; l'ordre de création reste fixe grâce au point 2 ; `world.free()` en fin de partie, et suivre `external`, pas `rss` [§ 5, § 6].

Exemple exécuté tel quel contre le paquet (`node exemple-e2.mjs` : « Rapier 0.21.0 | Node v24.19.0 | les 8 vérifications passent ») ; seul le chemin d'import diffère dans le dépôt (`@dimforge/rapier3d-compat`) :

```js
import assert from 'node:assert/strict'
import RAPIER from 'file:///C:/Users/antoi/Documents/Netechoppe/canton/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs'

await RAPIER.init()
const monde = new RAPIER.World({ x: 0, y: 0, z: 0 })
monde.timestep = 1 / 60

// Qui je suis (16 bits hauts d'un collider) ; un collider accepte toute requête (filtre 0xFFFF).
const DECOR = 0x0001_ffff // sols, murs, et à E5 le mur posé
const BARRICADE = 0x0002_ffff
const ENNEMI = 0x0004_ffff
// Ce qu'une requête voit (16 bits bas) ; elle appartient à tous les groupes (0xFFFF en haut).
const VOIT_DECOR = 0xffff_0001 // balles, pieds des ennemis
const VOIT_OBSTACLES = 0xffff_0003 // ligne de vue du coup d'un ennemi, capsule témoin
const VOIT_TOUT = 0xffff_0007 // contrôleur du joueur

// Décor : une dalle de 4 m, un mur au nord (face sud à z = -5,5).
monde.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.5, 4).setTranslation(0, -0.5, -2).setCollisionGroups(DECOR))
monde.createCollider(RAPIER.ColliderDesc.cuboid(2, 2, 0.5).setTranslation(0, 2, -6).setCollisionGroups(DECOR))
// Rampe nord-sud : rotation d'angle a autour de x, un angle positif fait monter le côté nord (-z).
const a = Math.atan2(4, 8)
monde.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.1, 4.47).setTranslation(10, 2, 0).setRotation({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }).setCollisionGroups(DECOR))

// Une barricade par emplacement, créée avec le décor, désactivée : elle ne sera jamais retirée, seulement activée ou non.
const DEMI_BARRICADE = { x: 1, y: 1, z: 0.2 }
const barricade = monde.createCollider(
  RAPIER.ColliderDesc.cuboid(DEMI_BARRICADE.x, DEMI_BARRICADE.y, DEMI_BARRICADE.z).setTranslation(0, 1, -3).setCollisionGroups(BARRICADE).setEnabled(false),
)
// Un ennemi : une bille SANS corps, déplacée par collider.setTranslation (pas de corps cinématique : issue 1072).
const bille = monde.createCollider(RAPIER.ColliderDesc.ball(0.4).setTranslation(1.5, 0.4, -1).setCollisionGroups(ENNEMI))

const corps = monde.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.95, 0))
const capsule = monde.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.35), corps)
const controleur = monde.createCharacterController(0.05)
controleur.enableAutostep(0.3, 0.2, false)
controleur.enableSnapToGround(0.3)
monde.step() // avant ce pas, rien n'est vu

const rayon = (origine, direction, portee, voit) => monde.castRay(new RAPIER.Ray(origine, direction), portee, true, undefined, voit, capsule)?.timeOfImpact ?? null
const YEUX = { x: 0, y: 1.65, z: 0 }
const NORD = { x: 0, y: 0, z: -1 }
// Billes que le contrôleur doit ignorer parce qu'elles recoupent déjà le joueur : liste faite AVANT l'appel,
// le prédicat ne lit que c.handle (relire le monde dans ce prédicat empêche ensuite monde.free()).
const ignorees = new Set()
function deplacer(dx, dz) {
  const p = corps.translation()
  controleur.computeColliderMovement(capsule, { x: dx, y: 0, z: dz }, undefined, VOIT_TOUT, (c) => !ignorees.has(c.handle))
  const m = controleur.computedMovement()
  corps.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z })
  monde.step()
  return corps.translation()
}
/** Pose la barricade si le joueur n'est pas dans son volume. */
function poserBarricade() {
  const t = barricade.translation()
  const occupe = monde.intersectionWithShape(t, barricade.rotation(), new RAPIER.Cuboid(DEMI_BARRICADE.x, DEMI_BARRICADE.y, DEMI_BARRICADE.z), undefined, undefined, undefined, undefined, (c) => c.handle === capsule.handle)
  if (occupe) return false
  barricade.setEnabled(true)
  return true
}

// 1. Barricade couchée : tout passe.
assert.equal(rayon(YEUX, NORD, 100, VOIT_OBSTACLES).toFixed(2), '5.50')
// 2. Posée : visible au pas suivant, pas avant.
assert.equal(poserBarricade(), true)
assert.equal(rayon(YEUX, NORD, 100, VOIT_OBSTACLES).toFixed(2), '5.50')
monde.step()
assert.equal(rayon(YEUX, NORD, 100, VOIT_DECOR).toFixed(2), '5.50') // la balle la traverse et s'arrête au mur
assert.equal(rayon(YEUX, NORD, 100, VOIT_OBSTACLES).toFixed(2), '2.80') // le coup de l'ennemi s'y arrête
// 3. Le joueur bute dessus (face sud à z = -2,8 ; rayon 0,35 + écart 0,05).
let p
for (let i = 0; i < 60; i++) p = deplacer(0, -0.1)
assert.equal(p.z.toFixed(2), '-2.40')
// 4. Cassée : setEnabled(false), disparue au pas suivant ; le joueur passe et bute sur le mur.
barricade.setEnabled(false)
for (let i = 0; i < 60; i++) p = deplacer(0, -0.1)
assert.equal(p.z.toFixed(2), '-5.10')
// 5. Le joueur est dans le volume : la pose est refusée.
corps.setTranslation({ x: 0, y: 0.95, z: -3 }, true)
monde.step()
assert.equal(poserBarricade(), false)
// 6. La bille : le joueur bute dessus (contact à 0,35 + 0,4 + 0,05 = 0,80 m des centres), la balle ne la voit pas.
corps.setTranslation({ x: 0, y: 0.95, z: -1 }, true)
monde.step()
for (let i = 0; i < 60; i++) p = deplacer(0.1, 0)
assert.equal((1.5 - p.x).toFixed(2), '0.80')
assert.equal(rayon({ x: 0, y: 0.4, z: -1 }, { x: 1, y: 0, z: 0 }, 100, VOIT_DECOR), null)
// 7. La bille avance sur le joueur (elle ne le pousse pas) : une fois qu'elle le recoupe, il l'ignore et reste libre.
bille.setTranslation({ x: p.x + 0.3, y: 0.4, z: -1 })
monde.step()
ignorees.add(bille.handle) // la partie le calcule par distance, à chaque pas
const avant = p.x
for (let i = 0; i < 10; i++) p = deplacer(0.1, 0)
assert.equal((p.x - avant).toFixed(2), '1.00')
// 8. Rampe nord-sud : le dessus monte vers le nord avec une pente de 0,5.
const haut = (z) => 10 - rayon({ x: 10, y: 10, z }, { x: 0, y: -1, z: 0 }, 20, VOIT_DECOR)
assert.equal(((haut(-3) - haut(3)) / 6).toFixed(3), '0.500')

console.log('Rapier', RAPIER.version(), '| Node', process.version, '| les 8 vérifications passent')
monde.free()
```

## Faits établis à la correction du ticket 12 (2026-12-24)

Source du moteur 0.36.0 lue ce jour : `src/control/character_controller.rs` du dépôt `dimforge/rapier`, étiquette `v0.36.0`. Essais sous Node 24.19 contre le paquet installé.

- **`computedGrounded()` n'est pas « posé sur le sol »** : il rend vrai dès qu'un pavé est à moins de 10 cm de la capsule (écart du contrôleur + 5 cm) avec une normale de contact à moins de 89,94° de la verticale [`is_grounded_at_contact_manifold`, `predict_ground`]. Chaque pavé est jugé seul : un pavé caché derrière un autre compte. Vérifié : en l'air contre le flanc d'une rampe, pieds à 1,23 m, il rend vrai. `physique.ts` ne s'en sert plus (fonction `porte`).
- **Le contrôleur retient la capsule sur une arête** tant que l'axe du corps dépasse l'arête de moins de 0,19 à 0,20 m (pente de glissade de 30° mesurée à l'écart de 5 cm) ; au-delà elle glisse et tombe [exéc, pavé seul, chute libre].
- **`castShape` avec `targetDistance` = l'écart du contrôleur rend une normale fausse au centre d'une dalle de 4 m** : 0,57 au lieu de 1 en (9,9989 ; -1,9985) du stand de tir. Avec `targetDistance` = 0 la normale est juste. Même famille que [issue 1066] ; le contrôleur, lui, lance toujours avec son écart.
- **La marche automatique joue aussi en l'air** : `handle_stairs` ne regarde pas si le personnage touche le sol, contrairement à ce que dit le guide (cité dans `rapier.md` § 3). Mesuré avant et après la correction : avec un saut de 1,40 m, le joueur qui saute contre un bloc monte dessus jusqu'à 1,80 m de haut, et bute à 1,90 m. Non changé : c'est le déplacement validé à E1.
- **Tête contre un plafond**, la vitesse verticale n'est pas remise à zéro (déjà noté au § 4) : le joueur reste sous le linteau du bout du pont jusqu'à 20 pas par saut.

## Faits établis à la seconde correction du ticket 13 (2026-12-24)

Essais sous Node 24.19 contre le paquet installé, dans l'arène, par `prevoirJoueur` et par la partie. Ils comptent pour toute règle de la partie qui juge un déplacement avant de le demander (les ennemis barrent, `ennemis.ts`).

- **Le déplacement rendu n'est pas la demande, même sans mur** : en montant une rampe, les quatre cinquièmes dans le sens de la montée (le cos² du § 4) et tout en descendant. Une demande corrigée d'après le déplacement rendu est donc raccourcie à son tour : il faut redemander, et l'écart se divise par cinq à chaque tour. Contre un mur en biais, la part de la correction qui entre dans le mur est perdue : la convergence est plus lente [exéc, rampes A et B, garde-corps].
- **Sur le plat, loin de tout**, le déplacement rendu s'écarte de la demande de moins de 0,01 mm 24 fois sur 25, de 0,3 mm au pire (7 680 demandes, marche, sprint et entre les deux, 64 directions) : une règle qui compare un déplacement rendu à une borne au micron près gèle le joueur un pas de temps en temps.
- **Immobile sur une rampe, le joueur glisse vers le bas** de 0,045 mm par pas (2,7 mm par seconde) : une demande nulle ne rend pas un déplacement nul. C'est la glissade « de moins de 1 cm » du § 4 ; elle ne s'était pas arrêtée après 10 s et 2 cm [exéc, rampe A].
- **Poussé au sprint contre un mur, le joueur en est écarté d'un dixième de millimètre** au pas suivant, sans l'avoir demandé [exéc, mur intérieur du stand de tir].

## API à ne pas utiliser

- **`computedGrounded()` pour décider d'un saut ou remettre la chute à zéro** : voir ci-dessus.
- **`RigidBodyDesc.kinematicPositionBased()` + `setNextKinematicTranslation` pour un ennemi que le contrôleur du joueur voit** : joueur collé, poussé, piégé [§ 3 ; issue 1072]. Ceci remplace le § 10 et la recommandation 6 de `rapier.md` pour ce cas.
- **Toute méthode d'un collider retiré** autre que `isValid()` et `handle` : `translation()`, `isEnabled()`, `setEnabled()`, `setCollisionGroups()` lèvent « unreachable » et le monde entier est perdu, `free()` compris [§ 2].
- **`world.getCollider(handle)` avec le `handle` d'un collider retiré** : rend `null`, puis un autre collider dès qu'une création réutilise la place ; les types annoncent `Collider`, jamais `null` [§ 2 ; types `pipeline/world.d.ts`].
- **Dans le `filterPredicate` de `computeColliderMovement`, toute relecture du monde** (`c.translation()`, `c.collisionGroups()`, `c.isEnabled()`, position d'un corps, `castRay`) : ne lire que `c.handle` [§ 1].
- **`removeCollider` puis `createCollider` pour une barricade sur emplacement** : pas interdit, mais expose aux deux pièges ci-dessus et rend le rejeu sensible à l'ordre [§ 2, § 5]. Préférer `setEnabled`.
- **`QueryFilterFlags` pour séparer barricades et décor**, et la barricade en capteur : les drapeaux trient par nature de corps, pas par rôle [§ 1].
- **`world.updateSceneQueries()`** pour éviter le pas d'attente : absent de 0.21.0 [types ; CL-js 0.11.0 pour son ajout].
- **`setApplyImpulsesToDynamicBodies(true)`** : inchangé depuis E1 [issue 1020].
- Hors API, même rang : une dalle de plus de 6 m d'un seul tenant sous les pieds du joueur ; de vraies marches là où le joueur descend au sprint [§ 4].

## Non vérifié

- **Navigateur** : tout a tourné sous Node 24.19 sur une seule machine. Ni Chrome ni Firefox, ni le coût par pas dans le navigateur, ni le rejeu entre deux machines.
- **Vraie navigation** : les ennemis des essais vont en ligne droite, sans s'écarter les uns des autres. Les agents de recast-navigation dépassent-ils la distance d'arrêt (E1 a relevé 0,9 m pour 1 m demandé), se serrent-ils autour du joueur : non essayé. La condition 1 du § 3 en dépend.
- **Tailles** : barricade de 2 × 2 × 0,4 m, tablier de 0,4 m, marches de 0,2 × 0,4 m sont mes hypothèses ; la spec ne les donne pas. Une barricade de moins de 1,4 m se saute.
- **Billes sur une rampe ou un palier**, bille contre le joueur dans un escalier, bille sous un pont : non essayés.
- **Dalles** : 73 positions par taille, pas une preuve ; entre 6 et 8 m la limite n'est pas située. Dalles inclinées de plus de 9 m : non essayées (la rampe de 8,94 m n'a montré aucun défaut sur ses traversées).
- **Pente au-delà de 27°** : la cause de la perte de vitesse est un calcul, pas un essai.
- **Marches** : seule la taille 0,2 × 0,4 m, de face et à 30° ; ni escalier en maillage glTF, ni escalier étroit entre deux murs, ni effet à l'écran des sauts de 8 à 16 cm des pieds.
- **Rotation autour de x et de z à la fois** : non essayée.
- **Pourquoi** le contrôleur bute sur un capteur, pourquoi `removeCollider` agit sans pas alors que `setEnabled(false)` en demande un, pourquoi un prédicat qui relit le monde bloque `free()` : constatés, pas trouvés dans le guide ni dans les CHANGELOG. Aucune issue cherchée sur ces trois points.
- **Le cas bloqué du § 2** (joueur dans le volume, vers la face lointaine) et les cas collés du § 3 (a) changent avec le nombre de colliders du monde : leur fréquence réelle dans l'arène de E2 n'est pas connue.
- **`@dimforge/rapier3d-deterministic-compat`** : non essayé.
- **Mémoire** : `rss` n'a pas de tendance lisible ; seule `external` a été suivie comme mesure de la mémoire WebAssembly, sur la foi de son comportement sans `free()`.

## Annexe : refaire les exécutions

Les scripts sont dans `C:\Users\antoi\AppData\Local\Temp\claude\s\831187099560\scratchpad\rapier\` (dossier temporaire, hors dépôt : à recopier pour les garder). Chacun se lance par `node <script>` depuis ce dossier et importe le paquet du dépôt par chemin complet. Sorties d'origine dans les fichiers `out-*.txt` du même dossier.

| Script | Ce qu'il fait |
|---|---|
| `commun.mjs` | Portage de `physique.ts` (monde exposé ; options `groupesJoueur`, `groupesTemoin`), joueur de `partie.ts` au préréglage B, sol en dalles de 4 m. |
| `q0-fidelite.mjs` | Compare le portage au vrai `src/partie/physique.ts` sur 1 800 pas. |
| `q1-filtres.mjs`, `q1b-predicat.mjs`, `q1c-signe.mjs` | § 1 : rayons, table des dix couples, contrôleur, forme, mur de E5, drapeaux, capteur, coût ; lectures permises dans un prédicat ; groupes signés. |
| `q2-dynamique.mjs`, `q2b-reference-morte.mjs`, `q2c-deplacement.mjs` | § 2 : délais, ordre dans un pas, joueur dans le volume, garde, coût ; appels sur un collider retiré ; collider sans corps déplacé, groupes changés à chaud. |
| `q3-ennemis.mjs a\|b\|c\|d\|e`, `q3c-detail.mjs` | § 3 (a) à (e) ; détail du saut quand le joueur est encerclé. |
| `q3f-foule.mjs <secondes> <marge>` | Épreuve d'ensemble ; marges 0.6, 0.45, -9 (aucun arrêt). La marge -9 prend environ 3 minutes. |
| `q4-escaliers.mjs a\|b\|c\|d\|e\|f\|g` | § 4 : rampe, marches, rotation autour de x, dalles, pont, chute, pentes. |
| `q5-rejeu.mjs`, `q5-rejeu.mjs condensé` | § 5 : deux exécutions et deux contre-épreuves ; condensés seuls, pour comparer deux processus. |
| `node --expose-gc q6-memoire.mjs libre\|fuite\|usure [parties]` | § 6. |
| `exemple-e2.mjs` | L'exemple de la recommandation. |

Revue note de recherche : FAIL le 2026-12-24 (revue complète ; un bloquant : la distance d'arrêt écrite pour la bille sans corps, 0,80 et 1,10 m, est celle où le joueur est piégé ; deux mineurs : décollage sur les marches rare et présent aussi à 10 m/s, déplacement continu vu sans retard à 4 m/s seulement). Corrigé ci-dessus.

Revue note de recherche : PASS le 2026-12-24, vérification limitée n° 1 (aucun bloquant ; quatre mineurs intégrés ci-dessus : le piège n'apparaît qu'à 0,40 m, « fixe » y piège plus que « cin », la traversée à 8 m/s est déduite et non observée, pas de seuil à 5 m/s mais un joueur plus longtemps collé).
