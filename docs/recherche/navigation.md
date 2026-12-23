# Navigation des ennemis : `recast-navigation` ou `navcat`

Date : 2026-12-23. Les deux bibliothèques sont du même auteur (Isaac Mason).

**Versions vérifiées** (`npm view`, ce jour) :

- `recast-navigation` 0.44.0, publiée le 2026-10-30, avec `@recast-navigation/core`, `/generators`, `/three`, `/wasm` à la même version.
- `navcat` 0.4.1, publiée le **2026-05-06**, et non le 2026-12-23 : ce qui est sorti aujourd'hui est une préversion (`0.0.0-canary-20261223-c5de5b5a`, étiquette `canary`). `latest` pointe toujours sur 0.4.1.

**Sources**, toutes lues ce jour :

- `[R-README]` README du paquet `recast-navigation@0.44.0` ; `[R-types]` fichiers `.d.ts` et `.mjs` des paquets 0.44.0 ; `[R-CHANGELOG]` `CHANGELOG.md` du dépôt `isaac-mason/recast-navigation-js` ; `[R-dépôt]` fichiers du même dépôt, branche `main` (dernier commit = la 0.44.0).
- `[N-README]` README du paquet `navcat@0.4.1` (identique à celui de `main`, comparé ligne à ligne) ; `[N-types]` fichiers `.d.ts` et `.js` du paquet ; `[N-CHANGELOG]` `CHANGELOG.md` du dépôt `isaac-mason/navcat` ; `[N-dépôt]` fichiers et commits de `main`.
- `[npm]` `npm view <paquet> time|dependencies`. `[bench]` README de `isaac-mason/navcat-vs-recast-navigation-js-bench`.

Rien n'a été installé dans le dépôt : les paquets ont été téléchargés par `npm pack` et lus. Les deux exemples du § 6 ont été compilés (TypeScript 5.9.3, mode strict, puis 7.1.2 avec `skipLibCheck: true`) contre les types des paquets exacts, et exécutés sous Node 24.19 par le sceptique lors de sa revue.

## Tableau comparatif

| | `recast-navigation` 0.44.0 | `navcat` 0.4.1 |
|---|---|---|
| Nature | Recast/Detour (C++) compilé en WebAssembly | JavaScript pur, mêmes algorithmes réécrits |
| Démarrage | `await init()` obligatoire, une fois | aucun, tout est synchrone |
| Mémoire | objets C++ à libérer à la main (`destroy()`) | objets JavaScript ordinaires |
| Poids (gzip, non minifié) | environ 266 Ko, non élagable | environ 122 Ko avant élagage |
| Dépendances | 3 paquets internes, versions exactes | `mathcat` 0.0.12 ; `three` optionnel |
| Maturité annoncée | « restera entretenu », suit le projet C++ ; en 0.x, des versions mineures ont aussi retiré des API | alpha déclarée ; ruptures annoncées à chaque version mineure |
| Dernière version stable | 2026-10-30 | 2026-05-06, 0.5.0 en préparation avec ruptures |
| Navmesh depuis positions/indices | oui, `generateSoloNavMesh` | oui, `generateSoloNavMesh` |
| Chemin A → B | `NavMeshQuery.computePath` | `findPath` |
| Coût de zone (eau) | table de coûts : `QueryFilter.setAreaCost` | fonction libre : `QueryFilter.getCost` |
| Marquer la zone | `markBoxArea`, hors préréglage | `markBoxArea`, hors préréglage |
| Foule, évitement | `Crowd` (DetourCrowd) | `crowd` dans `navcat/blocks` |
| Liens hors maillage | oui, fixés à la génération | oui, ajoutables et retirables à chaud |
| Tuiles | oui, plus obstacles temporaires (`TileCache`) | oui |
| Aides three.js | `NavMeshHelper`, `CrowdHelper`, `DebugDrawer` | 19 aides dans `navcat/three`, pas d'aide de foule |
| Node + Vitest | testé ainsi par l'auteur | testé ainsi par l'auteur |

## 1. Nature, poids, démarrage, dépendances

**recast-navigation.** Portage WebAssembly de Recast et Detour `[R-README, « Overview »]`. Il faut appeler `await init()` avant tout autre appel ; un second appel revient tout de suite `[R-README, « Initialization »]`. L'auteur mesure environ 40 ms d'initialisation sur sa machine `[bench]` ; le sceptique a mesuré 32 à 53 ms sous Node 24.19 sur la machine du projet. Par défaut, le WebAssembly est rangé en base64 dans un fichier JavaScript (`recast-navigation.wasm-compat.js`, 1 013 548 octets, 237 847 en gzip) : pas de fichier `.wasm` à servir. Une variante à fichier `.wasm` séparé existe (`@recast-navigation/wasm/wasm`, 60 Ko + 132 Ko en gzip) et se passe à `init(impl)` `[R-types : package.json de /wasm, raw.d.ts]`. Avec `core` (20 Ko) et `generators` (8 Ko), le total fait environ 266 Ko en gzip, mesuré sur les fichiers du paquet. Le code inutilisé ne peut pas être retiré `[N-README, « Bundle Size »]`. Dépendances : `recast-navigation` → `core` + `generators` → `wasm`, toutes en version exacte 0.44.0 `[npm]`.

**navcat.** JavaScript pur, sans WebAssembly, écrit pour que le code inutilisé soit retiré à la construction `[N-README, puces d'en-tête]`. Aucune initialisation. Trois entrées : `navcat` (534 Ko, 98 Ko en gzip), `navcat/blocks` (111 Ko, 24 Ko en gzip : préréglages et foule), `navcat/three` `[N-types : package.json]`. Une dépendance : `mathcat` 0.0.12 en version exacte ; `three >= 0.180.0` en option `[npm]`. Le champ `sideEffects: false` n'arrive qu'en 0.5.0 `[N-CHANGELOG]` : l'élagage réel de la 0.4.1 sous Vite 8 est non vérifié.

Les deux poids sont négligeables face au budget de 15 Mo (cahier § 6).

## 2. État et entretien

- **Pas de succession.** Le README de recast-navigation présente navcat comme une bibliothèque nouvelle à essayer, et dit que recast-navigation continuera d'être entretenu et de suivre le projet C++ d'origine : à chacun de choisir `[R-README, encadré d'en-tête]`. Le README de navcat dit la même chose `[N-README, « Future outlook »]`. recast-navigation n'est ni déclaré en maintenance seule, ni obsolète ; le dépôt n'est pas archivé `[R-dépôt]`.
- **Rythme de recast-navigation** : 0.42.0 en août 2025, 0.43.0 en septembre 2025, 0.43.1 début 2026, 0.44.0 le 2026-10-30 `[npm]`. La 0.44.0 corrige des fuites de mémoire dans les générateurs `[R-CHANGELOG]` ; elle est construite et testée avec Vite 8, Vitest 5 et TypeScript 6 `[R-types : devDependencies]`. Le paquet est en 0.x et ses versions mineures cassent parfois l'API : retraits en 0.35.0 et 0.39.0, renommage en 0.42.0, liaisons du contexte de construction refaites en 0.43.0 `[R-CHANGELOG]`. 24 tickets et 8 demandes de fusion ouverts `[R-dépôt]`.
- **Stabilité de navcat** : la 0.1.0 est annoncée comme première version alpha, et jusqu'à la v1 chaque version mineure peut casser l'API `[N-CHANGELOG, 0.1.0]`. C'est ce qui s'est passé : 0.2.0 change le format des boîtes, 0.3.0 change la signature de `findSmoothPath` `[N-CHANGELOG]`. Le mot « experimental » n'apparaît nulle part.
- **Rythme de navcat** : paquet créé le 2025-08-25 ; 0.1.0 en octobre 2025, 0.2.0 en février 2026, 0.3.0 en avril, 0.4.0 et 0.4.1 le 2026-05-06 `[npm]`. Depuis, plus de version stable, mais 8 préversions entre le 2026-10-30 et aujourd'hui, et un dépôt actif (dernier commit ce jour) `[npm ; N-dépôt]`.
- **0.5.0 en préparation**, avec des ruptures déjà écrites : `mathcat` remplacé par un paquet `math`, énumérations TypeScript remplacées par des objets, format interne des tuiles modifié, navmesh enregistrés à reconstruire `[N-CHANGELOG, « 0.5.0 (Unreleased) »]`. Elle contient aussi des corrections absentes de la 0.4.1, dont une sur `moveAlongSurface`. Date de sortie : non vérifiée.

## 3. Fonctions utiles au projet

**Génération.** Des deux côtés, une fonction `generateSoloNavMesh` prend des positions et des indices à plat (repère main droite, triangles en sens anti-horaire) `[R-README, « Generating a NavMesh » ; N-README, « Quick Start »]`. Côté recast, la configuration est optionnelle et a des valeurs par défaut ; les hauteurs et rayons sont en cellules, pas en mètres `[R-types : recast.d.ts]`. Côté navcat, les 17 options sont toutes obligatoires, en mètres et en cellules `[N-types : generate-solo-nav-mesh.d.ts]`.

**Recherche de chemin.** recast : `NavMeshQuery.computePath(départ, arrivée)` rend un tableau de points `{x, y, z}` sans rien à libérer ; `findPath` et `findStraightPath` rendent des tableaux C++ à libérer `[R-types : nav-mesh-query.d.ts]`. navcat : `findPath(navMesh, départ, arrivée, demiBoîte, filtre)` rend des points `[x, y, z]` ; si l'arrivée est injoignable, le chemin s'arrête au plus près `[N-types : find-path.d.ts]`.

**Coût de zone (l'eau).** Deux temps dans les deux bibliothèques.

1. *Marquer la zone à la génération.* Aucun des deux préréglages `generateSoloNavMesh` n'a d'option pour cela `[R-types ; N-types]`. Il faut un générateur à soi, copié du préréglage, qui appelle `markBoxArea` (ou `markConvexPolyArea`, `markCylinderArea`) sur le champ de hauteur compact. recast : `markBoxArea(contexte, min, max, zone, champ)` ; l'auteur fournit un exemple de 415 lignes qui marque justement des boîtes d'eau, avec les libérations de mémoire à chaque étape `[R-dépôt : examples/src/advanced/custom-areas-generator.ts]`. navcat : `markBoxArea([minX, minY, minZ, maxX, maxY, maxZ], zone, champ)`, une ligne ajoutée à une copie du préréglage, sans mémoire à gérer `[N-dépôt : examples/src/example-area-costs.ts ; N-README, « Generation Presets »]`.
2. *Faire payer la zone dans la requête.* recast : `filtre.setAreaCost(zone, coût)` sur un `QueryFilter`, passé en option `filter` de `computePath` ; pour les agents de la foule, `crowd.getFilter(i).setAreaCost(...)` avec `i` de 0 à 15, et le paramètre d'agent `queryFilterType` `[R-types : nav-mesh-query.d.ts, crowd.d.ts]`. navcat : le filtre est un objet à deux fonctions, `passFilter` et `getCost` ; on y lit `getNodeByRef(navMesh, ref).area` et on multiplie la distance. Chaque agent de la foule porte son propre filtre `[N-README, « Custom Query Filters » ; N-types : crowd.d.ts]`.

Coût par défaut d'une zone côté recast : 1, mesuré par le sceptique (un chemin traverse l'eau à coût 1 et la contourne à coût 3). Nombre maximal de zones : non vérifié.

**Foule et évitement.** recast : `new Crowd(navMesh, { maxAgents, maxAgentRadius })`, puis `addAgent`, `agent.requestMoveTarget`, `crowd.update(dt)` `[R-types : crowd.d.ts]`. navcat : `crowd.create`, `crowd.addAgent`, `crowd.requestMoveTarget`, `crowd.update`, avec évitement entre agents et le long des murs, et recherche de chemin étalée sur plusieurs images `[N-README, « Crowd Simulation »]`. Tenue à 30 ennemis sur la machine du porteur : non vérifiée pour les deux. Seul chiffre publié, daté de novembre 2025 sur d'anciennes versions : recast environ 2,5 fois plus rapide en génération (6 ms contre 16 ms) et 2 fois en requête (0,008 ms contre 0,018 ms) `[bench]`.

**Liens hors maillage (saut, échelle).** recast : liste `offMeshConnections` donnée à la génération ; l'agent les traverse seul, sans prise sur l'animation `[R-README, « Off Mesh Connections » ; N-README, « Off Mesh Connections »]`. navcat : `addOffMeshConnection` et `removeOffMeshConnection` à tout moment, et un mode où le jeu pilote la traversée (`autoTraverseOffMeshConnections: false`, puis `completeOffMeshConnection`) `[N-README ; N-types : crowd.d.ts]`.

**Tuiles.** recast : `generateTiledNavMesh`, et `generateTileCache` pour des obstacles temporaires `[R-README]`. navcat : `generateTiledNavMesh` ; l'auteur conseille de commencer par une seule tuile `[N-README, « Single-Tile vs Tiled »]`.

**Débogage three.js.** recast, paquet `@recast-navigation/three` : `NavMeshHelper`, `CrowdHelper`, `TileCacheHelper`, `DebugDrawer`, `getPositionsAndIndices(meshes)` ; il exige `three` et `@types/three` `[R-types ; npm]`. navcat, entrée `navcat/three` : `createNavMeshHelper(navMesh)` et 18 autres aides qui rendent `{ object, dispose }`, plus `getPositionsAndIndices(meshes)` `[N-types : three/debug.d.ts]`.

## 4. Sans navigateur (Node 24, Vitest) et déterminisme

- **recast** : le README annonce Node et navigateur `[R-README, « Installation »]`. Le dépôt a un exemple Node en modules ES, et les tests du paquet tournent sous Vitest avec `await init()`, `generateSoloNavMesh` et `Crowd`, sans environnement de navigateur déclaré `[R-dépôt : examples-node/three-node-esm-example/index.mjs, packages/recast-navigation/tst/crowd.spec.ts, vitest.config.mts]`.
- **navcat** : aucune API de navigateur dans le code ; le seul appel d'environnement est `performance.now()` pour chronométrer la génération. Les tests du dépôt tournent sous Vitest `[N-types : dist/index.js ; N-dépôt : tst/]`.
- **Déterminisme, recast** : le README dit qu'un pas de temps variable donne un résultat non déterministe et recommande un pas fixe (`crowd.update(1 / 60)`) `[R-README, « Updating a Crowd »]`. Les tirages aléatoires se fixent par `setRandomSeed(graine)` `[R-types : random.d.ts]`.
- **Déterminisme, navcat** : aucun `Math.random` dans le paquet ; les fonctions de tirage reçoivent leur générateur en argument (`rand: () => number`) et `crowd.update` reçoit le pas de temps `[N-types : dist/index.js, nav-mesh-search.d.ts, crowd.d.ts]`.
- **Non vérifié pour les deux** : aucune des deux documentations ne garantit qu'une même graine rejoue exactement la même partie, et rien n'a été exécuté ici. À prouver par un test à E1 : deux parties, même graine, mêmes positions finales.

## 5. Vite 8 et TypeScript

- **recast** : l'exemple `three-vite-example` du dépôt utilise `vite ^8.3.5` avec une configuration vide, sans module d'extension `[R-dépôt : examples-integrations/three-vite-example]`. Le README signale qu'il peut falloir écrire `optimizeDeps: { exclude: ['recast-navigation'] }` `[R-README, « Installation »]`. Le WebAssembly étant en base64 dans le JavaScript, il n'y a pas d'import de `.wasm` à régler.
- **navcat** : modules ES ordinaires, rien à configurer `[N-types : package.json]`.
- **TypeScript** : les deux paquets livrent leurs types. recast est construit avec TypeScript 6.0 `[R-types : devDependencies]`, pas avec le TypeScript 7.1.2 du projet : sous `tsc` 7.1.2 strict, le code qui s'en sert compile avec `skipLibCheck: true` (réglage du gabarit Vite, voir `outillage.md`) ; avec `skipLibCheck: false`, les types du paquet lèvent `TS1540` sur `declare module Recast` (`@recast-navigation/wasm/dist/recast-navigation.d.ts`). Le projet dépend donc de `skipLibCheck: true`. Vérifié par le sceptique le 2026-12-23 ; navcat 0.4.0 a rendu ses types compatibles avec la résolution NodeNext `[N-CHANGELOG]`.

## 6. API minimale pour E1

`positions` et `indices` contiennent le sol et les murs fusionnés. Exemples compilés, puis exécutés par les sceptiques sous Node 24.19 : l'agent arrive au but dans les deux bibliothèques.

**recast-navigation 0.44.0**

```ts
import { Crowd, NavMeshQuery, init } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';

await init(); // une fois, avant tout autre appel

const result = generateSoloNavMesh(positions, indices, {
  cs: 0.15, ch: 0.2, // taille d'une cellule, en mètres
  walkableRadius: 3, walkableHeight: 10, walkableClimb: 2, // en cellules
  walkableSlopeAngle: 45,
});
if (!result.success) throw new Error(result.error);
const navMesh = result.navMesh;

const query = new NavMeshQuery(navMesh);
const a = { x: -4, y: 0, z: -4 };
const b = { x: 4, y: 0, z: 4 };
const { success, path } = query.computePath(a, b); // path : { x, y, z }[]

const crowd = new Crowd(navMesh, { maxAgents: 30, maxAgentRadius: 0.5 });
const agent = crowd.addAgent(a, { radius: 0.4, height: 1.8, maxSpeed: 5, maxAcceleration: 20 });
agent.requestMoveTarget(b);
crowd.update(1 / 60); // pas fixe, à chaque tour de simulation
const p = agent.position(); // { x, y, z }

crowd.destroy(); query.destroy(); navMesh.destroy(); // fin de partie
```

**navcat 0.4.1**

```ts
import { DEFAULT_QUERY_FILTER, createFindNearestPolyResult, findNearestPoly, findPath, type Vec3 } from 'navcat';
import { crowd, generateSoloNavMesh } from 'navcat/blocks';

const cellSize = 0.15;
const cellHeight = 0.25;
const { navMesh } = generateSoloNavMesh({ positions, indices }, {
  cellSize, cellHeight,
  walkableRadiusWorld: 0.4, walkableRadiusVoxels: Math.ceil(0.4 / cellSize),
  walkableClimbWorld: 0.5, walkableClimbVoxels: Math.ceil(0.5 / cellHeight),
  walkableHeightWorld: 2, walkableHeightVoxels: Math.ceil(2 / cellHeight),
  walkableSlopeAngleDegrees: 45,
  borderSize: 0, minRegionArea: 8, mergeRegionArea: 20,
  maxSimplificationError: 1.3, maxEdgeLength: 12, maxVerticesPerPoly: 5,
  detailSampleDistance: cellSize * 6, detailSampleMaxError: cellHeight,
});

const a: Vec3 = [-4, 0, -4];
const b: Vec3 = [4, 0, 4];
const halfExtents: Vec3 = [0.5, 0.5, 0.5];
const res = findPath(navMesh, a, b, halfExtents, DEFAULT_QUERY_FILTER);
const points = res.success ? res.path.map((pt) => pt.position) : []; // [x, y, z][]

const mob = crowd.create(0.5); // rayon du plus gros agent
const id = crowd.addAgent(mob, navMesh, a, {
  radius: 0.4, height: 1.8, maxAcceleration: 20, maxSpeed: 5,
  collisionQueryRange: 2, separationWeight: 0.5,
  updateFlags: crowd.CrowdUpdateFlags.ANTICIPATE_TURNS | crowd.CrowdUpdateFlags.OBSTACLE_AVOIDANCE | crowd.CrowdUpdateFlags.SEPARATION,
  queryFilter: DEFAULT_QUERY_FILTER,
});
const target = findNearestPoly(createFindNearestPolyResult(), navMesh, b, halfExtents, DEFAULT_QUERY_FILTER);
if (target.success) crowd.requestMoveTarget(mob, id, target.nodeRef, target.position);
crowd.update(mob, navMesh, 1 / 60);
const p = mob.agents[id].position; // [x, y, z]
```

## 7. Risques

**navcat**

- La prémisse « version du jour même » est fausse : la 0.4.1 a sept mois et demi. Le risque est inverse : la version stable est en retard sur le dépôt, et la 0.5.0 qui arrive casse l'API `[N-CHANGELOG]`.
- La règle du projet (WORKFLOW, « Technologies à jour ») fait échouer la revue sur une version qui n'est plus la dernière stable. navcat annonce des ruptures à chaque version mineure, et la 0.5.0 en préparation en contient : la suivre impose une migration à court terme. recast a lui aussi cassé son API en version mineure, mais n'annonce aucune rupture à venir.
- Bibliothèque jeune (16 mois), un seul projet cité comme utilisateur `[N-README, « Community »]`.
- Les connaissances d'un modèle sur cette API sont fausses par défaut : les noms ont changé plusieurs fois `[N-CHANGELOG, 0.0.9 à 0.3.0]`.

**recast-navigation**

- Mémoire à libérer à la main : `NavMesh`, `NavMeshQuery`, `Crowd` et les tableaux rendus par `findPath` ont un `destroy()` `[R-types]`. Sur 1 000 parties, un oubli fait grossir la mémoire. Parade : générer le navmesh une fois par carte, créer puis détruire une foule par partie, et surveiller la mémoire dans la série de E2. Un `new QueryFilter()` n'a pas de `destroy()` `[R-types]` : en créer un par carte, pas un par requête.
- La 0.44.0 corrige justement des fuites dans `generateSoloNavMesh` `[R-CHANGELOG]` : ne pas descendre en dessous. Dernière version d'octobre : c'est le rythme normal de ce paquet (deux versions en 2026), pas un abandon.
- Marquer l'eau demande un générateur de quelque 400 lignes avec libérations manuelles : le morceau le plus délicat, à faire relire.
- En cas de panne dans le WebAssembly, la pile d'erreurs n'est pas lisible sans construction de débogage `[N-README, « Introspection »]`.
- Filtres limités à une table de coûts par zone et à des drapeaux ; 16 filtres au plus par foule `[R-types : crowd.d.ts]`. Suffisant pour « l'eau coûte plus cher ».

## Recommandation

**`recast-navigation` 0.44.0, pour E1 et pour la suite.** Le choix du cahier § 5 est confirmé.

1. Son auteur écrit qu'elle « continuera d'être entretenue » `[R-README]` et n'annonce aucune rupture ; navcat se déclare alpha, annonce des ruptures à chaque version mineure, et sa 0.5.0 en préparation en contient `[N-CHANGELOG]`. Aucune des deux ne se dit « stable » : les deux sont en 0.x.
2. L'auteur la teste avec Vite 8, Vitest 5 et Node `[R-types : devDependencies ; R-dépôt]`, comme le projet ; en TypeScript 6 seulement, d'où la dépendance à `skipLibCheck: true` (§ 5). L'exemple du § 6 a été exécuté par le sceptique sous Node 24.19 : `init`, `generateSoloNavMesh`, `computePath` et `Crowd` fonctionnent.
3. Le besoin « eau = zone à coût » y est couvert par `setAreaCost`, et le dépôt contient un générateur d'exemple qui marque des zones d'eau.
4. Ses coûts sont connus et bornés : un `await init()`, des `destroy()` en fin de partie, 266 Ko.

À E1, le préréglage `generateSoloNavMesh` suffit : pas d'eau dans le stand de tir. Le générateur à zones arrive avec le marché noyé.

**Précaution** : ranger tous les appels à la bibliothèque dans un seul module du jeu (construire, chemin, ajouter un agent, lui donner une cible, avancer d'un pas, lire sa position). La mémoire à libérer reste à un endroit, et un changement de bibliothèque ne touche qu'un fichier.

**Alternative écartée : `navcat` 0.4.1.** Plus simple à l'usage (pas d'initialisation, pas de mémoire à gérer, filtres en fonctions libres, liens hors maillage modifiables à chaud, données lisibles pour vérifier « deux chemins par point d'achat »). Écartée parce qu'elle se déclare alpha avec une 0.5.0 cassante en préparation, et parce qu'aucun besoin de la v1 ne réclame ses avantages. À réexaminer si navcat atteint la v1, ou si recast bloque sur un besoin précis : filtre par type d'ennemi au-delà d'une table de coûts, animation des sauts pilotée par le jeu.

## API à ne pas utiliser

**recast-navigation**

- `import ... from 'recast-navigation/three'` : entrée retirée en 0.35.0. Utiliser `@recast-navigation/three` `[R-CHANGELOG]`. De même `navMesh.getDebugNavMesh()` et `OffMeshConnectionsHelper` : retirés en 0.39.0. Utiliser `getNavMeshPositionsAndIndices`, `NavMeshHelper`, `DebugDrawer` `[R-CHANGELOG]`.
- `crowd.update(tempsDepuisLaDernièreImage)` dans la simulation : non déterministe `[R-README]`. Toujours un pas fixe.
- `findPath` et `findStraightPath` quand `computePath` suffit : leurs résultats sont à libérer `[R-types]`.
- Tout appel avant `await init()` `[R-README]`.

**navcat** (si le choix change un jour)

- Anciens noms : `startPoint`, `endPoint`, `resultPosition`, `resultRef`, `ref`, `point`. Depuis 0.0.9 : `startPosition`, `endPosition`, `position`, `nodeRef` `[N-CHANGELOG]`.
- Boîte sous la forme `[min, max]` : depuis 0.2.0, six nombres à plat `[N-CHANGELOG]`.
- `findSmoothPath` avec des arguments en ligne : depuis 0.3.0, un objet d'options `[N-CHANGELOG]`.
- Tester une référence de nœud comme un booléen, ou prendre 0 pour « absent » : 0 est une référence valide. Utiliser `success` ou `INVALID_NODE_REF` (-1) `[N-CHANGELOG, 0.1.3 et 0.1.6]`.
- `crowd.addAgent` sans le navmesh en deuxième argument (changé en 0.0.10) `[N-CHANGELOG]`.
- Importer `mathcat` directement, relire une énumération à l'envers (`NodeType[0]`), enregistrer un navmesh en JSON d'une version à l'autre : tout cela casse en 0.5.0 `[N-CHANGELOG]`.

## Non vérifié

- Exécution sous Vitest et Vite 8 sur cette machine, pour les deux bibliothèques (sous Node 24.19 seul : faite par le sceptique, les deux exemples du § 6 tournent).
- Rejeu exact d'une partie à graine égale, pour les deux.
- Tenue à 30 ennemis sur la machine du porteur, pour les deux.
- Sites de documentation (`recast-navigation-js.isaacmason.com/docs`, `navcat.dev/docs`) : non ouverts ; les types des paquets, dont ces sites sont tirés, ont été lus à la place.
- Côté recast : nombre maximal de zones.
- Date de sortie de navcat 0.5.0 ; élagage réel de navcat 0.4.1 sous Vite 8 ; tenue de recast à 30 agents au-delà de 300 pas.

Revue note de recherche : FAIL le 2026-12-23 (« stable » sans source pour recast-navigation ; TypeScript 6 présenté comme la chaîne du projet, qui est en 7.1.2). Corrigé ci-dessus.

Revue note de recherche : PASS le 2026-12-23, à la deuxième passe. Mineurs laissés ouverts :

- les types de recast-navigation demandent aussi `moduleResolution: "bundler"` : en `NodeNext`, `Crowd` n'est pas trouvé (ticket #472 du dépôt). Le code du jeu reste donc sous `tsconfig.json`, jamais sous `tsconfig.node.json` ;
- « n'annonce aucune rupture » est vrai à ce jour mais sans source ; une demande de fusion en brouillon de l'auteur (#505) prépare un changement des liaisons brutes (`destroy` → `.delete()`), l'API de `core` étant dite inchangée ;
- « ruptures à chaque version mineure » pour navcat force la source, qui dit seulement que les ruptures sortiront en versions mineures ;
- le ticket #459 (usage sous Node), ouvert, n'a pas été reproduit sous Node 24.19 ;
- le coût à partir duquel un chemin contourne l'eau dépend de la carte : à régler au marché noyé (E2) ;
- « deux chemins par point d'achat » se vérifie côté recast avec `navMesh.setPolyFlags` et `excludeFlags` (vérifié par le sceptique).
