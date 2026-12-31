import { expect, test } from 'vitest'
import { composer } from './musique.ts'

test('la musique de l’accueil s’entend sans saturer, sans trou, et boucle sans claquer', () => {
  const f = 8000
  const travail = composer(f)
  let pas = travail.next()
  while (!pas.done) pas = travail.next()
  const boucle = pas.value
  const force = (de: number, a: number) => Math.sqrt(boucle.subarray(de, a).reduce((s, v) => s + v * v, 0) / (a - de))
  expect(boucle.length / f).toBeGreaterThan(50)
  expect(boucle.every((v) => Math.abs(v) <= 0.91)).toBe(true)
  for (let i = 0; i + 3 * f < boucle.length; i += 3 * f) expect(force(i, i + 3 * f), `à ${i / f} s`).toBeGreaterThan(0.01)
  // La couture ne saute pas plus que le reste.
  let saut = 0
  for (let i = 1; i < boucle.length; i++) saut = Math.max(saut, Math.abs(boucle[i]! - boucle[i - 1]!))
  expect(Math.abs(boucle[0]! - boucle.at(-1)!)).toBeLessThanOrEqual(saut)
})
