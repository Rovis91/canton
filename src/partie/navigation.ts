// La navigation des ennemis : le seul module qui appelle recast-navigation (docs/DECISIONS.md, « Architecture »).
// API vérifiée sur les types 0.44.0 et par exécution : docs/recherche/bibliotheques.md, « recast-navigation ».
// https://github.com/isaac-mason/recast-navigation-js
import {
  Crowd, Detour, FloatArray, NavMesh, NavMeshCreateParams, NavMeshQuery, QueryFilter, Raw, Recast, RecastBuildContext, TriangleAreasArray, TrianglesArray, VerticesArray,
  allocCompactHeightfield, allocContourSet, allocHeightfield, allocPolyMesh, allocPolyMeshDetail,
  buildCompactHeightfield, buildContours, buildDistanceField, buildPolyMesh, buildPolyMeshDetail, buildRegions,
  calcGridSize, createHeightfield, createNavMeshData, createRcConfig, erodeWalkableArea,
  filterLedgeSpans, filterLowHangingWalkableObstacles, filterWalkableLowHeightSpans,
  freeCompactHeightfield, freeContourSet, freeHeightfield, freePolyMesh, freePolyMeshDetail,
  init, markBoxArea, markConvexPolyArea, markWalkableTriangles, rasterizeTriangles, statusDetail,
  type CrowdAgent, type Vector3Tuple,
} from 'recast-navigation'
import { coins, distanceAuVolume, seRecouvrent, type Boite, type Decor, type Pave, type Volume } from './decor.ts'
import { DUNE } from './dunes.ts'
import { bordsDUnePiece, chercherLiens, liensDesTrous, resteLibre, type Bord, type Lien } from './liens.ts'
import { PAS } from './pas.ts'

/** Le gabarit de chaque type d'ennemi, fixé par la spec : son rayon et sa hauteur, en mètres. */
export const GABARITS = { goule: { rayon: 0.4, hauteur: 1.8 }, brute: { rayon: 0.7, hauteur: 2.2 }, sprinteuse: { rayon: 0.4, hauteur: 1.6 }, echafaudeur: { rayon: 0.4, hauteur: 1 }, pecheur: { rayon: 0.4, hauteur: 1.8 }, chien: { rayon: 0.4, hauteur: 0.9 }, aquatique: { rayon: 0.4, hauteur: 1.6 }, boss: { rayon: 0.7, hauteur: 2.2 }, porteur: { rayon: 0.4, hauteur: 1.8 }, dragon: { rayon: 0.7, hauteur: 2.2 } }
/**
 * Ce que les réglages lisent des gabarits, sans nommer un type : le maillage est calculé pour le plus étroit, et les plus
 * gros s'en servent aussi ; la hauteur libre, les débords et la vue sur ce qui apparaît se règlent sur le plus large et le plus haut.
 */
export const RAYON_ETROIT = Math.min(...Object.values(GABARITS).map((g) => g.rayon))
export const RAYON_LARGE = Math.max(...Object.values(GABARITS).map((g) => g.rayon))
export const HAUTEUR_HAUTE = Math.max(...Object.values(GABARITS).map((g) => g.hauteur))
/** Jamais plus d'ennemis en jeu (spec E2) : au-delà, des ennemis se fondent les uns dans les autres (bibliotheques.md). */
export const MAX_ENNEMIS = 30

const CELLULE = 0.15
const HAUTEUR_CELLULE = 0.1
// Drapeaux des polygones. Un filtre refuse tout polygone sans drapeau : tous portent PRATICABLE. FERME s'ajoute à ceux d'une surface fermée.
const PRATICABLE = 1
const FERME = 2
// Les passages hors du sol portent le leur, et rien d'autre : seul un filtre qui le demande les emprunte.
const DRAPEAUX = { saut: 4, grimpe: 8, trou: 16 }
/**
 * Ce que coûte un mètre, en mètres de terrain ordinaire (#125) : un mur à qui le grimpe, un objet, un bord ou un trou à franchir, puis un sol de
 * plus en plus encombré de goules arrêtées. Sous 2, qui grimpe tourne en rond entre deux murs (essayé). Chacun a son numéro d'aire, hors de ceux des surfaces marquées.
 */
const COUTS = { grimpe: { aire: 63, cout: 2 }, objet: { aire: 62, cout: 2 }, foule: [{ aire: 0, cout: 1 }, { aire: 59, cout: 2 }, { aire: 60, cout: 4 }, { aire: 61, cout: 8 }] } as const
/** Ce que coûterait un sol entièrement couvert de goules, en plus d'un ; la place qu'une goule y tient (m²) ; la part du seuil sous laquelle il se dégage ; et celle qu'un tas de morts doit en couvrir pour compter. */
const FOULE = { plein: 10, place: 0.8, degage: 0.7, tas: 0.3 }
/** À quelle distance du départ d'un passage un ennemi s'y engage : 2,25 fois ce rayon (DetourCrowd.cpp). */
const RAYON_LIEN = 0.35
/** En m/s : l'échafaudeur sur un mur, « moins rapide en grimpant » (#87). En m/s² : ce qui ramène au sol celui qui saute. */
const [VITESSE_GRIMPE, PESANTEUR] = [2.8, 14]
/** Dans un petit trou, celui qui est plus haut que cela (m) se baisse, et va à cette part de son allure (#91). */
const [BAS, BAISSE] = [1, 0.6]
/** Celui qui saute s'élève au moins d'autant. */
const ELAN = 0.3
/** Demi-boîte où l'on cherche le maillage autour d'un point : 2 m au sol, 1,5 m en hauteur (un saut ne change pas de niveau). */
const BOITE = { x: 2, y: 1.5, z: 2 }
/**
 * Loin de sa cible, un ennemi y va par étapes : sa route entière est calculée ici, d'un coup, deux fois par seconde, et le
 * groupe de navigation ne reçoit que le point de cette route qui est à une étape devant lui. Le groupe, lui, ne cherche que
 * cent polygones par pas pour tous ses agents (MAX_ITERS_PER_UPDATE, DetourCrowd.cpp) : sur un grand décor, trente longs
 * trajets redemandés à chaque déplacement du joueur n'étaient jamais trouvés, et chaque ennemi restait au point le plus proche
 * à vol d'oiseau, de l'autre côté du mur (revue de code de E2 : détour de 90 m, 4 ennemis sur 30 arrivés en 90 s).
 * Une route plus courte que `LOIN` se demande au groupe comme avant : de près, l'ennemi suit le joueur au plus juste.
 */
const ETAPE = 20
const LOIN = 30
const PAS_DE_ROUTE = 30
/** Les numéros d'aire que Detour distingue. Au-delà, deux pièces posées éloignées partagent le leur (`numeroter`). */
const MAX_SURFACES = 58

/** D'une place d'apparition à la suivante (m), et les huit points à vérifier autour. */
const ECART_DES_PLACES = 1.5
const AUTOUR = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)].map((v) => v * (RAYON_LARGE - RAYON_ETROIT)) as [number, number])

export interface Point {
  x: number
  y: number
  z: number
}

/** Où va un ennemi : au sol seulement, en sautant aussi d'un étage, en se glissant en plus dans les petits trous, ou en grimpant en plus aux murs. */
export type Allure = 'marche' | 'saut' | 'glisse' | 'grimpe'

export interface Agent {
  position(): Point
  /** Le passage hors du sol où il est en ce moment ; null : il est au sol. */
  passage(): Lien['sorte'] | null
  /** Il lâche le mur qu'il grimpe et tombe du côté où il est. */
  tomber(): void
  /** Va vers ce point, par le chemin praticable qui lui coûte le moins. Faux si le point est hors du maillage : il garde sa cible précédente. */
  viser(x: number, y: number, z: number): boolean
  arreter(): void
  /** Change sa vitesse, en m/s. `franche` : celle d'un trou, d'un saut ou d'une façade, fixée à l'entrée ; la foule ne l'y freine pas. */
  presser(vitesse: number, franche?: number): void
  /** Il se hisse, à ce pas : il n'avance presque plus, tout de suite, sans perdre son trajet ni son allure. Faux : il repart. */
  hisser(oui: boolean): void
  /** Vrai : il fend la foule, sans éviter les autres ni s'arrêter contre eux ; ils s'écartent comme ils peuvent. */
  fendre(oui: boolean): void
  /** Pose l'agent au point du maillage le plus proche de cet endroit, sans trajet. Sans sol praticable autour, c'est une erreur. */
  placer(x: number, y: number, z: number): void
  /** Dans un trou, barré : ce pas ne compte pas, il reste où il était. */
  retenir(): void
  retirer(): void
}

export interface Navigation {
  /** Les places où un ennemi peut apparaître, une tous les 1,5 m sur tout leur sol ouvert, étages compris, assez loin des murs pour le plus large. Une pièce posée peut en couvrir. */
  readonly places: readonly Point[]
  /** Un ennemi de plus, posé sur le maillage à cette hauteur. Une apparition refusée est une erreur, jamais un ennemi fantôme. */
  ajouter(x: number, y: number, z: number, rayon: number, vitesse: number, hauteur: number, allure?: Allure): Agent
  /** Avance tous les agents d'un pas. */
  avancer(): void
  /** Ferme aux ennemis une surface marquée du décor, ou la rouvre, sans régénérer le maillage. Tous les agents redemandent leur chemin. */
  fermer(surface: string, fermee: boolean): void
  /**
   * Refait le maillage avec les barricades posées par le joueur, en plus des surfaces du décor : environ 0,15 s dans le quartier.
   * Les ennemis en jeu passent au nouveau plan, là où ils sont, ou au point ouvert le plus proche. Elles sont fermées aussitôt ; `fermer` les rouvre ensuite par leur nom.
   * `murs` : les noms des murs, dont le prix n'est jamais celui d'une barricade.
   */
  refaire(posees: Record<string, Volume>, murs?: string[]): void
  /**
   * Ôte ces volumes du sol des ennemis, fermetures debout et passages pas encore fabriqués (#113), et refait le maillage : ce qu'ils séparent du départ
   * n'a plus ni place d'apparition, ni passage hors du sol. Ils ne sont pas à casser : aucune percée ne les traverse. Une liste vide : tout est ouvert.
   */
  barrer(absents: Volume[]): void
  /**
   * Longueur du plus court chemin entre deux points, ou null s'il n'y en a pas de complet.
   * Le détour évite les surfaces fermées ; à travers, elles comptent comme ouvertes. Sans allure dite, au sol seulement.
   */
  chemin(de: Point, vers: Point, aTravers?: boolean, allure?: Allure): number | null
  /** Ce que coûte le détour, en mètres de terrain ordinaire : la foule et ce qu'il franchit l'alourdissent. null : pas de chemin. */
  cout(de: Point, vers: Point, allure?: Allure): number | null
  /** Où sont les ennemis arrêtés, et les cases (`DUNE.maille` de côté) où l'on marche sur des morts : ce sol coûte plus cher à tous. */
  encombrer(arretes: Point[], tas?: Point[]): void
  /** Cette surface est fermée. */
  estFermee(surface: string): boolean
  /** Les points du plus court chemin praticable entre deux points, surfaces fermées exclues, ou null s'il n'y en a pas de complet : le trajet d'un robot. */
  trajet(de: Point, vers: Point, allure?: Allure, aTravers?: boolean): Point[] | null
  /**
   * La percée : le chemin le moins cher à travers les surfaces fermées, chacune à son `prix` (m). Sa longueur, son coût hors ces prix, les surfaces fermées qu'il traverse, dans
   * l'ordre, et le point où il entre dans la première, reculé de 0,3 m ; null s'il n'y a pas de chemin complet.
   * `arrivee` : le but lui-même est dans une surface fermée, et voici le point ouvert le plus proche, où finit le détour (null
   * s'il n'y en a pas). Il peut être de l'autre côté d'un mur ou de la barricade : à l'appelant de voir s'il lui convient.
   */
  percee(de: Point, vers: Point, prix?: (surface: string) => number, allure?: Allure): { longueur: number; cout: number; fermees: string[]; attaque: Point | null; arrivee?: Point | null } | null
  /** Le point du maillage le plus proche de cet endroit, hors des surfaces fermées sauf `aTravers`, cherché dans cette demi-boîte ; null s'il n'y en a pas. */
  sol(ou: Point, demiBoite: Point, aTravers?: boolean): Point | null
  /** Le centre de chaque polygone du maillage hors des surfaces fermées, pour vérifier le graphe d'un décor. */
  polygones(): Point[]
  /** Les passages hors du sol, ceux des pièces posées compris. */
  liens(): Lien[]
  liberer(): void
}

/** Les douze triangles de chaque pavé ; le dessus est orienté vers le haut, c'est lui que recast juge praticable. */
function triangles(paves: Pave[]) {
  const positions: number[] = []
  const indices: number[] = []
  for (const { centre, taille, pente = 0, penteNord = 0 } of paves) {
    const base = positions.length / 3
    const cos = Math.cos(pente || penteNord)
    const sin = Math.sin(pente || penteNord)
    for (let coin = 0; coin < 8; coin++) {
      const x = ((coin & 1) - 0.5) * taille[0]
      const y = (((coin >> 1) & 1) - 0.5) * taille[1]
      const z = (((coin >> 2) & 1) - 0.5) * taille[2]
      if (penteNord) positions.push(centre[0] + x, centre[1] + y * cos - z * sin, centre[2] + y * sin + z * cos)
      else positions.push(centre[0] + x * cos - y * sin, centre[1] + x * sin + y * cos, centre[2] + z)
    }
    // dessus, dessous, puis les quatre côtés
    for (const i of [2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6]) indices.push(base + i)
  }
  return { positions, indices }
}

/**
 * Le numéro d'aire de chaque pièce posée, à partir de `premier` : le plus petit que ne porte aucune pièce assez proche pour que leurs surfaces
 * se touchent, ni aucune de l'autre sorte (`murs[i]`), le prix d'une percée se réglant par numéro (`percee`).
 * shortcut: autour d'un même endroit, plus de pièces serrées qu'il n'y a de numéros se partageraient le dernier et ne feraient qu'une surface ; 200 collées sur 12 m n'en prennent pas la moitié (essai), marquer par couches si cela arrive.
 */
export function numeroter(posees: Volume[], murs: boolean[], premier: number): number[] {
  const larges = posees.map((v): Volume => ({ ...v, taille: [v.taille[0] + 2 * (RAYON_ETROIT + CELLULE), v.taille[1], v.taille[2] + 2 * (RAYON_ETROIT + CELLULE)] }))
  const numeros: number[] = []
  for (const [i, large] of larges.entries()) {
    const pris = new Set(numeros.filter((_, j) => murs[i] !== murs[j] || seRecouvrent(large, larges[j]!)))
    let numero = Math.min(premier, MAX_SURFACES)
    while (pris.has(numero) && numero < MAX_SURFACES) numero++
    numeros.push(numero)
  }
  return numeros
}

/** Le relief du décor, le même quoi qu'on y pose : le plus long à calculer avec les régions, gardé à la première pièce posée. */
const reliefs = new WeakMap<Pave[], ReturnType<typeof allocHeightfield>>()

/**
 * Le préréglage generateSoloNavMesh du paquet (generators 0.44.0, dist/index.mjs), qui ne marque aucune surface, avec deux
 * ajouts : chaque surface marquée reçoit son numéro d'aire (markBoxArea, après l'érosion), et tout polygone reçoit un drapeau.
 * `surfaces[i]` porte l'aire i + 1 ; `bois[i]` est ce qui s'y dresse ; `posees[i]` porte l'aire `numeros[i]`.
 * 58 surfaces au plus dans le décor : l'aire tient sur 6 bits, 0 et les numéros de `COUTS` sont pris.
 * `bidons` : le sol dessous n'est pas praticable, même après l'explosion ; de même sous une fermeture, ou sur un passage qui n'existe pas encore.
 * `passages` rend les passages hors du sol, cherchés sur le maillage qui ne les a pas encore.
 */
function generer(paves: Pave[], surfaces: Boite[], posees: Volume[] = [], numeros: number[] = [], bois: (Volume | undefined)[] = [], bidons: Volume[] = [], passages: (sol: NavMesh) => Lien[] = () => []): { maillage: NavMesh; liens: Lien[] } {
  if (surfaces.length > MAX_SURFACES) throw new Error(`Maillage de navigation : ${surfaces.length} surfaces marquées, ${MAX_SURFACES} au plus`)
  const { positions, indices } = triangles(paves)
  const ctx = new RecastBuildContext()
  const rc = createRcConfig({
    cs: CELLULE,
    ch: HAUTEUR_CELLULE,
    // En cellules. Le centre d'une goule garde 20 cm de marge aux murs (4 cellules), celui d'une brute entre donc d'une
    // vingtaine de centimètres au plus dans un montant de porte ; elle passe sous ce qui la dépasse de 10 cm (mesuré : fermé à 2,29 m, ouvert à 2,30 m) ; un ennemi
    // monte une marche de 30 cm, pas un étal ni un garde-corps de 1 m.
    walkableRadius: Math.ceil((RAYON_ETROIT + 0.15) / CELLULE),
    walkableHeight: Math.ceil(HAUTEUR_HAUTE / HAUTEUR_CELLULE),
    walkableClimb: Math.ceil(0.3 / HAUTEUR_CELLULE),
    walkableSlopeAngle: 45,
  })
  rc.minRegionArea = rc.minRegionArea * rc.minRegionArea
  rc.mergeRegionArea = rc.mergeRegionArea * rc.mergeRegionArea
  rc.detailSampleDist = rc.detailSampleDist < 0.9 ? 0 : rc.cs * rc.detailSampleDist
  rc.detailSampleMaxError = rc.ch * rc.detailSampleMaxError
  const bmin: Vector3Tuple = [Infinity, Infinity, Infinity]
  const bmax: Vector3Tuple = [-Infinity, -Infinity, -Infinity]
  for (const [i, p] of positions.entries()) {
    bmin[i % 3] = Math.min(bmin[i % 3]!, p)
    bmax[i % 3] = Math.max(bmax[i % 3]!, p)
  }
  const grille = calcGridSize(bmin, bmax, rc.cs)

  // Tout ce qui est alloué côté WebAssembly se libère ici, que la génération réussisse ou non.
  const aLiberer: (() => void)[] = [() => ctx.destroy(), () => Raw.destroy(rc)]
  const exiger = (ok: boolean, etape: string) => {
    if (ok) return
    for (const liberer of aLiberer) liberer()
    throw new Error(`Maillage de navigation : ${etape}`)
  }

  let champ = reliefs.get(paves)
  if (!champ) {
    const sommets = new VerticesArray()
    sommets.copy(positions)
    const faces = new TrianglesArray()
    faces.copy(indices)
    const aires = new TriangleAreasArray()
    aires.resize(indices.length / 3)
    aLiberer.push(() => sommets.destroy(), () => faces.destroy(), () => aires.destroy())
    const neuf = (champ = allocHeightfield())
    let garde = false
    aLiberer.push(() => { if (!garde) freeHeightfield(neuf) })
    exiger(createHeightfield(ctx, champ, grille.width, grille.height, bmin, bmax, rc.cs, rc.ch), 'champ de hauteur')
    markWalkableTriangles(ctx, rc.walkableSlopeAngle, sommets, indices.length, faces, indices.length / 3, aires)
    exiger(rasterizeTriangles(ctx, sommets, indices.length, faces, aires, indices.length / 3, champ, rc.walkableClimb), 'triangles')
    filterLowHangingWalkableObstacles(ctx, rc.walkableClimb, champ)
    filterLedgeSpans(ctx, rc.walkableHeight, rc.walkableClimb, champ)
    filterWalkableLowHeightSpans(ctx, rc.walkableHeight, champ)
    if (posees.length || bidons.length) {
      reliefs.set(paves, champ)
      garde = true
    }
  }

  const compact = allocCompactHeightfield()
  aLiberer.push(() => freeCompactHeightfield(compact))
  exiger(buildCompactHeightfield(ctx, rc.walkableHeight, rc.walkableClimb, champ, compact), 'champ compact')
  exiger(erodeWalkableArea(ctx, rc.walkableRadius, compact), 'érosion')
  for (const [i, { min, max }] of surfaces.entries()) markBoxArea(ctx, min, max, i + 1, compact)
  // Une pièce posée se ferme jusqu'où le centre d'une goule peut l'approcher, sur ses quatre côtés : fermée pour la brute, plus large
  // qu'elle, elle laisserait entre deux murs un couloir où le joueur entre et pas les goules. Puis chacune reprend son bois
  // aux abords de sa voisine, et une cloison ou un tas du décor le sien : l'une tombée, on ne passe pas à travers l'autre.
  // shortcut: un ennemi mord encore de 35 cm sur le bout de la voisine, marquer chaque pièce sur sa propre couche si cela se voit.
  const marquer = (volume: Volume, marge: number, aire: number) => {
    const sol = volume.centre[1] - volume.taille[1] / 2
    const tour = new FloatArray()
    tour.copy(coins(volume, marge).flatMap(([x, z]) => [x, sol, z]))
    // Pas plus haut que ce qu'un coup atteint (`ECART_HAUTEUR`, ennemis.ts) : des marches au-dessus, on ne pourrait pas la casser.
    markConvexPolyArea(ctx, tour, 4, sol - 0.5, sol + 1.2, aire, compact)
    tour.destroy()
  }
  for (const bidon of bidons) marquer(bidon, RAYON_LARGE, 0)
  for (const marge of [RAYON_ETROIT, CELLULE]) for (const [i, volume] of posees.entries()) marquer(volume, marge, numeros[i]!)
  if (posees.length) for (const [i, volume] of bois.entries()) if (volume) marquer(volume, CELLULE, i + 1)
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
    polys.setFlags(i, PRATICABLE)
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
  const monter = () => {
    const donnees = createNavMeshData(params)
    exiger(donnees.success, 'données Detour')
    const maillage = new NavMesh()
    if (!maillage.initSolo(donnees.navMeshData)) {
      donnees.navMeshData.destroy()
      maillage.destroy()
      exiger(false, 'initSolo')
    }
    return maillage
  }
  let maillage = monter()
  const liens = passages(maillage)
  if (liens.length) {
    params.setOffMeshConnections(liens.map(({ sorte, de, vers }) => ({ startPosition: de, endPosition: vers, radius: RAYON_LIEN, bidirectional: sorte !== 'saut', area: COUTS[sorte === 'grimpe' ? 'grimpe' : 'objet'].aire, flags: DRAPEAUX[sorte] })))
    maillage.destroy()
    maillage = monter()
  }
  for (const liberer of aLiberer) liberer()
  return { maillage, liens }
}

/**
 * Le bord du sol des ennemis, et de quoi y poser un point : les polygones reliés au départ du joueur en marchant,
 * surfaces marquées ouvertes. Un toit, un dessus de caisse n'en sont pas : aucun passage n'y mène, aucun ennemi n'y reste.
 */
function borner(maillage: NavMesh, { depart }: Decor): { bords: Bord[]; serres: Bord[]; places: Point[]; sol: (p: Point) => Point | null } {
  const tuile = maillage.getTile(0)
  const base = maillage.getPolyRefBase(tuile)
  const requete = new NavMeshQuery(maillage)
  const relies = new Set<number>()
  const aVoir: number[] = []
  const { nearestRef } = requete.findNearestPoly({ x: depart.x, y: depart.pieds ?? 0, z: depart.z }, { halfExtents: BOITE })
  if (nearestRef) aVoir.push(nearestRef - base)
  for (let i = aVoir.pop(); i !== undefined; i = aVoir.pop()) {
    if (relies.has(i)) continue
    relies.add(i)
    const poly = tuile.polys(i)
    for (let s = 0; s < poly.vertCount(); s++) if (poly.neis(s)) aVoir.push(poly.neis(s) - 1)
  }
  const sol = (p: Point) => {
    const { success, point, polyRef } = requete.findClosestPoint(p, { halfExtents: { x: 0.2, y: 0.4, z: 0.2 } })
    return success && relies.has(polyRef - base) && Math.hypot(point.x - p.x, point.z - p.z) < 0.2 ? { x: point.x, y: point.y, z: point.z } : null
  }
  const bords: Bord[] = []
  const places: Point[] = []
  /** Ceux de l'étage, assez serrés pour ne pas manquer une fenêtre d'un mètre : elle se grimpe dans les deux sens, la trouver d'en haut suffit. */
  const serres: Bord[] = []
  for (const i of [...relies].sort((a, b) => a - b)) {
    const poly = tuile.polys(i)
    const sommets = Array.from({ length: poly.vertCount() }, (_, s) => [0, 1, 2].map((axe) => tuile.verts(poly.verts(s) * 3 + axe)))
    const [mx, mz] = [0, 2].map((axe) => sommets.reduce((somme, v) => somme + v[axe]!, 0) / sommets.length)
    const [xs, zs] = [0, 2].map((axe) => sommets.map((v) => v[axe]!)) as [number[], number[]]
    for (let x = Math.ceil(Math.min(...xs) / ECART_DES_PLACES) * ECART_DES_PLACES; x <= Math.max(...xs); x += ECART_DES_PLACES)
      for (let z = Math.ceil(Math.min(...zs) / ECART_DES_PLACES) * ECART_DES_PLACES; z <= Math.max(...zs); z += ECART_DES_PLACES) {
        const { success, isPointOverPoly, closestPoint: p } = requete.closestPointOnPoly(base + i, { x, y: sommets[0]![1]!, z })
        // Assez de sol autour pour le plus large, dont le maillage ne connaît que le centre du plus étroit.
        if (success && isPointOverPoly && AUTOUR.every(([dx, dz]) => sol({ x: x + dx, y: p.y, z: z + dz }))) places.push({ x: p.x, y: p.y, z: p.z })
      }
    for (const [s, a] of sommets.entries()) {
      if (poly.neis(s)) continue
      const b = sommets[(s + 1) % sommets.length]!
      const long = Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!)
      if (long < 0.3) continue
      let [dx, dz] = [(b[2]! - a[2]!) / long, (a[0]! - b[0]!) / long]
      if ((a[0]! - mx!) * dx + (a[2]! - mz!) * dz < 0) [dx, dz] = [-dx, -dz]
      const semer = (ecart: number, ou: Bord[]) => {
        const combien = Math.max(1, Math.round(long / ecart))
        for (let k = 0; k < combien; k++) {
          const t = (k + 0.5) / combien
          const p = sol({ x: a[0]! + (b[0]! - a[0]!) * t - dx * 0.02, y: a[1]! + (b[1]! - a[1]!) * t, z: a[2]! + (b[2]! - a[2]!) * t - dz * 0.02 })
          if (p) ou.push({ ...p, dx, dz })
        }
      }
      semer(2, bords)
      if (a[1]! > 1) semer(0.25, serres)
    }
  }
  return { bords, serres, places, sol }
}

/** Le maillage de navigation d'un décor, et ce qui sert à l'interroger. */
interface Maillage {
  /** Voir `Navigation.places` : celles du décor seul. */
  places: Point[]
  maillage: NavMesh
  requete: NavMeshQuery
  /** Les passages hors du sol, et ceux du décor seul. */
  liens: Lien[]
  /** Chaque polygone : sa référence, son centre et, s'il est dans une surface marquée, le nom de celle-ci. */
  polygones: { ref: number; centre: Point; etendue: number; aire: number; surface?: string }[]
  /** Le numéro d'aire de chaque pièce posée, par son nom. */
  numeros: Record<string, number>
  /** Les surfaces fermées que portent en ce moment les drapeaux des polygones : celles de la dernière navigation qui s'en est servie. */
  inscrites?: Set<string>
}

const sols = new WeakMap<Decor, Pave[]>()
/** Les pavés où l'on marche, passages à fabriquer compris ; la même liste à chaque appel, `reliefs` s'y fie. */
function marcher(decor: Decor): Pave[] {
  if (!decor.passages && !decor.lagune) return decor.paves
  if (!sols.has(decor)) sols.set(decor, [...decor.paves.filter((p) => p.type !== 'fond'), ...[...Object.values(decor.passages ?? {}).map((p) => p.volume), ...Object.values(decor.lagune?.crabe.travees ?? {})].map(({ centre, taille }): Pave => ({ type: 'dalle', centre, taille }))])
  return sols.get(decor)!
}

/** `duDecor` : les passages du décor, déjà cherchés, tout ouvert ; les pièces posées en ferment ou en ajoutent, et `absents` (`Navigation.barrer`) en ferme. */
function mailler(decor: Decor, posees: Record<string, Volume> = {}, murs: string[] = [], duDecor?: Lien[], absents: Volume[] = []): Maillage {
  const paves = marcher(decor)
  const { surfaces = {}, emplacements = {}, bidons = {} } = decor
  const noms = Object.keys(surfaces)
  const numeros = numeroter(Object.values(posees), Object.keys(posees).map((nom) => murs.includes(nom)), noms.length + 1)
  /** La surface qui porte ce numéro ici : parmi les pièces qui le partagent, la plus proche. */
  const surfaceEn = (aire: number, centre: Point) =>
    noms[aire - 1] ?? Object.entries(posees).filter((_, i) => numeros[i] === aire).map(([nom, volume]) => ({ nom, loin: distanceAuVolume(centre, volume) })).sort((a, b) => a.loin - b.loin)[0]?.nom
  let places: Point[] = []
  const { maillage, liens } = generer(paves, Object.values(surfaces), Object.values(posees), numeros, noms.map((nom) => emplacements[nom]), [...Object.values(bidons), ...absents], (sans) => {
    const { bords, serres, sol, places: trouvees } = borner(sans, decor)
    places = trouvees
    const pieces = Object.values(posees)
    // Un cassable debout ferme les passages qui le traversent, et se grimpe comme une pièce posée.
    const dresses = Object.values(emplacements)
    duDecor ??= [...chercherLiens(bords, [...paves, ...dresses], sol, ['saut']), ...chercherLiens([...bords, ...serres], [...paves, ...dresses], sol, ['grimpe']), ...chercherLiens(dresses.flatMap(bordsDUnePiece), [...paves, ...dresses], sol, ['grimpe']), ...liensDesTrous(decor.trous, sol)]
    return [...duDecor.filter((l) => resteLibre(l, pieces) && (!absents.length || (resteLibre(l, absents) && sol(l.de) && sol(l.vers)))), ...(pieces.length ? chercherLiens(pieces.flatMap(bordsDUnePiece), [...paves, ...dresses, ...pieces], sol, ['grimpe']) : [])]
  })
  const polygones: Maillage['polygones'] = []
  const tuile = maillage.getTile(0) // le maillage tient en une seule tuile
  const base = maillage.getPolyRefBase(tuile)
  for (let i = 0; i < (tuile.header()?.polyCount() ?? 0); i++) {
    const poly = tuile.polys(i)
    if (poly.getType() === 1) continue // un passage hors du sol (DT_POLYTYPE_OFFMESH_CONNECTION, absent du paquet)
    const centre = { x: 0, y: 0, z: 0 }
    for (let s = 0; s < poly.vertCount(); s++) {
      centre.x += tuile.verts(poly.verts(s) * 3) / poly.vertCount()
      centre.y += tuile.verts(poly.verts(s) * 3 + 1) / poly.vertCount()
      centre.z += tuile.verts(poly.verts(s) * 3 + 2) / poly.vertCount()
    }
    const { area: aire } = maillage.getPolyArea(base + i)
    let etendue = 0
    for (let s = 0; s < poly.vertCount(); s++) {
      const [a, b] = [poly.verts(s) * 3, poly.verts((s + 1) % poly.vertCount()) * 3]
      etendue += (tuile.verts(a) * tuile.verts(b + 2) - tuile.verts(b) * tuile.verts(a + 2)) / 2
    }
    polygones.push({ ref: base + i, centre, etendue: Math.abs(etendue), aire, surface: surfaceEn(aire, centre) })
  }
  // Une barricade posée là où aucun ennemi ne va (une caisse, un recoin) ne marque rien : c'est permis.
  for (const nom of noms) if (!polygones.some((p) => p.surface === nom)) throw new Error(`Maillage de navigation : la surface « ${nom} » ne recouvre aucun polygone`)
  // Les plafonds par défaut du paquet (2 048 nœuds de recherche, 256 polygones par chemin) rendaient « pas de chemin » au-delà
  // de 300 m environ sur un grand décor. Un chemin ne passe qu'une fois par polygone : leur nombre est le plafond exact.
  return { places, maillage, requete: new NavMeshQuery(maillage, { maxNodes: Math.max(2048, polygones.length + liens.length) }), liens, polygones, numeros: Object.fromEntries(Object.keys(posees).map((nom, i) => [nom, numeros[i]!])) }
}

/** Le point d'une route qui est à cette distance de son départ, ou son bout si elle est plus courte ; jamais en l'air : au bout d'un passage. */
function aLaDistance(points: (Point & { lien?: boolean })[], distance: number): [number, number, number] {
  for (const [i, p] of points.entries()) {
    const q = points[i + 1]
    if (!q) return [p.x, p.y, p.z]
    const pas = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
    if (pas >= distance) return p.lien ? [q.x, q.y, q.z] : [p.x + ((q.x - p.x) * distance) / pas, p.y + ((q.y - p.y) * distance) / pas, p.z + ((q.z - p.z) * distance) / pas]
    distance -= pas
  }
  throw new Error('Route vide')
}

const entreDeux = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part })
/** Un saut : il gagne le bord, s'élève juste assez, puis retombe. */
function sauter(ici: Point, { de, vers, par }: Lien, vitesse: number) {
  const elan = Math.hypot(de.x - ici.x, de.z - ici.z) / vitesse
  const sommet = Math.max(par, de.y) + (par - de.y < ELAN ? ELAN : 0.1)
  const vol = Math.sqrt((2 * (sommet - de.y)) / PESANTEUR)
  const duree = elan + vol + Math.sqrt((2 * (sommet - vers.y)) / PESANTEUR)
  const ou = (t: number): Point => {
    if (t < elan) return entreDeux(ici, de, t / elan)
    t -= elan
    // Par-dessus le garde-corps au plus haut, et de l'autre côté du bord quand il repasse à la hauteur d'où il est parti.
    return { ...entreDeux(de, vers, Math.min(1, t / (2 * vol))), y: Math.max(sommet - (PESANTEUR / 2) * (t - vol) ** 2, t < vol ? de.y : vers.y) }
  }
  return { ou, duree }
}
/** Une montée : au pied, contre le mur, tout droit jusqu'au passage, de l'autre côté, puis en bas. */
function grimper(ici: Point, { de, vers, par, contre = [de, vers] }: Lien, vitesse: number) {
  const points = [ici, de, { ...contre[0]!, y: de.y }, ...contre.map((p) => ({ ...p, y: Math.max(par, de.y, vers.y) })), { ...contre.at(-1)!, y: vers.y }, vers]
  const temps = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y, p.z - points[i]!.z) / (i === 0 ? vitesse : VITESSE_GRIMPE))
  const ou = (t: number): Point => {
    for (const [i, d] of temps.entries()) {
      if (t < d) return entreDeux(points[i]!, points[i + 1]!, t / d)
      t -= d
    }
    return vers
  }
  return { ou, duree: temps.reduce((somme, d) => somme + d, 0) }
}

/** Un petit trou : tout droit, d'un côté du mur à l'autre. */
function glisser(ici: Point, { de, vers }: Lien, vitesse: number) {
  const [elan, dedans] = [Math.hypot(de.x - ici.x, de.z - ici.z) / vitesse, Math.hypot(vers.x - de.x, vers.z - de.z) / vitesse]
  return { ou: (t: number) => (t < elan ? entreDeux(ici, de, t / elan) : entreDeux(de, vers, Math.min(1, (t - elan) / dedans))), duree: elan + dedans }
}

let recastPret: Promise<void> | undefined
// Un maillage par décor et par état de ses fermetures, calculé une fois et gardé pour toute la durée du programme : les parties n'en créent que le groupe de navigation.
const maillages = new WeakMap<Decor, Map<string, Maillage>>()
function duDecor(decor: Decor, absents: Volume[] = []): Maillage {
  if (!maillages.has(decor)) maillages.set(decor, new Map())
  const faits = maillages.get(decor)!
  const cle = absents.map(({ centre }) => centre.join()).sort().join(' ')
  if (!faits.has(cle)) faits.set(cle, absents.length ? mailler(decor, {}, [], duDecor(decor).liens, absents) : mailler(decor))
  return faits.get(cle)!
}

export async function creerNavigation(decor: Decor): Promise<Navigation> {
  await (recastPret ??= init())
  /** Celui du décor tel qu'il est ouvert, sans pièce posée ; et celui de cette partie. */
  let base = duDecor(decor)
  let partage = base
  let absents: Volume[] = []
  let { maillage, requete, polygones } = partage
  let surfaceDe = new Map(polygones.map((p) => [p.ref, p.surface]))
  let etendues = new Map(polygones.map((p) => [p.ref, p.etendue]))
  const noms = Object.keys(decor.surfaces ?? {})
  const fermees = new Set<string>()
  /** Les surfaces que `fermer` connaît : celles du décor, puis les barricades posées. */
  let posees: string[] = []
  let volumes: Record<string, Volume> = {}
  let murs: string[] = []
  /** Ce qu'on parcourt de cette surface en la traversant au plus court (m) : son prix s'y répartit. */
  const epaisseurDe = (nom: string) => {
    const posee = volumes[nom]
    if (posee) return Math.min(posee.taille[0], posee.taille[2]) + 2 * RAYON_ETROIT
    const { min, max } = decor.surfaces![nom]!
    return Math.min(max[0] - min[0], max[2] - min[2])
  }
  // Trois filtres par allure : le détour refuse les surfaces fermées, le deuxième les traverse, le dernier aussi, chacune à son prix.
  const tarifer = (filtre: QueryFilter) => {
    for (const { aire, cout } of [COUTS.grimpe, COUTS.objet, ...COUTS.foule]) filtre.setAreaCost(aire, cout)
  }
  const filtrer = (drapeaux: number, exclus = 0) => {
    const filtre = new QueryFilter()
    Object.assign(filtre, { includeFlags: PRATICABLE | drapeaux, excludeFlags: exclus })
    tarifer(filtre)
    return filtre
  }
  const filtres = (drapeaux: number) => ({ detour: filtrer(drapeaux, FERME), traverse: filtrer(drapeaux), perce: filtrer(drapeaux) })
  const ALLURES: Record<Allure, ReturnType<typeof filtres>> = { marche: filtres(0), saut: filtres(DRAPEAUX.saut), glisse: filtres(DRAPEAUX.saut | DRAPEAUX.trou), grimpe: filtres(DRAPEAUX.saut | DRAPEAUX.trou | DRAPEAUX.grimpe) }
  const { detour } = ALLURES.marche
  // Les drapeaux vivent dans le maillage, gardé d'une partie à l'autre et commun aux parties d'un même décor ; les surfaces
  // fermées, elles, sont propres à chaque partie. Avant de lire le maillage, chaque navigation y inscrit donc les siennes si
  // une autre y a écrit depuis : une partie neuve repart de surfaces ouvertes, sinon elle ne se rejoue pas à l'identique
  // (bibliotheques.md), et la partie du joueur, qui attend pendant la mesure, retrouve ses barricades.
  /** Les polygones où des ennemis se sont arrêtés : combien, lissé, et leur rang dans `COUTS.foule`. */
  const charges = new Map<number, { combien: number; niveau: number }>()
  /** Monte quand la foule change le prix d'un sol : chacun revoit alors sa route à son tour. */
  let mouvements = 0
  const inscrire = () => {
    if (partage.inscrites === fermees) return
    for (const { ref, aire, surface } of polygones) {
      const fermee = surface !== undefined && fermees.has(surface)
      maillage.setPolyFlags(ref, fermee ? PRATICABLE | FERME : PRATICABLE)
      // Tombée ou ouverte, une pièce rend son numéro : le prix de celles qui le partagent ne vaut plus pour elle.
      maillage.setPolyArea(ref, fermee ? aire : COUTS.foule[charges.get(ref)?.niveau ?? 0]!.aire)
    }
    partage.inscrites = fermees
  }
  /** Monte à chaque surface fermée ou rouverte : un agent dont la cible date d'avant la redemande. */
  let changements = 0
  /** Le numéro du pas en cours. */
  let tour = 0
  // Un groupe de navigation neuf par partie, avec de la place pour ceux qui le quittent (`partants`) ; il a un filtre par allure, dans l'ordre d'ALLURES.
  const grouper = () => {
    const neuf = new Crowd(maillage, { maxAgents: 2 * MAX_ENNEMIS, maxAgentRadius: RAYON_LARGE })
    for (const [rang, { detour: sien }] of Object.values(ALLURES).entries()) {
      Object.assign(neuf.getFilter(rang), { includeFlags: sien.includeFlags, excludeFlags: FERME })
      tarifer(neuf.getFilter(rang))
    }
    return neuf
  }
  let groupe = grouper()
  /** Les ennemis en jeu, dans l'ordre : chacun quitte son groupe en rendant de quoi entrer dans le suivant. */
  const vivants = new Set<() => () => void>()
  /** Ceux qui sautent ou grimpent, et ce qui les y engage ou les y avance d'un pas. */
  const passants = new Set<() => void>()
  /** Ceux qui quittent le groupe : retiré au milieu du passage que Detour lui fait faire (une demi-seconde au plus), un agent laisserait ce passage à qui prend sa place. */
  const partants = new Set<CrowdAgent>()
  /** Libère le maillage propre à cette partie, s'il y en a un : celui du décor est gardé pour les suivantes. */
  const liberer = () => {
    groupe.destroy()
    if (partage === base) return
    requete.destroy()
    maillage.destroy()
  }
  /**
   * Le chemin le moins cher entre deux points : sa longueur, son coût hors le prix des surfaces fermées, et ses points, un à chaque changement de surface, chacun avec la
   * surface marquée où l'on entre à ce point. null s'il n'y en a pas de complet. `fin` : un point à chaque polygone, pour lire sa
   * hauteur en route : d'un bout à l'autre d'un escalier et de son palier, la ligne droite passe sous le palier.
   */
  const trajet = (de: Point, vers: Point, filter: QueryFilter, fin = false) => {
    inscrire()
    const depart = requete.findNearestPoly(de, { filter, halfExtents: BOITE })
    const arrivee = requete.findNearestPoly(vers, { filter, halfExtents: BOITE })
    if (!depart.nearestRef || !arrivee.nearestRef) return null
    const plafond = polygones.length
    const trouve = requete.findPath(depart.nearestRef, arrivee.nearestRef, depart.nearestPoint, arrivee.nearestPoint, { filter, maxPathPolys: plafond })
    // Au plus deux points par polygone traversé : son entrée et, s'il change de surface, ce changement.
    const droit = requete.findStraightPath(depart.nearestPoint, arrivee.nearestPoint, trouve.polys, { straightPathOptions: fin ? Detour.DT_STRAIGHTPATH_ALL_CROSSINGS : Detour.DT_STRAIGHTPATH_AREA_CROSSINGS, maxStraightPathPoints: 2 * plafond + 2 })
    // Sans passage, la recherche réussit quand même et s'arrête au plus près : « pas de chemin » se lit dans son statut,
    // résultat partiel ou tampon trop court (bibliotheques.md).
    const complet = trouve.success && droit.success && !statusDetail(trouve.status, Detour.DT_PARTIAL_RESULT) && !statusDetail(trouve.status, Detour.DT_BUFFER_TOO_SMALL) && !statusDetail(droit.status, Detour.DT_BUFFER_TOO_SMALL)
    const points: (Point & { surface?: string; lien?: boolean })[] = []
    const couts: number[] = []
    for (let i = 0; i < droit.straightPathCount; i++) {
      const ref = droit.straightPathRefs.get(i)
      // Le dernier point n'a pas de polygone ; un passage hors du sol porte son aire comme les autres.
      const area = ref ? maillage.getPolyArea(ref).area : 0
      couts.push(area > MAX_SURFACES ? filter.getAreaCost(area) : 1)
      points.push({ x: droit.straightPath.get(i * 3), y: droit.straightPath.get(i * 3 + 1), z: droit.straightPath.get(i * 3 + 2), surface: surfaceDe.get(ref), lien: (droit.straightPathFlags.get(i) & Detour.DT_STRAIGHTPATH_OFFMESH_CONNECTION) !== 0 })
    }
    let [longueur, cout] = [0, 0]
    for (const [i, p] of points.entries()) {
      if (i === 0) continue
      const pas = Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y, p.z - points[i - 1]!.z)
      longueur += pas
      cout += pas * couts[i - 1]!
    }
    // Les quatre tableaux rendus par les deux recherches sont à libérer.
    trouve.polys.destroy()
    droit.straightPath.destroy()
    droit.straightPathFlags.destroy()
    droit.straightPathRefs.destroy()
    return complet ? { longueur, cout, points } : null
  }
  // Le point du maillage le plus proche, hors des surfaces fermées, ou null s'il n'y en a pas dans la boîte : joueur en pleine chute.
  const surLeMaillage = (x: number, y: number, z: number): Point | null => {
    inscrire()
    const { success, point } = requete.findClosestPoint({ x, y, z }, { filter: detour, halfExtents: BOITE })
    return success ? point : null
  }

  function refaire() {
    const entrer = [...vivants].map((passer) => passer())
    liberer()
    base = duDecor(decor, absents)
    partage = posees.length ? mailler(decor, volumes, murs, duDecor(decor).liens, absents) : base
    ;({ maillage, requete, polygones } = partage)
    surfaceDe = new Map(polygones.map((p) => [p.ref, p.surface]))
    etendues = new Map(polygones.map((p) => [p.ref, p.etendue]))
    groupe = grouper()
    partants.clear()
    charges.clear()
    partage.inscrites = undefined
    changements++
    for (const e of entrer) e()
  }

  return {
    get places() {
      return base.places
    },
    sol(ou, demiBoite, aTravers = false) {
      inscrire()
      const { success, point } = requete.findClosestPoint(ou, { filter: aTravers ? ALLURES.marche.traverse : detour, halfExtents: demiBoite })
      // La boîte ne choisit que les polygones qui la recoupent : le point rendu peut en sortir de plusieurs mètres, il est écarté.
      const dedans = success && Math.abs(point.x - ou.x) <= demiBoite.x + 1e-3 && Math.abs(point.y - ou.y) <= demiBoite.y + 1e-3 && Math.abs(point.z - ou.z) <= demiBoite.z + 1e-3
      return dedans ? { x: point.x, y: point.y, z: point.z } : null
    },
    ajouter(x, y, z, rayon, vitesse, hauteur, allure = 'marche') {
      const point = surLeMaillage(x, y, z)
      // Hors du maillage, ou groupe plein, recast rend sans erreur un agent qui ne bouge pas ou qui n'existe pas (bibliotheques.md).
      if (!point) throw new Error(`Apparition refusée : aucun sol praticable en (${x} ; ${y} ; ${z})`)
      let allureFranche = vitesse
      const reglages = {
        radius: rayon,
        height: hauteur,
        maxSpeed: vitesse,
        // Départs et arrêts francs : l'ennemi est à sa vitesse en trois pas.
        maxAcceleration: vitesse * 20,
        // Les trois comportements par défaut du paquet (7 : anticiper les virages, éviter les autres, s'en écarter), plus 16,
        // DT_CROWD_OPTIMIZE_TOPO de Detour : le groupe revoit de temps en temps le trajet de chaque agent. Sans lui, quand le
        // joueur fait changer de route des ennemis en chemin, leur trajet garde un aller-retour par le point où ils l'avaient
        // demandé : trois goules se sont ainsi bloquées au pied de l'escalier B jusqu'au replacement (simulation du ticket #18,
        // économe, graine 85).
        updateFlags: 7 | 16,
        queryFilterType: Object.keys(ALLURES).indexOf(allure),
      }
      if (vivants.size >= MAX_ENNEMIS) throw new Error(`Apparition refusée : il y a déjà ${MAX_ENNEMIS} ennemis en jeu`)
      let agent = groupe.addAgent(point, reglages)
      let cible = { x: NaN, y: NaN, z: NaN }
      let vu = changements
      let foule = mouvements
      let lent = false
      let demande = -Infinity
      /** Le dernier trajet demandé n'était pas trouvé au pas suivant. */
      let long = false
      /** Le pas où ce trajet long a été vu trouvé. */
      let trouve = NaN
      /** Le pas du dernier calcul de sa route, et s'il va par étapes depuis. */
      let route = -Infinity
      let parEtapes = false
      /** Il vient de quitter les étapes : sa prochaine demande part de son trajet en cours. */
      let suite = false
      const oublier = () => {
        cible = { x: NaN, y: NaN, z: NaN }
        demande = route = -Infinity
        long = parEtapes = suite = false
        trouve = NaN
      }
      /** Son passage en cours, le temps qu'il y a passé et ce qu'il dure ; hors du groupe tant qu'il dure, il n'est au sol pour personne. */
      let passage: { sorte: Lien['sorte']; ou: (t: number) => Point; t: number; duree: number; tombe?: true } | null = null
      const passer = () => {
        if (passage) return () => {}
        const ici = agent.position()
        return () => {
          // Enfermé dans des surfaces closes, il ressort au plus près, même à quelques mètres.
          const { x, y, z } = surLeMaillage(ici.x, ici.y, ici.z) ?? requete.findClosestPoint(ici, { filter: detour, halfExtents: { x: 10, y: 2, z: 10 } }).point
          oublier()
          agent = groupe.addAgent({ x, y, z }, reglages)
          au = agent.position()
        }
      }
      /** Où il était au pas d'avant. */
      let au: Point = point
      /** Le groupe vient de l'engager dans un passage : il en sort, et le prend à son allure. */
      const engager = () => {
        // Le groupe l'a déjà tiré vers le départ du passage : il reprend de là où il était au pas d'avant.
        const [ici, la] = [au, agent.position()]
        au = la
        if (agent.state() !== Detour.DT_CROWDAGENT_STATE_OFFMESH) return
        // Lequel : celui dont un bout est au coin où le groupe l'a engagé.
        const coins = [0, 1, 2, 3].filter((i) => agent.raw.get_cornerFlags(i) & Detour.DT_STRAIGHTPATH_OFFMESH_CONNECTION).map((i) => ({ x: agent.raw.get_cornerVerts(3 * i), y: agent.raw.get_cornerVerts(3 * i + 1), z: agent.raw.get_cornerVerts(3 * i + 2) }))
        const bouts = partage.liens.flatMap((l) => (l.sorte === 'saut' ? [{ ...l }] : ALLURES[allure].detour.includeFlags & DRAPEAUX[l.sorte] ? [{ ...l }, { ...l, de: l.vers, vers: l.de, ...(l.contre && { contre: l.contre.toReversed() }) }] : []))
        const ecart = ({ de }: Lien) => Math.hypot(de.x - la.x, de.y - la.y, de.z - la.z) + 10 * Math.min(...coins.map((c) => Math.hypot(de.x - c.x, de.z - c.z)))
        const lien = bouts.reduce((a, b) => (ecart(b) < ecart(a) ? b : a))
        passage = { sorte: lien.sorte, t: 0, ...(lien.sorte === 'trou' ? glisser(ici, lien, allureFranche * (hauteur > BAS ? BAISSE : 1)) : (lien.sorte === 'saut' ? sauter : grimper)(ici, lien, allureFranche)) }
        partants.add(agent)
      }
      const poursuivre = () => {
        if (!passage) return engager()
        passage.t += PAS
        if (passage.t >= passage.duree) atterrir(passage.ou(passage.duree))
      }
      const atterrir = (ou: Point) => {
        passage = null
        oublier()
        // Sa première demande ne part pas à vol d'oiseau : elle le faisait redescendre du mur qu'il vient de monter, sans fin.
        suite = true
        // Une pièce posée entre-temps là où il arrive : il se pose à côté.
        agent = groupe.addAgent(surLeMaillage(ou.x, ou.y, ou.z) ?? requete.findClosestPoint(ou, { filter: detour, halfExtents: { x: 10, y: 2, z: 10 } }).point, reglages)
        au = agent.position()
      }
      vivants.add(passer)
      passants.add(poursuivre)
      return {
        position: () => (passage ? passage.ou(passage.t) : agent.position()),
        passage: () => passage?.sorte ?? null,
        tomber() {
          if (passage?.sorte !== 'grimpe' || passage.tombe) return
          const la = passage.ou(passage.t)
          const [pied] = [passage.ou(0), passage.ou(passage.duree)].sort((a, b) => Math.hypot(a.x - la.x, a.z - la.z) - Math.hypot(b.x - la.x, b.z - la.z)) as [Point, Point]
          const duree = Math.sqrt((2 * Math.max(0.05, la.y - pied.y)) / PESANTEUR)
          passage = { sorte: 'grimpe', tombe: true, t: 0, duree, ou: (t) => ({ ...entreDeux(la, pied, Math.min(1, t / duree)), y: Math.max(pied.y, la.y - (PESANTEUR / 2) * t * t) }) }
        },
        viser(cx, cy, cz) {
          if (passage) return false // il finit d'abord son passage
          // Au-delà de `LOIN` de route, le trajet se fait par étapes : la route entière est recalculée deux fois par seconde, et
          // l'agent vise le point de cette route qui est à `ETAPE` devant lui.
          if (vu !== changements || tour - route >= PAS_DE_ROUTE) {
            route = tour
            const entier = trajet(agent.position(), { x: cx, y: cy, z: cz }, ALLURES[allure].detour, true)
            const etape = entier && entier.longueur > LOIN ? surLeMaillage(...aLaDistance(entier.points, ETAPE)) : null
            if (etape) {
              oublier()
              route = tour
              parEtapes = true
              vu = changements
              agent.requestMoveTarget(etape)
              // Demandé comme Detour redemande lui-même ses trajets : il part du trajet en cours, sans repartir à vol d'oiseau.
              agent.raw.targetReplan = true
            } else if (parEtapes) {
              oublier()
              route = tour
              suite = true
            } else if (foule !== mouvements) {
              // Le sol a changé de prix : il redemande son trajet, depuis celui qu'il suit.
              cible = { x: NaN, y: NaN, z: NaN }
              suite = true
            }
            foule = mouvements
          }
          // Par étapes aussi, la réponse dit si la cible est sur le maillage : l'appelant garde sinon le dernier point visé.
          if (parEtapes) return surLeMaillage(cx, cy, cz) !== null
          // Un nouveau trajet n'est demandé que si la cible a bougé de 20 cm : le demander à chaque pas le recalcule pour rien.
          // Sauf après une surface fermée ou rouverte : un agent ne revient pas seul vers un passage rouvert (bibliotheques.md).
          // Un trajet court est trouvé au pas même de la demande. Un long ne l'est qu'après quelques pas, pendant lesquels l'agent
          // va au point le plus proche à vol d'oiseau, et une nouvelle demande le fait repartir de zéro : redemandé tous les deux
          // pas, il restait sous un joueur qui marche à l'étage, sans jamais monter. Un trajet long n'est donc pas redemandé tant
          // qu'il n'est pas trouvé (4 pas avec 8 ennemis, plus de 15 avec 25 : deux secondes au plus), puis il est gardé un quart
          // de seconde ; de près, l'ennemi suit toujours le joueur au plus juste.
          const valide = agent.raw.targetState === Detour.DT_CROWDAGENT_TARGET_VALID
          if (tour > demande && !valide) long = true
          else if (long && Number.isNaN(trouve)) trouve = tour
          const garde = long && (valide ? tour - trouve < 15 : tour - demande < 120)
          if (vu === changements && (Math.hypot(cx - cible.x, cy - cible.y, cz - cible.z) < 0.2 || garde)) return true
          const but = surLeMaillage(cx, cy, cz)
          if (!but) return false // il garde sa cible précédente
          cible = { x: cx, y: cy, z: cz }
          vu = changements
          demande = tour
          long = false
          trouve = NaN
          agent.requestMoveTarget(but)
          // Vers un autre niveau, Detour commence par une recherche courte (vingt tours) vers la cible à vol d'oiseau, et fait
          // partir le trajet du bout de cette recherche : sous un joueur debout sur le pont, donc par l'autre escalier, à
          // contresens de ceux qui ont le plus court chemin (deux brutes face à face dans la halle jusqu'au
          // replacement : simulation du ticket #23, économe, graine 119). Demandé comme Detour redemande lui-même ses trajets,
          // il part du trajet en cours, ou de l'agent s'il n'en a pas (`targetReplan`, DetourCrowd.cpp, updateMoveRequest).
          // Au même niveau rien ne change : de près, la recherche courte atteint le joueur, que l'ennemi suit au plus juste.
          // De même au sortir des étapes : il continue sur sa lancée (sans cela, au milieu de l'escalier A, il remontait vers un
          // joueur debout dans la rue du canal, puis redescendait à l'étape suivante, sans fin).
          if (suite || Math.abs(but.y - agent.position().y) > BOITE.y) agent.raw.targetReplan = true
          suite = false
          return true
        },
        retenir() {
          if (passage) passage.t -= PAS
        },
        arreter() {
          if (passage) return
          oublier()
          agent.resetMoveTarget()
        },
        presser(nouvelle, franche = nouvelle) {
          allureFranche = franche
          if (nouvelle === reglages.maxSpeed) return
          Object.assign(reglages, { maxSpeed: nouvelle, maxAcceleration: nouvelle * 20 })
          if (passage) return
          if (!lent) agent.updateParameters({ maxSpeed: nouvelle, maxAcceleration: nouvelle * 20 })
        },
        hisser(oui) {
          lent = oui
          if (!passage) agent.updateParameters(oui ? { maxSpeed: 0.3, maxAcceleration: 400 } : { maxSpeed: reglages.maxSpeed, maxAcceleration: reglages.maxAcceleration })
        },
        fendre(oui) {
          const nouveaux = { radius: oui ? 0.1 : rayon, updateFlags: oui ? 1 | 16 : 7 | 16 }
          if (reglages.radius === nouveaux.radius) return
          Object.assign(reglages, nouveaux)
          if (!passage) agent.updateParameters(nouveaux)
        },
        placer(px, py, pz) {
          const point = surLeMaillage(px, py, pz)
          if (!point) throw new Error(`Placement refusé : aucun sol praticable en (${px} ; ${py} ; ${pz})`)
          if (passage) return atterrir(point)
          oublier()
          agent.teleport(point)
          au = point
        },
        retirer() {
          vivants.delete(passer)
          passants.delete(poursuivre)
          if (!passage) groupe.removeAgent(agent)
        },
      }
    },
    avancer() {
      inscrire()
      // Toujours le pas fixe : avec le temps écoulé depuis la dernière image, le groupe n'est plus rejouable à l'identique.
      tour++
      groupe.update(PAS)
      for (const poursuivre of passants) poursuivre()
      for (const partant of partants)
        if (partant.state() !== Detour.DT_CROWDAGENT_STATE_OFFMESH) {
          partants.delete(partant)
          groupe.removeAgent(partant)
        }
    },
    fermer(surface, fermee) {
      if (!posees.includes(surface) && !polygones.some((p) => p.surface === surface)) throw new Error(`Surface de navigation inconnue : ${surface}`)
      if (fermee) fermees.add(surface)
      else fermees.delete(surface)
      // Les drapeaux sont à réinscrire avant la prochaine lecture du maillage.
      partage.inscrites = undefined
      changements++
    },
    refaire(pieces, mursPoses = []) {
      for (const nom of posees) fermees.delete(nom)
      volumes = pieces
      posees = Object.keys(pieces)
      murs = mursPoses
      for (const nom of posees) fermees.add(nom)
      refaire()
    },
    barrer(ceux) {
      absents = ceux
      refaire()
    },
    chemin: (de, vers, aTravers = false, allure = 'marche') => trajet(de, vers, ALLURES[allure][aTravers ? 'traverse' : 'detour'])?.longueur ?? null,
    trajet: (de, vers, allure = 'marche', aTravers = false) => trajet(de, vers, ALLURES[allure][aTravers ? 'traverse' : 'detour'])?.points ?? null,
    cout: (de, vers, allure = 'marche') => trajet(de, vers, ALLURES[allure].detour)?.cout ?? null,
    estFermee: (surface) => fermees.has(surface),
    encombrer(arretes, tas = []) {
      inscrire()
      const compter = (points: Point[]) => {
        const combien = new Map<number, number>()
        for (const p of points) {
          const { nearestRef: ref } = requete.findNearestPoly(p, { filter: detour, halfExtents: { x: 0.5, y: 0.6, z: 0.5 } })
          if (ref) combien.set(ref, (combien.get(ref) ?? 0) + 1)
        }
        return combien
      }
      const [combien, couverts] = [compter(arretes), compter(tas)]
      for (const ref of new Set([...charges.keys(), ...combien.keys(), ...couverts.keys()])) {
        const [etendue, surface] = [etendues.get(ref), surfaceDe.get(ref)]
        // Il est dans un passage, ou une pièce s'est refermée là : son prix à elle compte.
        if (etendue === undefined || (surface !== undefined && fermees.has(surface))) {
          charges.delete(ref)
          continue
        }
        const avant = charges.get(ref) ?? { combien: 0, niveau: 0 }
        const lisse = avant.combien + ((combien.get(ref) ?? 0) - avant.combien) / 2
        const cout = 1 + FOULE.plein * Math.min(1, (lisse * FOULE.place) / etendue)
        let niveau = avant.niveau
        while (niveau < COUTS.foule.length - 1 && cout >= COUTS.foule[niveau + 1]!.cout) niveau++
        while (niveau > 0 && cout < COUTS.foule[niveau]!.cout * FOULE.degage) niveau--
        // Grimper sur les morts coûte ce que coûte un objet.
        if (((couverts.get(ref) ?? 0) * DUNE.maille ** 2) / etendue > FOULE.tas) niveau = Math.max(1, niveau)
        if (niveau !== avant.niveau) {
          mouvements++
          maillage.setPolyArea(ref, COUTS.foule[niveau]!.aire)
        }
        if (niveau || lisse > 0.1) charges.set(ref, { combien: lisse, niveau })
        else charges.delete(ref)
      }
    },
    percee(de, vers, prix = () => 0, allure = 'marche') {
      inscrire()
      const { traverse, perce } = ALLURES[allure]
      const la = surfaceDe.get(requete.findNearestPoly(vers, { filter: traverse, halfExtents: BOITE }).nearestRef)
      const arrivee = la !== undefined && fermees.has(la) ? surLeMaillage(vers.x, vers.y, vers.z) : undefined
      // shortcut: des pièces éloignées qui partagent un numéro partagent le prix de la moins chère, un numéro chacune si une goule se trompe de barricade.
      const prixDe = new Map<number, number>()
      for (const nom of fermees) {
        const numero = partage.numeros[nom] ?? noms.indexOf(nom) + 1
        prixDe.set(numero, Math.min(prixDe.get(numero) ?? Infinity, prix(nom) / epaisseurDe(nom)))
      }
      for (const [numero, parMetre] of prixDe) perce.setAreaCost(numero, 1 + parMetre)
      const traverser = (but: Point, filtre: QueryFilter) => {
        const direct = trajet(de, but, filtre)
        const traversees = [...new Set(direct?.points.flatMap((p) => (p.surface && fermees.has(p.surface) ? [p.surface] : [])))]
        return direct && { ...direct, traversees, total: traversees.reduce((somme, nom) => somme + prix(nom), direct.cout) }
      }
      // Le joueur collé à un mur est dans sa surface : c'est le point ouvert à côté de lui qu'on cherche à atteindre.
      const auPlusPres = la !== undefined && murs.includes(la) && arrivee ? traverser(arrivee, perce) : null
      // Un prix se paie au mètre : couper un mur en biais le fausse. Au vrai prix, le plus court peut l'emporter, entre des murs qui se valent.
      const [direct] = [auPlusPres, traverser(vers, perce), traverser(vers, traverse)].flatMap((t) => t ?? []).sort((a, b) => a.total - b.total)
      if (!direct) return null
      const { longueur, cout, points, traversees } = direct
      // Le point où le chemin entre dans la première surface fermée, reculé de 0,3 m vers celui d'avant : hors de la surface.
      const i = points.findIndex((p) => p.surface === traversees[0])
      const entree = points[i]
      const avant = points[i - 1] ?? entree
      const recul = entree && avant ? 0.3 / (Math.hypot(avant.x - entree.x, avant.z - entree.z) || 1) : 0
      const attaque = traversees.length > 0 && entree && avant ? { x: entree.x + (avant.x - entree.x) * recul, y: entree.y, z: entree.z + (avant.z - entree.z) * recul } : null
      return { longueur, cout, fermees: traversees, attaque, ...(arrivee !== undefined && { arrivee }) }
    },
    polygones: () => polygones.filter((p) => !p.surface || !fermees.has(p.surface)).map((p) => p.centre),
    liens: () => partage.liens,
    liberer() {
      liberer()
      for (const trois of Object.values(ALLURES)) for (const filtre of Object.values(trois)) Raw.destroy(filtre.raw)
    },
  }
}
