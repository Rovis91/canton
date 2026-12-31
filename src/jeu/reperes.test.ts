import { expect, test } from 'vitest'
import { VILLAGE } from '../partie/village.ts'
import { reperes } from './reperes.ts'

const lieu = VILLAGE.lagune!
const etat = (plus: object, lagune: object = {}) => ({
  joueur: { x: 20, z: 21, pieds: 0, auSol: true, yeux: 1.6 }, moment: 'intermede', sortie: null, victoire: false,
  lagune: { bateau: { etape: 'absent', escale: 'jonque' }, compagnon: { etape: 'suit', x: 60, z: 60, pieds: 0, reste: 12.2 }, ...lagune }, ...plus,
}) as unknown as Parameters<typeof reperes>[0]

test('le bateau se signale au calme, le compagnon à terre toujours, la sortie une fois la partie gagnée', () => {
  expect(reperes(etat({}), lieu)).toEqual([])
  const amarre = { bateau: { etape: 'amarre', escale: 'jonque' } }
  expect(reperes(etat({}, amarre), lieu).map((r) => r.sorte)).toEqual(['bateau'])
  expect(reperes(etat({ moment: 'vague' }, amarre), lieu)).toEqual([])
  expect(reperes(etat({ moment: 'vague' }, { compagnon: { etape: 'aTerre', x: 60, z: 60, pieds: 0, reste: 12.2 } }), lieu)[0]!.texte).toBe('À relever : 13 s')
  expect(reperes(etat({ victoire: true, sortie: { x: [98, 104], z: [88, 91], niveau: 0 } }, amarre), lieu).map((r) => r.sorte)).toEqual(['depart'])
  // Tout près, plus rien à montrer.
  expect(reperes(etat({ moment: 'vague' }, { compagnon: { etape: 'encercle', x: 22, z: 21, pieds: 0, reste: 0 } }), lieu)).toEqual([])
})
