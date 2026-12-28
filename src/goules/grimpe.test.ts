import { expect, test } from 'vitest'
import type { Volume } from '../partie/decor.ts'
import { PAS } from '../partie/pas.ts'
import { escalade, grimper } from './grimpe.ts'

const MUR: Volume = { centre: [1, 2, 0], taille: [1, 4, 10] }
const AUTRE: Volume = { centre: [-1.5, 2, 0], taille: [1, 4, 10] }
const monte: [number, number, number] = [0, 2.8 * PAS, 0]

test('il tient le mur le plus proche, tourné vers lui, et le garde tant qu’il est à portée', () => {
  const e = escalade()
  expect(grimper(e, [0, 1, 0], monte, false, [AUTRE, MUR])).toEqual({ nom: 'grimpe', vitesse: expect.closeTo(2.8), distance: expect.closeTo(0.5) })
  expect(e.vers).toEqual([1, 0])
  grimper(e, [-0.4, 1, 0], monte, false, [AUTRE, MUR]) // l’autre est maintenant plus près
  expect(e.vers).toEqual([1, 0])
})

test('sans mur à hauteur de ses mains, il grimpe où il est ; sur la crête, il court', () => {
  const e = escalade()
  expect(grimper(e, [0, 4.2, 0], monte, false, [MUR])).toMatchObject({ nom: 'grimpe', distance: null })
  expect(e.trouve).toBe(false) // il garde son cap
  expect(grimper(escalade(), [0, 4, 0], [0.05, 0, 0], false, [MUR])).toBeNull()
})

test('il descend à reculons, tombe quand on le touche ou qu’il va trop vite, et ne se rattrape pas', () => {
  const descend: [number, number, number] = [0, -2.8 * PAS, 0]
  expect(grimper(escalade(), [0, 2, 0], descend, false, [MUR])).toMatchObject({ nom: 'grimpe', vitesse: expect.closeTo(-2.8) })
  expect(grimper(escalade(), [0, 2, 0], [0, -5 * PAS, 0], false, [MUR])!.nom).toBe('tombe')
  const e = escalade()
  expect(grimper(e, [0, 2, 0], [0, -0.1 * PAS, 0], true, [MUR])!.nom).toBe('tombe')
  expect(grimper(e, [0, 1.9, 0], [0, -1 * PAS, 0], false, [MUR])!.nom).toBe('tombe')
})
