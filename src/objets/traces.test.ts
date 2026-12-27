// Où se pose une tache de sang : sur la face touchée, jamais dans le vide.
import { expect, test } from 'vitest'
import type { Pave } from '../partie/decor.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { appui, surfaces } from './traces.ts'

const sol: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [10, 1, 10] }
const mur: Pave = { type: 'mur', centre: [0, 2, 3], taille: [4, 4, 0.4] }

test('le sol sous un point, la face du mur devant lui, rien hors de portée', () => {
  const dessous = appui([sol, mur], [1, 1.2, 1], [0, -1, 0], 4, 0.5)!
  expect([dessous.normale, dessous.rayon]).toEqual([[0, 1, 0], 0.5])
  expect(dessous.centre[1]).toBeCloseTo(0.02)
  const devant = appui([sol, mur], [1, 1.2, 1], [0, 0, 1], 2.5, 0.5)!
  expect(devant.normale).toEqual([0, 0, -1])
  expect(devant.centre[2]).toBeCloseTo(2.745, 3)
  expect(appui([sol, mur], [1, 1.2, 1], [0, 0, -1], 2.5, 0.5)).toBeNull()
})

test('au bord, la tache rentre dans la face ; trop étroite, elle ne se pose pas', () => {
  expect(appui([sol], [4.9, 1, 0], [0, -1, 0], 4, 0.5)!.centre[0]).toBeCloseTo(4.5)
  const marche: Pave = { type: 'marche', centre: [0, 0.5, 0], taille: [2, 1, 0.3] }
  expect(appui([marche], [0, 2, 0], [0, -1, 0], 4, 0.5)!.rayon).toBeCloseTo(0.15)
  expect(appui([{ ...marche, taille: [2, 1, 0.1] }], [0, 2, 0], [0, -1, 0], 4, 0.5)).toBeNull()
})

test('le quartier : une tache trouve le sol du départ', () => {
  const { x, z, pieds = 0 } = XIGUAN.depart
  expect(appui(surfaces(XIGUAN), [x, pieds + 1.2, z], [0, -1, 0], 4, 0.5)!.centre[1]).toBeCloseTo(pieds + 0.02)
})

test('un mur porte une tache ; ni un pilier, ni les galeries du pourtour, où elle flotterait', () => {
  const porte = (taille: Pave['taille']) => surfaces({ paves: [{ ...mur, taille }] }).length
  expect([porte([4, 4, 0.42]), porte([0.42, 4, 4]), porte([1, 4, 1]), porte([4, 7.9, 1])]).toEqual([1, 1, 0, 0])
})
