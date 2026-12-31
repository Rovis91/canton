import { expect, test } from 'vitest'
import { HAUT_PARLEURS } from '../objets/hautParleurs.ts'
import { MUSIQUE } from '../objets/musiqueDuVillage.ts'
import { DECORS } from '../partie/decors.ts'
import { sourcesDeMusique } from './brancher.ts'

test('la musique sort des haut-parleurs du quartier et des postes du village ; au temple, qui n’en a pas, il n’y en a aucune', () => {
  expect(sourcesDeMusique(DECORS.xiguan.decor)).toEqual(HAUT_PARLEURS)
  expect(sourcesDeMusique(DECORS.village.decor)).toHaveLength(MUSIQUE.length)
  expect(sourcesDeMusique(DECORS.temple.decor)).toEqual([])
})
