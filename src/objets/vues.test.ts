import { expect, test } from 'vitest'
import { avecVoisines, caseDe, casesTouchees, completer, ecrireVues, lireVues, NOMBRE } from './vues.ts'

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

test('un objet déplacé ne redemande que les cases autour de son ancienne place ; lui se dessine de partout, et rien de ce qui se voyait ne disparaît', () => {
  const objets = { caisse: { triangles: 900, forme: 'a', boite: [1, 1, 1], volumes: [] }, mur: { triangles: 900, forme: 'b', boite: [2, 2, 0.2], volumes: [] } }
  const pose = (rang: number, x: number, z: number, lumiere = 0) => [rang, x, 0, z, 0, 1, 1, 1, 0, lumiere, 0, 0.1, 0.1]
  const avant = { objets, papiers: 3, poses: [pose(0, 61, 8), pose(1, 20, 20), pose(1, 40, 40)] }
  // La caisse bouge, les autres changent de rang et de place dans l'image de lumière.
  const apres = { objets, papiers: 3, poses: [pose(1, 40, 40, 0.5), pose(1, 20, 20, 0.6), pose(0, 100, 100)] }
  const touchees = casesTouchees(avant, apres)!
  expect([touchees.has(caseDe(61, 1.65, 8)), touchees.has(caseDe(61, 6, 8)), touchees.has(caseDe(100, 1.65, 100)), touchees.has(caseDe(20, 1.65, 20))]).toEqual([true, true, false, false])
  expect(casesTouchees(avant, { ...avant, poses: avant.poses.map((p) => p.with(9, 0.9)) })!.size).toBe(0)
  expect(casesTouchees(avant, { ...avant, objets: { ...objets, mur: { ...objets.mur, forme: 'c' } } })!.has(caseDe(20, 1.65, 20))).toBe(true)

  // Un mur étiré à quatre mètres cachait des choses de loin ; un décor sans formes ne dit pas ce qui a changé : tout est à refaire.
  const etire = { ...avant, poses: avant.poses.map((p, i) => (i === 1 ? p.with(5, 2) : p)) }
  expect(casesTouchees(etire, apres)).toBeNull()
  expect(casesTouchees({ ...avant, objets: { ...objets, mur: { triangles: 900, volumes: [] } } }, avant)).toBeNull()

  const cases: (Uint8Array | null)[] = Array(NOMBRE).fill(null)
  const [pres, loin] = [caseDe(61, 1.65, 8), caseDe(20, 1.65, 20)]
  cases[pres] = Uint8Array.of(1, 0, 0)
  cases[loin] = new Uint8Array(3)
  const finales = completer(cases, (_, p) => p === 1, avant, apres)
  expect([[...finales[pres]!], [...finales[loin]!], finales[caseDe(100, 1.65, 100)]]).toEqual([[1, 1, 1], [0, 1, 1], null])
})
