// Le grappin du boss (#99), dans la partie : ce qui prévient, la prise, la traction, la rupture, et ce qui l'évite.
import { expect, test } from 'vitest'
import type { Decor, Pave } from './decor.ts'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { GRAPPIN, creerGrappin } from './grappin.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { RAYON_JOUEUR } from './physique.ts'

const SOL: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [60, 1, 60] }
const PLACE: Decor = { paves: [SOL], depart: { x: 0, z: 0 }, entrees: [{ x: 0, z: -28, pieds: 0 }] }
const creer = (options: Options = {}) => creerPartie({ decor: PLACE, difficulte: sansDegat(DIFFICULTES.B), ennemis: [{ type: 'boss', x: 0, z: -14 }], hasard: () => 0, ...options })
const loin = ({ etat: { joueur, ennemis } }: Partie) => Math.hypot(joueur.x - ennemis[0]!.x, joueur.z - ennemis[0]!.z)
type Grappin = Extract<Evenement, { type: 'grappin' }>
/** Joue jusqu'à cette étape du grappin, au plus tant de secondes ; rend les étapes vues et le nombre de pas. */
function jusqua(partie: Partie, etape: Grappin['etape'] | null, secondes: number, commander: (n: number) => Partial<Commandes> = () => ({})) {
  const etapes: Grappin['etape'][] = []
  let n = 0
  while (n < enPas(secondes) && (etape === null || !etapes.includes(etape))) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commander(n++) })
    etapes.push(...partie.etat.evenements.filter((e): e is Grappin => e.type === 'grappin').map((e) => e.etape))
  }
  return { etapes, n }
}

test('il le balance avant de le lancer ; qui ne bouge pas est pris, puis ramené peu à peu, sans pouvoir marcher ni sauter', async () => {
  const partie = await creer()
  jusqua(partie, 'balance', 3)
  expect(partie.etat.ennemis[0]!.geste).toBe('grappin')
  expect(partie.etat.grappin).toBeNull()
  expect(jusqua(partie, 'lance', 3).n).toBe(enPas(GRAPPIN.balance))
  expect(jusqua(partie, 'prise', 2).etapes).toEqual(['prise'])
  expect(partie.etat.grappin).toMatchObject({ etape: 'tient', reste: 1 })
  const [avant, boss] = [loin(partie), partie.etat.ennemis[0]!]
  // Il tire de toutes ses forces dans l'autre sens.
  jusqua(partie, null, 2, () => ({ avant: -1, sprint: true, saut: true }))
  expect(avant - loin(partie)).toBeGreaterThan(GRAPPIN.traction * 2 * 0.85)
  expect(avant - loin(partie)).toBeLessThan(GRAPPIN.traction * 2 * 1.05)
  expect(partie.etat.joueur.pieds).toBeLessThan(0.05)
  expect(partie.etat.ennemis[0]).toMatchObject({ x: expect.closeTo(boss.x, 1), z: expect.closeTo(boss.z, 1) }) // le boss, lui, ne bouge pas
  partie.liberer()
})

test('lui faire assez de dégâts, plomb compris, rompt la prise ; il ne recommence pas aussitôt', async () => {
  const partie = await creer()
  jusqua(partie, 'prise', 6)
  const resistance = () => partie.etat.grappin?.reste ?? 0
  const viser = () => {
    const { joueur, ennemis: [boss] } = partie.etat
    const [dx, dz] = [boss!.x - joueur.x, boss!.z - joueur.z]
    return { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(boss!.pieds + 1.3 - joueur.pieds - joueur.yeux, Math.hypot(dx, dz)) }
  }
  jusqua(partie, null, 0.5, (n) => ({ ...viser(), tir: n % 12 === 0 }))
  expect(resistance()).toBeGreaterThan(0)
  expect(resistance()).toBeLessThan(1)
  const { etapes } = jusqua(partie, 'rompu', 6, (n) => ({ ...viser(), tir: n % 12 === 0 }))
  expect(etapes).toEqual(['rompu'])
  expect(partie.etat.grappin).toBeNull()
  // Libre : il marche de nouveau.
  const { z } = partie.etat.joueur
  expect(jusqua(partie, null, 1, () => ({ avant: -1 })).etapes).toEqual([])
  expect(partie.etat.joueur.z - z).toBeGreaterThan(2)
  partie.liberer()
})

test('ramené jusqu’à lui, le joueur est frappé, tenu encore, puis lâché au bout d’un temps', async () => {
  const partie = await creer({ difficulte: DIFFICULTES.B, ennemis: [{ type: 'boss', x: 0, z: -9 }], armure: 0 })
  jusqua(partie, 'prise', 6)
  const { vie } = partie.etat
  let coup = false
  for (let n = 0; n < enPas(8) && !coup; n++) {
    partie.avancer(COMMANDES_NEUTRES)
    coup = partie.etat.evenements.some((e) => e.type === 'coup')
  }
  expect([coup, partie.etat.vie < vie, partie.etat.grappin?.etape]).toEqual([true, true, 'tient'])
  expect(loin(partie)).toBeLessThan(TYPES.boss.rayon + RAYON_JOUEUR + TYPES.boss.frappe)
  partie.liberer()

  const longue = await creer()
  jusqua(longue, 'prise', 6)
  const { etapes, n } = jusqua(longue, 'retombe', GRAPPIN.auPlus + 1)
  expect(etapes).toEqual(['retombe'])
  expect(n * PAS).toBeCloseTo(GRAPPIN.auPlus, 0)
  // Lâché, il a le temps de fuir : le boss ne rebalance pas avant la fin de la reprise.
  expect(jusqua(longue, 'balance', GRAPPIN.reprise * 2, () => ({ avant: -1 })).n).toBeGreaterThanOrEqual(enPas(GRAPPIN.reprise))
  longue.liberer()
})

test('un muret entre eux : il vient à pied au lieu de tenir le joueur contre ; au bord d’un étage, il ne bouge pas en lançant, ni n’est replacé ensuite', async () => {
  const muret = await creer({ decor: { ...PLACE, paves: [SOL, { type: 'mur', centre: [0, 0.4, -1.5], taille: [3, 0.8, 0.3] }] } })
  const etapes: string[] = []
  for (let n = 0; n < enPas(12) && !muret.etat.signal; n++) etapes.push(...jusqua(muret, null, PAS).etapes)
  expect([etapes, muret.etat.signal]).toEqual([[], true])
  muret.liberer()

  // Au bord d'un étage : un pas de plus au lancer, et il pourrait sauter.
  const etage: Decor = { ...PLACE, depart: { x: 0, z: 2 }, paves: [SOL, { type: 'sol', centre: [0, 1.2, -12], taille: [12, 2.4, 12] }] }
  const bord = await creer({ decor: etage, ennemis: [{ type: 'boss', x: 0, z: -8, pieds: 2.4 }] })
  jusqua(bord, 'lance', 3)
  const { x, z } = bord.etat.ennemis[0]!
  jusqua(bord, 'prise', 2)
  expect([bord.etat.ennemis[0]!.x, bord.etat.ennemis[0]!.z]).toEqual([expect.closeTo(x, 3), expect.closeTo(z, 3)])
  // Le joueur ramené sous le bord, hors de vue : lâché. Le boss, resté en place tout ce temps, n'est pas pris pour un ennemi bloqué.
  expect(jusqua(bord, 'retombe', GRAPPIN.auPlus + 1).etapes).toEqual(['retombe'])
  jusqua(bord, null, 2)
  expect(bord.etat.compteurs.replacements).toBe(0)
  bord.liberer()
})

test('un mur qui les sépare assez longtemps fait lâcher prise', () => {
  let mur = false
  const grappin = creerGrappin(() => (mur ? 1 : null))
  const [joueur, boss] = [{ x: 0, z: -9, pieds: 0 }, { id: 0, pieds: [0, 0, 0] as [number, number, number], resistance: 1000 }]
  grappin.lancer(0, [0, GRAPPIN.mains, 0], [0, 1, -9])
  while (grappin.etat()?.etape === 'vol') grappin.avancer(joueur, boss)
  expect(grappin.etat()?.etape).toBe('tient')
  mur = true
  for (let n = 1; n < enPas(GRAPPIN.cache); n++) expect(grappin.avancer(joueur, boss)).toBeNull()
  expect(grappin.avancer(joueur, boss)).toMatchObject({ etape: 'retombe' })
})

test('qui court de côté l’évite ; derrière un mur, ou trop près, il ne le balance pas ; le boss mort, la prise tombe', async () => {
  const partie = await creer()
  jusqua(partie, 'balance', 3)
  expect(jusqua(partie, null, 3, () => ({ droite: 1 })).etapes).toEqual(['lance', 'retombe'])
  partie.liberer()

  const mur = await creer({ decor: { ...PLACE, paves: [SOL, { type: 'mur', centre: [0, 2, -7], taille: [30, 4, 0.4] }] } })
  expect(jusqua(mur, null, 1.5).etapes).toEqual([])
  mur.liberer()
  const pres = await creer({ ennemis: [{ type: 'boss', x: 0, z: -GRAPPIN.auMoins + 0.5 }] })
  expect(jusqua(pres, null, 3).etapes).toEqual([])
  pres.liberer()

  const mort = await creer({ difficulte: { ...sansDegat(DIFFICULTES.B), corpsACorps: { ...DIFFICULTES.B.corpsACorps, degats: 1e6, portee: 30 } } })
  jusqua(mort, 'prise', 6)
  expect(jusqua(mort, 'rompu', 4, (n) => ({ frapper: n % 60 === 0 })).etapes).toEqual(['rompu'])
  mort.liberer()
})
