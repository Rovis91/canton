import { expect, test } from 'vitest'
import { VILLAGE } from '../partie/village.ts'
import { TEMPLE } from '../partie/temple.ts'
import { reperes, reperesDuTemple } from './reperes.ts'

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

test('au temple, ceux qu’on emporte se signalent toujours, la porte qui va céder, le bateau qui attend, les derniers de l’assaut, puis le dernier départ', () => {
  const dit = (plus: object, sanctuaire: object = {}) =>
    reperesDuTemple({ joueur: { x: 50, z: 55, pieds: 0 }, moment: 'intermede', sortie: null, victoire: false, sanctuaire: { survivants: [{ etape: 'la', x: 46, z: 50, pieds: 0 }], portes: [], ligne: 0, choix: false, bateau: { etape: 'absent' }, ...sanctuaire }, ...plus } as unknown as Parameters<typeof reperesDuTemple>[0], TEMPLE.sanctuaire!).map((r) => r.sorte)
  expect(dit({})).toEqual([])
  expect(dit({}, { bateau: { etape: 'amarre' } })).toEqual([])
  expect(dit({}, { choix: true, bateau: { etape: 'arrive' } })).toEqual(['bateau'])
  const porte = { etape: 'barree', ligne: 0, solidite: 100, pleine: 1800, volume: { centre: [50, 1.5, 80] } }
  expect(dit({ moment: 'vague' }, { portes: [porte, { ...porte, solidite: 1700 }, { ...porte, ligne: 1 }] })).toEqual(['ennemi'])
  expect(dit({ moment: 'vague' }, { bateau: { etape: 'amarre' }, survivants: [{ etape: 'traine', x: 51, z: 55, pieds: 6 }] })).toEqual(['compagnon'])
  expect(dit({ moment: 'vague', restants: 1, ennemis: [{ x: 80, z: 57, pieds: 5 }] })).toEqual(['ennemi'])
  expect(dit({ moment: 'vague', restants: 9, ennemis: [{ x: 80, z: 57, pieds: 5 }] }, { dragon: {} })).toEqual([])
  expect(dit({ victoire: true, sortie: {} }, { bateau: { etape: 'amarre' } })).toEqual(['depart'])
})
