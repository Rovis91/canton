// Le filet lancé, en volume : des nœuds qui tombent, se tiennent par leurs mailles et butent sur le décor, et les cordes qu'on tend entre eux.
import * as THREE from 'three'
import type { Pave, Volume } from '../partie/decor.ts'
import { FILET } from '../partie/filet.ts'
import type { Tirage } from './tirage.ts'

/** Un rang de matière et un de teinte dans style.json. */
export type Etoffe = [number, number]
type Point = readonly [number, number, number]
interface Brin { a: number; b: number; gros: number; etoffe: Etoffe }

const [TOUR, RANGS] = [24, 9]
/** Demi-épaisseur des mailles, du bord, des plombs (m). */
const [MAILLE, BORD, PLOMB] = [0.009, 0.017, 0.034]
/** Il s'ouvre en tournant (radians par seconde). */
const TOURNE = 5
/** La part des mailles rompues : il est vieux. */
const ROMPUES = 0.05
const [PAS, PAS_AU_PLUS, REPRISES, GRAVITE] = [1 / 60, 4, 3, 9.81]
/** Ce qu'il garde de sa vitesse quand il retombe, et ce qu'un nœud en garde en frottant par terre. */
const [ELAN, GLISSE] = [0.1, 0.8]
/** Ses plombs l'ouvrent encore en tombant (m/s). */
const OUVRE = 4
/** Immobile, ou après tant de secondes, il ne se calcule plus. */
const REPOS = 4

/** Des cordes en volume entre des points qui bougent, à trois côtés chacune, et des grains de plomb. `place` : où est chaque point, par rapport à la pose du maillage. */
function corder(brins: Brin[], grains: number[], plomb: Etoffe, creux: [number, number]) {
  const boule = new THREE.OctahedronGeometry(PLOMB)
  const facettes = boule.attributes.position!.array
  const n = brins.length * 6 + (grains.length * facettes.length) / 3
  const [position, normal, uv, uv1, uv2, color] = ([3, 3, 2, 2, 2, 4] as const).map((t) => new Float32Array(n * t)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array]
  const triangles: number[] = []
  for (let i = 0; i < n; i++) {
    const etoffe = brins[Math.floor(i / 6)]?.etoffe ?? plomb
    uv.set([(i % 3) * 0.02, (i % 6 > 2 ? 0.15 : 0) + (i % 60) * 0.01], 2 * i)
    uv1.set(creux, 2 * i)
    uv2.set(etoffe, 2 * i)
    color.set([0, 0, etoffe === plomb ? 0.8 : 0.25, 0], 4 * i) // le bord clair, pour qu'il se voie sur le gris comme dans le noir d'un hangar
  }
  brins.forEach((_, k) => {
    for (let c = 0; c < 3; c++) {
      const [p, q] = [6 * k + c, 6 * k + ((c + 1) % 3)]
      triangles.push(p, q, q + 3, p, q + 3, p + 3)
    }
  })
  for (let i = brins.length * 6; i < n; i++) triangles.push(i)
  const geometrie = new THREE.BufferGeometry().setIndex(triangles)
  for (const [nom, valeurs, taille] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['uv1', uv1, 2], ['uv2', uv2, 2], ['color', color, 4]] as const)
    geometrie.setAttribute(nom, new THREE.BufferAttribute(valeurs, taille))
  for (const nom of ['position', 'normal']) (geometrie.getAttribute(nom) as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
  // Les plombs ne tournent pas : leurs normales ne changent jamais.
  grains.forEach((_, g) => normal.set(boule.attributes.normal!.array, 3 * brins.length * 6 + g * facettes.length))
  geometrie.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0)

  function poser(place: Float32Array) {
    let au = 0
    for (const { a, b, gros } of brins) {
      const [ax, ay, az] = [place[3 * a]!, place[3 * a + 1]!, place[3 * a + 2]!]
      let [dx, dy, dz] = [place[3 * b]! - ax, place[3 * b + 1]! - ay, place[3 * b + 2]! - az]
      const l = Math.hypot(dx, dy, dz) || 1
      ;[dx, dy, dz] = [dx / l, dy / l, dz / l]
      // Deux travers de la corde ; d'aplomb, le premier se prend sur un autre axe.
      const debout = Math.abs(dy) > 0.95
      let [ux, uy, uz] = debout ? [0, dz, -dy] : [-dz, 0, dx]
      const u = Math.hypot(ux, uy, uz) || 1
      ;[ux, uy, uz] = [ux / u, uy / u, uz / u]
      const [vx, vy, vz] = [dy * uz - dz * uy, dz * ux - dx * uz, dx * uy - dy * ux]
      for (let i = 0; i < 6; i++, au += 3) {
        const [c, s] = COINS[i % 3]!
        const [nx, ny, nz] = [ux * c + vx * s, uy * c + vy * s, uz * c + vz * s]
        const bout = i < 3 ? a : b
        normal[au] = nx
        normal[au + 1] = ny
        normal[au + 2] = nz
        position[au] = place[3 * bout]! + nx * gros
        position[au + 1] = place[3 * bout + 1]! + ny * gros
        position[au + 2] = place[3 * bout + 2]! + nz * gros
      }
    }
    for (const g of grains) for (let i = 0; i < facettes.length; i++, au++) position[au] = place[3 * g + (i % 3)]! + facettes[i]!
    for (const nom of ['position', 'normal']) geometrie.getAttribute(nom).needsUpdate = true
    let loin = 0
    for (let i = 0; i < place.length; i += 3) loin = Math.max(loin, Math.hypot(place[i]!, place[i + 1]!, place[i + 2]!))
    geometrie.boundingSphere!.radius = loin + PLOMB
  }
  return { geometrie, poser }
}
const COINS = [0, 1, 2].map((i) => [Math.cos((2 * Math.PI * i) / 3), Math.sin((2 * Math.PI * i) / 3)] as const)

/** Une corde entre deux points, qui pend de `mou` mètres en son milieu, sans passer sous le plus bas des deux. */
export function creerCorde(etoffe: Etoffe, creux: [number, number], gros = 0.012) {
  const N = 12
  const place = new Float32Array(3 * (N + 1))
  const { geometrie, poser } = corder(Array.from({ length: N }, (_, i) => ({ a: i, b: i + 1, gros, etoffe })), [], etoffe, creux)
  return {
    geometrie,
    /** Le maillage se pose en `de`. */
    pendre(de: THREE.Vector3, a: THREE.Vector3, mou: number) {
      for (let i = 0; i <= N; i++) {
        const t = i / N
        place.set([(a.x - de.x) * t, Math.max(Math.min(0, a.y - de.y), (a.y - de.y) * t - 4 * mou * t * (1 - t)), (a.z - de.z) * t], 3 * i)
      }
      poser(place)
    },
  }
}

/** Un maillon de la chaîne du boss : d'un maillon au suivant, sa demi-largeur, son fil (m). Au-delà de tant de maillons, ils s'allongent. */
const [CHAINON, LARGE, FIL, MAILLONS] = [0.18, 0.04, 0.012, 100]
/** Un maillon va d'un bout à l'autre par ses deux côtés : la part de sa longueur, et de quel côté. */
const TOUR_DU_MAILLON = [[0, 0], [0.25, 1], [0.75, 1], [1, 0], [0.75, -1], [0.25, -1]] as const
/** Le crochet : sa hampe, puis chacune de ses quatre pattes, le long de la chaîne et en travers (m). */
const [HAMPE, PATTE] = [0.3, [[0.05, 0.08], [-0.03, 0.15], [-0.13, 0.16]] as const]

/** La chaîne du boss et son crochet à quatre pattes. */
export function creerChaine(etoffe: Etoffe, creux: [number, number]) {
  const crochet = 6 * MAILLONS
  const place = new Float32Array(3 * (crochet + 2 + 4 * PATTE.length))
  const { geometrie, poser } = corder([
    ...Array.from({ length: crochet }, (_, i) => ({ a: i, b: i % 6 === 5 ? i - 5 : i + 1, gros: FIL, etoffe })),
    { a: crochet, b: crochet + 1, gros: 2 * FIL, etoffe },
    ...Array.from({ length: 4 * PATTE.length }, (_, i) => ({ a: i % PATTE.length ? crochet + 1 + i : crochet + 1, b: crochet + 2 + i, gros: 1.6 * FIL, etoffe })),
  ], [], etoffe, creux)
  const [sens, travers, dresse] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  return {
    geometrie,
    /** Le maillage se pose en `de`, la main ; le crochet est en `a`. Elle pend de `mou` mètres en son milieu. Les maillons se comptent depuis le crochet : ils sortent de la main. */
    tendre(de: THREE.Vector3, a: THREE.Vector3, mou: number) {
      const long = Math.max(sens.subVectors(a, de).length(), 1e-3)
      sens.divideScalar(long)
      travers.set(-sens.z, 0, sens.x)
      if (travers.lengthSq() < 1e-6) travers.set(1, 0, 0)
      travers.normalize()
      dresse.crossVectors(sens, travers)
      const poserEn = (i: number, le: number, t: number, d: number) => {
        const part = Math.min(Math.max(le / long, 0), 1) // les pattes d'un crochet presque rentré passent derrière la main
        for (const [axe, nom] of (['x', 'y', 'z'] as const).entries()) place[3 * i + axe] = sens[nom] * le + travers[nom] * t + dresse[nom] * d
        place[3 * i + 1]! -= 4 * mou * part * (1 - part)
      }
      const bout = Math.max(long - HAMPE, 0)
      const pas = Math.max(CHAINON, bout / MAILLONS)
      for (let k = 0; k < MAILLONS; k++) {
        const fin = bout - k * pas + FIL
        TOUR_DU_MAILLON.forEach(([part, cote], j) => {
          const le = fin - (1 - part) * (pas + 2 * FIL)
          // Pas encore sorti de la main : replié dedans.
          const large = le > 0 ? cote * LARGE : 0
          poserEn(6 * k + j, Math.max(le, 0), k % 2 ? large : 0, k % 2 ? 0 : large)
        })
      }
      poserEn(crochet, bout, 0, 0)
      poserEn(crochet + 1, long, 0, 0)
      for (let p = 0; p < 4; p++) {
        const [t, d] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p] as [number, number]
        PATTE.forEach(([le, large], j) => poserEn(crochet + 2 + p * PATTE.length + j, long + le, t * large, d * large))
      }
      poser(place)
    },
  }
}

/** Ce sur quoi il bute, préparé une fois. */
export interface Boite { centre: THREE.Vector3; demi: THREE.Vector3; tour: THREE.Quaternion; inverse: THREE.Quaternion }
export const enBoite = ({ centre, taille, pente = 0, penteNord = 0, lacet = 0 }: Pick<Pave, 'centre' | 'taille' | 'pente' | 'penteNord'> & Partial<Pick<Volume, 'lacet'>>): Boite => {
  const tour = new THREE.Quaternion().setFromEuler(new THREE.Euler(penteNord, lacet, pente))
  return { centre: new THREE.Vector3(...centre), demi: new THREE.Vector3(...taille).divideScalar(2), tour, inverse: tour.clone().invert() }
}

const [depart, sens] = [new THREE.Vector3(), new THREE.Vector3()]
/** Où une droite entre dans une boîte et en sort, en parts de `vers`. */
function percer({ centre, demi, inverse }: Boite, de: THREE.Vector3, vers: THREE.Vector3): [entre: number, sort: number] {
  depart.copy(de).sub(centre).applyQuaternion(inverse)
  sens.copy(vers).applyQuaternion(inverse)
  let [entre, sort] = [-Infinity, Infinity]
  for (let k = 0; k < 3; k++) {
    const [m, n] = [-1, 1].map((cote) => (cote * demi.getComponent(k) - depart.getComponent(k)) / (sens.getComponent(k) || 1e-9)) as [number, number]
    ;[entre, sort] = [Math.max(entre, Math.min(m, n)), Math.min(sort, Math.max(m, n))]
  }
  return [entre, sort]
}
const BAS = new THREE.Vector3(0, -1, 0)
/** Le dessus de ce qui porte ce point, jusqu'à deux mètres sous lui. */
export function dessous(boites: readonly Boite[], point: THREE.Vector3): number | null {
  const chutes = boites.map((b) => percer(b, point, BAS)).filter(([entre, sort]) => entre > 0 && entre < sort && entre < 2).map(([entre]) => entre)
  return chutes.length ? point.y - Math.min(...chutes) : null
}

/** Un filet : le nœud 0 est son cœur, où tient sa corde ; puis des rangs jusqu'au bord et ses plombs. */
export function creerToile(maille: Etoffe, bord: Etoffe, creux: [number, number], tirage: Tirage) {
  const N = 1 + TOUR * RANGS
  const noeud = (rang: number, k: number) => (rang ? 1 + (rang - 1) * TOUR + ((k + TOUR) % TOUR) : 0)
  const angle = (rang: number, k: number) => ((k + (rang % 2) / 2) * 2 * Math.PI) / TOUR
  const brins: Brin[] = []
  for (let k = 0; k < TOUR; k++) {
    brins.push({ a: 0, b: noeud(1, k), gros: MAILLE, etoffe: maille }, { a: noeud(RANGS, k), b: noeud(RANGS, k + 1), gros: BORD, etoffe: bord })
    // Un rang sur deux est décalé d'une demi-maille.
    for (let rang = 1; rang < RANGS; rang++) for (const cote of [0, rang % 2 ? 1 : -1]) if (tirage() > ROMPUES) brins.push({ a: noeud(rang, k), b: noeud(rang + 1, k + cote), gros: MAILLE, etoffe: maille })
  }
  const { geometrie, poser } = corder(brins, Array.from({ length: TOUR }, (_, k) => noeud(RANGS, k)), bord, creux)
  /** Où est chaque nœud dans le quartier, où il était un pas plus tôt, et par rapport au cœur pour l'image. */
  const [ici, avant, place] = [new Float32Array(3 * N), new Float32Array(3 * N), new Float32Array(3 * N)]
  /** Sa forme à plat, grand ouvert : ce que les mailles laissent au plus. */
  const [a, r] = [new Float32Array(N), new Float32Array(N)]
  for (let rang = 1; rang <= RANGS; rang++) for (let k = 0; k < TOUR; k++) [a[noeud(rang, k)], r[noeud(rang, k)]] = [angle(rang, k), rang / RANGS]
  const long = brins.map(({ a: i, b: j }) => FILET.rayon[1] * Math.hypot(r[i]! * Math.cos(a[i]!) - r[j]! * Math.cos(a[j]!), r[i]! * Math.sin(a[i]!) - r[j]! * Math.sin(a[j]!)))
  /** De combien chaque nœud reste au-dessus du sol : des plis, le bord à plat. */
  const pli = new Float32Array(N)

  let sorts: number[] = []
  let [reste, depuis, dort] = [0, 0, false]
  const coeur = new THREE.Vector3()
  const [axe, u, v, p, q] = Array.from({ length: 5 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]

  /** Montre ce que le calcul a fait. */
  function montrer() {
    coeur.fromArray(ici)
    for (let i = 0; i < 3 * N; i++) place[i] = ici[i]! - ici[i % 3]!
    poser(place)
  }

  /** Sort un nœud de ce où il est entré, par la face la plus proche ; il y frotte. */
  function buter(i: number, boites: readonly Boite[]) {
    p.fromArray(ici, 3 * i)
    for (const { centre, demi, tour, inverse } of boites) {
      q.copy(p).sub(centre).applyQuaternion(inverse)
      const [ex, ey, ez] = [demi.x + 0.02 - Math.abs(q.x), demi.y + pli[i]! - Math.abs(q.y), demi.z + 0.02 - Math.abs(q.z)]
      if (ex <= 0 || ey <= 0 || ez <= 0) continue
      if (ey <= ex && ey <= ez) q.y += ey * Math.sign(q.y || 1)
      else if (ex <= ez) q.x += ex * Math.sign(q.x || 1)
      else q.z += ez * Math.sign(q.z || 1)
      q.applyQuaternion(tour).add(centre)
      const pousse = v.copy(q).sub(p).normalize()
      const elan = u.copy(p).sub(axe.fromArray(avant, 3 * i))
      elan.addScaledVector(pousse, -elan.dot(pousse)).multiplyScalar(GLISSE)
      axe.copy(p.copy(q)).sub(elan).toArray(avant, 3 * i)
      p.toArray(ici, 3 * i)
    }
  }

  return {
    geometrie,
    /** Le cœur du filet : c'est là que se pose son maillage. */
    coeur,

    /** Un autre lancer : il ne s'ouvre jamais deux fois pareil. */
    lancer(tirage: Tirage) {
      sorts = Array.from({ length: 8 }, () => tirage() * 2 * Math.PI)
      const [s0, s1] = sorts as [number, number]
      for (let i = 0; i < N; i++) pli[i] = 0.02 + (r[i]! < 1 ? 0.09 * Math.max(0, Math.sin(2 * a[i]! + s0) + Math.sin(7 * r[i]! + 3 * a[i]! + s1) - 0.7) : 0)
    },

    /**
     * En l'air, `t` secondes après le lancer : le cœur en arrière, le bord et ses plombs devant, qui s'ouvre d'un côté avant l'autre, ondule et bascule vers le sol.
     * `rayon` : celui de la partie, qui prend le joueur. `sol` : il ne passe pas dessous.
     */
    voler(centre: Point, sens: Point, rayon: number, t: number, sol: number) {
      const [s0, s1, s2, s3, s4, s5] = sorts as [number, number, number, number, number, number]
      const ouvert = (rayon - FILET.rayon[0]) / (FILET.rayon[1] - FILET.rayon[0])
      axe.set(...sens)
      axe.y -= 2.2 * ouvert
      axe.normalize()
      u.set(axe.z, 0, -axe.x)
      if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
      u.normalize()
      v.crossVectors(axe, u)
      for (let i = 0; i < N; i++) {
        const [ai, ri] = [a[i]!, r[i]!]
        // Chaque côté s'ouvre à son heure, et le bord a des lobes : jamais un rond.
        const cote = 1 + 0.17 * Math.sin(2 * ai + s0) + 0.1 * Math.sin(3 * ai + s1) + 0.05 * Math.sin(5 * ai + s2)
        const part = Math.min(1, Math.max(0, 1.5 * ouvert - 0.25 - 0.25 * Math.sin(ai + s3)))
        const large = rayon * ri * cote * (0.5 + 0.45 * part)
        const creuse = (0.75 - 0.35 * ouvert) * rayon * (ri * ri - 0.6)
        const onde = rayon * ri * ri * (0.13 * Math.sin(3 * ai + s4 + 9 * t) + 0.07 * Math.sin(5 * ai + s5 - 13 * t))
        const tourne = ai + TOURNE * t + 0.5 * (1 - ri) // le cœur tourne en avance, les mailles se tordent
        const [c, s, fond] = [large * Math.cos(tourne), large * Math.sin(tourne), creuse + onde]
        for (let k = 0; k < 3; k++) ici[3 * i + k] = centre[k]! + u.getComponent(k) * c + v.getComponent(k) * s + axe.getComponent(k) * fond
        ici[3 * i + 1] = Math.max(sol + 0.03, ici[3 * i + 1]!)
      }
      montrer()
    },

    /** La partie ne le tient plus : il tombe d'où il est, avec un peu de son élan. Rien n'en reste derrière un mur. */
    lacher(sens: Point, boites: readonly Boite[]) {
      ;[reste, depuis, dort] = [0, 0, false]
      const [s0, s1] = sorts as [number, number]
      for (let k = 0; k < 3; k++) ici[k] = ici[k]! - 0.06 * sens[k]!
      const de = new THREE.Vector3().fromArray(ici)
      for (let i = 0; i < N; i++) {
        p.fromArray(ici, 3 * i).sub(de)
        let part = 1
        for (const boite of i ? boites : []) {
          const [entre, sort] = percer(boite, de, p)
          if (entre > 0 && entre < sort) part = Math.min(part, entre)
        }
        p.multiplyScalar(part * (part < 1 ? 0.95 : 1)).add(de).toArray(ici, 3 * i)
        const force = ELAN * FILET.vitesse * (1 + r[i]! * (0.4 * Math.sin(a[i]! + s0) + 0.3 * Math.sin(3 * a[i]! + s1)))
        const vers = u.fromArray(ici, 3 * i).sub(de).setY(0).normalize().multiplyScalar(OUVRE * r[i]! * (1 + 0.5 * Math.sin(2 * a[i]! + s1)))
        for (let k = 0; k < 3; k++) avant[3 * i + k] = ici[3 * i + k]! - (force * sens[k]! + vers.getComponent(k)) * PAS
      }
      montrer()
    },

    /** Ce qui le portait a disparu : il retombe. */
    reveiller() {
      ;[depuis, dort] = [0, false]
    },

    /** Il tombe, et suit son cœur si on le tire : `serre`, de 1 à 0, le ramasse sur lui-même. */
    tomber(ecoule: number, boites: readonly Boite[], tire: THREE.Vector3 | null, serre = 1) {
      if (tire) dort = false
      if (dort) return
      reste = Math.min(reste + ecoule, PAS_AU_PLUS * PAS)
      depuis = tire ? 0 : depuis + ecoule
      let bouge = 0
      const [dx, dy, dz] = tire ? [tire.x - ici[0]!, tire.y - ici[1]!, tire.z - ici[2]!] : [0, 0, 0]
      const pas = Math.floor(reste / PAS + 1e-6)
      reste -= pas * PAS
      for (let n = 0; n < pas; n++) {
        for (let i = 0; i < 3 * N; i++) {
          const d = (ici[i]! - avant[i]!) * 0.985
          avant[i] = ici[i]!
          ici[i] = ici[i]! + d - (i % 3 === 1 ? GRAVITE * PAS * PAS : 0)
          bouge = Math.max(bouge, Math.abs(d))
        }
        for (let tour = 0; tour < REPRISES; tour++) {
          if (tire) for (let k = 0; k < 3; k++) ici[k] = avant[k] = tire.getComponent(k) - [dx, dy, dz][k]! * (1 - (n + 1) / pas)
          brins.forEach(({ a: i, b: j }, b) => {
            const [x, y, z] = [ici[3 * j]! - ici[3 * i]!, ici[3 * j + 1]! - ici[3 * i + 1]!, ici[3 * j + 2]! - ici[3 * i + 2]!]
            const [l, plein] = [Math.hypot(x, y, z) || 1e-6, long[b]! * serre]
            // Une corde ne pousse pas ; trop ramassée, elle fait pourtant un pli.
            const ecart = l > plein ? (l - plein) / l : l < 0.5 * plein ? (0.03 * (l - 0.5 * plein)) / l : 0
            if (!ecart) return
            const [mi, mj] = tire && i === 0 ? [0, 1] : [0.5, 0.5]
            for (const [k, d] of [[0, x], [1, y], [2, z]] as const) {
              ici[3 * i + k] = ici[3 * i + k]! + d * ecart * mi
              ici[3 * j + k] = ici[3 * j + k]! - d * ecart * mj
            }
          })
          // Aucun nœud plus loin du cœur que ses mailles ne le permettent : tiré d'un coup, il ne s'étire pas.
          for (let i = 1; i < N; i++) {
            const [x, y, z] = [ici[3 * i]! - ici[0]!, ici[3 * i + 1]! - ici[1]!, ici[3 * i + 2]! - ici[2]!]
            const trop = (1.08 * FILET.rayon[1] * r[i]! * serre) / (Math.hypot(x, y, z) || 1e-6)
            if (trop < 1) [ici[3 * i], ici[3 * i + 1], ici[3 * i + 2]] = [ici[0]! + x * trop, ici[1]! + y * trop, ici[2]! + z * trop]
          }
        }
        for (let i = tire ? 1 : 0; i < N; i++) buter(i, boites)
      }
      if (pas) montrer()
      dort = !tire && (depuis > REPOS || (depuis > 1 && pas > 0 && bouge < 2e-4))
    },
  }
}
export type Toile = ReturnType<typeof creerToile>
