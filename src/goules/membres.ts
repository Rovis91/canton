// Les morts sales : ce que chaque arme fait d'un corps, les membres qu'il perd, son ventre ouvert, et comment il se coupe. Le corps se fend une fois, au chargement, à chaque
// endroit où il peut se couper ; à la mort, seules ses attaches aux os changent. Essayé avec les vrais corps : outils/goules-jeu.test.ts.
import { armeEnMain } from '../partie/arme.ts'
import * as THREE from 'three'
import type { Etat, Evenement } from '../partie/partie.ts'
import type { Triplet } from './chute.ts'

/** Les os où un corps se coupe : ce qui pend à l'un d'eux part avec lui. Un squelette qui n'en a pas un ne s'y coupe pas. */
export const COUPES = ['cou', 'bras_g', 'bras_d', 'jambe_g', 'jambe_d'] as const
export type Coupe = (typeof COUPES)[number]
/** Jusqu'où un coup de fusil de chasse arrache (m). Valeur de goût. */
const DE_PRES = 5
/** Ce qu'une explosion arrache, à tour de rôle. */
const SOUFFLES: Coupe[][] = [['bras_g', 'jambe_d'], ['cou', 'bras_d', 'jambe_g'], ['bras_d', 'jambe_d'], ['bras_g', 'bras_d', 'jambe_g']]

type Mort = Extract<Evenement, { type: 'mort' }>
/** Les façons de mourir qui ne se ressemblent pas : une balle, la charge du fusil de chasse de près, la sulfateuse, une explosion, la mailloche, le feu. */
export type Facon = 'balle' | 'charge' | 'rafale' | 'souffle' | 'coup' | 'feu'
export function facon({ cause, point }: Mort, { arme, joueur }: Pick<Etat, 'arme' | 'joueur'>): Facon {
  if (cause === 'explosion') return 'souffle'
  if (cause === 'coup' || cause === 'feu') return cause
  const nom = armeEnMain(arme)
  if (cause === 'balle' && nom === 'sulfateuse') return 'rafale'
  return cause === 'balle' && nom === 'chasse' && Math.hypot(joueur.x - point[0], joueur.pieds - point[1], joueur.z - point[2]) <= DE_PRES ? 'charge' : 'balle'
}

/** Ce que cette mort arrache ; rien, le plus souvent. `cote` : 1 touché à gauche, -1 à droite, 0 au milieu. */
export function arrache({ zone, ennemi }: Pick<Mort, 'zone' | 'ennemi'>, facon: Facon, cote = 0): Coupe[] {
  if (facon === 'souffle') return SOUFFLES[ennemi % SOUFFLES.length]!
  if (facon !== 'charge' && facon !== 'rafale') return []
  const [lui, autre] = (cote ? cote > 0 : ennemi % 2 === 0) ? (['g', 'd'] as const) : (['d', 'g'] as const)
  // La sulfateuse hache : toujours deux morceaux, jamais les mêmes que le fusil de chasse.
  if (facon === 'rafale') return zone === 'tete' ? ['cou', `bras_${lui}`] : zone === 'jambes' ? ['jambe_g', 'jambe_d'] : [`bras_${lui}`, `jambe_${autre}`]
  return zone === 'tete' ? ['cou'] : [`${zone === 'jambes' ? 'jambe' : 'bras'}_${lui}`]
}

/** Cette mort lui ouvre le ventre. Le boss a du plomb dessus. */
export const eventre = ({ zone, sorte }: Pick<Mort, 'zone' | 'sorte'>, facon: Facon) => sorte !== 'boss' && (facon === 'souffle' || (facon === 'rafale' && zone !== 'tete') || (facon === 'charge' && zone === 'buste'))

/** L'élan des membres arrachés (m/s), dans les axes du mort : vers `sens`, chacun de son côté, et en l'air. Plus fort, ils sortiraient du décor que la chute connaît. */
export const elancer = (coupes: Coupe[], [sx, , sz]: Triplet): Record<string, Triplet> =>
  Object.fromEntries(coupes.map((c) => [c, [sx * 3.5 + (c.endsWith('_g') ? 1.8 : c.endsWith('_d') ? -1.8 : 0), c.startsWith('jambe') ? 3 : 4, sz * 3.5]]))

/** Un corps fendu : sa géométrie, d'aspect inchangé, et de quoi savoir ce qui part avec chaque coupe (un bit par coupe de COUPES). */
export interface Fendu {
  geometrie: THREE.BufferGeometry
  /** Pour chaque os, les coupes qui l'emportent. */
  os: number[]
  /** Pour chaque sommet, les coupes dont il est du côté qui part. */
  cotes: number[]
  /** Pour chaque coupe, l'os qui part et celui qui reste. */
  bords: Map<string, [number, number]>
}
const bit = (coupe: string) => 1 << COUPES.indexOf(coupe as Coupe)

/** Fend un corps le long de toutes ses coupes : un sommet partagé par les deux côtés d'une coupe est doublé, sans quoi la peau s'étirerait de l'un à l'autre. */
export function fendre(geometrie: THREE.BufferGeometry, noms: string[], parent: Map<string, string | null>): Fendu {
  const coupes = COUPES.filter((c) => noms.includes(c))
  const pend = (nom: string, coupe: string): boolean => nom === coupe || (!!parent.get(nom) && pend(parent.get(nom)!, coupe))
  const os = noms.map((nom) => coupes.reduce((s, c) => s | (pend(nom, c) ? bit(c) : 0), 0))
  const [attaches, poids] = [geometrie.getAttribute('skinIndex'), geometrie.getAttribute('skinWeight')]
  /** La part de ce sommet qui tient à ce qui part avec cette coupe. */
  const part = (v: number, coupe: string) => [0, 1, 2, 3].reduce((s, k) => s + (os[attaches.getComponent(v, k)]! & bit(coupe) ? poids.getComponent(v, k) : 0), 0)
  const index = geometrie.getIndex()!
  const triangles: number[] = []
  /** Pour chaque sommet, ses copies selon les coupes dont il part ; la première garde sa place. */
  const copies = new Map<number, Map<number, number>>()
  const origine = Array.from({ length: attaches.count }, (_, i) => i)
  const cotes = origine.map(() => 0)
  for (let i = 0; i < index.count; i += 3) {
    const coins = [0, 1, 2].map((k) => index.getX(i + k))
    const cote = coupes.reduce((s, c) => s | (coins.reduce((somme, v) => somme + part(v, c), 0) > 1.5 ? bit(c) : 0), 0)
    for (const v of coins) {
      const siennes = copies.get(v) ?? copies.set(v, new Map()).get(v)!
      if (!siennes.has(cote)) {
        const rang = siennes.size ? origine.push(v) - 1 : v
        siennes.set(cote, rang)
        cotes[rang] = cote
      }
      triangles.push(siennes.get(cote)!)
    }
  }
  const fendue = new THREE.BufferGeometry()
  for (const [nom, lu] of Object.entries(geometrie.attributes)) {
    // Relu nombre par nombre : le fichier peut les ranger entremêlés. Les rangs des os restent des entiers.
    const Tableau = nom === 'skinIndex' ? Uint16Array : Float32Array
    const copie = new THREE.BufferAttribute(new Tableau(origine.length * lu.itemSize), lu.itemSize)
    for (const [rang, v] of origine.entries()) for (let k = 0; k < lu.itemSize; k++) copie.setComponent(rang, k, lu.getComponent(v, k))
    fendue.setAttribute(nom, copie)
  }
  fendue.setIndex(triangles)
  return { geometrie: fendue, os, cotes, bords: new Map(coupes.map((c) => [c, [noms.indexOf(c), noms.indexOf(parent.get(c)!)]])) }
}

/** Les attaches d'un corps fendu une fois ces membres coupés : chaque sommet ne garde que les os de son côté. Les mêmes pour toutes les apparences qu'on y a taillées. */
export function couper({ geometrie, os, cotes, bords }: Fendu, coupes: readonly string[]) {
  const [skinIndex, skinWeight] = [geometrie.getAttribute('skinIndex').clone(), geometrie.getAttribute('skinWeight').clone()]
  const masque = coupes.reduce((s, c) => s | bit(c), 0)
  for (const [v, cote] of cotes.entries()) {
    const autre = (k: number) => (os[skinIndex.getComponent(v, k)]! ^ cote) & masque
    const garde = [0, 1, 2, 3].map((k) => (autre(k) ? 0 : skinWeight.getComponent(v, k)))
    const somme = garde.reduce((s, p) => s + p, 0)
    if (somme > 0.999) continue
    if (somme > 0.01) for (const k of [0, 1, 2, 3]) skinWeight.setComponent(v, k, garde[k]! / somme)
    else {
      // Rien de son côté : l'os au bord de la coupe qui l'en sépare.
      const lourd = [0, 1, 2, 3].reduce((m, k) => (skinWeight.getComponent(v, k) > skinWeight.getComponent(v, m) ? k : m), 0)
      const coupe = coupes.find((c) => autre(lourd) & bit(c))!
      skinIndex.setXYZW(v, bords.get(coupe)![cote & bit(coupe) ? 0 : 1], 0, 0, 0)
      skinWeight.setXYZW(v, 1, 0, 0, 0)
    }
  }
  return { skinIndex, skinWeight }
}

/** Le gros d'un boyau (m), et les pans de son tour. */
const [BOYAU, PANS] = [0.021, 7]
/** Un boyau le long de ces points : renflé, étranglé, aplati par endroits, fermé aux deux bouts. Son image se compte en mètres le long, en tours autour. */
function boyau(points: Triplet[], pas: number) {
  const chemin = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const tube = new THREE.TubeGeometry(chemin, pas, BOYAU, PANS)
  const { position, normal, uv } = tube.attributes as Record<string, THREE.BufferAttribute>
  const long = chemin.getLength()
  const v = new THREE.Vector3()
  for (let i = 0; i < position!.count; i++) {
    const [u, tour] = [uv!.getX(i), uv!.getY(i) * 2 * Math.PI]
    const metres = u * long
    const bout = Math.min(1, Math.sqrt(Math.min(u, 1 - u) * long / 0.03))
    const gros = bout * (1 + 0.24 * Math.sin(metres * 95 + points[0]![0] * 80) + 0.16 * Math.sin(metres * 41 + 2) + 0.14 * Math.sin(2 * tour + metres * 23)) - 1
    position!.setXYZ(i, ...v.fromBufferAttribute(position!, i).addScaledVector(new THREE.Vector3().fromBufferAttribute(normal!, i), BOYAU * gros).toArray())
    uv!.setX(i, metres)
  }
  return tube
}
/** La chair au bord d'une plaie : une boule de rayon 1, bosselée et déchiquetée sur son tour. */
function bosse() {
  const boule = new THREE.SphereGeometry(1, 16, 9)
  const { position, uv } = boule.attributes as Record<string, THREE.BufferAttribute>
  const v = new THREE.Vector3()
  for (let i = 0; i < position!.count; i++) {
    v.fromBufferAttribute(position!, i)
    const [tour, large] = [Math.atan2(v.z, v.x), Math.hypot(v.x, v.z)]
    const k = 1 + large * (0.13 * Math.sin(3 * tour + 1) + 0.1 * Math.sin(5 * tour + 4 * v.y) + 0.09 * Math.sin(8 * tour + 2))
    position!.setXYZ(i, v.x * k, v.y * (1 + 0.3 * Math.sin(4 * v.x + 1) * Math.cos(5 * v.z)), v.z * k)
    uv!.setX(i, uv!.getX(i) * 0.5)
  }
  boule.computeVertexNormals()
  return boule
}
/** Où s'ouvre le ventre : devant l'os, à cette part de son rayon. */
const VENTRE = 0.85
/** Ce qui pend d'un ventre ouvert, depuis la plaie, vers l'avant (z) et le bas (m). */
const PENDANTS: Triplet[][] = [
  [[0.03, 0.02, 0], [0.06, 0.03, 0.05], [0.09, -0.06, 0.06], [0.03, -0.14, 0.05], [0.07, -0.23, 0.06], [0.02, -0.31, 0.04]],
  [[-0.04, 0.01, 0], [-0.07, -0.02, 0.06], [-0.02, -0.09, 0.07], [-0.08, -0.17, 0.05], [-0.05, -0.2, 0.05], [0, -0.12, 0.06], [0.03, 0, 0]],
]

/** Habille des points de chair : partout la même matière, prise en un point de l'image des creux. */
function enChair(valeurs: Record<'position' | 'normal' | 'uv', number[]>, triangles: number[], matiere: [number, number], creux: [number, number]) {
  const n = valeurs.position.length / 3
  const partout = (...v: number[]) => Array.from({ length: n }, () => v).flat()
  const geometrie = new THREE.BufferGeometry()
  for (const [nom, v, taille] of [['position', valeurs.position, 3], ['normal', valeurs.normal, 3], ['uv', valeurs.uv, 2], ['uv1', partout(...creux), 2], ['uv2', partout(...matiere), 2], ['color', partout(0, 0, 0.25, 0), 4]] as const) geometrie.setAttribute(nom, new THREE.Float32BufferAttribute(v, taille))
  return geometrie.setIndex(triangles)
}

/** Trois tas de boyaux, à plat, le dessus vers +y : ce qui tombe d'un ventre ouvert. */
export const tasDeBoyaux = (matiere: [number, number], creux: [number, number]) =>
  [0, 1, 2].map((tas) => {
    // Des boucles l'une sur l'autre, et un bout qui traîne plus loin.
    const points = Array.from({ length: 22 }, (_, i): Triplet => {
      const [tour, loin] = [i * (1.25 + 0.13 * tas) + tas, i < 18 ? 0.05 + 0.055 * (1 + Math.sin(i * 2.1 + tas)) : 0.12 + 0.07 * (i - 17)]
      const angle = i < 18 ? tour : 17 * (1.25 + 0.13 * tas) + tas + 0.35 * (i - 17)
      return [1.3 * loin * Math.cos(angle), i < 18 ? 0.02 * (1 + Math.sin(i * 1.7)) : 0, loin * Math.sin(angle)]
    })
    const { attributes, index } = boyau(points, 110)
    const geometrie = enChair({ position: [...attributes.position!.array], normal: [...attributes.normal!.array], uv: [...attributes.uv!.array] }, [...index!.array], matiere, creux)
    geometrie.computeBoundingBox()
    return geometrie
  })

/** La chair à vif de chaque côté d'une coupe : une boule écrasée et déchiquetée qui bouche le trou ; `ouvert` : et le ventre, ses boyaux dehors. `matiere` : le rang de sa matière et de sa teinte ; `creux` : un point de l'image des creux. */
export function moignons(coupes: readonly string[], ouvert: boolean, noms: string[], parent: Map<string, string | null>, place: Map<string, THREE.Vector3>, rayons: Record<string, number>, matiere: [number, number], creux: [number, number]): THREE.BufferGeometry {
  const [boule, tour, vers, m4] = [bosse(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4()]
  const [position, normal, uv, triangles, os] = [[], [], [], [], []] as number[][] as [number[], number[], number[], number[], number[]]
  const v = new THREE.Vector3()
  /** Ajoute cette forme, posée par `m4` et tournée par `tour`, aux os que `tenir` donne à chaque point. */
  const ajouter = ({ attributes, index }: THREE.BufferGeometry, tenir: (y: number) => string) => {
    const debut = position.length / 3
    for (let i = 0; i < attributes.position!.count; i++) {
      position.push(...v.fromBufferAttribute(attributes.position as THREE.BufferAttribute, i).applyMatrix4(m4).toArray())
      os.push(noms.indexOf(tenir(v.y)), 0, 0, 0)
      normal.push(...v.fromBufferAttribute(attributes.normal as THREE.BufferAttribute, i).applyQuaternion(tour).toArray())
      uv.push(attributes.uv!.getX(i), attributes.uv!.getY(i))
    }
    for (let i = 0; i < index!.count; i++) triangles.push(debut + index!.getX(i))
  }
  for (const coupe of coupes.filter((c) => noms.includes(c))) {
    // L'axe du membre au repos : de l'os coupé vers le premier qui y pend.
    const suivant = noms.find((nom) => parent.get(nom) === coupe)
    vers.set(0, 1, 0)
    if (suivant) vers.copy(place.get(suivant)!).sub(place.get(coupe)!).normalize()
    const r = rayons[coupe]!
    m4.compose(place.get(coupe)!, tour.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, vers), new THREE.Vector3(0.85 * r, 0.35 * r, 0.85 * r))
    for (const attache of [coupe, parent.get(coupe)!]) ajouter(boule, () => attache)
  }
  if (ouvert) {
    const [r, ventre, bassin] = [rayons.ventre!, place.get('ventre')!, place.get('bassin')!]
    tour.identity()
    const plaie = new THREE.Vector3(ventre.x, ventre.y, ventre.z + VENTRE * r)
    m4.compose(plaie, tour, new THREE.Vector3(0.6 * r, 0.75 * r, 0.3 * r))
    ajouter(boule, () => 'ventre')
    m4.makeTranslation(plaie)
    // Le bas de ce qui pend suit le bassin, plus bas que la taille.
    for (const points of PENDANTS) ajouter(boyau(points, 36), (y) => (y > (ventre.y + bassin.y) / 2 ? 'ventre' : 'bassin'))
  }
  const geometrie = enChair({ position, normal, uv }, triangles, matiere, creux)
  geometrie.setAttribute('skinWeight', new THREE.Float32BufferAttribute(os.map((_, i) => (i % 4 ? 0 : 1)), 4))
  geometrie.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(os, 4))
  return geometrie
}

/** Ce que ce corps, déjà coupé là, perd sur le coup : le membre et sa chair à vif, dans la pose où il est, et vers où il se couchera. */
export function detacherMembre(peau: THREE.SkinnedMesh, { cotes }: Fendu, plaies: THREE.SkinnedMesh, coupe: Coupe, vers: THREE.Vector3, matiere: THREE.Material): { feuille: THREE.Mesh; face: THREE.Vector3 } {
  const { bones } = peau.skeleton
  const rang = bones.findIndex((os) => os.name === coupe)
  const deLaPlaie = plaies.geometry.getAttribute('skinIndex')
  const [v, tour] = [new THREE.Vector3(), new THREE.Quaternion()]
  const triangles: number[] = []
  const valeurs = new Map<string, number[]>()
  let n = 0
  for (const [maillage, garde] of [[peau, (i: number) => (cotes[i]! & bit(coupe)) !== 0], [plaies, (i: number) => deLaPlaie.getX(i) === rang]] as const) {
    const { geometry } = maillage
    const neufs = new Map<number, number>()
    const os = geometry.getAttribute('skinIndex')
    for (const i of geometry.getIndex()!.array) {
      if (!garde(i)) continue
      if (!neufs.has(i)) {
        neufs.set(i, n++)
        for (const nom of ['position', 'normal', 'uv', 'uv1', 'uv2', 'color']) {
          const lu = geometry.getAttribute(nom)
          const siennes = valeurs.get(nom) ?? valeurs.set(nom, []).get(nom)!
          if (nom === 'position') siennes.push(...maillage.localToWorld(maillage.getVertexPosition(i, v)).toArray())
          // L'os qui le tient le plus tourne sa normale : le membre part d'un bloc.
          else if (nom === 'normal') siennes.push(...v.fromBufferAttribute(lu, i).transformDirection(maillage.skeleton.boneInverses[os.getX(i)]!).applyQuaternion(bones[os.getX(i)]!.getWorldQuaternion(tour)).toArray())
          else for (let k = 0; k < lu.itemSize; k++) siennes.push(lu.getComponent(i, k))
        }
      }
      triangles.push(neufs.get(i)!)
    }
  }
  const geometrie = new THREE.BufferGeometry().setIndex(triangles)
  for (const [nom, siennes] of valeurs) geometrie.setAttribute(nom, new THREE.Float32BufferAttribute(siennes, siennes.length / n))
  geometrie.computeBoundingBox()
  const centre = geometrie.boundingBox!.getCenter(new THREE.Vector3())
  const feuille = new THREE.Mesh(geometrie.translate(-centre.x, -centre.y, -centre.z), matiere)
  feuille.position.copy(centre)
  // Il tombe de côté, dans le sens du coup : en travers de sa longueur, pour finir couché.
  const long = centre.clone().sub(bones[rang]!.getWorldPosition(v)).normalize()
  const face = vers.clone().addScaledVector(long, -vers.dot(long))
  if (face.lengthSq() < 0.01) face.set(1, 0, 0).addScaledVector(long, -long.x)
  return { feuille, face: face.normalize() }
}
