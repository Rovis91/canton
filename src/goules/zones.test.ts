import { expect, test } from 'vitest'
import type { Triplet } from './chute.ts'
import { toucher } from './zones.ts'

const goule = { type: 'goule', x: 2, pieds: 1, z: 10 } as const
/** Un tir vers +z depuis 5 m, qui passe à cette hauteur au-dessus des pieds et à cette distance de l'axe. */
const tir = (hauteur: number, cote = 0, cylindre: number | null = 4.6, tete?: Parameters<typeof toucher>[4]) => toucher(goule, [2 + cote, 1 + hauteur, 5], [0, 0, 1], cylindre, tete)

test('chaque hauteur et chaque côté a sa zone', () => {
  expect(tir(1.35)?.zone).toBe('tete')
  expect(tir(1.1)).toEqual({ distance: 4.6, zone: 'buste' })
  expect(tir(1.1, 0.3)?.zone).toBe('bras')
  expect(tir(1.1, -0.3)?.zone).toBe('bras')
  expect(tir(0.4)?.zone).toBe('jambes')
  expect(tir(0.4, 0.3)?.zone).toBe('jambes')
  expect(tir(1.1, 0.6, null)).toBeNull()
})

test('la tête se juge là où elle est dessinée, même hors du cylindre', () => {
  const tete = { ecart: [0.55, 1.2, 0] as Triplet, rayon: 0.16 }
  const touche = tir(1.2, 0.55, null, tete)
  expect(touche?.zone).toBe('tete')
  expect(touche?.distance).toBeCloseTo(5 - 0.16)
  expect(tir(1.35, 0, 4.6, tete)?.zone).toBe('buste')
  // Derrière le tireur, elle ne compte pas.
  expect(toucher(goule, [2.55, 2.2, 15], [0, 0, 1], null, tete)).toBeNull()
})

test('un tir plongeant se juge là où il passe dans l’axe du corps, pas là où il entre dans le cylindre', () => {
  // De 3 m au-dessus de ses pieds, vers son bassin : le rayon entre à hauteur de poitrine.
  const [dy, dz] = [-2.4, 2]
  const l = Math.hypot(dy, dz)
  expect(toucher(goule, [2, 4, 8], [0, dy / l, dz / l], 1.6 * (l / 2))?.zone).toBe('jambes')
})
