import { expect, test } from 'vitest'
import { aigus, energie, niveau, souffle, traine } from './mesures.ts'

const F = 48000
const sinus = (hertz: number, duree = 1, force = 0.5) => Float32Array.from({ length: duree * F }, (_, i) => force * Math.sin((2 * Math.PI * hertz * i) / F))

test('niveau : une sinusoïde pleine est à −3 dB, moitié moins forte à −9 dB ; la fenêtre trouve le passage fort', () => {
  expect(niveau(sinus(1000, 1, 1), F)).toBeCloseTo(-3.01, 1)
  expect(niveau(sinus(1000), F)).toBeCloseTo(-9.03, 1)
  const bref = new Float32Array(2 * F)
  bref.set(sinus(1000, 0.4), F)
  expect(niveau(bref, F, 0.4)).toBeCloseTo(-9.03, 1)
  expect(niveau(bref, F)).toBeLessThan(-15)
})

test('traîne : un son qui perd 60 dB par seconde met deux tiers de seconde à en perdre 40', () => {
  const s = sinus(1000, 2).map((v, i) => v * 10 ** ((-3 * i) / F))
  expect(traine(s, F)).toBeGreaterThan(0.62)
  expect(traine(s, F)).toBeLessThan(0.7)
})

test('aigus : garde ce qui est au-dessus de la coupure, enlève ce qui est dessous', () => {
  expect(niveau(aigus(sinus(8000), F, 2000), F)).toBeCloseTo(-9.03, 0)
  expect(niveau(aigus(sinus(200), F, 2000), F)).toBeLessThan(-60)
})

test('souffle : de 5 à 95 % de l’énergie ; énergie : dix fois moins fort, 20 dB de moins', () => {
  const s = new Float32Array(F)
  s.fill(0.5, 1000, 1000 + 0.2 * F)
  expect(souffle(s, F)).toBeCloseTo(0.18, 2)
  expect(energie(s) - energie(s.map((v) => v / 10))).toBeCloseTo(20)
})
