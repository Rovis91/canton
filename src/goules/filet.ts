// Le filet du pêcheur : ses deux gestes selon le temps passé, où est son filet pendant ce temps, et ce que son corps ne porte pas :
// le filet en l'air, ou qu'il ramène au sol.
import * as THREE from 'three'
import { FILET } from '../partie/filet.ts'

/** Où est le filet qu'il porte ; `rien` : il l'a lancé. */
export type Porte = 'epaule' | 'main' | 'rien'

/** Dans son mouvement `reprise`, à 30 images par seconde (outils/blender/lanceur.py) : le filet part, il l'a ramené dans sa main, il le remet sur l'épaule. */
const [LANCE, NOUE, EPAULE] = [12, 68, 102].map((image) => image / 30) as [number, number, number]
/** Le bras part tant de secondes avant que la partie ne lâche le filet : les deux se quittent ensemble. */
const ELAN = 0.2

/** Ce qu'il fait `t` secondes après le début de ce geste : le mouvement, l'instant où y entrer, sa cadence, et où est son filet. */
export function auFilet(geste: 'balance' | 'reprise', t: number): { nom: 'balance' | 'reprise'; depuis: number; cadence: number; filet: Porte } {
  const avant = FILET.balance - ELAN
  if (geste === 'balance' && t < avant) return { nom: 'balance', depuis: (t * FILET.balance) / avant, cadence: FILET.balance / avant, filet: 'main' }
  if (geste === 'balance') return { nom: 'reprise', depuis: ((t - avant) * LANCE) / ELAN, cadence: LANCE / ELAN, filet: 'main' }
  const la = LANCE + t
  return { nom: 'reprise', depuis: la, cadence: 1, filet: la < NOUE ? 'rien' : la < EPAULE ? 'main' : 'epaule' }
}
/** Secondes qu'il met à ramener le filet du sol à sa main. */
export const RAMENE = NOUE - LANCE
/** La cadence de sa reprise quand son filet a pris le joueur : il tire sur une corde tendue, sans rien ramener ; puis, le joueur libre, il se dépêche. */
export const PRIS = { tient: 0.3, libre: 2 }

/** Le filet ouvert, de rayon 1 : le cœur en arrière, le bord et ses plombs vers +z. `corde`, `bord` : le rang de matière et de teinte des mailles, et de la corde claire du bord avec ses plombs, pour qu'il se voie sur le gris comme dans le noir d'un hangar ; `creux` : un point de l'image des creux. `seule` : rien que la corde qui le tient, longue de 1 vers +z. */
export function tresser(corde: [number, number], bord: [number, number], creux: [number, number], seule = false): THREE.BufferGeometry {
  const [MAILLES, RANGS, LARGE] = [20, 8, 0.009]
  const [position, normal, uv, uv2, triangles] = [[], [], [], [], []] as [number[], number[], number[], number[], number[]]
  const lieu = (rang: number, a: number) => {
    const r = 0.06 + 0.94 * (rang / RANGS)
    // Le bord ondule : un filet qui s'ouvre n'est pas une assiette.
    a += 0.05 * Math.sin(7 * a + 3 * rang) * (1 - rang / RANGS)
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0.5 * (r * r - 1) + 0.05 * r * Math.sin(3 * a + 1) + 0.03 * r * Math.sin(5 * a))
  }
  const point = (p: THREE.Vector3, n: THREE.Vector3, matiere: [number, number]) => {
    position.push(...p.toArray())
    normal.push(...n.toArray())
    uv.push(p.x, p.y)
    uv2.push(...matiere)
    return position.length / 3 - 1
  }
  const brin = (a: THREE.Vector3, b: THREE.Vector3, matiere = corde, dehors = new THREE.Vector3(0, 0, 1)) => {
    const large = matiere === bord ? 1.6 * LARGE : LARGE
    const cote = b.clone().sub(a).cross(dehors).setLength(large)
    // Deux rubans en croix : la corde garde son épaisseur, d'où qu'on la voie.
    for (const [ecart, face] of [[cote, dehors], [dehors.clone().multiplyScalar(large), cote.clone().normalize()]] as const) {
      const [p, q, r, s] = [a.clone().sub(ecart), a.clone().add(ecart), b.clone().add(ecart), b.clone().sub(ecart)].map((v) => point(v, face, matiere)) as [number, number, number, number]
      triangles.push(p, q, r, p, r, s)
    }
  }
  if (seule) brin(new THREE.Vector3(), new THREE.Vector3(0, 0, 1), corde, new THREE.Vector3(0, 1, 0))
  const pas = (2 * Math.PI) / MAILLES
  for (let k = 0; !seule && k < MAILLES; k++) {
    for (let rang = 0; rang < RANGS; rang++) for (const sens of [1, -1]) brin(lieu(rang, pas * (k + (rang % 2) / 2)), lieu(rang + 1, pas * (k + (rang % 2) / 2 + sens / 2)))
    const [a, b] = [pas * (k + (RANGS % 2) / 2), pas * (k + 1 + (RANGS % 2) / 2)]
    brin(lieu(RANGS, a), lieu(RANGS, b), bord)
    const grain = new THREE.IcosahedronGeometry(0.03, 1)
    const milieu = lieu(RANGS, a)
    for (let i = 0; i < grain.attributes.position!.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(grain.attributes.position as THREE.BufferAttribute, i)
      triangles.push(point(n.clone().multiply(new THREE.Vector3(1, 1, 1.5)).add(milieu), n.normalize(), bord))
    }
  }
  const partout = (...valeurs: number[]) => Array.from({ length: position.length / 3 }, () => valeurs).flat()
  const geometrie = new THREE.BufferGeometry().setIndex(triangles)
  for (const [nom, valeurs, taille] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['uv1', partout(...creux), 2], ['uv2', uv2, 2], ['color', partout(0, 0, 0.25, 0), 4]] as const)
    geometrie.setAttribute(nom, new THREE.Float32BufferAttribute(valeurs, taille))
  return geometrie
}
