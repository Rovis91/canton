import { expect, test } from 'vitest'
import { BUDGET, famille, peser, textePoids, traitementsDe } from './poids.ts'

const FICHIERS = [
  { nom: 'echantillon-B1cdEf_2.js', brut: 5_000_000, gzip: 1_800_000 },
  { nom: 'recast-AbCdEfGh.wasm', brut: 700_000, gzip: 200_000 },
  { nom: 'coin-a-AbCdEfGh.glb', brut: 400_000, gzip: 100_000 },
  // L'empreinte de Vite peut commencer par « a- » ou par « lumiere » : seule la longueur les départage.
  { nom: 'coin-a-CdEfGh.glb', brut: 900_000, gzip: 300_000 },
  { nom: 'coin-lumiere-AbCdEfGh.webp', brut: 220_000, gzip: 219_000 },
  { nom: 'goule-AbCdEfGh.glb', brut: 100_000, gzip: 30_000 },
  { nom: 'pave-AbCdEfGh.jpg', brut: 80_000, gzip: 79_000 },
  { nom: 'pompe-a-AbCdEfGh.wav', brut: 134_000, gzip: 120_000 },
  { nom: 'echantillon.html', brut: 2_300, gzip: 1_000 },
  { nom: 'licences.txt', brut: 10_000, gzip: 3_000 },
]

test('chaque fichier va dans sa famille et à ses traitements', () => {
  expect(FICHIERS.map((f) => famille(f.nom))).toEqual(['moteur', 'moteur', 'modeles', 'modeles', 'textures', 'modeles', 'textures', 'sons', 'page', 'page'])
  expect(FICHIERS.map((f) => traitementsDe(f.nom))).toEqual(['ABC', 'ABC', 'A', 'BC', 'C', 'ABC', 'BC', 'ABC', 'ABC', 'ABC'])
  expect(traitementsDe('coin-a.glb') + traitementsDe('coin.glb') + traitementsDe('coin-lumiere.webp')).toBe('ABCC')
})

test('familles, total, part de chaque traitement et rapport au budget', () => {
  const poids = peser(FICHIERS)
  expect(poids.familles.moteur).toEqual({ brut: 5_700_000, gzip: 2_000_000 })
  expect(poids.familles.modeles.gzip).toBe(430_000)
  expect(poids.familles.textures.gzip).toBe(298_000)
  expect(poids.familles.sons.gzip).toBe(120_000)
  expect(poids.familles.page.gzip).toBe(4_000)
  expect(poids.total.gzip).toBe(2_852_000)
  const commun = 2_000_000 + 30_000 + 120_000 + 4_000
  expect(poids.traitements.A.gzip).toBe(commun + 100_000)
  expect(poids.traitements.B.gzip).toBe(commun + 300_000 + 79_000)
  expect(poids.traitements.C.gzip).toBe(commun + 300_000 + 79_000 + 219_000)
  expect(poids.traitements.C.part).toBeCloseTo(poids.traitements.C.gzip / BUDGET)
  expect(BUDGET).toBe(15_000_000)
  expect(textePoids(poids)).toContain('Traitement A seul : 2,25 Mo, soit 15,0 % du budget')
})
