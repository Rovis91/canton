# Rapier (physique) — note de recherche pour E1

Date : 2026-12-23. Rien n'a été installé dans le dépôt ; aucun code du paquet n'a été exécuté (lecture seule).

## Versions vérifiées

`npm view` du jour : `@dimforge/rapier3d` et `@dimforge/rapier3d-compat` **0.21.0**, publiés le 2026-09-25 (étiquette `latest`). Même version pour `-deterministic`, `-deterministic-compat`, `-simd`, `-simd-compat`. 0.21.0 embarque le moteur Rapier 0.36.0 [CL-js].

Sources, citées entre crochets dans la suite :

- **[types]** : fichiers `.d.ts` de `@dimforge/rapier3d@0.21.0` obtenus par `npm pack`. Ceux de `-compat` sont identiques (seuls `init.d.ts` et le mot `declare` diffèrent).
- **[src]** : sources TypeScript livrées dans le même paquet (`src/`). **[README]** : README du paquet.
- **[guide]** : `https://rapier.rs/docs/user_guides/javascript/<page>`, pages étiquetées « JavaScript 0.21 ».
- **[CL-js]** : `github.com/dimforge/rapier/blob/master/bindings/typescript/CHANGELOG.md`. **[CL-moteur]** : `CHANGELOG.md` à la racine du même dépôt.
- **[démo]** : `bindings/typescript/testbed3d/src/demos/` du même dépôt (exemples officiels).
- **[issue n]** : `github.com/dimforge/rapier/issues/n` ; **[issue js#n]** : dépôt `dimforge/rapier.js`.

À savoir : le dépôt `dimforge/rapier.js` est archivé, les liaisons JavaScript vivent dans `dimforge/rapier`, dossier `bindings/typescript` [CL-js 0.21.0]. Son ancien CHANGELOG s'arrête à 0.19.3. La référence `rapier.rs/javascript3d` n'affiche pas de numéro de version : les signatures ci-dessous viennent des [types], pas de ce site.

## 1. Quel paquet avec Vite 8, et sous Node 24

**Réponse : `@dimforge/rapier3d-compat`, dans le navigateur comme dans les tests.**

| | `rapier3d` | `rapier3d-compat` |
|---|---|---|
| Chargement | `rapier_wasm3d.js` fait `import * as wasm from "./rapier_wasm3d_bg.wasm"` | wasm en base64 dans `dist/rapier.mjs`, décodé en JavaScript pur, `await RAPIER.init()` |
| Poids (mesuré sur le paquet) | wasm 3,08 Mo + 338 ko de colle ; wasm compressé gzip ≈ 1,17 Mo | `rapier.mjs` 4,34 Mo ; gzip ≈ 1,66 Mo |
| `package.json` | `module` seul, pas de `main` ni d'`exports`, imports internes sans extension | `main` (`.cjs`), `module` (`.mjs`), `exports` avec `import` et `require` |

- Le guide réserve `-compat` aux cas « sans bundler ou bundler qui gère mal le wasm » et montre `import RAPIER from '…rapier3d-compat'` puis `await RAPIER.init()` [guide getting_started_js]. `init(): Promise<void>`, sans argument [types compat `init.d.ts`].
- `rapier3d` avec Vite 8 : la doc Vite 8.4 dit qu'un `.wasm` s'importe directement, sans plugin, à condition que la cible accepte l'`await` au niveau du module (`vite.dev/guide/features`, section WebAssembly). **Non vérifié** avec ce paquet.
- Node 24 seul ne peut pas charger `rapier3d` : pas de `main`/`exports`, et Node exige l'extension dans les imports relatifs (`nodejs.org/docs/latest-v24.x/api/esm.html`). Il faudrait le faire passer par Vite dans Vitest. `-compat` n'a aucun de ces obstacles : ni `fetch`, ni `atob`, ni fichier wasm à servir.
- **Non vérifié par exécution** : `-compat` 0.21.0 sous Node 24 / Vitest. Indice : la reproduction de [issue 1072] tourne ainsi sous Node avec 0.21.0. À confirmer par le premier test de E1.
- Piège : oublier le `await` devant `RAPIER.init()` donne `wasm.… is not a function` [issue js#373].

## 2. Déterminisme

- [README] : `rapier3d` « ne garantit pas le déterminisme entre plateformes », mais reste déterministe « localement, sur la même machine ». `rapier3d-deterministic` : moins optimisé, déterminisme garanti entre plateformes. Depuis 0.15.0, `rapier3d` est construit sans l'option de déterminisme renforcé [CL-js 0.15.0].
- [guide determinism] affirme au contraire que « la version JavaScript est entièrement déterministe entre plateformes », sans nommer de paquet. Contradiction : on retient le README et le CHANGELOG, plus précis. **Non vérifié** : le comportement réel de `rapier3d` entre deux machines.
- Conditions [guide determinism] : même version de Rapier, mêmes paramètres, mêmes objets **ajoutés et retirés dans le même ordre**, comparaison après le même nombre de pas. `Math.sin`, `Math.cos` ne sont pas déterministes d'une plateforme à l'autre : ne pas s'en servir pour placer les objets si l'on vise le multi-machine.
- Pas de temps : la page n'en parle pas. Il fait partie des paramètres, donc pas fixe obligatoire (déduction). `world.timestep` « ne doit pas trop varier » [types `world.d.ts`].
- Outil de contrôle : `world.takeSnapshot(): Uint8Array` ; deux exécutions identiques donnent le même condensé [guide determinism]. Les instantanés d'une version antérieure ne se rechargent pas en 0.21 [CL-moteur 0.36.0].
- Pour Canton : les 1 000 parties de E2 tournent sur une seule machine, le paquet normal suffit. Pour rejouer une partie ailleurs à l'identique : `rapier3d-deterministic-compat` 0.21.0, même API.

## 3. Contrôleur de personnage

Signatures 0.21.0 [types `control/character_controller.d.ts`, `pipeline/world.d.ts`] :

```ts
world.createCharacterController(offset: number): KinematicCharacterController
world.removeCharacterController(controller: KinematicCharacterController): void   // libère aussi la mémoire
computeColliderMovement(collider: Collider, desiredTranslationDelta: Vector, filterFlags?: QueryFilterFlags,
    filterGroups?: InteractionGroups, filterPredicate?: (collider: Collider) => boolean): void
computedMovement(target?: Vector): Vector
computedGrounded(): boolean
numComputedCollisions(): number
computedCollision(i: number, out?: CharacterCollision): CharacterCollision | null
enableAutostep(maxHeight: number, minWidth: number, includeDynamicBodies: boolean): void   // disableAutostep()
enableSnapToGround(distance: number): void                                                 // disableSnapToGround()
setMaxSlopeClimbAngle(angle: number): void      // radians
setMinSlopeSlideAngle(angle: number): void      // radians
setUp(vector: Vector): void                     // +y par défaut
setApplyImpulsesToDynamicBodies(enabled: boolean): void
setCharacterMass(mass: number | null): void
setOffset(value: number): void; setNormalNudgeFactor(value: number): void; setSlideEnabled(enabled: boolean): void
```

- `CharacterCollision` : `collider: Collider | null`, `translationDeltaApplied`, `translationDeltaRemaining`, `toi`, `witness1`, `witness2`, `normal1`, `normal2` (repère monde) [types].
- Corps et forme [types] : `RigidBodyDesc.kinematicPositionBased()`, `ColliderDesc.capsule(halfHeight: number, radius: number)` (axe y), `body.setNextKinematicTranslation(t: Vector)`. **Non vérifié** : `halfHeight` compte-t-il les deux calottes ? Les types disent seulement « demi-hauteur de la capsule » ; mesurer la hauteur réelle dans un test avant de fixer la taille du joueur. Formes conseillées : pavé, bille ou capsule [guide character_controller].
- Le contrôleur ne retient ni corps ni collider : une seule instance peut servir à plusieurs personnages. Il ne gère que les translations, pas les rotations [guide character_controller].
- Il lit le pas de temps dans `world.integrationParameters.dt` [src `character_controller.ts`] : régler `world.timestep` avant.
- **Gravité** : le contrôleur ne l'applique pas, « à vous de l'émuler en ajoutant une composante vers le bas au déplacement » [guide character_controller]. **Saut** : absent du guide ; la [démo] `characterController.ts` met une composante y positive tant que la touche est tenue. Il faut donc tenir soi-même la vitesse verticale.
- Marches : l'autostep ne s'active que si le personnage touche le sol juste avant l'obstacle [guide]. Depuis le moteur 0.35, le collage au sol joue sur tout déplacement qui ne monte pas, et `grounded` ne clignote plus en déplacement latéral [CL-moteur 0.35.0].
- Par défaut le contrôleur ne pousse pas les corps dynamiques ; `setApplyImpulsesToDynamicBodies(true)` l'active [guide]. Inutile à E1, et bogues ouverts [issue 1009, issue 1020].
- Filtres : `QueryFilterFlags` (`EXCLUDE_FIXED`, `EXCLUDE_KINEMATIC`, `EXCLUDE_DYNAMIC`, `EXCLUDE_SENSORS`, `EXCLUDE_SOLIDS`, `ONLY_*`), groupes, prédicat. Se fier aux noms : les commentaires de `EXCLUDE_KINEMATIC` et `EXCLUDE_DYNAMIC` sont intervertis dans [types `query_pipeline.d.ts`].

## 4. « Ne traverse aucun mur » : limites connues

La documentation ne donne **aucune garantie**. Ce qui est écrit :

- Un corps cinématique « ignore les forces de contact et traverse murs et sol » ; les obstacles se gèrent par requêtes ou par le contrôleur [guide rigid_bodies]. Tout déplacement du joueur doit donc passer par `computeColliderMovement`.
- `offset` : jamais zéro, ni trop petit (stabilité numérique), ni trop grand (écart visible) [types]. Ne pas le changer après création ; personnage coincé → l'augmenter [guide character_controller].
- [issue 1066], ouverte le 2026-11-06, sans réponse (moteur 0.36.1, version Rust native) : une capsule posée sur un **grand** pavé fixe s'enfonce ou passe au travers à certains endroits. 50 m de côté : enfoncement avec `offset` 0,02, repos correct avec 0,05. 2 048 m : traversée. Conséquence : sol en dalles de taille modeste, `offset` vers 0,05, et test du robot à l'échelle réelle de la salle.
- [issue 809], ouverte : tremblement sur sol plat quand la composante de gravité est forte. Remettre la vitesse verticale à zéro au sol.
- [issue 748], fermée en 2025 : traversée d'un pavé à des vitesses très particulières. [issue 488] et [issue 1072], ouvertes : plateformes et sols cinématiques (aucun à E1). [issue js#274], ouverte : `setMaxSlopeClimbAngle` sans effet sur un sol en maillage (signalé en 0.13.1).
- **Non vérifié** : le comportement à grande vitesse (traversée d'un mur fin en un pas) et dans les coins. Rien dans la documentation. Parade : borner le déplacement par pas sous le rayon de la capsule, et faire vérifier par le robot, à chaque pas, que la capsule ne recoupe aucun mur (`world.intersectionWithShape`).

## 5. Boucle

- `world.step(eventQueue?: EventQueue, hooks?: PhysicsHooks): void` [types].
- `world.timestep` (lecture et écriture, en secondes) équivaut à `world.integrationParameters.dt`, 1/60 par défaut [types `integration_parameters.d.ts`]. Autres réglages : `numSolverIterations` (4), `maxCcdSubsteps` (1). `minIslandSize` a été supprimé en 0.20.0 [CL-js].
- Conseil écrit : pas aussi petit que possible, « autour de 0,016 », peu variable [types `world.d.ts`]. Le guide montre seulement `world.step()` dans une boucle toutes les 16 ms. **Non vérifié** : le schéma « pas fixe + accumulateur » n'est pas dans la documentation JavaScript ; c'est notre choix, imposé par le déterminisme (§ 2).
- `new RAPIER.EventQueue(true)`, à passer à `step`, puis `drainCollisionEvents((h1, h2, started) => …)` [guide advanced_collision_detection_js]. Il faut `ActiveEvents.COLLISION_EVENTS` sur l'un des deux colliders, et par défaut aucune détection n'a lieu entre deux corps non dynamiques (`ActiveCollisionTypes.DEFAULT`) [guide colliders]. Pas nécessaire à E1.

## 6. Lancer de rayon (tir instantané)

```ts
new RAPIER.Ray(origin: Vector, dir: Vector)          // ray.pointAt(t): Vector
world.castRay(ray, maxToi: number, solid: boolean, filterFlags?: QueryFilterFlags, filterGroups?: InteractionGroups,
    filterExcludeCollider?: Collider, filterExcludeRigidBody?: RigidBody,
    filterPredicate?: (collider: Collider) => boolean): RayColliderHit | null            // { collider, timeOfImpact }
world.castRayAndGetNormal(/* mêmes paramètres */): RayColliderIntersection | null
    // { collider, timeOfImpact, normal, featureType, featureId }
```

- Direction normalisée : `timeOfImpact` est alors une distance et `maxToi` la portée. Point d'impact : `ray.pointAt(hit.timeOfImpact)`. `solid = true` : un rayon parti de l'intérieur d'une forme touche à 0 [guide scene_queries].
- Ne pas se toucher soi-même : `filterExcludeRigidBody` = corps du joueur. Le guide passe `null` aux filtres inutilisés ; les types attendent `undefined`.
- Groupes : un nombre de 32 bits, appartenance dans les 16 bits hauts, filtre dans les 16 bits bas, par exemple `0x000D0004` [guide colliders ; types `interaction_groups.d.ts`]. Les écrire en hexadécimal.
- Objet touché : `hit.collider` est un `Collider`, avec `hit.collider.handle` (nombre) et `hit.collider.parent(): RigidBody | null`. **`Collider` n'a pas de `userData` en 0.21.0** ; seuls `RigidBody.userData` et `RigidBodyDesc.setUserData(data)` existent [types]. Donc `hit.collider.parent()?.userData`, ou une table `Map<ColliderHandle, Entité>`.
- **Non vérifié** : un rayon voit-il un collider créé ou déplacé depuis le dernier `world.step()` ? Les requêtes passent par la structure mise à jour par `step` ; `updateSceneQueries` n'existe pas (en commentaire dans [src `world.ts`]). Prudence : un `world.step()` après la construction de la salle, avant toute requête.

## 7. Murs statiques

- Sans corps : `world.createCollider(ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z))`, demi-dimensions ; c'est l'exemple du guide pour le sol [guide getting_started_js]. Un collider sans corps est traité comme fixe [types : `QueryFilterFlags.EXCLUDE_FIXED`, `ActiveCollisionTypes`].
- Avec corps : `world.createRigidBody(RigidBodyDesc.fixed())` puis `world.createCollider(desc, body)`, comme dans les [démo]. Utile seulement pour porter un `userData`.
- Module glTF : `ColliderDesc.trimesh(vertices: Float32Array, indices: Uint32Array, flags?: TriMeshFlags)` [types]. La [démo] `glbToTrimesh.ts` applique `mesh.matrixWorld` à chaque sommet (l'échelle doit être dans les sommets) et convertit l'index en `Uint32Array`.
- Maillages : faits pour le décor fixe, déconseillés sur un corps dynamique, sans intérieur. `TriMeshFlags.FIX_INTERNAL_EDGES` corrige les accrochages sur les arêtes internes [guide colliders] ; il n'est plus actif par défaut depuis 0.13.0 [CL-js].
- Pour E1 : salle en pavés. Le maillage est réservé au module d'arcade si des pavés ne suffisent pas.

## 8. Mémoire et pièges WASM

- `world.free()` libère le monde et tout ce qu'il contient, contrôleurs compris [types ; src `world.ts`]. À appeler à la fin de chaque partie simulée, sinon 1 000 parties accumulent la mémoire.
- `EventQueue` : « doit être libérée à la main » par `eventQueue.free()` [types]. `removeCharacterController`, `removeRigidBody` (retire aussi ses colliders) et `removeCollider(collider, wakeUp)` libèrent leur objet.
- Les objets `Temp…` (`TempContactForceEvent`, `TempContactManifold`) ne valent que dans la fonction de rappel [types].
- Éviter les allocations par image : passer un objet cible (`body.translation(target)`, `computedMovement(target)`).
- `RAPIER.reserveMemory(extraBytesCount)` pré-alloue, une fois après `init()` [CL-js 0.17.2]. Plafond de 4 Go de mémoire WASM [CL-js 0.19.1].
- Erreur « recursive use of an object detected… » : signalée quand on modifie ou relit le monde depuis une fonction de rappel de Rapier [issue js#188, issue js#339, ouvertes]. **Non vérifié** dans la documentation. Règle : dans un rappel, noter ce qu'il y a à faire et agir après `step`.
- Après un retrait, `collider.isValid()` / `body.isValid()` disent si la référence vit encore [types].

## 9. Ruptures de 0.13 à 0.21 [CL-js]

- **0.13.0** : `toi` devient `timeOfImpact` sur les résultats de rayon ; `RayColliderToi` → `RayColliderHit` ; `castShape` gagne `targetDistance` ; correction des arêtes internes sur option ; correction du contrôleur coincé contre un mur vertical.
- **0.15.0** : six variantes par dimension ; `rapier3d` perd le déterminisme renforcé (→ `-deterministic`). **0.15.1** : `FIX_INTERNAL_EDGES` n'implique plus `ORIENTED`.
- **0.18.0** : nouvelle phase large qui sert aussi les requêtes de scène ; fichiers de `-compat` renommés `.cjs` / `.mjs`.
- **0.19.0** : méthodes de l'ancien solveur retirées (`switchTo…PgsSolver`, `numAdditionalFrictionIterations`). **0.19.2** : corps cinématiques qui s'endormaient à tort, corrigé.
- **0.20.0** : fichiers de `-compat` déplacés dans `dist/` (l'import par le nom du paquet ne change pas) ; `minIslandSize` supprimé ; `TempContactManifold.solverContactFriction/Restitution` → `friction()` / `restitution()` ; `init()` de `-compat` corrigé ; les corps dynamiques rapides sont désormais balayés contre les colliders fixes.
- **0.21.0** : corps mous. Les fonctions de bas niveau (`PhysicsPipeline.step`, constructeur de `World` avec arguments bruts, `ColliderSet.remove`…) prennent un `SoftBodySet` de plus : sans effet si l'on passe par `World`. `EventQueue.clear()` vide aussi les événements de force.
- Marquées `@deprecated` dans les [types] 0.21.0 : `RigidBodyDesc.newDynamic()`, `newKinematicPositionBased()`, `newKinematicVelocityBased()`, `newStatic()`, et `restrictTranslations` / `restrictRotations` (corps et descripteur).

## 10. L'ennemi a-t-il besoin d'un contrôleur ?

Non à E1. Un corps `kinematicPositionBased` avec une capsule, avancé le long du chemin par `setNextKinematicTranslation`, suffit : c'est le chemin de navigation qui le tient hors des murs, puisqu'un corps cinématique les traverse [guide rigid_bodies], et sa capsule reçoit les rayons du tir. Trois points à trancher dans la spec :

- le contrôleur du joueur voit la capsule de l'ennemi comme un obstacle, sauf filtre (`filterGroups`, `filterPredicate`) [types] ;
- deux corps cinématiques ne produisent aucun contact ni événement par défaut [guide colliders] : le contact ennemi-joueur se calcule par distance ;
- si l'ennemi doit plus tard monter des marches ou glisser le long des murs, la même instance de contrôleur peut le servir [guide character_controller], au prix d'un calcul par ennemi et par pas (30 ennemis au bouton de mesure : à mesurer).

## Recommandation pour E1

1. `@dimforge/rapier3d-compat` en version exacte `0.21.0`, pour le jeu et pour Vitest ; un seul `await RAPIER.init()`. Premier test : créer un monde sous Vitest (point non vérifié du § 1).
2. Pas fixe de 1/60 s, la logique avance par pas entiers ; `world.free()` en fin de partie.
3. Joueur : corps cinématique + capsule + contrôleur, `offset` de départ 0,05, vitesse verticale tenue par le jeu.
4. Salle : pavés fixes sans corps, sol en dalles de 4 m (jamais une dalle unique), murs de moins de 50 m d'un seul tenant ; un `world.step()` après la construction, avant tout déplacement et toute requête.
5. Tir : `castRayAndGetNormal`, direction normalisée, corps du joueur exclu, entité retrouvée par `collider.handle`.
6. Ennemi : corps cinématique le long du chemin, sans contrôleur.
7. Robot sur circuit : à chaque pas, capsule dans les limites de la salle et sans recoupement de mur. Ce contrôle est indispensable : `offset` 0,05 ne protège pas à lui seul du défaut de l'issue 1066.

```ts
import RAPIER from "@dimforge/rapier3d-compat"; // types 0.21.0

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: 0, z: 0 }); // la gravité du joueur est tenue à la main
world.timestep = 1 / 60;
world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.5, 2).setTranslation(0, -0.5, 0)); // dalle fixe de 4 m

const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.9, 0));
const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.35), body); // hauteur réelle à mesurer (§ 3)
const controller = world.createCharacterController(0.05);
controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
controller.setMinSlopeSlideAngle((30 * Math.PI) / 180);
controller.enableAutostep(0.3, 0.2, false);
controller.enableSnapToGround(0.3);
world.step(); // obligatoire avant le premier déplacement : sans lui, contrôleur et rayons ne voient pas le décor

const GRAVITY = 20, JUMP_SPEED = 7; // valeurs d'exemple, à régler par préréglage
let vy = 0, grounded = false;
const move = { x: 0, y: 0, z: 0 }, pos = { x: 0, y: 0, z: 0 };

function tick(vx: number, vz: number, jump: boolean): void {
  const dt = world.timestep;
  if (grounded) vy = jump ? JUMP_SPEED : 0;
  vy -= GRAVITY * dt;
  controller.computeColliderMovement(capsule, { x: vx * dt, y: vy * dt, z: vz * dt },
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
  grounded = controller.computedGrounded();
  controller.computedMovement(move);
  body.translation(pos);
  body.setNextKinematicTranslation({ x: pos.x + move.x, y: pos.y + move.y, z: pos.z + move.z });
  world.step();
}
```

## API à ne pas utiliser

- `RigidBodyDesc.newDynamic()`, `newKinematicPositionBased()`, `newKinematicVelocityBased()`, `newStatic()`, `restrictTranslations()`, `restrictRotations()` : obsolètes [types]. Utiliser `dynamic()`, `kinematicPositionBased()`, `kinematicVelocityBased()`, `fixed()` ; `enabledTranslations()` / `enabledRotations()` sur le descripteur, `setEnabledTranslations()` / `setEnabledRotations()` sur le corps.
- `hit.toi`, `RayColliderToi` : renommés en 0.13.0. `hit.colliderHandle` (encore cité dans un commentaire du guide) et `collider.userData` : absents des types 0.21.0.
- `world.queryPipeline`, `world.updateSceneQueries()`, `integrationParameters.minIslandSize`, `world.switchTo…PgsSolver()` : absents des types 0.21.0.
- `body.setTranslation()` pour déplacer le joueur ou un ennemi en cours de partie : c'est une téléportation [guide rigid_bodies] ; passer par `setNextKinematicTranslation`. Réservé à l'apparition et au replacement d'un ennemi bloqué.
- `KinematicCharacterController.free()` (interne) et `new KinematicCharacterController(…)` : passer par `world.createCharacterController` / `removeCharacterController`.
- Imports profonds dans le paquet (`…/rapier.es.js`, fichiers à la racine de `-compat`) : déplacés en 0.18 puis 0.20. Importer `@dimforge/rapier3d-compat` tel quel.
- `ColliderDesc.trimesh` sur un corps dynamique ; `RAPIER.init()` sans `await`.

## Faits établis par exécution lors de la revue (2026-12-23)

Le sceptique a exécuté `@dimforge/rapier3d-compat` 0.21.0 sous Node 24.19. Ces faits remplacent les « non vérifié » correspondants ci-dessus.

- Le paquet se charge sous Node 24 par `import` comme par `require`, et `init()` réussit sans `fetch` ni `atob`. Sous Vitest : reste à confirmer par le premier test.
- `capsule(halfHeight, radius)` mesure 2 × (halfHeight + radius) de haut : `capsule(0.5, 0.35)` fait 1,70 m.
- **Avant le premier `world.step()`, ni le contrôleur ni les rayons ne voient le décor** : un mur fin est traversé au premier pas, `castRay` rend `null`. Après un `setTranslation`, un rayon voit encore l'ancienne position jusqu'au pas suivant.
- **Le défaut de l'issue 1066 se reproduit en JavaScript** : une capsule lâchée au centre exact d'une dalle unique de 16 m s'enfonce (y = 0,69 au lieu de 0,90), même avec `offset` 0,05. Sol pavé de dalles de 4 m : 0 défaut sur 360 essais. Mur d'un seul pavé de 100 m : capsule enfoncée de 8 cm ; murs de 8 à 50 m : tenus.
- Un mur de 0,1 m d'épaisseur tient jusqu'à 1 000 m/s, et un coin tient 10 s de poussée en diagonale, une fois le premier pas fait.
- Saut de l'exemple : 1,17 m (1,22 m en théorie), `grounded` stable au repos et en marche.
- Sans `init()`, l'erreur en 0.21.0 est `Cannot read properties of undefined (reading 'rawintegrationparameters_new')`.
- Mémoire stable sur 4 000 parties avec `world.free()` ; +64 Mo en 1 500 parties sans.
- Les types du paquet demandent `skipLibCheck: true` (ou `lib: ["ESNext"]`) : sinon 41 erreurs `TS2550` sur `Symbol.dispose`. Le gabarit du projet a `skipLibCheck: true` (`outillage.md`).

Revue note de recherche : PASS le 2026-12-23. Mineurs intégrés ci-dessus (pas de `world.step()` dans l'exemple, issue 1066 reproduite, message d'erreur sans `init()`). Laissé ouvert : les `.d.ts` de `-compat` ont 927 lignes de plus que ceux de `rapier3d` (`InitInput`, `InitOutput`), sans effet sur l'API.
