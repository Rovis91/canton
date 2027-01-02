import { expect, test } from 'vitest'
import { VILLAGE } from '../partie/village.ts'
import { TEMPLE } from '../partie/temple.ts'
import { derniers, reperes, reperesDuTemple } from './reperes.ts'

const lieu = VILLAGE.lagune!
const etat = (plus: object, lagune: object = {}) => ({
  joueur: { x: 20, z: 21, pieds: 0, auSol: true, yeux: 1.6 }, moment: 'intermede', sortie: null, victoire: false,
  ennemis: [], lagune: { nageuses: [], bateau: { etape: 'absent', escale: 'jonque' }, compagnon: { etape: 'suit', x: 60, z: 60, pieds: 0, reste: 12.2 }, ...lagune }, ...plus,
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

test('au quartier comme ailleurs, les trois derniers de la vague se signalent, sauf celui qu’on a devant soi', () => {
  const joueur = { x: 0, z: 0 } as Parameters<typeof derniers>[0]['joueur']
  const trois = [{ x: 20, z: 0, pieds: 0 }, { x: 0, z: 30, pieds: 4.5 }, { x: 2, z: 0, pieds: 0 }]
  expect(derniers({ moment: 'vague', restants: 3, joueur }, trois).map((r) => r.point[1])).toEqual([2.1, 6.6])
  expect(derniers({ moment: 'vague', restants: 1, joueur }, trois.slice(0, 1))).toMatchObject([{ sorte: 'ennemi', texte: 'Le dernier' }])
  expect(derniers({ moment: 'vague', restants: 4, joueur }, trois)).toEqual([])
  expect(derniers({ moment: 'intermede', restants: 0, joueur }, trois)).toEqual([])
})

test('au temple, ceux qu’on emporte se signalent toujours, le mur qui va céder, les derniers de l’assaut, puis le dernier départ', () => {
  const dit = (plus: object, sanctuaire: object = {}) =>
    reperesDuTemple({ joueur: { x: 50, z: 55, pieds: 0 }, moment: 'intermede', sortie: null, victoire: false, sanctuaire: { survivants: [{ etape: 'la', x: 46, z: 50, pieds: 0 }], portes: [], ligne: 0, murs: [1, 1, 1], bateau: { etape: 'absent' }, ...sanctuaire }, ...plus } as unknown as Parameters<typeof reperesDuTemple>[0], TEMPLE.sanctuaire!).map((r) => r.sorte)
  expect(dit({})).toEqual([])
  expect(dit({}, { bateau: { etape: 'amarre' } })).toEqual([])
  const porte = { etape: 'close', ligne: 0, volume: { centre: [50, 1.5, 80] } }
  expect(dit({ moment: 'vague' }, { murs: [0.2, 1, 1], portes: [porte, { ...porte, ligne: 1 }] })).toEqual(['ennemi'])
  expect(dit({ moment: 'vague' }, { bateau: { etape: 'amarre' }, survivants: [{ etape: 'traine', x: 51, z: 55, pieds: 6 }] })).toEqual(['compagnon'])
  expect(dit({ moment: 'vague', restants: 1, ennemis: [{ x: 80, z: 57, pieds: 5 }] })).toEqual(['ennemi'])
  expect(dit({ moment: 'vague', restants: 9, ennemis: [{ x: 80, z: 57, pieds: 5 }] }, { dragon: {} })).toEqual([])
  expect(dit({ victoire: true, sortie: {} }, { bateau: { etape: 'amarre' } })).toEqual(['depart'])
})
