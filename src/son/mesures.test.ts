import { expect, test } from 'vitest'
import { aigus, niveau, retourNet, sousLeDirect, traine } from './mesures.ts'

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

test('retour net : trouvé quand un second claquement arrive au bon moment, absent sinon', () => {
  const bruit = (retour: boolean) => {
    const s = Float32Array.from({ length: F }, (_, i) => 0.01 * (((i * 16807) % 101) / 50 - 1))
    s[1000] = 1
    if (retour) for (let i = 0; i < 500; i++) s[1000 + 0.19 * F + i] = 0.2
    return s
  }
  expect(retourNet(bruit(true), F, 0.19)).toBeGreaterThan(10)
  expect(Math.abs(retourNet(bruit(false), F, 0.19))).toBeLessThan(2)
})

test('écho sous le coup : un claquement suivi d’un retour dix fois plus faible le dépasse de 20 dB', () => {
  const s = new Float32Array(F)
  s[1000] = 1
  s[1000 + 0.1 * F] = 0.1
  expect(sousLeDirect(s, F)).toBeCloseTo(20)
})
