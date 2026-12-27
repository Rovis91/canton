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
  type Vector3Tuple,
} from 'recast-navigation'
import { coins, type Boite, type Decor, type Pave, type Volume } from './decor.ts'
import { PAS } from './pas.ts'

/** Le gabarit de chaque type d'ennemi, fixé par la spec : son rayon et sa hauteur, en mètres. */
export const GABARITS = { goule: { rayon: 0.4, hauteur: 1.8 }, brute: { rayon: 0.7, hauteur: 2.2 }, sprinteuse: { rayon: 0.4, hauteur: 1.6 } }
/**
 * Ce que les réglages lisent des gabarits, sans nommer un type : le maillage est calculé pour le plus étroit, et les plus
 * gros s'en servent aussi ; la hauteur libre, les débords et la vue sur une entrée se règlent sur le plus large et le plus haut.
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
const MAX_SURFACES = 62
/** Ce que coûte un mètre dans un mur à qui l'évite : plus que tout détour du quartier. */
const COUT_D_UN_MUR = 1000

export interface Point {
  x: number
  y: number
  z: number
}

export interface Agent {
  position(): Point
  /** Va vers ce point, par le plus court chemin praticable. Faux si le point est hors du maillage : il garde sa cible précédente. */
  viser(x: number, y: number, z: number): boolean
  arreter(): void
  /** Change sa vitesse, en m/s. */
  presser(vitesse: number): void
  /** Pose l'agent au point du maillage le plus proche de cet endroit, sans trajet. Sans sol praticable autour, c'est une erreur. */
  placer(x: number, y: number, z: number): void
  retirer(): void
}

export interface Navigation {
  /** Un ennemi de plus, posé sur le maillage à cette hauteur. Une apparition refusée est une erreur, jamais un ennemi fantôme. */
  ajouter(x: number, y: number, z: number, rayon: number, vitesse: number, hauteur: number): Agent
  /** Avance tous les agents d'un pas. */
  avancer(): void
  /** Ferme aux ennemis une surface marquée du décor, ou la rouvre, sans régénérer le maillage. Tous les agents redemandent leur chemin. */
  fermer(surface: string, fermee: boolean): void
  /**
   * Refait le maillage avec les barricades posées par le joueur, en plus des surfaces du décor : environ 0,15 s dans le quartier.
   * Les ennemis en jeu passent au nouveau plan, là où ils sont, ou au point ouvert le plus proche. Elles sont fermées aussitôt ; `fermer` les rouvre ensuite par leur nom.
   * `murs` : les noms de celles qu'une percée peut éviter.
   */
  refaire(posees: Record<string, Volume>, murs?: string[]): void
  /**
   * Longueur du plus court chemin entre deux points, ou null s'il n'y en a pas de complet.
   * Le détour évite les surfaces fermées ; à travers, elles comptent comme ouvertes.
   */
  chemin(de: Point, vers: Point, aTravers?: boolean): number | null
  /** Les points du plus court chemin praticable entre deux points, surfaces fermées exclues, ou null s'il n'y en a pas de complet : le trajet d'un robot. */
  trajet(de: Point, vers: Point): Point[] | null
  /**
   * La percée : le plus court chemin à travers les surfaces fermées. Sa longueur, les surfaces fermées qu'il traverse, dans
   * l'ordre, et le point où il entre dans la première, reculé de 0,3 m ; null s'il n'y a pas de chemin complet.
   * `arrivee` : le but lui-même est dans une surface fermée, et voici le point ouvert le plus proche, où finit le détour (null
   * s'il n'y en a pas). Il peut être de l'autre côté d'un mur ou de la barricade : à l'appelant de voir s'il lui convient.
   * `eviteLesMurs` : elle ne traverse un mur que si aucun autre chemin n'existe, à travers les barricades compris.
   */
  percee(de: Point, vers: Point, eviteLesMurs?: boolean): { longueur: number; fermees: string[]; attaque: Point | null; arrivee?: Point | null } | null
  /** Le point du maillage le plus proche de cet endroit, hors des surfaces fermées sauf `aTravers`, cherché dans cette demi-boîte ; null s'il n'y en a pas. */
  sol(ou: Point, demiBoite: Point, aTravers?: boolean): Point | null
  /** Le centre de chaque polygone du maillage hors des surfaces fermées, pour vérifier le graphe d'un décor. */
  polygones(): Point[]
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

/** Le relief du décor, le même quoi qu'on y pose : le plus long à calculer avec les régions, gardé à la première pièce posée. */
const reliefs = new WeakMap<Pave[], ReturnType<typeof allocHeightfield>>()

/**
 * Le préréglage generateSoloNavMesh du paquet (generators 0.44.0, dist/index.mjs), qui ne marque aucune surface, avec deux
 * ajouts : chaque surface marquée reçoit son numéro d'aire (markBoxArea, après l'érosion), et tout polygone reçoit un drapeau.
 * `surfaces[i]` porte l'aire i + 1 ; `bois[i]` est ce qui s'y dresse.
 * 62 surfaces au plus : l'aire tient sur 6 bits, 0 et 63 sont prises.
 */
function generer(paves: Pave[], surfaces: Boite[], posees: Volume[] = [], bois: (Volume | undefined)[] = []): NavMesh {
  if (surfaces.length + posees.length > MAX_SURFACES) throw new Error(`Maillage de navigation : ${surfaces.length + posees.length} surfaces marquées, ${MAX_SURFACES} au plus`)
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
    if (posees.length) {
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
  for (const marge of [RAYON_ETROIT, CELLULE]) for (const [i, volume] of posees.entries()) marquer(volume, marge, surfaces.length + i + 1)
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
  const donnees = createNavMeshData(params)
  exiger(donnees.success, 'données Detour')
  const maillage = new NavMesh()
  if (!maillage.initSolo(donnees.navMeshData)) {
    donnees.navMeshData.destroy()
    maillage.destroy()
    exiger(false, 'initSolo')
  }
  for (const liberer of aLiberer) liberer()
  return maillage
}

/** Le maillage de navigation d'un décor, et ce qui sert à l'interroger. */
interface Maillage {
  maillage: NavMesh
  requete: NavMeshQuery
  /** Le filtre des ennemis et des détours : il refuse les surfaces fermées. Le filtre par défaut de la requête les traverse. */
  detour: QueryFilter
  /** Chaque polygone : sa référence, son centre et, s'il est dans une surface marquée, le nom de celle-ci. */
  polygones: { ref: number; centre: Point; surface?: string }[]
  /** Les surfaces fermées que portent en ce moment les drapeaux des polygones : celles de la dernière navigation qui s'en est servie. */
  inscrites?: Set<string>
}

function mailler({ paves, surfaces = {}, emplacements = {} }: Decor, posees: Record<string, Volume> = {}): Maillage {
  const noms = [...Object.keys(surfaces), ...Object.keys(posees)]
  const maillage = generer(paves, Object.values(surfaces), Object.values(posees), Object.keys(surfaces).map((nom) => emplacements[nom]))
  const detour = new QueryFilter()
  detour.excludeFlags = FERME
  const polygones: Maillage['polygones'] = []
  const tuile = maillage.getTile(0) // le maillage tient en une seule tuile
  const base = maillage.getPolyRefBase(tuile)
  for (let i = 0; i < (tuile.header()?.polyCount() ?? 0); i++) {
    const poly = tuile.polys(i)
    const centre = { x: 0, y: 0, z: 0 }
    for (let s = 0; s < poly.vertCount(); s++) {
      centre.x += tuile.verts(poly.verts(s) * 3) / poly.vertCount()
      centre.y += tuile.verts(poly.verts(s) * 3 + 1) / poly.vertCount()
      centre.z += tuile.verts(poly.verts(s) * 3 + 2) / poly.vertCount()
    }
    polygones.push({ ref: base + i, centre, surface: noms[maillage.getPolyArea(base + i).area - 1] })
  }
  // Une barricade posée là où aucun ennemi ne va (une caisse, un recoin) ne marque rien : c'est permis.
  for (const nom of Object.keys(surfaces)) if (!polygones.some((p) => p.surface === nom)) throw new Error(`Maillage de navigation : la surface « ${nom} » ne recouvre aucun polygone`)
  // Les plafonds par défaut du paquet (2 048 nœuds de recherche, 256 polygones par chemin) rendaient « pas de chemin » au-delà
  // de 300 m environ sur un grand décor. Un chemin ne passe qu'une fois par polygone : leur nombre est le plafond exact.
  return { maillage, requete: new NavMeshQuery(maillage, { maxNodes: Math.max(2048, polygones.length) }), detour, polygones }
}

/** Le point d'une route qui est à cette distance de son départ, ou son bout si elle est plus courte. */
function aLaDistance(points: Point[], distance: number): [number, number, number] {
  for (const [i, p] of points.entries()) {
    const q = points[i + 1]
    if (!q) return [p.x, p.y, p.z]
    const pas = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
    if (pas >= distance) return [p.x + ((q.x - p.x) * distance) / pas, p.y + ((q.y - p.y) * distance) / pas, p.z + ((q.z - p.z) * distance) / pas]
    distance -= pas
  }
  throw new Error('Route vide')
}

let recastPret: Promise<void> | undefined
// Un maillage par décor, calculé une fois et gardé pour toute la durée du programme : les parties n'en créent que le groupe de navigation.
const maillages = new WeakMap<Decor, Maillage>()

export async function creerNavigation(decor: Decor): Promise<Navigation> {
  await (recastPret ??= init())
  if (!maillages.has(decor)) maillages.set(decor, mailler(decor))
  let partage = maillages.get(decor)!
  let { maillage, requete, detour, polygones } = partage
  let surfaceDe = new Map(polygones.map((p) => [p.ref, p.surface]))
  const fermees = new Set<string>()
  /** Les surfaces que `fermer` connaît : celles du décor, puis les barricades posées. */
  let posees: string[] = []
  let murs: string[] = []
  /** Traverse les surfaces fermées comme le filtre par défaut, les murs en dernier. */
  const sansMur = new QueryFilter()
  // Les drapeaux vivent dans le maillage, gardé d'une partie à l'autre et commun aux parties d'un même décor ; les surfaces
  // fermées, elles, sont propres à chaque partie. Avant de lire le maillage, chaque navigation y inscrit donc les siennes si
  // une autre y a écrit depuis : une partie neuve repart de surfaces ouvertes, sinon elle ne se rejoue pas à l'identique
  // (bibliotheques.md), et la partie du joueur, qui attend pendant la mesure, retrouve ses barricades.
  const inscrire = () => {
    if (partage.inscrites === fermees) return
    for (const { ref, surface } of polygones) maillage.setPolyFlags(ref, surface !== undefined && fermees.has(surface) ? PRATICABLE | FERME : PRATICABLE)
    partage.inscrites = fermees
  }
  /** Monte à chaque surface fermée ou rouverte : un agent dont la cible date d'avant la redemande. */
  let changements = 0
  /** Le numéro du pas en cours. */
  let tour = 0
  // Un groupe de navigation neuf par partie, prévu pour le nombre réel d'ennemis ; son filtre 0 est celui de tous les agents.
  const grouper = () => {
    const neuf = new Crowd(maillage, { maxAgents: MAX_ENNEMIS, maxAgentRadius: RAYON_LARGE })
    neuf.getFilter(0).excludeFlags = FERME
    return neuf
  }
  let groupe = grouper()
  /** Les ennemis en jeu, dans l'ordre : chacun quitte son groupe en rendant de quoi entrer dans le suivant. */
  const vivants = new Set<() => () => void>()
  /** Libère le maillage propre à cette partie, s'il y en a un : celui du décor est gardé pour les suivantes. */
  const liberer = () => {
    groupe.destroy()
    if (partage === maillages.get(decor)) return
    requete.destroy()
    maillage.destroy()
    Raw.destroy(detour.raw)
  }
  /**
   * Le plus court chemin entre deux points : sa longueur et ses points, un à chaque changement de surface, chacun avec la
   * surface marquée où l'on entre à ce point. null s'il n'y en a pas de complet.
   */
  const trajet = (de: Point, vers: Point, filter: QueryFilter) => {
    inscrire()
    const depart = requete.findNearestPoly(de, { filter, halfExtents: BOITE })
    const arrivee = requete.findNearestPoly(vers, { filter, halfExtents: BOITE })
    if (!depart.nearestRef || !arrivee.nearestRef) return null
    const plafond = polygones.length
    const trouve = requete.findPath(depart.nearestRef, arrivee.nearestRef, depart.nearestPoint, arrivee.nearestPoint, { filter, maxPathPolys: plafond })
    // Au plus deux points par polygone traversé : son entrée et, s'il change de surface, ce changement.
    const droit = requete.findStraightPath(depart.nearestPoint, arrivee.nearestPoint, trouve.polys, { straightPathOptions: Detour.DT_STRAIGHTPATH_AREA_CROSSINGS, maxStraightPathPoints: 2 * plafond + 2 })
    // Sans passage, la recherche réussit quand même et s'arrête au plus près : « pas de chemin » se lit dans son statut,
    // résultat partiel ou tampon trop court (bibliotheques.md).
    const complet = trouve.success && droit.success && !statusDetail(trouve.status, Detour.DT_PARTIAL_RESULT) && !statusDetail(trouve.status, Detour.DT_BUFFER_TOO_SMALL) && !statusDetail(droit.status, Detour.DT_BUFFER_TOO_SMALL)
    const points: (Point & { surface?: string })[] = []
    for (let i = 0; i < droit.straightPathCount; i++) {
      const ref = droit.straightPathRefs.get(i)
      points.push({ x: droit.straightPath.get(i * 3), y: droit.straightPath.get(i * 3 + 1), z: droit.straightPath.get(i * 3 + 2), surface: surfaceDe.get(ref) })
    }
    let longueur = 0
    for (const [i, p] of points.entries()) if (i > 0) longueur += Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y, p.z - points[i - 1]!.z)
    // Les quatre tableaux rendus par les deux recherches sont à libérer.
    trouve.polys.destroy()
    droit.straightPath.destroy()
    droit.straightPathFlags.destroy()
    droit.straightPathRefs.destroy()
    return complet ? { longueur, points } : null
  }
  // Le point du maillage le plus proche, hors des surfaces fermées, ou null s'il n'y en a pas dans la boîte : joueur en pleine chute.
  const surLeMaillage = (x: number, y: number, z: number) => {
    inscrire()
    const { success, point } = requete.findClosestPoint({ x, y, z }, { filter: detour, halfExtents: BOITE })
    return success ? point : null
  }

  return {
    sol(ou, demiBoite, aTravers = false) {
      inscrire()
      const { success, point } = requete.findClosestPoint(ou, { filter: aTravers ? requete.defaultFilter : detour, halfExtents: demiBoite })
      // La boîte ne choisit que les polygones qui la recoupent : le point rendu peut en sortir de plusieurs mètres, il est écarté.
      const dedans = success && Math.abs(point.x - ou.x) <= demiBoite.x + 1e-3 && Math.abs(point.y - ou.y) <= demiBoite.y + 1e-3 && Math.abs(point.z - ou.z) <= demiBoite.z + 1e-3
      return dedans ? { x: point.x, y: point.y, z: point.z } : null
    },
    ajouter(x, y, z, rayon, vitesse, hauteur) {
      const point = surLeMaillage(x, y, z)
      // Hors du maillage, ou groupe plein, recast rend sans erreur un agent qui ne bouge pas ou qui n'existe pas (bibliotheques.md).
      if (!point) throw new Error(`Apparition refusée : aucun sol praticable en (${x} ; ${y} ; ${z})`)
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
      }
      let agent = groupe.addAgent(point, reglages)
      if (agent.agentIndex < 0) throw new Error(`Apparition refusée : il y a déjà ${MAX_ENNEMIS} ennemis en jeu`)
      let cible = { x: NaN, y: NaN, z: NaN }
      let vu = changements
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
      const passer = () => {
        const ici = agent.position()
        return () => {
          // Enfermé dans des surfaces closes, il ressort au plus près, même à quelques mètres.
          const { x, y, z } = surLeMaillage(ici.x, ici.y, ici.z) ?? requete.findClosestPoint(ici, { filter: detour, halfExtents: { x: 10, y: 2, z: 10 } }).point
          oublier()
          agent = groupe.addAgent({ x, y, z }, reglages)
        }
      }
      vivants.add(passer)
      return {
        position: () => agent.position(),
        viser(cx, cy, cz) {
          // Au-delà de `LOIN` de route, le trajet se fait par étapes : la route entière est recalculée deux fois par seconde, et
          // l'agent vise le point de cette route qui est à `ETAPE` devant lui.
          if (vu !== changements || tour - route >= PAS_DE_ROUTE) {
            route = tour
            const entier = trajet(agent.position(), { x: cx, y: cy, z: cz }, detour)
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
            }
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
        arreter() {
          oublier()
          agent.resetMoveTarget()
        },
        presser(nouvelle) {
          Object.assign(reglages, { maxSpeed: nouvelle, maxAcceleration: nouvelle * 20 })
          agent.updateParameters({ maxSpeed: nouvelle, maxAcceleration: nouvelle * 20 })
        },
        placer(px, py, pz) {
          const point = surLeMaillage(px, py, pz)
          if (!point) throw new Error(`Placement refusé : aucun sol praticable en (${px} ; ${py} ; ${pz})`)
          oublier()
          agent.teleport(point)
        },
        retirer() {
          vivants.delete(passer)
          groupe.removeAgent(agent)
        },
      }
    },
    avancer() {
      inscrire()
      // Toujours le pas fixe : avec le temps écoulé depuis la dernière image, le groupe n'est plus rejouable à l'identique.
      tour++
      groupe.update(PAS)
    },
    fermer(surface, fermee) {
      if (!posees.includes(surface) && !polygones.some((p) => p.surface === surface)) throw new Error(`Surface de navigation inconnue : ${surface}`)
      if (fermee) fermees.add(surface)
      else fermees.delete(surface)
      // Les drapeaux sont à réinscrire avant la prochaine lecture du maillage.
      partage.inscrites = undefined
      changements++
    },
    refaire(volumes, mursPoses = []) {
      const entrer = [...vivants].map((passer) => passer())
      liberer()
      for (const nom of posees) fermees.delete(nom)
      posees = Object.keys(volumes)
      murs = mursPoses
      for (const nom of posees) fermees.add(nom)
      partage = posees.length ? mailler(decor, volumes) : maillages.get(decor)!
      ;({ maillage, requete, detour, polygones } = partage)
      surfaceDe = new Map(polygones.map((p) => [p.ref, p.surface]))
      groupe = grouper()
      partage.inscrites = undefined
      changements++
      for (const e of entrer) e()
    },
    chemin: (de, vers, aTravers = false) => trajet(de, vers, aTravers ? requete.defaultFilter : detour)?.longueur ?? null,
    trajet: (de, vers) => trajet(de, vers, detour)?.points ?? null,
    percee(de, vers, eviteLesMurs = false) {
      inscrire()
      const la = surfaceDe.get(requete.findNearestPoly(vers, { filter: requete.defaultFilter, halfExtents: BOITE }).nearestRef)
      const arrivee = la !== undefined && fermees.has(la) ? surLeMaillage(vers.x, vers.y, vers.z) : undefined
      const mur = (nom: string) => murs.includes(nom) && fermees.has(nom)
      const traverser = (but: Point, filtre: QueryFilter) => {
        const direct = trajet(de, but, filtre)
        return direct && { ...direct, traversees: [...new Set(direct.points.flatMap((p) => (p.surface && fermees.has(p.surface) ? [p.surface] : [])))] }
      }
      let direct: ReturnType<typeof traverser> = null
      if (eviteLesMurs && murs.some(mur)) {
        // Les aires des pièces posées suivent celles du décor (`mailler`).
        const rang = Object.keys(decor.surfaces ?? {}).length + 1
        for (const [i, nom] of posees.entries()) sansMur.setAreaCost(rang + i, mur(nom) ? COUT_D_UN_MUR : 1)
        // Le joueur collé à un mur est dans sa surface : c'est le point ouvert à côté de lui qu'on cherche à atteindre.
        direct = traverser(la !== undefined && mur(la) && arrivee ? arrivee : vers, sansMur)
        // Que des murs : autant prendre au plus court.
        if (direct?.traversees.some(mur)) direct = null
      }
      direct ??= traverser(vers, requete.defaultFilter)
      if (!direct) return null
      const { longueur, points, traversees } = direct
      // Le point où le chemin entre dans la première surface fermée, reculé de 0,3 m vers celui d'avant : hors de la surface.
      const i = points.findIndex((p) => p.surface === traversees[0])
      const entree = points[i]
      const avant = points[i - 1] ?? entree
      const recul = entree && avant ? 0.3 / (Math.hypot(avant.x - entree.x, avant.z - entree.z) || 1) : 0
      const attaque = traversees.length > 0 && entree && avant ? { x: entree.x + (avant.x - entree.x) * recul, y: entree.y, z: entree.z + (avant.z - entree.z) * recul } : null
      return { longueur, fermees: traversees, attaque, ...(arrivee !== undefined && { arrivee }) }
    },
    polygones: () => polygones.filter((p) => !p.surface || !fermees.has(p.surface)).map((p) => p.centre),
    liberer() {
      liberer()
      Raw.destroy(sansMur.raw)
    },
  }
}
