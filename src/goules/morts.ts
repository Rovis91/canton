// Les morts restent où ils sont tombés jusqu'à la fin de la partie (porteur, 2026-12-30). Un squelette par mort coûterait trop : une fois immobile,
// un corps est cuit dans sa pose, sa peau appliquée une fois pour toutes, et rangé avec les autres dans quelques lots. Un lot se dessine d'un seul
// appel, sans ce qui est hors de l'écran. three 0.188, https://threejs.org/docs/pages/BatchedMesh.html
import * as THREE from 'three'
// @ts-expect-error three n'en publie pas les types
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { APRES_LES_TACHES } from '../objets/sang.ts'

const simplifier = MeshoptSimplifier as { ready: Promise<void>; simplify(index: Uint32Array, positions: Float32Array, pas: number, voulus: number, erreur: number): [Uint32Array, number] }
/** À attendre une fois avant le premier mort. */
export const preparerMorts = () => simplifier.ready

/** Combien de corps et de morceaux restent au sol. */
// shortcut: au-delà, les plus vieux loin du joueur s'effacent (une partie rude en compte 1 400) ; à relever si le porteur le voit et si la mémoire suit.
export const GARDES = 500
/** On n'efface pas sous les yeux du joueur : à plus de cette distance (m), s'il s'en trouve. */
const LOIN_DU_JOUEUR = 20
/** Au-delà de cette distance (m), un corps se dessine allégé. */
const ALLEGE = 14
/** La part de ses triangles qu'un corps garde, et de combien sa forme peut s'écarter, en part de sa taille : à moins d'un centimètre près, puis vu de loin. */
const [DE_PRES, DE_LOIN] = [[0.5, 0.004], [0.3, 0.05]] as [[number, number], [number, number]]
/** La place d'un lot : une douzaine de corps. Plus grand, il coûterait plus à ouvrir et resterait à moitié vide pour les corps rares. */
const [SOMMETS, COINS, CORPS] = [32768, 4 * 32768, 64]

/** Une peau à cuire ; `creux` : un point de l'image des creux qui remplace les siens, quand elle vient d'une autre image. */
export interface Peau {
  maillage: THREE.Mesh
  creux?: [number, number]
}
interface Garde {
  lot: THREE.BatchedMesh
  /** Sa géométrie dans le lot. */
  forme: number
  lieu: THREE.Vector3
  ombre: number | null
}

/**
 * Ces peaux dans la pose où elles sont, d'un bloc, autour de `lieu`. Les triangles sont rangés deux fois : tous (`entier` coins), puis ceux qui suffisent
 * de loin, sur les mêmes sommets. Rien à dessiner : null.
 */
export function cuire(peaux: Peau[], lieu: THREE.Vector3): { geometrie: THREE.BufferGeometry; entier: number } | null {
  const total = peaux.reduce((s, { maillage }) => s + maillage.geometry.getAttribute('position').count, 0)
  const places = new Float32Array(3 * total)
  /** Pour chaque sommet : sa peau, son rang dans elle. */
  const [sienne, rangs, vus] = [new Uint8Array(total), new Uint32Array(total), new Uint8Array(total)]
  const coins: number[] = []
  const [p, m4] = [new THREE.Vector3(), new THREE.Matrix4()]
  /** Pour chaque peau, ce qui mène ses sommets : ses os, ou elle-même. */
  const menees = peaux.map(({ maillage }) => {
    const { isSkinnedMesh, skeleton, bindMatrix } = maillage as THREE.SkinnedMesh
    return isSkinnedMesh ? skeleton.bones.map((os, i) => m4.multiplyMatrices(os.matrixWorld, skeleton.boneInverses[i]!).multiply(bindMatrix).elements.slice()) : null
  })
  /** Porte `p` dans le monde comme ce sommet : un point (`w` : 1), ou un sens (0). */
  function porter(peau: number, i: number, w: number) {
    const [{ maillage }, os] = [peaux[peau]!, menees[peau]!]
    const [attaches, poids] = [maillage.geometry.getAttribute('skinIndex'), maillage.geometry.getAttribute('skinWeight')]
    let [x, y, z] = [0, 0, 0]
    for (let k = 0; k < (os ? 4 : 1); k++) {
      const part = os ? poids!.getComponent(i, k) : 1
      if (!part) continue
      const e = os ? os[attaches!.getComponent(i, k)]! : maillage.matrixWorld.elements
      x += part * (e[0]! * p.x + e[4]! * p.y + e[8]! * p.z + e[12]! * w)
      y += part * (e[1]! * p.x + e[5]! * p.y + e[9]! * p.z + e[13]! * w)
      z += part * (e[2]! * p.x + e[6]! * p.y + e[10]! * p.z + e[14]! * w)
    }
    p.set(x, y, z)
  }
  let debut = 0
  for (const [peau, { maillage: { geometry } }] of peaux.entries()) {
    const [position, index] = [geometry.getAttribute('position'), geometry.getIndex()!]
    const loin = (a: number, b: number) => Math.abs(places[3 * a]! - places[3 * b]!) + Math.abs(places[3 * a + 1]! - places[3 * b + 1]!) + Math.abs(places[3 * a + 2]! - places[3 * b + 2]!) > 3e-4
    for (let c = 0; c < index.count; c += 3) {
      for (let k = 0; k < 3; k++) {
        const i = index.getX(c + k)
        if (vus[debut + i]) continue
        vus[debut + i] = 1
        sienne[debut + i] = peau
        rangs[debut + i] = i
        p.set(position.getX(i), position.getY(i), position.getZ(i))
        porter(peau, i, 1)
        p.sub(lieu).toArray(places, 3 * (debut + i))
      }
      const [i, j, k] = [debut + index.getX(c), debut + index.getX(c + 1), debut + index.getX(c + 2)]
      // Un membre perdu est réduit à un point : rien à dessiner.
      if (loin(i, j) || loin(i, k)) coins.push(i, j, k)
    }
    debut += position.count
  }
  if (!coins.length) return null
  const alleger = (index: Uint32Array, part: number, ecart: number) => simplifier.simplify(index, places, 3, 3 * Math.ceil((part * index.length) / 3), ecart)[0]
  const entier = alleger(Uint32Array.from(coins), ...DE_PRES)
  const leger = alleger(entier, ...DE_LOIN)

  // Les seuls sommets qui servent, dans l'ordre où on les trouve.
  const [neufs, gardes] = [new Int32Array(total).fill(-1), [] as number[]]
  const index = new Uint16Array(entier.length + leger.length)
  for (const [c, i] of [...entier, ...leger].entries()) {
    if (neufs[i]! < 0) neufs[i] = gardes.push(i) - 1
    index[c] = neufs[i]!
  }
  const n = gardes.length
  const geometrie = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1))
  const [position, normal, uv, uv1, uv2, color, repos] = [
    new THREE.BufferAttribute(new Float32Array(3 * n), 3), new THREE.BufferAttribute(new Int8Array(4 * n), 4, true), new THREE.BufferAttribute(new Float32Array(2 * n), 2), new THREE.BufferAttribute(new Uint16Array(2 * n), 2, true),
    new THREE.BufferAttribute(new Uint8Array(4 * n), 4), new THREE.BufferAttribute(new Uint8Array(4 * n), 4, true), new THREE.BufferAttribute(new Float32Array(3 * n), 3),
  ] as const
  for (const [nom, valeurs] of Object.entries({ position, normal, uv, uv1, uv2, color, repos })) geometrie.setAttribute(nom, valeurs)
  // Comme le fait la matière pour ce qui bouge : l'usure se lit sur la pièce au repos, en mètres (`vMasque`, src/style/matiere.ts).
  const metres = peaux.map(({ maillage }) => maillage.matrixWorld.getMaxScaleOnAxis() * 3.2)
  for (const [j, la] of gardes.entries()) {
    const [peau, i] = [sienne[la]!, rangs[la]!]
    const { maillage: { geometry: { attributes: lu } }, creux } = peaux[peau]!
    position.setXYZ(j, places[3 * la]!, places[3 * la + 1]!, places[3 * la + 2]!)
    p.set(lu.normal!.getX(i), lu.normal!.getY(i), lu.normal!.getZ(i))
    porter(peau, i, 0)
    p.normalize()
    normal.setXYZ(j, p.x, p.y, p.z)
    uv.setXY(j, lu.uv!.getX(i), lu.uv!.getY(i))
    uv1.setXY(j, creux ? creux[0] : lu.uv1!.getX(i), creux ? creux[1] : lu.uv1!.getY(i))
    uv2.setXY(j, lu.uv2!.getX(i), lu.uv2!.getY(i))
    color.setXYZ(j, lu.color!.getX(i), lu.color!.getY(i), lu.color!.getZ(i))
    repos.setXYZ(j, lu.position!.getX(i) * metres[peau]!, lu.position!.getY(i) * metres[peau]!, lu.position!.getZ(i) * metres[peau]!)
  }
  return { geometrie, entier: entier.length }
}

/** `modele` : la tache d'ombre d'un corps (`creerOmbre`), dont on reprend la forme et la matière. */
export function creerMorts(modele: THREE.Mesh) {
  const objet = new THREE.Group()
  /** Le lot qui se remplit, par matière. */
  const ouverts = new Map<THREE.Material, THREE.BatchedMesh>()
  /** Du plus ancien au plus récent. */
  const gardes: Garde[] = []

  // Toutes les taches d'ombre en une seule forme, un carré par corps.
  const carre = modele.geometry.getAttribute('position')
  const taches = new THREE.BufferGeometry()
  taches.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * carre.count * GARDES), 3))
  const uv = modele.geometry.getAttribute('uv')
  taches.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: 2 * carre.count * GARDES }, (_, i) => uv.getComponent((i >> 1) % carre.count, i % 2)), 2))
  const coinsDuCarre = modele.geometry.getIndex()!
  taches.setIndex(Array.from({ length: coinsDuCarre.count * GARDES }, (_, i) => coinsDuCarre.getX(i % coinsDuCarre.count) + carre.count * Math.floor(i / coinsDuCarre.count)))
  const ombres = new THREE.Mesh(taches, modele.material)
  ombres.renderOrder = modele.renderOrder
  ombres.frustumCulled = false
  objet.add(ombres)
  const libres = Array.from({ length: GARDES }, (_, i) => GARDES - 1 - i)
  const coin = new THREE.Vector3()
  /** Pose la tache de ce rang là où est `ombre` ; sans elle, l'efface. */
  function tacher(rang: number, ombre: THREE.Object3D | null) {
    const places = taches.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < carre.count; i++) places.setXYZ(rang * carre.count + i, ...(ombre ? coin.fromBufferAttribute(carre, i).applyMatrix4(ombre.matrixWorld) : coin.set(0, 0, 0)).toArray())
    places.addUpdateRange(3 * carre.count * rang, 3 * carre.count)
    places.needsUpdate = true
  }

  function lotPour(matiere: THREE.Material, sommets: number, coins: number) {
    let lot = ouverts.get(matiere)
    if (!lot || lot.unusedVertexCount < sommets || lot.unusedIndexCount < coins || lot.instanceCount >= CORPS) {
      lot = new THREE.BatchedMesh(CORPS, SOMMETS, COINS, matiere)
      lot.renderOrder = APRES_LES_TACHES
      lot.frustumCulled = false // chaque corps est trié à part
      const pleins = new Map<number, number>()
      lot.userData.pleins = pleins
      // Le seul moment où three donne la main sur ce qu'il va dessiner de chaque corps : tous ses triangles, ou ceux qui suffisent de loin.
      lot.setCustomSort((liste) => {
        for (const corps of liste) {
          const plein = pleins.get(corps.start)!
          if (corps.z > ALLEGE) (corps.start += plein), (corps.count -= plein)
          else corps.count = plein
        }
        liste.sort((a, b) => a.z - b.z)
      })
      ouverts.set(matiere, lot)
      objet.add(lot)
    }
    return lot
  }
  function jeter(lot: THREE.BatchedMesh) {
    objet.remove(lot)
    lot.dispose()
    if (ouverts.get(lot.material as THREE.Material) === lot) ouverts.delete(lot.material as THREE.Material)
  }
  function effacer({ lot, forme, ombre }: Garde) {
    // La place d'un corps effacé n'est rendue qu'avec son lot : ils s'effacent à peu près dans l'ordre où ils y sont entrés.
    lot.deleteGeometry(forme)
    if (!lot.instanceCount) jeter(lot)
    if (ombre !== null) (tacher(ombre, null), libres.push(ombre))
  }

  return {
    objet,
    /** Range ces peaux, matrices à jour, dans leur pose, et rend de quoi les effacer ; `lieu` : le point du monde dont elles prennent la lumière ; `joueur` : où il est. */
    garder(peaux: Peau[], matiere: THREE.Material, lieu: THREE.Vector3, ombre: THREE.Object3D | null, joueur: THREE.Vector3): () => void {
      if (gardes.length >= GARDES) effacer(gardes.splice(Math.max(0, gardes.findIndex((g) => g.lieu.distanceTo(joueur) > LOIN_DU_JOUEUR)), 1)[0]!)
      const cuit = cuire(peaux, lieu)
      if (!cuit) return () => {}
      const lot = lotPour(matiere, cuit.geometrie.getAttribute('position').count, cuit.geometrie.getIndex()!.count)
      const forme = lot.addGeometry(cuit.geometrie)
      lot.userData.pleins.set(lot.getGeometryRangeAt(forme)!.start, cuit.entier)
      lot.setMatrixAt(lot.addInstance(forme), new THREE.Matrix4().setPosition(lieu))
      const tache = ombre && libres.pop()!
      if (ombre) tacher(tache!, ombre)
      const garde = { lot, forme, lieu: lieu.clone(), ombre: tache }
      gardes.push(garde)
      return () => {
        const rang = gardes.indexOf(garde)
        if (rang >= 0) effacer(gardes.splice(rang, 1)[0]!)
      }
    },
    vider() {
      for (const garde of gardes.splice(0)) effacer(garde)
    },
  }
}
