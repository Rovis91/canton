import { expect, test } from 'vitest'
import { GRENADE } from '../grenade/grenade.ts'
import { DIFFICULTES } from '../partie/difficulte.ts'
import { creerSecousse, forceDe } from './secousse.ts'

test('la secousse baisse avec la distance, s’arrête à 25 m, et plus tôt pour une petite explosion', () => {
  const forces = [0, 5, 12, 20, 24.9, 25, 60].map((loin) => forceDe(loin, GRENADE.rayon))
  expect(forces[0]).toBe(1)
  expect(forces).toEqual(forces.toSorted((a, b) => b - a))
  expect(forces[4]).toBeGreaterThan(0)
  expect(forces.slice(5)).toEqual([0, 0])
  expect(forceDe(1000, 1000)).toBe(0)
  expect(forceDe(12, DIFFICULTES.B.bidon.rayon)).toBeLessThan(forceDe(12, GRENADE.rayon))
})

test('des bidons en chaîne ne dépassent pas la plus forte secousse, qui s’éteint en moins d’une seconde', () => {
  const secousse = creerSecousse()
  for (let i = 0; i < 8; i++) secousse.frapper(2, 5)
  expect(secousse.passer(0)).toBe(1)
  expect(secousse.passer(0.3)).toBeGreaterThan(0)
  expect(secousse.passer(0.6)).toBe(0)
})
