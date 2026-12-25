# Navigation et constructions : chemins qui changent, deux niveaux, deux gabarits

Date : 2026-12-24. Suite de `navigation.md` (E1), pour E2 et ce qui suit à E4 et E5. Bibliothèque : `recast-navigation` 0.44.0, déjà installée.

**Version vérifiée** (`npm view recast-navigation version time.modified dist-tags`, ce jour) : `latest` = 0.44.0, modifiée le 2026-10-30 ; l'étiquette `canary` pointe sur `0.0.0-canary-20261030-05d1d04d`. La 0.44.0 est toujours la dernière stable.

**Sources**, toutes lues ce jour, primaires seulement :

- `[R-types]` fichiers `.d.ts` du paquet installé : `node_modules/@recast-navigation/core/dist/` (`crowd.d.ts`, `nav-mesh.d.ts`, `nav-mesh-query.d.ts`, `tile-cache.d.ts`, `recast.d.ts`, `detour.d.ts`, `raw.d.ts`), `node_modules/@recast-navigation/generators/dist/generators/`, et `node_modules/@recast-navigation/wasm/dist/recast-navigation.d.ts` pour les liaisons brutes.
- `[R-code]` code du paquet installé : `node_modules/@recast-navigation/core/dist/index.mjs` et `node_modules/@recast-navigation/generators/dist/index.mjs`, avec le numéro de ligne.
- `[R-README]` `node_modules/recast-navigation/README.md`, avec le titre de section.
- `[R-CHANGELOG]` `CHANGELOG.md` du dépôt `isaac-mason/recast-navigation-js`, branche `main`, commit `8a2ece9` du 2026-10-30 (celui de la 0.44.0). `[R-dépôt]` fichiers du même commit.
- `[Detour]` code C++ que le paquet compile : `packages/recast-navigation-wasm/build.sh` du dépôt clone `isaac-mason/recastnavigation` et se place sur le commit `599fd0f023181c0a484df2a18cf1d75a3553852e`. Les fichiers cités (`DetourCrowd.cpp`, `DetourNavMesh.h`, `DetourNavMeshQuery.cpp`, `DetourTileCache.cpp`, `Recast.h`, `RecastFilter.cpp`) ont été lus à ce commit, avec le numéro de ligne.
- `[sN]` une exécution : script `sN-….mjs` lancé sous Node 24.19.0 sur la machine du projet (Intel Core Ultra 7 255H, 15 Go de mémoire, Windows 11). Chaque chiffre de cette note sort d'une de ces exécutions.

**Exécutions.** Rien n'a été installé ni modifié dans le dépôt. Les scripts sont dans `C:\Users\antoi\AppData\Local\Temp\claude\s\831187099560\scratchpad\nav` (dossier temporaire : `lib.mjs`, `s1` à `s9c`, `exemple-e2.ts`, et `resultats.txt`, la sortie complète de la dernière passe : 13 scripts, la compilation et l'exemple, tous en code de sortie 0). Ils importent les paquets du dépôt par une jonction, retirée après usage ; pour les relancer : `cmd /c "mklink /J <dossier>\node_modules C:\Users\antoi\Documents\Netechoppe\canton\node_modules"`, puis `node s1-zones.mjs`, et `node --expose-gc` pour `s9`, `s9b`, `s9c`. Les durées changent de 30 % et plus d'une passe à l'autre. Un chiffre seul est celui de la dernière passe, il se retrouve dans `resultats.txt` ; une fourchette couvre aussi les passes précédentes, dont la sortie n'a pas été gardée.

**Arènes d'essai.** Ce ne sont pas l'arène de E2, qui n'existe pas encore, mais des salles en pavés construites comme `decor.ts` et triangulées par la fonction de `navigation.ts`, avec ses réglages (`cs` 0,15, `ch` 0,1, `walkableHeight` 16, `walkableClimb` 3, pente 45°) :

- « deux portes » : salle de 24 × 24 m, mur nord-sud en x = 0, épais de 0,5 m, percé de deux portes de 2 m (A en z = -6, B en z = 8), un emplacement par porte. Trajet d'essai : de (-8, -6) à (8, -6), soit 16 m par la porte A et 31,9 m par la porte B ;
- « deux niveaux » : sol de 24 × 24 m, deux mezzanines à 4 m (dalles de 0,3 m), une rue de 8 m entre elles, un pont de 3 m de large au-dessus de la rue, une rampe à l'ouest (4 m de montée sur 8 m, 26,6°), un escalier de vraies marches à l'est.

## Réponses en une ligne

| Point | Réponse | Preuve |
|---|---|---|
| 1. Chemins qui changent | (a) zones marquées à la génération, ouvertes et fermées par `setPolyFlags` : 0,24 µs par bascule, rien à libérer, et c'est le seul des trois moyens qui garde le chemin « à travers » | `[s1]` `[s2]` `[s3]` |
| 2. Détour ou destruction | deux chemins par `findPath` (filtre qui refuse les emplacements fermés, filtre qui les accepte), 27 à 29 µs la décision ; « pas de détour » se lit dans `DT_PARTIAL_RESULT`, pas dans `computePath` | `[s1]`, exemple |
| 3. Deux niveaux | une seule tuile suffit ; rampe sûre ; vraies marches fragiles si le giron fait moins de 0,40 m | `[s4]` `[s4b]` |
| 4. Deux gabarits | un maillage au rayon de la petite boule (4 cellules = 0,60 m), une seule foule ; la grosse entre de 0,04 à 0,12 m dans un mur ou un montant de porte, 0,21 m possible | `[s5]`, revue |
| 5. Foule | pas de limite à 32 : c'est `maxAgents` ; 60 agents coûtent 0,43 à 0,66 ms par pas en moyenne, mais des agents se superposent à 60 dans les deux positions essayées, et dès 35 quand le joueur est dans un coin ; 30 tient dans tous les essais faits avec un arrêt à 1 m (au pire 0,53 à 0,73 de la somme des rayons selon l'arrêt, sans superposition) ; le nombre sûr n'est pas situé | `[s6]`, revue |
| 6. Critères de carte | parcours du graphe des polygones, emplacements fermés ; « deux chemins » = fermer chaque passage marqué, un par un | `[s7]` |
| 7. Rejeu | identique bit à bit entre deux processus et deux parties, si les drapeaux sont remis à neuf en début de partie | `[s8]` |
| 8. Mémoire | `crowd.destroy()` par partie ; il reste 280 octets par foule et 40 par `addAgent`, que le paquet ne libère pas | `[s9]` `[s9b]` |

## 1. Chemins qui changent en cours de partie

### (a) Zones marquées à la génération, drapeaux à chaud

**API exacte.**

- *Marquer.* `markBoxArea(buildContext: RecastBuildContext, bmin: Vector3Tuple, bmax: Vector3Tuple, areaId: number, compactHeightfield: RecastCompactHeightfield): void` `[R-types : recast.d.ts]`. Le préréglage `generateSoloNavMesh` n'a pas d'option pour l'appeler : son code porte seulement le commentaire « (Optional) Mark areas » après l'érosion `[R-code : generators, l. 195]`. Il faut donc un générateur à soi, copie du préréglage (`[R-code : generators, l. 70-275]`, 200 lignes ; 80 lignes une fois resserré, voir l'exemple en fin de note). Le README le prévoit et renvoie à un exemple de l'auteur, qui marque ses boîtes au même endroit, après `erodeWalkableArea` `[R-README, « Customizing the NavMesh Generation Process » ; R-dépôt : examples/src/advanced/custom-areas-generator.ts, l. 269-290]`.
- *Piège du drapeau.* Le préréglage ne pose le drapeau 1 que sur les polygones de zone 0 `[R-code : generators, l. 237-244]`, et un filtre n'accepte un polygone que si `(flags & includeFlags) != 0 && (flags & excludeFlags) == 0` `[Detour : DetourNavMeshQuery.cpp, l. 87-91]`. Un polygone de zone marquée, laissé sans drapeau, est donc infranchissable pour tous les filtres. Mesuré : drapeau 0 sur la porte A, le chemin fait 31,90 m au lieu de 16, avec le filtre par défaut comme avec `includeFlags = 0xffff` `[s1b]`. Le générateur à soi pose un drapeau sur tous les polygones.
- *Ouvrir, fermer.* `navMesh.setPolyFlags(ref: number, flags: number): number`, `navMesh.getPolyFlags(ref): { status, flags }`, `navMesh.getPolyArea(ref): { status, area }` `[R-types : nav-mesh.d.ts]`. Les références des polygones d'une zone se relèvent une fois après la génération : `navMesh.getTile(0)`, `tile.header()?.polyCount()`, `navMesh.getPolyRefBase(tile) + i` `[R-types : nav-mesh.d.ts, detour.d.ts]`.
- *Filtrer.* `new QueryFilter()` avec `includeFlags` et `excludeFlags` en propriétés ; valeurs de départ 0xffff et 0 `[R-types : nav-mesh-query.d.ts ; Detour : DetourNavMeshQuery.cpp, l. 63-69]`. Il se passe en option `filter` à `findNearestPoly`, `findClosestPoint`, `findPath`, `computePath` `[R-types]`. Pour les agents : `crowd.getFilter(i)` et le paramètre d'agent `queryFilterType` (§ 2).

**Convention essayée** : drapeau 1 = praticable, sur tous les polygones ; drapeau 2 = construction debout, ajouté aux polygones de l'emplacement ; zone = numéro de l'emplacement, de 1 à 62.

**Mesures** `[s1]`, arène à deux portes :

- génération avec deux zones : 6,7 ms en moyenne sur 20 (maximum 9,2 ms ; la toute première du processus, 21 ms) ; 58 polygones, dont un par zone ;
- la zone demandée de x = -0,45 à 0,45 et de z = -7,3 à -4,7 sort de x = -0,55 à 0,50 et de z = -6,55 à -5,35 : elle déborde d'une cellule au plus dans l'épaisseur, et couvre toute la largeur praticable de la porte, d'un mur à l'autre ;
- fermer puis rouvrir une zone : 0,24 µs ;
- porte A fermée : le chemin qui refuse le drapeau 2 fait 31,90 m par la porte B, celui qui l'accepte fait 16,00 m par la porte A ;
- un chemin : 6 à 18 µs ; `computePath` du paquet : 10 à 12 µs.

**Mémoire à libérer** : rien de plus qu'à E1. Les drapeaux vivent dans le maillage. Un `QueryFilter` n'a pas de `destroy()` dans les types et pèse 200 octets `[s9]` : on en crée deux par carte, pas un par requête.

**Limites.**

- *62 emplacements.* La zone tient sur 6 bits (`DT_MAX_AREAS = 64`), la zone 63 est celle du sol (`RC_WALKABLE_AREA`), la zone 0 est « non praticable » pendant la génération `[Detour : DetourNavMesh.h, l. 95 ; Recast.h, l. 635-640]`. Mesuré : la zone 62 se relit 62 ; la 63 se fond dans le sol ; la 65 se relit 1 ; la 255 se relit 63 ; la 64 et la 256 disparaissent `[s1b]`.
- *16 bits de drapeaux* : `setPolyFlags(ref, 0x10001)` se relit 1 `[s1b]`.
- *La zone est l'emprise de la construction grossie du rayon de l'ennemi, celui de la grosse boule quand il y a deux gabarits* (l'exemple grossit de 0,45 m, le rayon de E1 ; avec 0,45 m, le corps d'une grosse boule dont le centre est au bord de la zone dépasse l'axe de la barricade de 0,15 à 0,25 m selon que l'on prend le bord de la zone lue (0,50 à 0,55 m) ou demandée (0,45 m) : calcul, non essayé). Le centre d'un agent s'arrête au bord de la zone, pas son corps. Dans une porte, les murs s'en chargent sur les côtés ; dans l'épaisseur, il faut la demi-épaisseur de la construction plus le rayon de chaque côté.
- *Zone fine ou isolée* (cloison de E4, mur de E5 au milieu d'une pièce) : une boîte de 4 m de long posée loin des murs donne 2 à 3 polygones, pour toute épaisseur demandée de 0,90 à 0,05 m ; la zone lue fait une cellule de plus que la demande (0,30 m demandés, 0,45 m lus). Fermée, le chemin la contourne : 8,00 m ouverte, 8,94 à 9,12 m fermée `[s1b]`.
- *Les drapeaux restent dans le maillage*, que `navigation.ts` garde d'une partie à l'autre : sans remise à neuf en début de partie, la partie suivante n'est plus la même (§ 7).
- *Un agent debout sur l'emplacement qui se ferme est déplacé* : de (0,00 ; -6,00) à (0,50 ; -6,00) en deux pas, sans erreur `[s1]`. Le code C++ le dit : « this can snap agents » `[Detour : DetourCrowd.cpp, l. 961-970]`. Le côté où il atterrit est le polygone le plus proche, pas un côté choisi. Le cahier ne fait construire qu'à l'intermède ; s'il reste des ennemis à ce moment, le jeu doit refuser de poser tant qu'un agent est dans la zone.
- Les emplacements doivent être connus à la génération. C'est le cas (cahier § 4).

### (b) `TileCache` et obstacles temporaires

**API exacte.** `generateTileCache(positions, indices, config?: Partial<TileCacheGeneratorConfig>)` rend `{ success, navMesh, tileCache }` ; la configuration ajoute `tileSize`, `expectedLayersPerTile`, `maxObstacles` `[R-types : generate-tile-cache.d.ts]`. Puis `tileCache.addBoxObstacle(position: Vector3, halfExtents: Vector3, angle: number): AddObstacleResult<BoxObstacle>`, `tileCache.addCylinderObstacle(position, radius, height)`, `tileCache.removeObstacle(obstacle | ref)`, et `tileCache.update(navMesh): { success, status, upToDate }` à rappeler jusqu'à `upToDate` `[R-types : tile-cache.d.ts]`. Fin : `tileCache.destroy()` et `navMesh.destroy()`.

**Mesures** `[s2]`, même arène, tuiles de 32 cellules (4,8 m) :

- `generateTileCache` : 23 à 33 ms ;
- poser un obstacle dans la porte A : 2 appels à `update`, 0,05 ms en moyenne sur 300 poses (maximum 0,6 à 0,9 ms) ; le retirer : 0,06 ms (maximum 0,46 ms) ; le chemin passe de 16 à 32,07 m ;
- un agent en route revient seul par la porte A une seconde après le retrait de l'obstacle, sans nouvelle demande : la tuile est reconstruite, son couloir n'est plus valide, la foule le recalcule ;
- 20 cycles `generateTileCache` + `destroy()` font monter de 694 Ko le sommet de la mémoire WebAssembly occupée (35 Ko par cycle, sonde du § 8).

**Limites.**

- *Pas de chemin « à travers ».* Un obstacle retire ses polygones : le code C++ le marque en zone 0, valeur écrite en dur `[Detour : DetourTileCache.cpp, l. 691-702]`. Obstacles A et B posés, `computePath` rend `success: true` et un chemin de 7,6 m qui s'arrête devant la porte `[s2]`. La règle du § 2 demanderait un second maillage sans obstacles, et rien ne dit quel obstacle barre le chemin.
- Tuiles de 32 à 64 cellules, sinon « unexpected behaviour » ; une file de 64 demandes d'obstacle et une file de 64 tuiles à reconstruire `[R-README, « Temporary Obstacles » ; Detour : DetourTileCache.h, l. 244-248]`.
- Boîtes et cylindres seulement `[R-types : tile-cache.d.ts]`.
- Le générateur de tuiles met tous les polygones en zone 0, drapeau 1 `[R-code : generators, l. 317-321]` : zones et coûts demandent un `TileCacheMeshProcess` à soi.

### (c) Maillage en tuiles régénérées

**API exacte.** `generateTiledNavMesh(positions, indices, config?)` pour le maillage de départ. Pour refaire une tuile : `buildTiledNavMeshRcConfig({ recastConfig, navMeshBounds })`, puis `generateTileNavMeshData(positions: FloatArray, indices: IntArray, rcConfig, chunkyTriMesh: RecastChunkyTriMesh, tile: { x, y, bmin, bmax }, options?, keepIntermediates?, buildContext?)` qui rend `{ success, data?: UnsignedCharArray }` `[R-types : generate-tiled-nav-mesh.d.ts]`, puis `navMesh.removeTile(navMesh.getTileRefAt(x, y, 0))` et `navMesh.addTile(data, Detour.DT_TILE_FREE_DATA, 0)` `[R-types : nav-mesh.d.ts]`. C'est la suite d'appels du préréglage `[R-code : generators, l. 1051-1055]`. `buildTiledNavMeshRcConfig` veut un `RecastConfig` complet, pas un `Partial`. À libérer à chaque régénération : `VerticesArray`, `TrianglesArray`, `RecastChunkyTriMesh` ; à la fin : `RecastBuildContext`, `NavMesh`.

**Mesures** `[s3]`, même arène, tuiles de 4,8 m, la barricade ajoutée à la géométrie comme un pavé de 0,3 × 2 × 2 m :

- `generateTiledNavMesh` : 38 à 39 ms, 116 polygones (58 en une seule tuile) ;
- refaire la tuile de la porte A : 0,69 à 0,86 ms en moyenne sur 300 (maximum 2,1 à 5,2 ms) ; le chemin passe de 16 à 32,07 m et revient ;
- sommet de la mémoire WebAssembly inchangé après 300 régénérations ;
- un agent en route reprend seul la porte A après la chute de la barricade.

**Limites.** Pas de chemin « à travers », comme en (b). Environ 40 lignes de plus que le préréglage, avec trois libérations par régénération. La barricade doit exister dans la géométrie de navigation. Deux fois plus de polygones.

### Comparaison et choix

| | (a) zones et drapeaux | (b) `TileCache` | (c) tuiles régénérées |
|---|---|---|---|
| Coût d'un changement | 0,24 µs | 0,05 ms, en 2 appels | 0,69 à 0,86 ms |
| Génération | 7 à 8 ms | 23 à 33 ms | 38 à 39 ms |
| Chemin « à travers » sur le même maillage | oui | non | non |
| Savoir quel emplacement barre le chemin | oui : zone du polygone | non | non |
| Agent en route quand ça se ferme | recalculé seul | recalculé seul | recalculé seul |
| Agent en route quand ça s'ouvre | cible à redemander | recalculé seul | recalculé seul |
| Mémoire en plus | aucune | `tileCache.destroy()`, 35 Ko par cycle de génération | 3 tableaux par régénération |
| Code à écrire | générateur de 80 lignes | appel du préréglage | 40 lignes |
| Emplacements non prévus par la carte | non | oui | oui |

**Recommandé : (a).** La règle du porteur (§ 2) a besoin du chemin qui traverse les constructions debout et du nom de la première : seul (a) les donne. Les emplacements sont prévus par la carte, son unique contrainte ne coûte donc rien. (b) et (c) ne servent que le jour où le joueur pose une construction n'importe où, ce que le cahier exclut.

## 2. « Détour ou destruction »

**Le moyen** `[s1]`, repris dans l'exemple de fin de note : deux filtres créés une fois, `detour` (`excludeFlags = 2`) et `aTravers` (rien d'exclu), et pour chaque décision deux chemins.

1. `findNearestPoly(point, { filter })` pour le départ et la cible, puis `findPath(startRef, endRef, startPosition, endPosition, { filter })` qui rend `{ success, status, polys: UnsignedIntArray }` `[R-types : nav-mesh-query.d.ts]`.
2. *Quelle barricade le chemin direct traverse-t-il ?* Le long de `polys`, le premier polygone dont `navMesh.getPolyFlags(ref).flags & 2` est vrai ; son emplacement est `navMesh.getPolyArea(ref).area`.
3. *Où y entre-t-il ?* `findStraightPath(start, end, polys, { straightPathOptions: Detour.DT_STRAIGHTPATH_AREA_CROSSINGS })` ajoute un point à chaque changement de zone, et `straightPathRefs` donne le polygone où l'on entre à ce point `[R-types : nav-mesh-query.d.ts, commentaires de findStraightPath]`. Mesuré, porte A fermée : points (-8,00 ; -6,00) zone 0, (-0,55 ; -6,00) zone 1, (0,50 ; -6,00) zone 0, (8,00 ; -6,00) zone 0. Le deuxième est le point d'attaque, à 7,45 m du départ.
4. Longueur = somme des segments. Temps du détour = longueur / vitesse. Temps pour casser = longueur du chemin direct / vitesse + temps de destruction restant de chaque construction debout qu'il traverse.

**Preuve par exécution**, vitesse 4 m/s, porte A fermée : direct 16,00 m (4,00 s de marche), détour 31,90 m (7,97 s). Destruction en 3 s : 7,00 s contre 7,97 s, il casse la barricade 1. Destruction en 8 s : 12,00 s contre 7,97 s, il contourne. A et B fermées : temps du détour infini, il casse `[s1]`. L'exemple refait les trois cas avec un agent de la foule, sur un maillage au rayon de 4 cellules (le détour y fait 8,05 s au lieu de 7,97 s) : il atteint le point d'attaque en 158 pas, passe par la porte A en 132 pas une fois la barricade tombée, et dans le deuxième cas rejoint le joueur par la porte B en 483 pas, 8,05 s, le temps calculé.

**Coût** : 27 à 29 µs la décision complète (deux chemins, quatre tableaux libérés) `[s1]`. Soixante décisions au même pas coûteraient 1,7 ms ; une par pas, à tour de rôle, 0,03 ms.

**Cible injoignable : ce que rend `computePath`.** A et B fermées, `computePath(départ, cible, { filter: detour })` rend `success: true`, `error` absent, et un chemin de 2 points qui s'arrête en (-0,70 ; -10,30), à 9,70 m de la cible `[s1]`. Le code du paquet ne regarde pas si le chemin est complet : quand le dernier polygone n'est pas celui de la cible, il termine au point le plus proche sur ce polygone `[R-code : core, l. 1073-1188]`. `computePath` ne distingue donc pas « pas de détour » de « détour long ». `findPath` le dit dans son `status` : `statusDetail(status, Detour.DT_PARTIAL_RESULT)` vaut vrai sans passage, faux pour le détour de 31,90 m `[s1 ; Detour : DetourNavMeshQuery.cpp, l. 1159]`. Un chemin tronqué par le tampon (`maxPathPolys`, 256 polygones par défaut) n'est pas « partiel » mais porte `DT_BUFFER_TOO_SMALL` : avec un tampon de 3 polygones la revue lit `partiel false`, `DT_BUFFER_TOO_SMALL true`, `success true`. « Complet » se teste donc par l'absence des deux statuts ; l'exemple de fin de note ne teste que le premier, ce qui suffit à ses chemins de 5 à 10 polygones (13 à 27 dans l'arène à trois portes de la revue, pour un tampon de 256). Le même statut partiel sort quand la recherche manque de nœuds (`DT_OUT_OF_NODES`, 2 048 par défaut, option `maxNodes` de `NavMeshQuery`) `[R-types ; Detour : l. 1162]` : non rencontré ici.

**Faire suivre le chemin choisi à un agent de la foule.**

- *Un seul filtre pour tous les agents.* `crowd.getFilter(0).excludeFlags = 2` : le filtre 0 est celui de tout agent ajouté sans `queryFilterType` `[R-types : crowd.d.ts]`. Aucun agent ne traverse alors une construction debout, et le choix se fait par la cible : le joueur pour « aller » et « contourner », le point d'attaque pour « casser ». C'est aussi ce qui tient les corps hors de la barricade : la foule replace chaque agent par `movePosition` avec son filtre `[Detour : DetourCrowd.cpp, l. 1390-1400]`. Mesuré avec 12 agents pressés devant la porte fermée : aucun centre dans la zone `[s6]`.
- *Filtre par agent : possible, non retenu.* 16 filtres par foule, indices 0 à 15 (`DT_CROWD_MAX_QUERY_FILTER_TYPE = 16`) `[R-types : crowd.d.ts ; Detour : DetourCrowd.h, l. 52]`. Mesuré : `getFilter(15)` rend 0xffff et 0 ; `getFilter(16)` rend un filtre qui se lit 0 et 0, sans erreur. Porte A fermée, un agent au filtre 0 passe par la porte B (z maximal 7,63), un agent au filtre 1 traverse la porte A (z maximal -6,00) `[s1]`. Changer `agent.queryFilterType` en route ne refait pas son couloir : deux secondes après, il allait toujours vers B `[s1]`.
- *La cible « casser ».* Le point d'entrée est sur le bord de la zone fermée. L'exemple le recule de 0,3 m vers le point précédent : l'agent s'y arrête à 0,29 m, en (-1,14 ; -5,99).
- *Sans cible atteignable, un agent ne s'arrête pas devant la barricade.* A et B fermées, cible de l'autre côté : il va en (-0,71 ; -10,30), le point du côté joignable que la recherche juge le plus proche, et y reste, état 1, sans erreur `[s1]`. Le jeu doit donc toujours donner le point d'attaque.

**Un emplacement change pendant qu'un agent est en route** `[s1]`.

- *Il se ferme devant lui* : le couloir est recalculé seul, au pas suivant (ses prochains coins sont ceux de la porte B un pas après la fermeture). La foule vérifie à chaque pas les 10 prochains polygones du couloir avec le filtre de l'agent `[Detour : DetourCrowd.cpp, l. 940-1045, CHECK_LOOKAHEAD = 10]`.
- *Il se rouvre* : rien ne se passe. Une seconde après, l'agent descendait toujours vers la porte B ; cible redemandée, il a fait demi-tour. Après chaque pose ou chute, il faut redemander la cible de tous les agents. `navigation.ts` ne la redemande que si elle a bougé de 20 cm : il lui faut un moyen de forcer.
- *Soixante demandes au même pas* : tous les chemins sont prêts en 20 pas (0,33 s), 7 au premier pas puis 2 ou 3 par pas `[s6]`.

**Variante écartée : un seul chemin, le temps de destruction porté par le coût de la zone** (`setAreaCost(zone, 1 + temps × vitesse / épaisseur)`). Elle bascule vers le détour entre 5 et 6 s de destruction, alors que le calcul exact bascule à 3,97 s `[s1]`. Detour compte les distances entre milieux d'arêtes `[Detour : DetourNavMeshQuery.cpp, l. 1083-1100]`, pas le long du chemin réel.

**Limite du moyen retenu** : le chemin direct est le plus court sans regarder les constructions. Un chemin un peu plus long qui traverserait une barricade presque détruite n'est pas examiné. Essai de la revue sur une arène à trois portes, toutes fermées, à 4 m/s : 16,00 m par A (20 s à détruire) et 21,78 m par C (0,5 s à détruire) ; l'ennemi casse A en 24 s, alors que C prendrait 5,95 s. C'est le cas ordinaire d'un joueur qui barricade tout autour de lui : **la spec doit trancher** entre la règle telle quelle (l'ennemi casse la barricade de son plus court chemin) et un chemin « à travers » par emplacement (autant de `findPath` que d'emplacements debout, 6 à 18 µs chacun).

## 3. Carte à deux niveaux

**Une seule tuile gère les surfaces superposées** `[s4]`. `generateSoloNavMesh` sur l'arène à deux niveaux : 11 à 19 ms en moyenne sur 10 selon la passe (maximum 40 ms), 128 polygones, dont 65 au sol, 53 à l'étage, 10 sur la rampe et les marches. Chemins : sous le pont, d'un bout à l'autre de la rue, 16 m en ligne droite ; d'une mezzanine à l'autre par le pont, 18,02 m ; du point sous le pont au point sur le pont, 27,58 m.

**Rampe.** Pavé incliné de 26,6°, limite à 45° : chemin du sol à la mezzanine de 32,38 m, un agent à 4 m/s y arrive en 477 pas (7,95 s), y final 4,10 `[s4]`.

**Vraies marches** de 0,20 m de haut et 0,40 m de giron : chemin de 32,94 m, agent arrivé en 485 pas, y final 4,10 `[s4]`.

- *Hauteur.* Avec `walkableClimb` 3 (0,3 m), des marches de 0,20, 0,25 et 0,30 m passent, 0,40 et 0,50 m non. Avec `walkableClimb` 4 (0,4 m), 0,40 m passe, 0,50 m non `[s4]`.
- *Giron : fragile.* Dans l'arène (escalier de 2 m de large), `walkableClimb` 3, marche de 0,20 m : giron de 0,40 m, étage atteint ; 0,30, 0,25 et 0,20 m, étage injoignable. Avec `walkableClimb` 4 ou 5, les quatre girons passent `[s4]`. Dans un couloir de 4 m de large, quatre décalages de la grille essayés, `walkableClimb` 3 : le giron de 0,30 m passe pour les trois hauteurs, celui de 0,25 m ne passe que pour la marche de 0,16 m, celui de 0,20 m jamais ; à partir de 0,30 m tout passe `[s4b]`. Le même giron de 0,30 m passe dans le couloir et casse dans l'arène.
- *Cause.* Recast retire toute cellule dont les voisines accessibles diffèrent de plus de `walkableClimb` (« steep slope ») `[Detour : RecastFilter.cpp, l. 166-169]`. Une marche qui ne couvre qu'une cellule voit la marche du dessous et celle du dessus : deux hauteurs de marche. Dans tous les essais, l'escalier passe dès que `walkableClimb` vaut deux hauteurs de marche (climb 4 pour 0,16 et 0,20 m, climb 5 pour 0,25 m) `[s4b]`.
- *Conséquence.* Pour la navigation, un escalier se donne en rampe (le pavé `rampe` de `decor.ts`), quel que soit son dessin. S'il faut de vraies marches dans la géométrie de navigation : 0,25 m de haut au plus, 0,40 m de giron au moins, et un test qui exige le chemin vers l'étage.

**`findClosestPoint` et le bon niveau** `[s4]`, demi-boîte (2 ; 1,5 ; 2) comme dans `navigation.ts` :

- sur le pont (y = 4) : 4,10 ; au sol sous le pont (y = 0) : 0,10 ; sur la mezzanine : 4,10 ; au sol sous la mezzanine : 0,10 ;
- sous le pont, selon la hauteur des pieds : de 0 à 1,5 m, le sol ; à 2 et 2,4 m, rien (`polyRef` nul) ; de 2,6 à 5,6 m, le pont ;
- dans la rue hors du pont : le sol jusqu'à 1,5 m, rien au-dessus.

Le saut le plus haut des préréglages fait 1,40 m (`deplacement.ts`) : un joueur qui saute sous le pont reste rattaché au sol, un joueur qui saute sur le pont (pieds à 5,4 m) reste rattaché au pont. Un joueur qui tombe du pont traverse une tranche sans réponse (pieds à 2,4 et 2 m dans l'essai) : `viser` garde alors la cible précédente, comme à E1.

**Deux pièges de hauteur.**

- `crowd.addAgent(position, …)` cherche le maillage dans une demi-boîte de 1,5 × `maxAgentRadius` en hauteur `[Detour : DetourCrowd.cpp, l. 389, 534]`. Avec `maxAgentRadius` 0,7 : un agent ajouté à y = 0, 0,9 ou 1,2 est posé au sol ; ajouté à y = 3 dans une arène à un niveau, il reste à y = 3, état 0 (invalide), sans erreur `[s6]` ; sous une mezzanine, la même hauteur l'accroche à l'étage (posé à y = 4,10, état 1, essai de la revue) : sur deux niveaux, une hauteur intermédiaire choisit le mauvais niveau. Une apparition à l'étage doit donner sa hauteur ; `navigation.ts` passe aujourd'hui y = 0.
- `agent.requestMoveTarget(position)` cherche le polygone avec la demi-boîte par défaut (1, 1, 1) et le filtre par défaut de la requête de la foule, pas celui de l'agent `[R-code : core, l. 1453-1462]`. Lui donner un point déjà posé sur le maillage par `findClosestPoint`, avec le filtre `detour` : au centre de la porte A fermée, `findNearestPoly` avec ce filtre rend (0,50 ; -6,00), dans le polygone voisin, zone 0 `[s1]`.

## 4. Deux gabarits d'ennemis

**Les faits** `[s5]`. Le rayon du maillage (`walkableRadius`, en cellules) fixe jusqu'où un centre peut s'approcher d'un mur. Le rayon d'un agent (`radius`) ne sert qu'entre agents et pour l'évitement : son centre reste sur le maillage, quel que soit son rayon.

*Quelle porte reste dans le maillage*, selon sa largeur réelle :

| Largeur de la porte (m) | 1,0 | 1,2 | 1,5 | 1,8 | 2,0 | 2,2 | 2,5 | 3,0 |
|---|---|---|---|---|---|---|---|---|
| maillage à 3 cellules (0,45 m, celui de E1) | non | oui | oui | oui | oui | oui | oui | oui |
| maillage à 4 cellules (0,60 m : petite boule 0,4 + 0,15) | non | non | oui | oui | oui | oui | oui | oui |
| maillage à 6 cellules (0,90 m : grosse boule 0,7 + 0,15) | non | non | non | non | non | oui | oui | oui |

*Distance du centre au mur le plus proche, sur tout un trajet par la porte* :

| Maillage | Porte | Petite boule (r = 0,4) | Grosse boule (r = 0,7) |
|---|---|---|---|
| 4 cellules | 1,5 m | 0,66 m : marge de 0,26 m | 0,66 m : le corps entre de 0,04 m dans le mur |
| 4 cellules | 2,5 m | 0,65 m : marge de 0,25 m | 0,65 m : entre de 0,05 m |
| 6 cellules | 1,5 m | porte absente du maillage | porte absente |
| 6 cellules | 2,5 m | 0,87 m : marge de 0,47 m | 0,87 m : marge de 0,17 m |

*Deux agents face à face* : dans la même foule, deux petites boules restent à 0,81 m (somme des rayons 0,8), une petite et une grosse à 1,10 m (somme 1,1). Dans deux foules sur le même maillage, la distance tombe à 0,00 m : elles se traversent.

**Les trois moyens.**

- *Un maillage au plus gros rayon pour tous* : aucun corps dans un mur, mais toute porte de moins de 2,2 m disparaît pour les deux ennemis, et la petite boule longe les murs à 0,87 m.
- *Deux maillages et deux foules* : chacun a son rayon exact, mais petites et grosses boules se traversent, et tout double (drapeaux à poser deux fois, deux filtres, deux mises à jour).
- *Un maillage au petit rayon, la grosse boule déborde* : une seule foule, les boules s'évitent (1,10 m à deux agents ; en foule, § 5), les portes de 1,5 m et plus existent ; la grosse entre de 0,04 à 0,05 m dans un mur sur ces trajets. La borne n'est pas 0,10 m : près d'un montant de porte le maillage s'approche à moins de 0,60 m du mur ; la revue a mesuré un centre à 0,58 m en biais par la porte A (corps entré de 0,12 m) et un point du maillage à 0,49 m d'un mur dans une porte de 1,5 m (0,21 m possible).

**Recommandé : le troisième**, avec `walkableRadius: 4` (0,60 m), `maxAgentRadius: 0.7`, et `radius` 0,4 ou 0,7 par agent. Un débordement de 5 à 20 cm dans un montant de porte, sur une boule de 1,4 m, se voit peu ; des ennemis qui se traversent se voient. Règle de carte à écrire : tout passage que les ennemis doivent prendre fait 1,5 m au moins. Si un passage doit un jour être interdit à la grosse boule, le mécanisme du § 1 le fait : une zone marquée, un drapeau, un second filtre.

## 5. Foule

**Nombre d'agents.** Aucune limite à 32 dans le paquet : la limite est le `maxAgents` donné au constructeur `[R-types : crowd.d.ts]`. Ce qui arrive au-delà (le `shortcut:` de `navigation.ts` qui le décrivait est remplacé depuis le ticket 13 de E2 par une erreur levée à l'ajout refusé) : dans une foule de 32, le 33e et le 34e `addAgent` rendent un `CrowdAgent` d'`agentIndex` -1, de position (0, 0, 0), d'état quelconque (38 ici, 102 à la revue), dont `requestMoveTarget` rend `false`, sans exception ; `getActiveAgentCount()` reste à 32 et `crowd.agents` gagne une clé « -1 » `[s6]`. Le C++ rend -1 quand il n'y a plus de place, le paquet ne le teste pas `[Detour : DetourCrowd.cpp, l. 511-524 ; R-code : core, l. 1732-1752]`. Parade : `maxAgents` au plus grand nombre d'ennemis en jeu, et une erreur si `agent.agentIndex < 0`.

**Drapeaux de conduite.** Depuis le ticket 18 de E2, les agents ont `updateFlags: 7 | 16`. Les types du paquet ne disent que « Flags that impact steering behavior, @default 7 » ; les valeurs se lisent dans `DetourCrowd.h` au commit `599fd0f` (l. 185-192) : 1, 2, 4, puis `DT_CROWD_OPTIMIZE_VIS = 8` et `DT_CROWD_OPTIMIZE_TOPO = 16` `[Detour]`. Mesuré : sans le 16, une partie simulée sur 303 replaçait une boule (trois boules presque immobiles au pied de l'escalier B) ; avec, 0 replacement sur 3 000 parties en B. La cause exacte dans Detour n'est pas démontrée, et des replacements reviennent quand un joueur tient jusqu'aux vagues 8 à 10 (revue du ticket 18).

**Trajet demandé vers un autre niveau.** Depuis le ticket 23 de E2, `viser` pose `agent.raw.targetReplan = true` juste après `requestMoveTarget` quand la cible est à plus de 1,5 m au-dessus ou au-dessous de l'agent. Lu dans `DetourCrowd.cpp` au commit `599fd0f` `[Detour]` : `updateMoveRequest` (l. 677) commence chaque demande par une recherche de vingt tours (l. 706), garde le chemin vers le polygone le plus proche de la cible à vol d'oiseau, et la file calcule ensuite le trajet complet à partir du bout de ce chemin, pas de l'agent ; `targetReplan` n'est lu qu'à la ligne 710, où il fait garder à la place le début du trajet en cours (`finalizeSlicedFindPathPartial`, l. 713), ou le seul polygone de l'agent s'il n'a pas de trajet. C'est la cause que la note du ticket 18 laissait ouverte. Mesuré sur l'arène, une boule blindée seule, de (16,6 ; 0 ; 15,3) vers (25,5 ; 4 ; 14) sur le pont, plus court chemin 30,1 m par l'escalier A, soit 721 pas : sans `targetReplan`, 978 pas, par l'escalier B ; avec, 687. Dans la simulation (économe, graine 119), deux boules blindées se retrouvaient ainsi face à face à la porte sud-est, l'une vers chaque escalier, jusqu'au replacement. Au même niveau, la demande reste celle d'avant : la recherche courte y atteint un joueur proche sans passer par la file.

**Coût d'un pas de 1/60 s** `[s6]`, 3 600 pas, foule de 64 places, un agent sur dix en grosse boule, cible mobile à 5 m/s redemandée à tous dès qu'elle a bougé de 20 cm, lecture de toutes les positions comprise. Dernière passe :

| | Moyenne | Médiane | 99e centile | Maximum |
|---|---|---|---|---|
| 30 agents | 0,21 ms | 0,18 ms | 0,76 ms | 2,0 ms |
| 30 agents, porte A fermée ou rouverte toutes les 5 s | 0,18 ms | 0,15 ms | 0,43 ms | 1,3 ms |
| 60 agents | 0,43 ms | 0,37 ms | 1,14 ms | 2,6 ms |
| 60 agents, porte A fermée ou rouverte toutes les 5 s | 0,48 ms | 0,40 ms | 1,39 ms | 2,3 ms |

Sur les passes précédentes : moyenne de 0,21 à 0,29 ms pour 30 agents et de 0,43 à 0,66 ms pour 60, 99e centile jusqu'à 1,6 ms, maximum jusqu'à 4,6 ms, et une fois un pas de 12,9 ms (60 agents, porte basculée ; cause non cherchée). Un pas dure 16,7 ms.

**File devant une barricade** `[s6]` : 12 petites boules visent le point d'attaque de la porte A fermée, 15 s.

- Seuls 1 à 3 agents arrivent à moins de 0,5 m du point ; les autres s'arrêtent derrière, le plus loin à 2,5 à 2,8 m. Un ennemi qui ne frappe qu'au contact ne frappe donc qu'à un ou deux à la fois dans une porte de 2 m.
- Aucun chevauchement à 12 agents : centres à 0,85 à 0,91 m au plus près, pour 0,80 m de diamètre.
- Si tous gardent leur cible, la file ne se pose pas : un agent arrivé au point en est repoussé de 0,84 à 0,92 m, vitesse moyenne finale 0,11 à 0,17 m/s. Si l'agent arrivé appelle `resetMoveTarget()`, il dérive de 0,01 m et la file se calme (0,06 à 0,07 m/s).
- La barricade tombe, tous visent l'autre côté : le premier franchit la porte en 20 à 28 pas, les 12 en 228 à 309 pas (3,8 à 5,2 s).

**Séparation et chevauchement.** `separationWeight` vaut 0 par défaut `[R-types : crowd.d.ts]`, et `navigation.ts` ne le règle pas. Dans la file de 12 agents devant une barricade, à 0 comme à 2, la distance minimale entre centres reste entre 0,85 et 0,91 m `[s6]`.

**Au-delà, l'évitement ne suffit plus** (essais de la revue, `revue-nav\mes-essais2.mjs` et `mes-essais3.mjs` : moitié est de l'arène à deux portes, en salle libre, sans porte à passer, une foule de 64 places, un agent sur dix en grosse boule, 20 s de convergence à 4 m/s vers un joueur immobile ; rapport = distance des centres / somme des rayons, au pire) :

| Agents | Arrêt à 1 m du joueur (`resetMoveTarget`) | `separationWeight` 0 | `separationWeight` 2 |
|---|---|---|---|
| 12 | non | 0,94 | 1,00 |
| 30 | non | 0,61 (centres à 0,48 m pour 0,80 m) | 0,76 |
| 30 | oui | 0,92 (0,738 m) | 0,96 |
| 45 | oui | 0,94 (0,753 m) | 0,94 |
| 60 | oui ou non | **0,00 : deux agents exactement superposés**, 140 pas sur 1 200 sous 50 % avec l'arrêt, 973 sans | **0,00** |

Ce tableau n'a qu'une exécution par case, joueur en (6 ; 0), arrêt par `resetMoveTarget` à 1 m plus le rayon. La vérification a changé un paramètre à la fois (`verif-nav1\v1.mjs`, `v2.mjs` ; même rapport au pire, et pas sur 1 200 sous 50 %) :

| Variation, à 4 m/s, même arène, `separationWeight` 0 | 30 agents | 40 agents | 45 agents |
|---|---|---|---|
| arrêt par `requestMoveTarget(sa position)`, à 1 m plus le rayon | 1,00 | 0,96 | **0,02** (111 pas) |
| même arrêt, à 1 m du centre | 1,00 | 0,91 | **0,00** (502 pas) |
| `resetMoveTarget`, joueur dans le coin (10,5 ; 10,5) | 0,73 | **0,34** (74 pas) | **0,10** (406 pas) |
| même coin, `separationWeight` 2 | 0,93 | non mesuré | **0,18** (317 pas) |
| `resetMoveTarget`, joueur dans le coin (10,5 ; -10,5) | 0,96 | non mesuré | 0,58 |
| `resetMoveTarget`, joueur contre le mur (11 ; 0) | 0,92 | non mesuré | 0,71 |
| `resetMoveTarget`, joueur en (6 ; 3) | 0,98 | 0,97 | 0,73 |

- **Ce qui est mesuré, sans plus** : à 30 agents avec un arrêt à 1 m, aucun essai ne passe sous la moitié de la somme des rayons ; le pire, joueur dans le coin (10,5 ; 10,5), est 0,73 avec `resetMoveTarget` à 1 m plus le rayon, 0,66 au seuil réel de `ennemis.ts` (1 m du centre), et 0,53 avec `requestMoveTarget(sa position)` (essais de la vérification n° 2, `verif-nav2\out-w1.txt`). À 35, ce coin donne 0,37 (28 pas sous 50 %) ; à 40, 0,34. À 45, des agents se superposent dans ce coin et, joueur au milieu, avec l'arrêt `requestMoveTarget(sa position)` ; dans l'autre coin et contre le mur, c'est 0,58 et 0,71. À 60, ils se superposent joueur au milieu (0,00) et le rapport tombe à 0,41 contre le mur. **Le nombre sûr n'est pas situé** entre 30 et 35.
- `separationWeight` de 0 à 2 ne se résume pas à un gain : 0,94 → 1,00 à 12 agents et 0,61 → 0,76 à 30 sans arrêt, mais 1,00 → 0,94 à 30 avec l'arrêt « cible sur place » ; à 55 avec `resetMoveTarget`, joueur en (6 ; 0), 0,78 → 0,90 ; à 45 dans le coin il ne suffit pas (0,18).
- `ennemis.ts` arrête à 1 m du centre du joueur, les essais de la revue à 1 m plus le rayon : à 45 l'écart est faible (0,87 contre 0,94), à 50 le seuil réel donne 0,70, à 55 il donne 0,17.
- Limites de ces essais : une seule arène, une exécution par case, 4 m/s, joueur immobile, 20 s ; pas de vitesse lente, pas de joueur mobile, pas de file devant une barricade à plus de 12 agents.
- **Pour la spec** : 30 ennemis en jeu est le seul nombre que tous ces essais tiennent sans superposition ; au-delà il faut d'abord un essai. Un test exige, au nombre d'ennemis retenu et avec l'arrêt réellement retenu, qu'aucune paire d'ennemis n'ait ses centres sous une part fixée de la somme de leurs rayons, joueur dans un coin, contre un mur et en salle libre : joueur au milieu seulement, le test passerait à 45.

**Agent arrêté : poussé ou non** `[s6]`.

- Après `resetMoveTarget()` (ou `requestMoveVelocity` à zéro), il ne bouge plus : 0,00 m de dérive quand un autre agent vise un point juste derrière lui en salle libre. L'autre le contourne, centres à 0,81 m, et arrive en 234 pas.
- Devant une porte de 2 m, le même agent arrêté bouche le passage : l'autre n'était pas passé après 1 200 pas (20 s).
- Arrêté par `requestMoveTarget(sa propre position)`, il cède : 0,33 m de dérive devant la porte, l'autre passe en 263 pas ; 0,46 m en salle libre.

Donc `resetMoveTarget()` pour l'ennemi qui frappe une barricade. Pour celui que `ennemis.ts` arrête à 1 m du joueur, **la spec doit trancher** : `requestMoveTarget(sa position)` cède le passage dans une porte de 2 m mais superpose des agents à 45 ; `resetMoveTarget()` bouche une porte de 2 m mais tient mieux en foule. À 30 agents, les deux arrêts tiennent sans superposition (`requestMoveTarget` : 1,00 au milieu, 0,53 dans un coin ; `resetMoveTarget` : 0,73 dans un coin).

## 6. Graphe pour les critères de carte

**« Chaque point d'achat joignable depuis tout endroit, toutes constructions posées. »** `[s7]`

1. Fermer tous les emplacements (drapeau 2 sur leurs polygones).
2. Partir du polygone du point d'achat (`findNearestPoly` avec le filtre `detour`) et parcourir le graphe : `navMesh.getTileAndPolyByRefUnsafe(ref)`, puis `for (let i = poly.firstLink(); i !== Detour.DT_NULL_LINK; i = tile.links(i).next())`, voisin = `tile.links(i).ref()`, ignoré si son drapeau porte 2 `[R-types : nav-mesh.d.ts, detour.d.ts]`. C'est la boucle de `floodFillPruneNavMesh` du paquet `[R-code : core, l. 2394-2435]`.
3. Tout polygone de zone 0 non visité est un endroit coupé du point d'achat. Rouvrir les emplacements.

Résultats : deux portes avec un emplacement chacune, critère non tenu, 26 polygones isolés, 248,6 m² ; emplacement sur la porte A seule, tenu ; porte B murée et emplacement sur A, non tenu, 248,2 m² ; salle sans mur, tenu. Contre-épreuve dans le même script : un `findPath` de chaque polygone vers le point d'achat, avec le filtre, rend `DT_PARTIAL_RESULT` exactement pour les polygones non visités. Durée, contre-épreuve comprise : 0,6 à 8,5 ms.

Limite : le maillage est celui des ennemis (rayon 0,60 m, marche de 0,3 m). « Où le joueur peut se tenir » demande, dans le test, un second maillage aux dimensions du joueur. Non fait.

**« Chaque point d'achat joignable par deux chemins. »** `[s7]`

- *Méthode A, retenue* : chaque passage marqué (emplacement, mais aussi escalier ou pont marqué d'une zone qui ne se ferme jamais en jeu) est fermé seul, tour à tour ; le point d'achat doit rester joignable (`findPath` sans `DT_PARTIAL_RESULT`). Résultats : deux portes, aucun passage obligatoire ; porte B murée, le passage 1 est obligatoire, critère non tenu ; salle sans mur, aucun.
- *Méthode B, à ne pas utiliser* : chercher un second chemin qui ne reprend aucun polygone du premier. Elle répond juste sur les trois cas à mur, et faux sur la salle sans mur : « pas de second chemin » dans une pièce vide, parce que les 3 polygones du milieu du premier chemin coupent la pièce en deux.

Limites de A : elle ne voit que les passages marqués, et il y a 62 zones en tout (§ 1).

## 7. Rejeu à l'identique

**Ce que dit la documentation.** Un pas variable donne un comportement non déterministe ; le pas fixe est « préférable si l'on veut un comportement déterministe » `[R-README, « Updating a Crowd »]`. Rien d'autre : aucune garantie écrite de rejeu exact. Dans le paquet, `Math.random` et `Date.now` n'apparaissent pas ; `performance.now()` ne sert qu'aux chronomètres du contexte de génération `[R-code : core, l. 2564-2568]`. `setRandomSeed` ne concerne que les tirages de points au hasard `[R-types : random.d.ts]`.

**L'essai** `[s8]` : 30 agents (3 grosses boules), 1 800 pas de 1/60 s, cible mobile, porte A basculée tous les 200 pas et porte B tous les 350, cible redemandée à chaque bascule. Empreinte SHA-256 des 180 nombres finaux (positions et vitesses), bits compris.

| Exécution | Empreinte | Agent 0 |
|---|---|---|
| processus 1 | `26a1e539ef3cf8fc` | (9,2462 ; -2,0606) |
| processus 2 | `26a1e539ef3cf8fc` | (9,2462 ; -2,0606) |
| même processus, 1re partie | `26a1e539ef3cf8fc` | (9,2462 ; -2,0606) |
| même processus, 2e partie, même maillage, nouvelle foule | `26a1e539ef3cf8fc` | (9,2462 ; -2,0606) |
| même processus, maillage régénéré | `26a1e539ef3cf8fc` | (9,2462 ; -2,0606) |
| 2e partie sans remettre les drapeaux à neuf | `30594ca584c59184` | (4,9180 ; -4,3557) |
| même scénario en deux demi-pas de 1/120 s | `6c145d44cde6fdb7` | (9,8632 ; -2,7122) |

Le rejeu est identique bit à bit sur cette machine, d'un processus à l'autre et d'une partie à l'autre. Deux conditions mesurées : remettre tous les drapeaux à « ouvert » au début de chaque partie, et garder le même pas.

## 8. Mémoire sur des centaines de parties

**Méthode.** `process.memoryUsage()` après `global.gc()`, et pour la mémoire WebAssembly, que `process.memoryUsage()` ne détaille pas : la taille du tas (`Raw.Module.HEAPU8.length`, 64 Mo au départ, il grandit seul) et une sonde, l'adresse d'un bloc de 8 Mo alloué puis rendu (`Raw.Module._malloc`, `_free`). Ce bloc ne tient dans aucun trou : son adresse monte de ce qui a été alloué sans être libéré. La sonde ne voit pas une petite fuite tant qu'elle remplit des trous : sur une série courte, « + 0 » ne prouve pas l'absence de fuite, d'où les séries de 1 000 à 4 000.

**Ce qu'il faut détruire**, 300 répétitions `[s9]` :

| Objet | Durée de vie | Oublié, par répétition |
|---|---|---|
| `Crowd` (32 places, 30 agents) : `crowd.destroy()` | la partie | 235 Ko ; le tas passe de 64 à 92 Mo en 300 parties |
| `NavMeshQuery` : `destroy()` | la carte | 73 Ko |
| `NavMesh` (arène à deux portes) : `destroy()` | la carte | 6,8 Ko |
| tableaux de `findPath` (`polys`) et de `findStraightPath` (`straightPath`, `straightPathFlags`, `straightPathRefs`) : `destroy()` chacun | l'appel | 4,5 Ko par paire d'appels ; le tas passe de 111 à 275 Mo en 30 000 paires |
| `QueryFilter` : pas de `destroy()` dans les types ; `Raw.destroy(filtre.raw)` le libère | la carte | 200 octets |

Rien à libérer, mesuré à 0 octet : `computePath`, `findNearestPoly`, `findClosestPoint`, `setPolyFlags`, `getPolyFlags`, `getPolyArea`, `crowd.getFilter(i)`, `agent.position()`, `velocity()`, `corners()`, `teleport`, `requestMoveTarget`, `resetMoveTarget`, `requestMoveVelocity`, et `agent.maxSpeed = …` `[s9]` `[s9b]`.

**Ce qui reste malgré `destroy()`** `[s9b]`, 3 000 parties de suite (foule, 30 agents, 60 pas, `crowd.destroy()`) :

- le sommet WebAssembly ne bouge pas pendant 500 parties, puis monte de 1 480 octets par partie : + 3,7 Mo après 3 000 parties ; le tas reste à 64 Mo ;
- `rss` passe de 64,0 à 83,2 Mo, le tas JavaScript de 7,6 à 17,1 Mo ;
- détail, 1 000 répétitions chacune : 280 octets par foule vide créée et détruite ; 40 octets par `addAgent` (30 agents : 1 480 ; 30 × `removeAgent` + `addAgent` dans une même foule : 1 200) ; 40 octets par `updateParameters` ou `setParameters` (30 appels : 1 200) ; 0 pour 30 agents réutilisés par `teleport` et réglés par leurs propriétés.

Cause, lue dans le paquet : `addAgent` et `setParameters` créent un `dtCrowdAgentParams` jamais détruit `[R-code : core, l. 1612-1630, 1732-1752]`. Un `new NavMeshQuery` suivi de `destroy()` laisse 118 à 290 octets, et 0 si l'on fait `Raw.destroy(requete.defaultFilter.raw)` avant : c'est son filtre par défaut. Les 280 octets par foule ne sont pas identifiés (libérer à la main sa requête interne n'en retire que 16), la hausse du tas JavaScript non plus.

Ordre de grandeur pour la série de E2 : une partie de 10 vagues qui ajoute 600 agents laisse 24 Ko ; 3 000 parties, 72 Mo de WebAssembly, que le tas absorbe en grandissant. Si la série montre que c'est trop : réutiliser les agents par `teleport` au lieu de `removeAgent` puis `addAgent`. Ne jamais appeler `updateParameters` à chaque pas.

**Générateurs** `[s9c]` : sur 4 000 générations suivies de `navMesh.destroy()`, le préréglage du paquet fait monter le sommet de 471 Ko (118 octets par génération), le générateur à zones de 1,1 Mo (274 octets). La sonde est bruitée à cette échelle (une seconde série de 4 000 du préréglage, lancée après, monte de 64 Ko seulement). Une génération par carte et par programme : sans conséquence.

## Recommandation pour E2

1. **Constructions** : un générateur à soi, copie du préréglage, qui marque chaque emplacement par `markBoxArea` (zone = numéro de l'emplacement, de 1 à 62, boîte grossie du rayon du plus gros ennemi) et pose le drapeau 1 partout. Une barricade debout = drapeau 2 sur les polygones de sa zone. Tous les agents sur le filtre 0 de la foule, réglé à `excludeFlags = 2`.
2. **Règle du porteur** : deux `findPath`, l'un avec le filtre qui refuse le drapeau 2, l'autre sans ; « pas de détour » = `DT_PARTIAL_RESULT` (et un chemin n'est complet que sans `DT_BUFFER_TOO_SMALL`). La cible de l'agent porte la décision : le joueur, ou le point d'attaque reculé de 0,3 m. Après chaque pose ou chute, drapeaux mis à jour puis cible redemandée à tous.
3. **Carte** : escaliers en rampe dans la géométrie de navigation ; passages de 1,5 m au moins ; un seul maillage (`walkableRadius: 4`) et une seule foule (`maxAgentRadius: 0.7`) pour les deux gabarits.
4. **Foule** : `maxAgents` au nombre réel d'ennemis ; 30 est le seul nombre tenu dans tous les essais de chevauchement (§ 5), avec un test de non-chevauchement à ce nombre, joueur dans un coin compris ; erreur si `agentIndex < 0` ; hauteur donnée à `addAgent` ; `resetMoveTarget()` pour l'ennemi qui frappe.
5. **Chaque partie** : drapeaux remis à « ouvert » au début, `crowd.destroy()` à la fin.

**Exemple minimal**, fichier `exemple-e2.ts`. Compilé par `tsc` 7.1.2 du dépôt (`tsc -p tsconfig.json`, avec `strict`, `noUncheckedIndexedAccess`, `moduleResolution: "bundler"`, `skipLibCheck`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noEmit`) contre les types du paquet installé : code de sortie 0 ; la même compilation avec `getFilter("0")` à la place de `getFilter(0)` échoue en `TS2345`. Exécuté par `node exemple-e2.ts` sous Node 24.19.0 ; les `assert` sont la vérification. Sortie :

```
1. casser (7.00 s contre 8.05 s de détour) : point d'attaque (-0.85, -6.00) atteint en 158 pas, agent en (-1.14, -5.99)
   barricade tombée : joueur rejoint en 132 pas par la porte A
2. contourner (12.00 s pour casser contre 8.05 s de détour) : joueur rejoint en 483 pas (8.05 s) par la porte B
3. A et B debout : détour Infinity, il casse la barricade 1
OK
```

```ts
// Exemple minimal pour E2 : emplacements marqués à la génération, ouverts et fermés par drapeaux, règle « détour ou destruction ».
// Compilé par tsc 7.1.2 (strict, moduleResolution bundler, skipLibCheck) et exécuté par Node 24 : node exemple-e2.ts
import assert from 'node:assert/strict'
import {
  Crowd, Detour, NavMesh, NavMeshCreateParams, NavMeshQuery, QueryFilter, Raw, Recast, RecastBuildContext, TriangleAreasArray, TrianglesArray, VerticesArray,
  allocCompactHeightfield, allocContourSet, allocHeightfield, allocPolyMesh, allocPolyMeshDetail,
  buildCompactHeightfield, buildContours, buildDistanceField, buildPolyMesh, buildPolyMeshDetail, buildRegions,
  calcGridSize, createHeightfield, createNavMeshData, createRcConfig, erodeWalkableArea,
  filterLedgeSpans, filterLowHangingWalkableObstacles, filterWalkableLowHeightSpans,
  freeCompactHeightfield, freeContourSet, freeHeightfield, freePolyMesh, freePolyMeshDetail,
  init, markBoxArea, markWalkableTriangles, rasterizeTriangles, statusDetail,
  type RecastConfig, type Vector3, type Vector3Tuple,
} from 'recast-navigation'

const PRATICABLE = 1 // drapeau de tout polygone du maillage
const FERME = 2 // drapeau ajouté aux polygones d'un emplacement dont la construction est debout

/** Un emplacement prévu par la carte : une boîte qui couvre tout le passage, et son numéro de zone (1 à 62). */
interface Emplacement { zone: number; min: Vector3Tuple; max: Vector3Tuple }

/**
 * Le préréglage generateSoloNavMesh (@recast-navigation/generators 0.44.0, dist/index.mjs) avec deux ajouts :
 * markBoxArea par emplacement après l'érosion, et le drapeau PRATICABLE sur tous les polygones.
 */
function genererMaillage(positions: number[], indices: number[], config: Partial<RecastConfig>, emplacements: Emplacement[]): NavMesh {
  const ctx = new RecastBuildContext()
  const rc = createRcConfig(config)
  rc.minRegionArea = rc.minRegionArea * rc.minRegionArea
  rc.mergeRegionArea = rc.mergeRegionArea * rc.mergeRegionArea
  rc.detailSampleDist = rc.detailSampleDist < 0.9 ? 0 : rc.cs * rc.detailSampleDist
  rc.detailSampleMaxError = rc.ch * rc.detailSampleMaxError
  const bmin: Vector3Tuple = [Infinity, Infinity, Infinity]
  const bmax: Vector3Tuple = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i++) {
    bmin[i % 3] = Math.min(bmin[i % 3]!, positions[i]!)
    bmax[i % 3] = Math.max(bmax[i % 3]!, positions[i]!)
  }
  const grille = calcGridSize(bmin, bmax, rc.cs)

  // Tout ce qui est alloué côté WebAssembly se libère ici, que la génération réussisse ou non.
  const aLiberer: (() => void)[] = [() => ctx.destroy(), () => Raw.destroy(rc)]
  const exiger = (ok: boolean, etape: string) => {
    if (ok) return
    for (const liberer of aLiberer) liberer()
    throw new Error(`Maillage de navigation : ${etape}`)
  }

  const verts = new VerticesArray()
  verts.copy(positions)
  const tris = new TrianglesArray()
  tris.copy(indices)
  const aires = new TriangleAreasArray()
  aires.resize(indices.length / 3)
  aLiberer.push(() => verts.destroy(), () => tris.destroy(), () => aires.destroy())
  const champ = allocHeightfield()
  aLiberer.push(() => freeHeightfield(champ))
  exiger(createHeightfield(ctx, champ, grille.width, grille.height, bmin, bmax, rc.cs, rc.ch), 'champ de hauteur')
  markWalkableTriangles(ctx, rc.walkableSlopeAngle, verts, indices.length, tris, indices.length / 3, aires)
  exiger(rasterizeTriangles(ctx, verts, indices.length, tris, aires, indices.length / 3, champ, rc.walkableClimb), 'triangles')
  filterLowHangingWalkableObstacles(ctx, rc.walkableClimb, champ)
  filterLedgeSpans(ctx, rc.walkableHeight, rc.walkableClimb, champ)
  filterWalkableLowHeightSpans(ctx, rc.walkableHeight, champ)

  const compact = allocCompactHeightfield()
  aLiberer.push(() => freeCompactHeightfield(compact))
  exiger(buildCompactHeightfield(ctx, rc.walkableHeight, rc.walkableClimb, champ, compact), 'champ compact')
  exiger(erodeWalkableArea(ctx, rc.walkableRadius, compact), 'érosion')
  for (const { zone, min, max } of emplacements) markBoxArea(ctx, min, max, zone, compact)
  exiger(buildDistanceField(ctx, compact), 'distances')
  exiger(buildRegions(ctx, compact, rc.borderSize, rc.minRegionArea, rc.mergeRegionArea), 'régions')

  const contours = allocContourSet()
  aLiberer.push(() => freeContourSet(contours))
  exiger(buildContours(ctx, compact, rc.maxSimplificationError, rc.maxEdgeLen, contours, Recast.RC_CONTOUR_TESS_WALL_EDGES), 'contours')
  const polys = allocPolyMesh()
  aLiberer.push(() => freePolyMesh(polys))
  exiger(buildPolyMesh(ctx, contours, rc.maxVertsPerPoly, polys), 'polygones')
  const detail = allocPolyMeshDetail()
  aLiberer.push(() => freePolyMeshDetail(detail))
  exiger(buildPolyMeshDetail(ctx, polys, compact, rc.detailSampleDist, rc.detailSampleMaxError, detail), 'détail')

  for (let i = 0; i < polys.npolys(); i++) {
    if (polys.areas(i) === Recast.RC_WALKABLE_AREA) polys.setAreas(i, 0)
    polys.setFlags(i, PRATICABLE) // sans drapeau, un polygone est refusé par tous les filtres
  }
  const params = new NavMeshCreateParams()
  aLiberer.push(() => params.destroy())
  params.setPolyMeshCreateParams(polys)
  params.setPolyMeshDetailCreateParams(detail)
  params.setWalkableHeight(rc.walkableHeight * rc.ch)
  params.setWalkableRadius(rc.walkableRadius * rc.cs)
  params.setWalkableClimb(rc.walkableClimb * rc.ch)
  params.setCellSize(rc.cs)
  params.setCellHeight(rc.ch)
  params.setBuildBvTree(true)
  const donnees = createNavMeshData(params)
  exiger(donnees.success, 'données Detour')
  const navMesh = new NavMesh()
  if (!navMesh.initSolo(donnees.navMeshData)) {
    donnees.navMeshData.destroy()
    navMesh.destroy()
    exiger(false, 'initSolo')
  }
  for (const liberer of aLiberer) liberer()
  return navMesh
}

/** Les polygones de chaque emplacement, relevés une fois après la génération : zone -> références. */
function polygonesParZone(navMesh: NavMesh): Map<number, number[]> {
  const parZone = new Map<number, number[]>()
  const tuile = navMesh.getTile(0) // maillage d'une seule tuile
  const base = navMesh.getPolyRefBase(tuile)
  for (let i = 0; i < (tuile.header()?.polyCount() ?? 0); i++) {
    const zone = navMesh.getPolyArea(base + i).area
    if (zone !== 0) parZone.set(zone, [...(parZone.get(zone) ?? []), base + i])
  }
  return parZone
}

const longueur = (points: Vector3[]) => points.slice(1).reduce((l, p, i) => l + Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y, p.z - points[i]!.z), 0)

interface Chemin {
  /** La cible est atteinte : faux quand le chemin s'arrête au plus près faute de passage. */
  complet: boolean
  refs: number[]
  /** Points du chemin, avec la zone du polygone où l'on entre à ce point. */
  points: (Vector3 & { zone: number })[]
  longueur: number
}

function chemin(navMesh: NavMesh, requete: NavMeshQuery, de: Vector3, vers: Vector3, filtre: QueryFilter): Chemin | null {
  const depart = requete.findNearestPoly(de, { filter: filtre })
  const arrivee = requete.findNearestPoly(vers, { filter: filtre })
  if (!depart.nearestRef || !arrivee.nearestRef) return null
  const trouve = requete.findPath(depart.nearestRef, arrivee.nearestRef, de, vers, { filter: filtre })
  const droit = requete.findStraightPath(de, arrivee.nearestPoint, trouve.polys, { straightPathOptions: Detour.DT_STRAIGHTPATH_AREA_CROSSINGS })
  const points: Chemin['points'] = []
  for (let i = 0; i < droit.straightPathCount; i++) {
    const ref = droit.straightPathRefs.get(i)
    points.push({ x: droit.straightPath.get(i * 3), y: droit.straightPath.get(i * 3 + 1), z: droit.straightPath.get(i * 3 + 2), zone: ref ? navMesh.getPolyArea(ref).area : 0 })
  }
  const resultat = { complet: !statusDetail(trouve.status, Detour.DT_PARTIAL_RESULT), refs: [...trouve.polys.getHeapView()], points, longueur: longueur(points) }
  // Les quatre tableaux rendus par findPath et findStraightPath sont à libérer.
  trouve.polys.destroy()
  droit.straightPath.destroy()
  droit.straightPathFlags.destroy()
  droit.straightPathRefs.destroy()
  return resultat
}

type Decision =
  | { choix: 'aller' }
  | { choix: 'contourner'; tempsDetour: number; tempsCasser: number }
  | { choix: 'casser'; zone: number; pointDAttaque: Vector3; tempsDetour: number; tempsCasser: number }

/**
 * La règle du porteur. `detour` refuse les emplacements fermés, `aTravers` les accepte tous.
 * tempsDestruction : zone -> secondes qu'il reste pour casser la construction debout.
 */
function decider(navMesh: NavMesh, requete: NavMeshQuery, filtres: { detour: QueryFilter; aTravers: QueryFilter }, de: Vector3, vers: Vector3, vitesse: number, tempsDestruction: Map<number, number>): Decision {
  const direct = chemin(navMesh, requete, de, vers, filtres.aTravers)
  if (!direct) return { choix: 'aller' }
  const debout = [...new Set(direct.refs.filter((ref) => navMesh.getPolyFlags(ref).flags & FERME).map((ref) => navMesh.getPolyArea(ref).area))]
  const premiere = debout[0]
  if (premiere === undefined) return { choix: 'aller' }
  const contournement = chemin(navMesh, requete, de, vers, filtres.detour)
  const tempsDetour = contournement?.complet ? contournement.longueur / vitesse : Infinity
  const tempsCasser = direct.longueur / vitesse + debout.reduce((s, zone) => s + (tempsDestruction.get(zone) ?? 0), 0)
  if (tempsDetour <= tempsCasser) return { choix: 'contourner', tempsDetour, tempsCasser }
  // Le point où le chemin direct entre dans l'emplacement, reculé de 0,3 m vers le point précédent : il reste hors de la zone fermée.
  const i = direct.points.findIndex((p) => p.zone === premiere)
  const entree = direct.points[i]!
  const avant = direct.points[i - 1] ?? de
  const d = Math.hypot(avant.x - entree.x, avant.z - entree.z) || 1
  return { choix: 'casser', zone: premiere, tempsDetour, tempsCasser, pointDAttaque: { x: entree.x + ((avant.x - entree.x) / d) * 0.3, y: entree.y, z: entree.z + ((avant.z - entree.z) / d) * 0.3 } }
}

// ---------------------------------------------------------------------------------------------------------------------
// Essai : salle de 24 m, mur nord-sud en x = 0 percé de deux portes de 2 m (A en z = -6, B en z = 8), un emplacement par porte.

function pave(cx: number, cy: number, cz: number, lx: number, ly: number, lz: number, positions: number[], indices: number[]) {
  const base = positions.length / 3
  for (let coin = 0; coin < 8; coin++) positions.push(cx + ((coin & 1) - 0.5) * lx, cy + (((coin >> 1) & 1) - 0.5) * ly, cz + (((coin >> 2) & 1) - 0.5) * lz)
  for (const i of [2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6]) indices.push(base + i)
}

await init()
const positions: number[] = []
const indices: number[] = []
pave(0, -0.5, 0, 24, 1, 24, positions, indices) // sol
for (const [cx, cz, lx, lz] of [[0, -12.5, 26, 1], [0, 12.5, 26, 1], [-12.5, 0, 1, 24], [12.5, 0, 1, 24], [0, -9.5, 0.5, 5], [0, 1, 0.5, 12], [0, 10.5, 0.5, 3]] as const) pave(cx, 2, cz, lx, 4, lz, positions, indices)
const emplacements: Emplacement[] = [
  { zone: 1, min: [-0.45, -0.5, -7.3], max: [0.45, 2, -4.7] }, // porte A
  { zone: 2, min: [-0.45, -0.5, 6.7], max: [0.45, 2, 9.3] }, // porte B
]

// Une fois par carte : maillage, requête, filtres, polygones des emplacements.
const navMesh = genererMaillage(positions, indices, { cs: 0.15, ch: 0.1, walkableRadius: 4, walkableHeight: 16, walkableClimb: 3, walkableSlopeAngle: 45 }, emplacements)
const requete = new NavMeshQuery(navMesh)
const parZone = polygonesParZone(navMesh)
assert.deepEqual([...parZone.keys()].sort(), [1, 2])
const detour = new QueryFilter()
detour.excludeFlags = FERME
const aTravers = new QueryFilter() // par défaut : includeFlags 0xffff, excludeFlags 0
const poser = (zone: number) => parZone.get(zone)!.forEach((ref) => navMesh.setPolyFlags(ref, PRATICABLE | FERME))
const retirer = (zone: number) => parZone.get(zone)!.forEach((ref) => navMesh.setPolyFlags(ref, PRATICABLE))

// Une fois par partie : drapeaux remis à neuf (ils restent dans le maillage d'une partie à l'autre), foule, filtre des agents.
for (const zone of parZone.keys()) retirer(zone)
const foule = new Crowd(navMesh, { maxAgents: 64, maxAgentRadius: 0.7 })
foule.getFilter(0).excludeFlags = FERME // le filtre 0 est celui de tous les agents : aucun ne traverse une construction debout

const VITESSE = 4
const DEPART = { x: -8, y: 0, z: -6 }
const JOUEUR = { x: 8, y: 0, z: -6 }
const agent = foule.addAgent(DEPART, { radius: 0.4, height: 1.6, maxSpeed: VITESSE, maxAcceleration: 80, separationWeight: 2 })
assert.ok(agent.agentIndex >= 0, 'foule pleine') // au-delà de maxAgents, addAgent rend un agent d'indice -1, sans erreur

/** Avance jusqu'à ce que l'agent soit à moins de `rayon` du but ; rend le nombre de pas et la plus grande valeur de x atteinte près de la porte A. */
function marcher(but: Vector3, rayon: number) {
  let pas = 0
  let xDansLaPorteA = -Infinity
  for (; pas < 1800; pas++) {
    const p = agent.position()
    if (Math.hypot(p.x - but.x, p.z - but.z) < rayon) break
    if (Math.abs(p.z + 6) < 1.5 && p.x < 0.5) xDansLaPorteA = Math.max(xDansLaPorteA, p.x)
    foule.update(1 / 60)
  }
  return { pas, xDansLaPorteA }
}

// 1. Barricade A debout, 3 s pour la casser : 16 m à 4 m/s + 3 s = 7 s, moins que le détour par la porte B. Il casse.
poser(1)
let decision = decider(navMesh, requete, { detour, aTravers }, agent.position(), JOUEUR, VITESSE, new Map([[1, 3]]))
assert.ok(decision.choix === 'casser' && decision.zone === 1)
agent.requestMoveTarget(decision.pointDAttaque)
let trajet = marcher(decision.pointDAttaque, 0.3)
assert.ok(trajet.pas < 1800, 'point d attaque atteint')
agent.resetMoveTarget() // il frappe ; un agent sans cible ne bouge plus
const devant = agent.position()
console.log(`1. casser (${decision.tempsCasser.toFixed(2)} s contre ${decision.tempsDetour.toFixed(2)} s de détour) : point d'attaque (${decision.pointDAttaque.x.toFixed(2)}, ${decision.pointDAttaque.z.toFixed(2)}) atteint en ${trajet.pas} pas, agent en (${devant.x.toFixed(2)}, ${devant.z.toFixed(2)})`)
retirer(1) // la barricade tombe : la cible se redemande, l'agent ne revient pas seul sur un passage rouvert
agent.requestMoveTarget(JOUEUR)
trajet = marcher(JOUEUR, 0.5)
assert.ok(trajet.pas < 1800 && trajet.xDansLaPorteA > 0, 'il est passé par la porte A')
console.log(`   barricade tombée : joueur rejoint en ${trajet.pas} pas par la porte A`)

// 2. Barricade A debout, 8 s pour la casser : 12 s, plus que le détour. Il contourne par la porte B, sans entrer dans l'emplacement A.
agent.teleport(DEPART)
poser(1)
decision = decider(navMesh, requete, { detour, aTravers }, agent.position(), JOUEUR, VITESSE, new Map([[1, 8]]))
assert.ok(decision.choix === 'contourner')
const prevu = decision.tempsDetour
agent.requestMoveTarget(JOUEUR)
trajet = marcher(JOUEUR, 0.5)
assert.ok(trajet.pas < 1800 && trajet.xDansLaPorteA < -0.5, 'il n est pas entré dans l emplacement A')
console.log(`2. contourner (${decision.tempsCasser.toFixed(2)} s pour casser contre ${prevu.toFixed(2)} s de détour) : joueur rejoint en ${trajet.pas} pas (${(trajet.pas / 60).toFixed(2)} s) par la porte B`)

// 3. A et B debout : aucun détour. computePath dirait « success » avec un chemin qui s'arrête au mur ; c'est `complet` qui le dit.
agent.teleport(DEPART)
poser(2)
const sansIssue = chemin(navMesh, requete, DEPART, JOUEUR, detour)
assert.ok(sansIssue && !sansIssue.complet)
assert.equal(requete.computePath(DEPART, JOUEUR, { filter: detour }).success, true)
decision = decider(navMesh, requete, { detour, aTravers }, DEPART, JOUEUR, VITESSE, new Map([[1, 8], [2, 8]]))
assert.ok(decision.choix === 'casser' && decision.zone === 1 && decision.tempsDetour === Infinity)
console.log(`3. A et B debout : détour ${decision.tempsDetour}, il casse la barricade ${decision.zone}`)

// Fin de partie : la foule. Fin du programme : la requête et le maillage (les deux filtres vivent autant que le maillage).
foule.destroy()
requete.destroy()
navMesh.destroy()
console.log('OK')
```

## API à ne pas utiliser

- `computePath` pour savoir si une cible est joignable : il rend `success: true` et un chemin tronqué `[s1 ; R-code : core, l. 1073-1188]`. Utiliser `findPath` et `statusDetail(status, …)` avec `Detour.DT_PARTIAL_RESULT` et `Detour.DT_BUFFER_TOO_SMALL`.
- `generateSoloNavMesh` dès qu'il y a des emplacements : aucune option de zone `[R-types : generate-solo-nav-mesh.d.ts]`.
- Un polygone laissé au drapeau 0 dans un générateur à soi : infranchissable pour tous les filtres `[s1b]`.
- Un numéro de zone au-delà de 62 : la 63 se fond dans le sol, la 64 disparaît, la 65 devient 1 `[s1b]`.
- `crowd.getFilter(i)` avec `i` au-delà de 15 : un filtre sans effet, sans erreur `[s1b]`.
- `crowd.addAgent` sans tester `agentIndex` : au-delà de `maxAgents`, un agent d'indice -1 `[s6]`.
- `agent.updateParameters` ou `setParameters` à chaque pas : 40 octets perdus par appel. Régler la propriété (`agent.maxSpeed = …`) `[s9b]`.
- `findPath` et `findStraightPath` sans les quatre `destroy()` : 4,5 Ko perdus par paire d'appels `[s9]`.
- `new QueryFilter()` par requête ou par partie : 200 octets, sans `destroy()` `[s9]`.
- Deux foules sur un même maillage pour séparer les gabarits : leurs agents se traversent `[s5]`.
- `TileCache` et obstacles temporaires pour des constructions prévues par la carte : pas de chemin « à travers » `[s2]`.
- Chercher « deux chemins » par un second chemin sans polygone commun : faux dans une pièce vide `[s7]`.
- Compter sur un agent pour revenir seul vers un passage rouvert, ou pour s'arrêter devant une barricade qui lui barre toute route `[s1]`.

## Non vérifié

- L'arène réelle de E2 : toutes les mesures viennent d'arènes d'essai de 24 × 24 m, 58 à 128 polygones. Coût de la génération, des chemins et de la foule sur le quartier entier de E4 : non mesuré.
- Fenêtres : un rebord à franchir, une ouverture de moins de 1,5 m. Aucun essai.
- La règle avec trois passages ou plus : un seul essai, celui de la revue (§ 2, limite du moyen retenu) ; la variante « un chemin à travers par emplacement » n'est pas essayée.
- Un emplacement qui se ferme à plus de 10 polygones devant un agent : lu dans le code C++ (`CHECK_LOOKAHEAD = 10`), non exécuté ; les chemins des arènes d'essai font 5 à 10 polygones.
- `DT_OUT_OF_NODES` sur une grande carte (2 048 nœuds par défaut), qui rend lui aussi un chemin partiel.
- Plus de 62 emplacements : repérer l'emplacement par la position du polygone plutôt que par sa zone. Non essayé.
- Critère « où le joueur peut se tenir » avec un maillage aux dimensions du joueur ; chutes et sauts à sens unique.
- Rejeu identique d'une machine à l'autre, dans un navigateur, sous Vitest. L'essai compare deux processus Node sur une seule machine.
- Plus de 60 agents ; le maximum isolé de 12,9 ms par pas. Entre 30 et 35 agents, le nombre où les superpositions commencent n'est pas situé ; aucun essai de chevauchement à vitesse lente ni devant une barricade à plus de 12 agents.
- Les 280 octets par foule détruite et la hausse du tas JavaScript (9,5 Mo en 3 000 parties) : causes non identifiées.
- Le contrôleur de personnage de Rapier sur une rampe ou sur de vraies marches : hors de cette note.
- Sites de documentation (`recast-navigation-js.isaacmason.com/docs`) : non ouverts ; les types du paquet, dont ils sont tirés, ont été lus à la place.

Revue note de recherche : FAIL le 2026-12-24 (revue complète ; un bloquant : « aucun chevauchement » n'était mesuré qu'à 12 agents, et à 60 des agents se superposent ; six mineurs : débordement de la grosse boule, rayon de la zone, chemin tronqué par le tampon, hauteur intermédiaire à l'apparition, état d'un agent refusé, règle à trois passages). Corrigé ci-dessus.

Revue note de recherche : FAIL le 2026-12-24, vérification limitée n° 1 (un bloquant : « tenu jusqu'à 45 » reposait sur une seule exécution, joueur au milieu ; dans un coin ou avec l'autre arrêt, des agents se superposent à 40 et 45). Corrigé : la note ne donne plus que ce qui est mesuré, 30 tenu dans tous les essais, nombre sûr non situé ; mineurs intégrés.

Revue note de recherche : PASS le 2026-12-24, vérification limitée n° 2 (aucun bloquant ; sept mineurs intégrés ci-dessus : pire à 30 agents de 0,53 à 0,73 selon l'arrêt, superposition dès 35 dans un coin, chiffres de `separationWeight`, cases du tableau, formulations bornées aux positions essayées).
