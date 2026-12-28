import { expect, test } from 'vitest'
import { FILET } from '../partie/filet.ts'
import { auFilet, RAMENE } from './filet.ts'

test('le filet quitte sa main à l’instant où la partie le lâche, et revient à la main puis à l’épaule avant la fin de la reprise', () => {
  const [fin, debut] = [auFilet('balance', FILET.balance - 1e-6), auFilet('reprise', 0)]
  expect(fin).toMatchObject({ nom: 'reprise', filet: 'main' })
  expect(fin.depuis).toBeCloseTo(debut.depuis, 3)
  expect(debut).toMatchObject({ nom: 'reprise', cadence: 1, filet: 'rien' })
  const portes = Array.from({ length: 81 }, (_, i) => auFilet('reprise', (i / 80) * FILET.reprise).filet)
  expect(portes.filter((ou, i) => ou !== portes[i - 1])).toEqual(['rien', 'main', 'epaule'])
  expect(auFilet('reprise', RAMENE + 0.01).filet).toBe('main')
})

test('il balance son filet tout le temps de l’avertissement, sans saut d’un mouvement à l’autre', () => {
  let avant = auFilet('balance', 0)
  expect(avant).toMatchObject({ nom: 'balance', depuis: 0, filet: 'main' })
  for (let t = 1 / 60; t < FILET.balance; t += 1 / 60) {
    const la = auFilet('balance', t)
    if (la.nom === avant.nom) expect(la.depuis - avant.depuis).toBeCloseTo(la.cadence / 60, 5)
    avant = la
  }
})
