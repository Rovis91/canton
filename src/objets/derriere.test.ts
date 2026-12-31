import { expect, test } from 'vitest'
import type { Boite, Pave } from '../partie/decor.ts'
import { TEMPLE } from '../partie/temple.ts'
import { MARGE, creerEcrans, estCache } from './derriere.ts'

const mur = (x: number, habit = 'enceinte'): Pave & { habit: string } => ({ type: 'mur', centre: [x, 2, 0], taille: [10, 4, 0.4], habit })
const boite = (x: number, y: number, z: number, d = 0.5): Boite => ({ min: [x - d, y - d, z - d], max: [x + d, y + d, z + d] })
const oeil = [0, 1.6, 10] as const

test('un mur plein cache ce qui est derrière lui, pas ce qui le dépasse, le borde ou se tient devant', () => {
  const ecrans = creerEcrans([mur(0)])
  expect(estCache(ecrans, oeil, boite(0, 1, -10))).toBe(true)
  expect(estCache(ecrans, oeil, boite(0, 8, -10))).toBe(false) // par-dessus
  expect(estCache(ecrans, oeil, boite(11, 1, -10))).toBe(false) // à côté
  expect(estCache(ecrans, oeil, boite(0, 1, 3))).toBe(false) // devant
  expect(estCache(ecrans, oeil, boite(0, 1, 0))).toBe(false) // à travers
  expect(estCache(ecrans, [0, 1.6, MARGE], boite(0, 1, -10))).toBe(false) // collé au mur, l'œil peut passer de l'autre côté
})

test('un mur troué ne cache rien ; deux murs bout à bout cachent comme un seul, pas de part et d’autre d’une porte', () => {
  const derriere = boite(5, 1, -10, 1)
  expect(estCache(creerEcrans([mur(0, 'mur-ruine'), mur(10, 'mur-ruine')]), [5, 1.6, 10], derriere)).toBe(false)
  expect(estCache(creerEcrans([mur(0), mur(10)]), [5, 1.6, 10], derriere)).toBe(true)
  expect(estCache(creerEcrans([mur(0), mur(12)]), [6, 1.6, 10], derriere)).toBe(false)
})

test('ce qu’il dit caché l’est de tout œil à moins de la marge, au hasard dans le temple', () => {
  const ecrans = creerEcrans(TEMPLE.dessin!)
  let graine = 7
  const h = (a: number, b: number) => a + (b - a) * (((graine = (graine * 16807) % 2147483647) - 1) / 2147483646)
  let caches = 0
  for (let n = 0; n < 20_000; n++) {
    const [o, b] = [[h(4, 96), h(1, 8), h(60, 208)] as [number, number, number], boite(h(4, 96), h(0, 8), h(10, 208), h(0.2, 3))]
    if (!estCache(ecrans, o, b)) continue
    caches++
    const [de, vers] = [o.map((v) => v + h(-MARGE, MARGE)), b.min.map((v, i) => h(v, b.max[i]!))]
    expect(ecrans.some(({ axe, ou, long, haut }) => {
      const t = (ou - de[axe]!) / (vers[axe]! - de[axe]!), k = axe ? 0 : 2
      const [p, y] = [de[k]! + t * (vers[k]! - de[k]!), de[1]! + t * (vers[1]! - de[1]!)]
      return t > 0 && t < 1 && p >= long[0] && p <= long[1] && y >= haut[0] && y <= haut[1]
    })).toBe(true)
  }
  expect(caches).toBeGreaterThan(2000)
})
