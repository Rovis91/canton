import { expect, test } from 'vitest'
import fichier from './arcade.glb?inline'
import description from '../partie/module-arcade.json'
import { GRILLE } from '../partie/decor.ts'
import { boiteGlb } from './glb.ts'

const octets = Uint8Array.from(atob(fichier.slice(fichier.indexOf(',') + 1)), (c) => c.charCodeAt(0))

test('le module d’arcade mesure 4 m × 4 m × 4 m, posé au sol', () => {
  const { min, max } = boiteGlb(octets.buffer)
  // Le fichier stocke des nombres à simple précision : on compare au millimètre.
  expect(max.map((v, i) => Math.round((v - min[i]!) * 1000))).toEqual([4000, 4000, 4000])
  expect(min.map((v) => Math.round(v * 1000))).toEqual([-2000, 0, -2000])
})

test('le fichier a les dimensions de la description du module', () => {
  const { min, max } = boiteGlb(octets.buffer)
  for (const axe of [0, 1, 2]) {
    expect(min[axe]).toBeCloseTo(Math.min(...description.blocs.map((b) => b.centre[axe]! - b.taille[axe]! / 2)), 3)
    expect(max[axe]).toBeCloseTo(Math.max(...description.blocs.map((b) => b.centre[axe]! + b.taille[axe]! / 2)), 3)
  }
  expect(description.cote).toBe(GRILLE)
})

test('les sommets du fichier sont les coins des blocs de la description, et rien d’autre', () => {
  const mm = (p: number[]) => p.map((v) => Math.round(v * 1000)).join(' ')
  const coins = description.blocs.flatMap((b) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) => mm(b.centre.map((c, axe) => c + (((n >> axe) & 1) - 0.5) * b.taille[axe]!))),
  )
  expect(new Set(boiteGlb(octets.buffer).sommets.map(mm))).toEqual(new Set(coins))
})

test('un fichier qui n’est pas un GLB, ou un GLB tronqué, est refusé', () => {
  expect(() => boiteGlb(new Uint8Array(32).buffer)).toThrow('GLB')
  expect(() => boiteGlb(new ArrayBuffer(0))).toThrow('GLB')
  expect(() => boiteGlb(octets.buffer.slice(0, 1000))).toThrow('GLB')
})
