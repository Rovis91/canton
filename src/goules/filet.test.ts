import { expect, test } from 'vitest'
import { FILET } from '../partie/filet.ts'
import { auFilet, RAMENE, tresser } from './filet.ts'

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

test('le filet ouvert : rayon 1, son bord devant, ses normales de longueur 1 ; sa corde, longue de 1', () => {
  const filet = tresser([1, 2], [3, 4], [0.5, 0.5])
  filet.computeBoundingBox()
  expect(filet.boundingBox!.max.x).toBeCloseTo(1, 1)
  expect(filet.boundingBox!.min.z).toBeCloseTo(-0.5, 1)
  const normales = filet.getAttribute('normal')
  for (let i = 0; i < normales.count; i++) expect(Math.hypot(normales.getX(i), normales.getY(i), normales.getZ(i))).toBeCloseTo(1, 4)
  const corde = tresser([1, 2], [3, 4], [0.5, 0.5], true)
  corde.computeBoundingBox()
  expect([corde.boundingBox!.min.z, corde.boundingBox!.max.z].map((z) => Math.round(z * 100) / 100)).toEqual([0, 1])
})
