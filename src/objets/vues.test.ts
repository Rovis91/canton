import { expect, test } from 'vitest'
import { avecVoisines, caseDe, ecrireVues, lireVues, NOMBRE } from './vues.ts'

test('une liste écrite se relit ; une case jamais calculée, un œil hors du quartier : tout se voit ; un autre décor : pas de liste', () => {
  const [a, b] = [caseDe(61, 1.65, 8.5), caseDe(61, 6.15, 8.5)]
  expect(new Set([a, b, caseDe(66, 1.65, 8.5)]).size).toBe(3)
  expect([caseDe(-9, 1.65, 8), caseDe(61, 1.65, 300), caseDe(61, 14, 8), caseDe(61, 4.5, 8), caseDe(61, 0.25, 8)]).toEqual([-1, -1, -1, -1, -1])
  const cases: (Uint8Array | null)[] = Array(NOMBRE).fill(null)
  cases[a] = Uint8Array.from({ length: 19 }, (_, p) => +(p % 3 === 0))
  const [cote, bord] = [caseDe(65, 1.65, 8.5), caseDe(-1, 1.65, 8.5)]
  cases[cote] = new Uint8Array(19).with(1, 1)
  cases[bord] = new Uint8Array(19)
  const larges = avecVoisines(cases)
  expect([larges[a]![1], larges[cote]![0], larges[bord]!.some(Boolean), larges[b]]).toEqual([1, 1, false, null])
  cases[cote] = null
  const octets = ecrireVues(cases, 19, 0, 7).buffer as ArrayBuffer
  const voit = lireVues(octets, 7)!
  expect(Array.from({ length: 19 }, (_, p) => +voit(a, p))).toEqual([...cases[a]!])
  expect([voit(b, 1), voit(-1, 1)]).toEqual([true, true])
  expect([lireVues(octets, 8), lireVues(octets.slice(0, -1), 7), lireVues(new ArrayBuffer(0), 7)]).toEqual([null, null, null])
})
