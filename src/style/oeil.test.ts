// L'œil qui s'habitue : fermé au jour, ouvert à l'ombre, plus lent à s'ouvrir qu'à se fermer.
import { expect, test } from 'vitest'
import { jourAutour } from './images.ts'
import { habituer } from './matiere.ts'
import style from './style.json'

const { plus } = style.shader.oeil

test('dehors l’image n’est pas éclaircie, dans une salle elle l’est, jamais au-delà du plafond', () => {
  expect(habituer(1, 0.8, Infinity)).toBe(1)
  expect(habituer(1, 0.05, Infinity)).toBeGreaterThan(2.5)
  expect(habituer(1, 0, Infinity)).toBe(plus)
})

test('en pause rien ne bouge ; on s’habitue moins vite à l’ombre qu’au jour', () => {
  expect(habituer(2, 0.8, 0)).toBe(2)
  const entrer = (habituer(1, 0.001, 0.5) - 1) / (plus - 1)
  const sortir = (plus - habituer(plus, 0.8, 0.5)) / (plus - 1)
  expect(entrer).toBeGreaterThan(0.1)
  expect(sortir).toBeGreaterThan(entrer * 1.5)
})

test('dos au mur d’une salle noire, la rue claire de l’autre côté ne referme pas l’œil', () => {
  const rue = (i: number) => (i >= 3 ? 0.8 : 0.02) // la salle à gauche, la rue à partir de la colonne 3
  expect(jourAutour(rue, 2, 2, 6, 6)).toBe(0.02)
  expect(jourAutour(rue, 3, 2, 6, 6)).toBe(0.8)
  expect(jourAutour(rue, 0, 0, 6, 6)).toBe(0.02)
})

test('dans un coin, où cinq sondes sur neuf sont dehors, l’œil reste ouvert ; dehors, un renfoncement sombre ne l’ouvre pas', () => {
  const coin = (i: number, j: number) => (i >= 3 || j >= 3 ? 0.8 : 0.02)
  expect(jourAutour(coin, 2, 2, 6, 6)).toBe(0.02)
  expect(jourAutour((i, j) => 0.82 - coin(i, j), 2, 2, 6, 6)).toBeCloseTo(0.8)
})
