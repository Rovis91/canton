// Critère C23 de la spec E1 : 60 pas par seconde d'horloge, quel que soit le rythme des images.
import { expect, test } from 'vitest'
import { pasAJouer, sousGarde } from './horloge.ts'

test.for([30, 60, 144, 240])('à %i images par seconde, 10 s d’horloge font 600 pas', (images) => {
  let reste = 0
  let total = 0
  for (let n = 0; n < images * 10; n++) {
    const { pas, reste: suite } = pasAJouer(reste, 1 / images)
    total += pas
    reste = suite
  }
  expect(Math.abs(total - 600)).toBeLessThanOrEqual(1)
})

test('après un gel de 2 s, le jeu ne rattrape qu’un dixième de seconde', () => {
  expect(pasAJouer(0, 2).pas).toBe(6)
})

test('accéléré huit fois, le robot joue huit fois plus de pas', () => {
  expect(pasAJouer(0, 1 / 60, 8).pas).toBe(8)
})

test('une image qui lève une erreur arrête la boucle une fois pour toutes, et l’erreur est rendue', () => {
  let images = 0
  const erreurs: unknown[] = []
  const boucle = sousGarde((instant: number) => {
    images++
    if (instant === 2) throw new Error('cassé')
  }, (erreur) => erreurs.push(erreur))
  for (const instant of [1, 2, 3, 2]) boucle(instant)
  expect(images).toBe(2)
  expect(erreurs).toEqual([new Error('cassé')])
})
