import * as THREE from 'three'
import { expect, test } from 'vitest'
import { FILET } from '../partie/filet.ts'
import { creerTirage } from './tirage.ts'
import { creerChaine, creerCorde, creerToile, dessous, enBoite, type Boite, type Toile } from './toile.ts'

const SOL = enBoite({ centre: [0, -0.5, 0], taille: [40, 1, 40] })
const [EN_AVANT, OUVERT] = [[0, 0, 1], FILET.rayon[1]] as const
const nouvelle = (graine = 1) => {
  const toile = creerToile([1, 2], [3, 4], [0.5, 0.5], creerTirage(9))
  toile.lancer(creerTirage(graine))
  return toile
}
/** Où est chaque sommet dans le quartier ; `bord` : ceux de la corde claire et des plombs. */
function sommets({ geometrie, coeur }: Toile, bord = false) {
  const [position, etoffe] = [geometrie.getAttribute('position'), geometrie.getAttribute('uv2')]
  return Array.from({ length: position.count }, (_, i) => i).filter((i) => !bord || etoffe.getX(i) === 3).map((i) => new THREE.Vector3().fromBufferAttribute(position as THREE.BufferAttribute, i).add(coeur))
}
const lancee = (graine: number, boites: Boite[], point: [number, number, number] = [0, 0.9, 0]) => {
  const toile = nouvelle(graine)
  for (let t = 0; t < 0.6; t += 1 / 60) toile.voler([0, 1.2, point[2] - (0.6 - t) * FILET.vitesse], EN_AVANT, Math.min(OUVERT, 0.4 + 3 * t), t, 0)
  toile.voler(point, EN_AVANT, OUVERT, 0.6, 0)
  toile.lacher(EN_AVANT, boites)
  return toile
}
const tomber = (toile: Toile, boites: Boite[], secondes = 3) => {
  for (let t = 0; t < secondes; t += 1 / 60) toile.tomber(1 / 60, boites, null)
}

test('en l’air, il a du volume, tient à peu près dans le rayon qui prend le joueur, et change de forme', () => {
  const toile = nouvelle()
  toile.voler([0, 5, 0], EN_AVANT, OUVERT, 0.5, 0)
  const [avant, taille] = [sommets(toile), new THREE.Box3().setFromPoints(sommets(toile)).getSize(new THREE.Vector3())]
  expect(Math.min(taille.x, taille.y, taille.z)).toBeGreaterThan(0.6)
  expect(Math.max(...sommets(toile).map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(OUVERT * 1.4)
  toile.voler([0, 5, 0], EN_AVANT, OUVERT, 0.6, 0)
  expect(Math.max(...sommets(toile).map((p, i) => p.distanceTo(avant[i]!)))).toBeGreaterThan(0.2)
  const normales = toile.geometrie.getAttribute('normal')
  for (let i = 0; i < normales.count; i++) expect(Math.hypot(normales.getX(i), normales.getY(i), normales.getZ(i))).toBeCloseTo(1, 4)
})

test('par terre, il est posé, en tas irrégulier et jamais deux fois le même, puis il ne bouge plus', () => {
  const bords = [1, 2, 3].map((graine) => {
    const toile = lancee(graine, [SOL])
    tomber(toile, [SOL])
    const tous = sommets(toile)
    expect(Math.min(...tous.map((p) => p.y))).toBeGreaterThan(-0.03)
    expect(Math.max(...tous.map((p) => p.y))).toBeLessThan(0.45)
    const bord = sommets(toile, true)
    const loin = bord.map((p) => Math.hypot(p.x - toile.coeur.x, p.z - toile.coeur.z))
    expect(Math.max(...loin), 'étalé').toBeGreaterThan(0.8)
    expect(Math.min(...loin) / Math.max(...loin), 'pas un rond').toBeLessThan(0.7)
    tomber(toile, [SOL], 4)
    const fige = sommets(toile)
    tomber(toile, [SOL], 1)
    expect(sommets(toile)).toEqual(fige)
    return bord.map((p) => p.sub(toile.coeur))
  })
  for (const [a, b] of [[0, 1], [1, 2]] as const) expect(Math.max(...bords[a]!.map((p, i) => p.distanceTo(bords[b]![i]!)))).toBeGreaterThan(0.3)
})

test('un mur l’arrête : rien n’en reste de l’autre côté', () => {
  const mur = enBoite({ centre: [0, 1.5, 0.15], taille: [10, 3, 0.3] })
  const toile = lancee(4, [SOL, mur], [0, 0.9, 0])
  for (let i = 0; i < 120; i++) {
    toile.tomber(1 / 60, [SOL, mur], null)
    expect(Math.max(...sommets(toile).map((p) => p.z)), `image ${i}`).toBeLessThan(0.1)
  }
})

test('tiré par le cœur, il suit sans s’étirer, et se ramasse dans la main', () => {
  const toile = lancee(5, [SOL])
  tomber(toile, [SOL], 1)
  const [de, tire] = [toile.coeur.clone(), new THREE.Vector3()]
  for (let i = 1; i <= 100; i++) {
    toile.tomber(1 / 60, [SOL], tire.set(de.x, 0.1, de.z - (i / 100) ** 1.5 * 9), i < 60 ? 1 : 1 - (0.7 * (i - 60)) / 40)
    expect(toile.coeur.distanceTo(tire), `image ${i}`).toBeLessThan(1e-3)
    expect(Math.max(...sommets(toile).map((p) => p.distanceTo(tire))), `image ${i}`).toBeLessThan(1.8)
  }
  expect(Math.max(...sommets(toile).map((p) => p.distanceTo(tire)))).toBeLessThan(0.8)
})

test('la corde va d’un bout à l’autre et pend sans passer sous le plus bas', () => {
  const { geometrie, pendre } = creerCorde([1, 2], [0.5, 0.5])
  pendre(new THREE.Vector3(3, 0.1, 0), new THREE.Vector3(3, 1.3, 6), 0.5)
  geometrie.computeBoundingBox()
  const { min, max } = geometrie.boundingBox!
  expect([min.z, max.z, max.y].map((v) => Math.round(v * 10) / 10)).toEqual([0, 6, 1.2])
  expect(min.y).toBeGreaterThan(-0.05)
})

test('la chaîne va de la main au crochet, qu’elle soit courte, longue ou d’aplomb, sans dépasser derrière la main', () => {
  const { geometrie, tendre } = creerChaine([1, 2], [0.5, 0.5])
  const place = geometrie.getAttribute('position') as THREE.BufferAttribute
  for (const [a, axe] of [[[0, 0, 0.1], 'z'], [[0, 0, 6], 'z'], [[0, 0, 40], 'z'], [[0, 5, 0], 'y']] as const) {
    tendre(new THREE.Vector3(1, 1, 1), new THREE.Vector3(1 + a[0], 1 + a[1], 1 + a[2]), 0)
    const { min, max } = new THREE.Box3().setFromBufferAttribute(place)
    const loin = Math.max(...a)
    expect(Number.isFinite(min.length() + max.length())).toBe(true)
    expect(max[axe]).toBeGreaterThan(loin)
    expect(max[axe]).toBeLessThan(loin + 0.15)
    expect(min[axe]).toBeGreaterThan(-0.15)
  }
  for (const loin of [1, 0.12, 0.01, 0]) {
    tendre(new THREE.Vector3(), new THREE.Vector3(0, 0, loin), 0.4)
    const { min, max } = new THREE.Box3().setFromBufferAttribute(place)
    expect(Math.max(max.length(), min.length()), `crochet à ${loin} m`).toBeLessThan(1.3)
  }
})

test('ce qui porte un point : le dessus le plus proche sous lui, une rampe comprise', () => {
  const rampe = enBoite({ centre: [0, 0, 0], taille: [10, 0.2, 2], pente: 0.46 })
  expect(dessous([SOL, enBoite({ centre: [0, 0.5, 0], taille: [1, 1, 1] })], new THREE.Vector3(0, 1.5, 0))).toBeCloseTo(1)
  expect(dessous([SOL, rampe], new THREE.Vector3(1, 1.5, 0))).toBeCloseTo(Math.tan(0.46) + 0.1 / Math.cos(0.46))
  expect(dessous([SOL], new THREE.Vector3(0, 5, 0))).toBeNull()
})
