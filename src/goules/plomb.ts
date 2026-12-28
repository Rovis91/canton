// Les plaques du soldat aux braises : la peau de son corps sans celles qu'il a perdues, et les feuilles de plomb qui tombent et restent par terre.
import * as THREE from 'three'
import { PLAQUES, type Plaque } from '../partie/boss.ts'

type Vecteur = [number, number, number]
/** De combien une feuille est jetée loin du corps, et vers le haut (m/s) : le plomb est lourd, elle tombe presque à ses pieds. */
const [JETEE, SAUT] = [0.9, 0.7]
const GRAVITE = 9.81

/** Prépare une peau taillée : `plaqueDe` dit de quelle plaque est chaque sommet. */
export const cuirasser = (peau: THREE.BufferGeometry, plaqueDe: (Plaque | null)[]) => Object.assign(peau.userData, { plaqueDe, entiere: peau.getIndex(), peaux: new Map<string, THREE.BufferGeometry>() })
interface Cuirasse { plaqueDe?: (Plaque | null)[]; entiere: THREE.BufferAttribute; peaux: Map<string, THREE.BufferGeometry> }

/** La même peau avec ces seules plaques : d'autres triangles, les mêmes sommets. */
export function neGarder(peau: THREE.BufferGeometry, plaques: readonly Plaque[]): THREE.BufferGeometry {
  const { plaqueDe, entiere, peaux } = peau.userData as Cuirasse
  if (!plaqueDe) return peau
  const cle = plaques.join()
  let neuve = peaux.get(cle)
  if (!neuve) {
    const garde = plaqueDe.map((plaque) => plaque === null || plaques.includes(plaque))
    neuve = new THREE.BufferGeometry().setIndex(Array.from(entiere.array).filter((_, i, tous) => garde[tous[i - (i % 3)]!]))
    for (const [nom, valeurs] of Object.entries(peau.attributes)) neuve.setAttribute(nom, valeurs)
    neuve.userData = peau.userData
    peaux.set(cle, neuve)
  }
  return neuve
}

/** Cette peau sans une des plaques qu'elle montre. */
export function sans(peau: THREE.BufferGeometry, plaque: Plaque): THREE.BufferGeometry {
  const { plaqueDe } = peau.userData as Cuirasse
  if (!plaqueDe) return peau
  const montrees = new Set(Array.from(peau.getIndex()!.array, (i) => plaqueDe[i]))
  return neGarder(peau, PLAQUES.filter((p) => p !== plaque && montrees.has(p)))
}

/** Les feuilles de cette plaque là où le corps les porte, une par os qui en tient : chacune son maillage, centré, et vers où elle regarde. */
export function detacher(peau: THREE.SkinnedMesh, plaque: Plaque, matiere: THREE.Material): { feuille: THREE.Mesh; face: THREE.Vector3 }[] {
  const { plaqueDe, entiere } = peau.geometry.userData as Cuirasse
  if (!plaqueDe) return []
  const attaches = peau.geometry.getAttribute('skinIndex')
  const parOs = new Map<number, number[]>()
  for (const i of entiere.array) if (plaqueDe[i] === plaque) parOs.set(attaches.getX(i), [...(parOs.get(attaches.getX(i)) ?? []), i])
  return [...parOs].map(([os, coins]) => {
    const sommets = [...new Set(coins)]
    const geometrie = new THREE.BufferGeometry().setIndex(coins.map((i) => sommets.indexOf(i)))
    for (const [nom, valeurs] of Object.entries(peau.geometry.attributes)) {
      if (nom.startsWith('skin')) continue
      // En nombres entiers dans le fichier : déplacée, elle n'y tiendrait plus.
      const copie = new THREE.BufferAttribute(new Float32Array(sommets.length * valeurs.itemSize), valeurs.itemSize)
      for (const [j, i] of sommets.entries()) for (let k = 0; k < valeurs.itemSize; k++) copie.setComponent(j, k, valeurs.getComponent(i, k))
      geometrie.setAttribute(nom, copie)
    }
    // Un seul os la tient (outils/blender/plomb.py) : elle prend sa pose d'un bloc.
    geometrie.applyMatrix4(peau.skeleton.bones[os]!.matrixWorld.clone().multiply(peau.skeleton.boneInverses[os]!).multiply(peau.bindMatrix))
    const normales = geometrie.getAttribute('normal')
    const [face, normale] = [new THREE.Vector3(), new THREE.Vector3()]
    for (let i = 0; i < normales.count; i++) face.add(normale.fromBufferAttribute(normales, i))
    geometrie.computeBoundingBox()
    const centre = geometrie.boundingBox!.getCenter(new THREE.Vector3())
    const feuille = new THREE.Mesh(geometrie.translate(-centre.x, -centre.y, -centre.z), matiere)
    feuille.position.copy(centre)
    return { feuille, face: face.normalize() }
  })
}

/** Sa chute, jusqu'au sol que `sous` trouve sous un point : jetée vers `vers`, elle finit à plat, sa face en l'air. Rend ce qui l'avance ; faux : elle ne bougera plus. */
export function lacher({ feuille, face, vers = face }: { feuille: THREE.Mesh; face: THREE.Vector3; vers?: THREE.Vector3 }, sous: (point: Vecteur) => { sol: number; dessous: THREE.Vector3 }): (ecoule: number) => boolean {
  const de = feuille.position.clone()
  const vitesse = new THREE.Vector3(vers.x, 0, vers.z).setLength(JETEE).setY(SAUT)
  // Où elle arrive : le plomb ne va pas loin.
  const { sol, dessous } = sous([de.x + vitesse.x / 2, de.y, de.z + vitesse.z / 2])
  const dessus = dessous.clone().negate()
  const couchee = new THREE.Quaternion().setFromUnitVectors(face, dessus)
  const [position, coin] = [feuille.geometry.getAttribute('position'), new THREE.Vector3()]
  let bas = 0
  for (let i = 0; i < position.count; i++) bas = Math.min(bas, coin.fromBufferAttribute(position, i).applyQuaternion(couchee).dot(dessus))
  const repos = sol - bas / dessus.y
  const duree = (SAUT + Math.sqrt(SAUT * SAUT + 2 * GRAVITE * Math.max(0, de.y - repos))) / GRAVITE
  vitesse.multiply(new THREE.Vector3(0.5 / duree, 1, 0.5 / duree)) // la durée de sa chute l'y mène
  const debout = feuille.quaternion.clone()
  let t = 0
  return (ecoule) => {
    t = Math.min(duree, t + ecoule)
    feuille.position.copy(de).addScaledVector(vitesse, t)
    feuille.position.y = t === duree ? repos : feuille.position.y - (GRAVITE / 2) * t * t
    feuille.quaternion.slerpQuaternions(debout, couchee, (t / duree) ** 2)
    return t < duree
  }
}
