// L'œil qui s'habitue : fermé au jour, ouvert à l'ombre, plus lent à s'ouvrir qu'à se fermer.
import { expect, test } from 'vitest'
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
