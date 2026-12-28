// Les membres arrachés : quand un mort en perd, lesquels, et comment son corps se coupe. Le corps se fend une fois, au chargement, à chaque
// endroit où il peut se couper ; à la mort, seules ses attaches aux os changent. Essayé avec les vrais corps : outils/goules-jeu.test.ts.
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

/** Ce que cette mort arrache ; rien, le plus souvent. `cote` : 1 touché à gauche, -1 à droite, 0 au milieu. */
export function arrache({ cause, zone, ennemi, point }: Extract<Evenement, { type: 'mort' }>, { arme, joueur }: Pick<Etat, 'arme' | 'joueur'>, cote = 0): Coupe[] {
  if (cause === 'explosion') return SOUFFLES[ennemi % SOUFFLES.length]!
  if (cause !== 'balle' || arme.portees[arme.enMain]!.nom !== 'chasse' || Math.hypot(joueur.x - point[0], joueur.pieds - point[1], joueur.z - point[2]) > DE_PRES) return []
  if (zone === 'tete') return ['cou']
  const gauche = cote ? cote > 0 : ennemi % 2 === 0
  return [`${zone === 'jambes' ? 'jambe' : 'bras'}_${gauche ? 'g' : 'd'}`]
}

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

/** La chair à vif de chaque côté d'une coupe : une boule écrasée qui bouche le trou. `matiere` : le rang de sa matière et de sa teinte ; `creux` : un point de l'image des creux. */
export function moignons(coupes: readonly string[], noms: string[], parent: Map<string, string | null>, place: Map<string, THREE.Vector3>, rayons: Record<string, number>, matiere: [number, number], creux: [number, number]): THREE.BufferGeometry {
  const [boule, tour, vers, m4] = [new THREE.SphereGeometry(1, 9, 6), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4()]
  const [position, normal, uv, triangles, os] = [[], [], [], [], []] as number[][] as [number[], number[], number[], number[], number[]]
  const v = new THREE.Vector3()
  for (const coupe of coupes.filter((c) => noms.includes(c))) {
    // L'axe du membre au repos : de l'os coupé vers le premier qui y pend.
    const suivant = noms.find((nom) => parent.get(nom) === coupe)
    vers.set(0, 1, 0)
    if (suivant) vers.copy(place.get(suivant)!).sub(place.get(coupe)!).normalize()
    const r = rayons[coupe]!
    m4.compose(place.get(coupe)!, tour.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, vers), new THREE.Vector3(0.85 * r, 0.35 * r, 0.85 * r))
    for (const attache of [coupe, parent.get(coupe)!]) {
      const debut = position.length / 3
      for (let i = 0; i < boule.attributes.position!.count; i++) {
        position.push(...v.fromBufferAttribute(boule.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m4).toArray())
        normal.push(...v.fromBufferAttribute(boule.attributes.normal as THREE.BufferAttribute, i).applyQuaternion(tour).toArray())
        uv.push(boule.attributes.uv!.getX(i) * r, boule.attributes.uv!.getY(i) * r)
        os.push(noms.indexOf(attache), 0, 0, 0)
      }
      for (let i = 0; i < boule.index!.count; i++) triangles.push(debut + boule.index!.getX(i))
    }
  }
  const n = position.length / 3
  const partout = (...valeurs: number[]) => Array.from({ length: n }, () => valeurs).flat()
  const geometrie = new THREE.BufferGeometry()
  for (const [nom, valeurs, taille] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['uv1', partout(...creux), 2], ['uv2', partout(...matiere), 2], ['color', partout(0, 0, 0.25, 0), 4], ['skinWeight', partout(1, 0, 0, 0), 4]] as const)
    geometrie.setAttribute(nom, new THREE.Float32BufferAttribute(valeurs, taille))
  geometrie.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(os, 4))
  return geometrie.setIndex(triangles)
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
