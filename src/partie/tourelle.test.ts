// La tourelle (ticket #71) : les critères S1 à S3, S5, S8 et S11 à S15 de la spec #68. Le panier est essayé dans panier.test.ts.
import { beforeEach, expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import type { Decor } from './decor.ts'
import { DECORS } from './decors.ts'
import { DIFFICULTES, type Difficulte } from './difficulte.ts'
import { TYPES, type TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { TAILLES } from './pose.ts'
import { AXE, TANGAGE_MAX } from './tourelle.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))
beforeEach(() => arriverPar({ x: 0, z: -20, pieds: 0 }))

const { B } = DIFFICULTES
const PLACE: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [60, 1, 60] }],
  depart: { x: 0, z: 0 },
}
const creer = (options: Options = {}) => creerPartie({ decor: PLACE, difficulte: B, ennemis: [], kitsTourelle: 2, ...options })
function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}) {
  const suite: Evenement[] = []
  for (let n = 0; n < pas; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    suite.push(...partie.etat.evenements)
  }
  return suite
}
const poser = (partie: Partie, x: number, z: number, sorte: 'tourelle' | 'barricade' = 'tourelle', lacet = 0) => {
  const avant = partie.etat.emplacements.length
  const suite = jouer(partie, 1, { apercu: { lacet, sorte, ou: { x, z } }, poser: true })
  expect(partie.etat.emplacements, `${sorte} en ${x} ; ${z}`).toHaveLength(avant + 1)
  return suite
}
const tourelle = (partie: Partie) => partie.etat.emplacements.find((e) => e.sorte === 'tourelle')!
const tirs = (suite: Evenement[]) => suite.filter((e) => e.type === 'tirTourelle').length
/** Des ennemis qui ne meurent pas : ce qu'on essaie est la visée. */
const COSTAUDS = { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: 1e6 }, brute: { ...B.ennemis.brute, vie: 1e6 }, sprinteuse: { ...B.ennemis.sprinteuse, vie: 1e6 } } }

test('S1, S2, S3 : elle se pose comme une barricade, contre son kit, avec un aperçu à sa taille ; la troisième aussi', async () => {
  const partie = await creer({ kitsTourelle: 3 })
  jouer(partie, 1, { apercu: { lacet: 0.3, sorte: 'tourelle', ou: { x: 0, z: -3 } } })
  expect(partie.etat.apercu).toMatchObject({ sorte: 'tourelle', refus: null, volume: { centre: [0, expect.closeTo(TAILLES.tourelle[1] / 2, 5), -3], taille: [1, 1.5, 1], lacet: 0.3 } })
  expect(partie.etat.emplacements).toEqual([])
  poser(partie, 0, -3)
  poser(partie, 2, -3)
  expect(tourelle(partie)).toMatchObject({ etat: 'intacte', solidite: B.tourelle.solidite, regard: { lacet: 0, tangage: 0 }, proche: null })
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'tourelle', ou: { x: -2, z: -3 } }, poser: true })
  expect(partie.etat).toMatchObject({ kitsTourelle: 0, emplacements: { length: 3 } })
  // Sans ennemi, elle ne tire pas.
  expect(tirs(jouer(partie, 120))).toBe(0)
  partie.liberer()
})

test('S11, S12 : elle se tourne vers l’ennemi le plus proche et le touche, sans que la tête compte double, à sa cadence, sans blesser le joueur entre eux', async () => {
  const partie = await creer({ difficulte: COSTAUDS, depart: { x: 0, z: 3 }, ennemis: [{ type: 'brute', x: 0, z: 12 }, { type: 'goule', x: 0, z: -11 }] })
  jouer(partie, 1)
  poser(partie, 0, 0)
  const suite = jouer(partie, enPas(1.5), { lacet: Math.PI })
  const touches = suite.filter((e) => e.type === 'touche')
  expect(tourelle(partie).proche).toBeGreaterThan(0)
  expect(touches.length).toBeGreaterThan(0)
  expect(tirs(suite)).toBe(touches.length)
  for (const t of touches) expect(t).toMatchObject({ cause: 'tourelle', degats: B.tourelle.degats })
  expect(partie.etat.vie + partie.etat.armure).toBe(100)
  // Au même moment, elle regarde l'un des deux ; la cadence tient sur une longue suite.
  const longue = tirs(jouer(partie, enPas(5), { lacet: Math.PI }))
  expect(longue).toBeLessThanOrEqual(Math.ceil(5 / B.tourelle.delai) + 1)
  partie.liberer()
})

test('S11 : le plus proche d’elle, pas du joueur ; hors de portée, elle le compte sans tirer', async () => {
  const immobiles = { ...COSTAUDS, tourelle: { ...B.tourelle, portee: 8 } }
  const partie = await creer({ difficulte: immobiles, depart: { x: 20, z: 0 }, ennemis: [{ type: 'brute', x: 25, z: 25 }] })
  jouer(partie, 1)
  poser(partie, 17, 0)
  const loin = jouer(partie, 30)
  expect(tirs(loin)).toBe(0)
  expect(tourelle(partie).proche).toBeGreaterThan(8)
  expect(tourelle(partie).regard).toEqual({ lacet: 0, tangage: 0 })
  partie.liberer()
  const deux = await creer({ difficulte: COSTAUDS, depart: { x: 3, z: 0 }, ennemis: [{ type: 'goule', x: 10, z: 0 }, { type: 'goule', x: -6, z: 0 }] })
  jouer(deux, 1)
  poser(deux, 0, 0)
  const premiere = jouer(deux, enPas(0.7)).find((e) => e.type === 'touche')
  expect(premiere).toMatchObject({ ennemi: 1 })
  // Vers -x : un quart de tour à gauche, comme le lacet du joueur.
  expect(deux.etat.compteurs.tues).toBe(0)
  deux.liberer()
})

test('sa cadence varie d’un tir à l’autre, et garde la même moyenne', async () => {
  const partie = await creer({ difficulte: COSTAUDS, depart: { x: 0, z: 2.5 }, ennemis: [{ type: 'brute', x: 0, z: -12 }] })
  jouer(partie, 1)
  poser(partie, 0, 0)
  const pas: number[] = []
  for (let n = 0; n < enPas(12); n++) if (tirs(jouer(partie, 1))) pas.push(partie.etat.pas)
  const ecarts = pas.slice(1).map((p, i) => p - pas[i]!)
  expect(new Set(ecarts).size).toBeGreaterThan(3)
  expect((ecarts.reduce((a, b) => a + b, 0) / ecarts.length) * PAS).toBeGreaterThan(0.8 * B.tourelle.delai)
  expect((ecarts.reduce((a, b) => a + b, 0) / ecarts.length) * PAS).toBeLessThan(1.25 * B.tourelle.delai)
  partie.liberer()
})

test('S11 : une barricade posée devant elle, et elle tire au travers', async () => {
  const partie = await creer({ difficulte: { ...COSTAUDS, ennemis: { ...COSTAUDS.ennemis, brute: { ...COSTAUDS.ennemis.brute } } }, kits: 1, depart: { x: 0, z: 2.5 }, ennemis: [{ type: 'brute', x: 0, z: -12 }] })
  jouer(partie, 1)
  poser(partie, 0, 0)
  poser(partie, 0, -1.2, 'barricade')
  const suite = jouer(partie, enPas(1.5))
  expect(tirs(suite)).toBeGreaterThan(0)
  // Ses balles n'abîment pas la barricade qu'elles traversent.
  expect(partie.etat.emplacements[1]!.solidite).toBe(B.barricade.solidite)
  partie.liberer()
})

test('S11, S12 : un cassable ou un bidon la masque ; elle ne casse ni n’allume rien', async () => {
  for (const cache of [
    { emplacements: { C: { centre: [0, 1.5, -4], taille: [4, 3, 0.2] } }, cassables: { C: 'cloison' }, surfaces: { C: { min: [-2, -0.1, -4.1], max: [2, 0.5, -3.9] } } },
    { bidons: { K: { centre: [0, 1, -4], taille: [4, 2, 0.8] } } },
  ] as const satisfies Partial<Decor>[] as unknown as Partial<Decor>[]) {
    const partie = await creer({ decor: { ...PLACE, ...cache }, difficulte: COSTAUDS, depart: { x: 0, z: 2.5 }, ennemis: [{ type: 'brute', x: 0, z: -12 }] })
    jouer(partie, 1)
    poser(partie, 0, 0)
    const suite = jouer(partie, enPas(1.2))
    expect(tirs(suite)).toBe(0)
    expect(suite.filter((e) => e.type === 'allumage' || e.type === 'chute')).toEqual([])
    partie.liberer()
  }
})

test('S11 : elle ne tire pas plus haut ni plus bas que son canon ne va', async () => {
  // Un balcon à 5 m : à 3 m de son pied, il faudrait lever le canon d'un radian ; à 9 m, d'un demi.
  const balcon: Decor = { ...PLACE, paves: [...PLACE.paves, { type: 'sol', centre: [0, 4.75, -7], taille: [8, 0.5, 10] }] }
  for (const [z, tire] of [[1, false], [6, true]] as const) {
    const partie = await creer({ decor: balcon, difficulte: { ...COSTAUDS, tourelle: { ...B.tourelle, portee: 30 } }, depart: { x: 0, z: z + 2 }, ennemis: [{ type: 'brute', x: 0, z: -2.6, pieds: 5 }] })
    jouer(partie, 1)
    poser(partie, 0, z)
    expect(Math.atan2(5 + 1.27 - AXE, z + 2.6) <= TANGAGE_MAX).toBe(tire)
    expect(tirs(jouer(partie, 40)) > 0).toBe(tire)
    partie.liberer()
  }
})

test('S15 : l’argent d’un ennemi qu’elle tue est versé, et le journal compte cette mort à part', async () => {
  const partie = await creer({ ennemis: [{ type: 'goule', x: 0, z: -9 }] })
  jouer(partie, 1)
  const { argent } = partie.etat
  const suite = [...poser(partie, 0, -2.5), ...jouer(partie, enPas(4))]
  expect(suite.filter((e) => e.type === 'mort')).toMatchObject([{ cause: 'tourelle', sorte: 'goule' }])
  expect(suite.filter((e) => e.type === 'touche')).toHaveLength(Math.ceil(B.ennemis.goule.vie / B.tourelle.degats))
  expect(partie.etat).toMatchObject({ argent: argent + B.ennemis.goule.gain, compteurs: { tues: 1 }, ennemis: [] })
  expect(partie.etat.journal.vagues[0]!.tuesParTourelle).toBe(1)
  expect(tourelle(partie).proche).toBeNull()
  partie.liberer()
  // Une goule tuée par le joueur n'y entre pas.
  const seul = await creer({ hasard: () => 0, difficulte: { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: 1 } } }, ennemis: [{ type: 'goule', x: 0, z: -9 }] })
  jouer(seul, 1)
  jouer(seul, 1, { tir: true, tangage: -0.05 })
  expect([seul.etat.compteurs.tues, seul.etat.journal.vagues[0]!.tuesParTourelle]).toEqual([1, 0])
  seul.liberer()
})

test('S13 : ni les balles ni les coups du joueur ne l’abîment ; une grenade, si', async () => {
  const partie = await creer({ hasard: () => 0 })
  poser(partie, 0, -1.6)
  jouer(partie, 1, { tir: true, tangage: -0.4 })
  jouer(partie, 60, { frapper: true })
  jouer(partie, 60)
  expect(tourelle(partie).solidite).toBe(B.tourelle.solidite)
  jouer(partie, 1, { lancer: true, tangage: -0.7 })
  jouer(partie, enPas(2), { avant: -1 })
  jouer(partie, enPas(3))
  expect(tourelle(partie).solidite).toBeLessThan(B.tourelle.solidite)
  partie.liberer()
})

test('S5 : entre deux vagues, elle change de place sans kit et garde ses coups ; la vraie reste à sa place jusqu’au clic', async () => {
  const partie = await creer({ kitsTourelle: 1 })
  poser(partie, 0, -2)
  jouer(partie, 1, { lancer: true, tangage: -0.7 })
  jouer(partie, enPas(2), { avant: -1 })
  jouer(partie, enPas(3))
  const { solidite, volume, etat: usure } = tourelle(partie)
  expect(solidite).toBeLessThan(B.tourelle.solidite)
  // X tenue ne la démonte pas : elle se vise, c'est tout.
  jouer(partie, 300, { avant: partie.etat.joueur.z > 0 ? 1 : 0, tangage: -0.4 })
  jouer(partie, 90, { demonter: true, tangage: -0.4 })
  expect(partie.etat.demontage).toMatchObject({ emplacement: 'pose-1', sorte: 'tourelle', geste: 0 })
  expect(partie.etat.emplacements).toHaveLength(1)
  const { x, z } = partie.etat.joueur
  // Son aperçu peut mordre sur la place qu'elle quitte ; rien ne bouge avant le clic.
  jouer(partie, 1, { apercu: { lacet: 1, deplace: 'pose-1', ou: { x: volume.centre[0] + 0.4, z: volume.centre[2] } } })
  expect(partie.etat.apercu).toMatchObject({ sorte: 'tourelle', deplace: 'pose-1', refus: null })
  expect(partie.etat.emplacements).toMatchObject([{ nom: 'pose-1', volume, solidite }])
  jouer(partie, 1)
  expect(partie.etat.emplacements).toMatchObject([{ nom: 'pose-1', volume, solidite }])
  // Sur le joueur, non.
  jouer(partie, 1, { apercu: { lacet: 1, deplace: 'pose-1', ou: { x, z } }, poser: true })
  expect(partie.etat.apercu!.refus).toBe('encombre')
  const suite = jouer(partie, 1, { apercu: { lacet: 1, deplace: 'pose-1', ou: { x: x + 3, z } }, poser: true })
  expect(partie.etat.emplacements).toMatchObject([{ nom: 'pose-2', sorte: 'tourelle', solidite, etat: usure, volume: { centre: [x + 3, expect.closeTo(0.75, 5), z], lacet: 1 } }])
  expect(partie.etat).toMatchObject({ kitsTourelle: 0, apercu: null })
  expect(suite.map((e) => e.type)).toEqual(['pose'])
  expect(partie.etat.journal.vagues[0]!.constructions.at(-1)).toEqual({ geste: 'deplacement', sorte: 'tourelle', emplacement: 'pose-2', prix: 0 })
  // L'ancienne place est libre : il la traverse.
  jouer(partie, 120, { avant: 1 })
  expect(partie.etat.joueur.z).toBeLessThan(volume.centre[2] - 2)
  partie.liberer()
})

test('S5 : on ne déplace ni une barricade, ni une tourelle détruite ; pendant une vague, une tourelle change de place aussi', async () => {
  const partie = await creer({ kits: 1, difficulte: { ...B, tourelle: { ...B.tourelle, solidite: 1 } } })
  poser(partie, 2, -2, 'barricade')
  jouer(partie, 1, { apercu: { lacet: 0, deplace: 'pose-1', ou: { x: 0, z: 3 } }, poser: true })
  expect([partie.etat.apercu, partie.etat.emplacements.length, partie.etat.kits]).toEqual([null, 1, 0])
  poser(partie, -2, -1.5)
  jouer(partie, 1, { lancer: true, tangage: -0.9, lacet: 0.6 })
  jouer(partie, enPas(2), { avant: -1 })
  jouer(partie, enPas(3))
  expect(tourelle(partie).etat).toBe('vide')
  jouer(partie, 1, { apercu: { lacet: 0, deplace: 'pose-2', ou: { x: 0, z: partie.etat.joueur.z + 3 } }, poser: true })
  expect(partie.etat.apercu).toBeNull()
  partie.liberer()
  const enVague = await creerPartie({ decor: COULOIR, difficulte: { ...COSTAUDS, vagues: [{ goules: 1, brutes: 0, cadence: 1 }] }, kitsTourelle: 1 })
  poser(enVague, 0, 3)
  jouer(enVague, 40, { ecourter: true })
  jouer(enVague, 1, { apercu: { lacet: 0, deplace: 'pose-1', ou: { x: 1.5, z: 3 } }, poser: true })
  expect(enVague.etat.moment).toBe('vague')
  // Elle change de place pendant la vague aussi (porteur, 2026-12-27).
  expect(enVague.etat.emplacements.map((e) => [e.nom, e.volume!.centre[0]])).toEqual([['pose-2', 1.5]])
  enVague.liberer()
})

/** Un couloir de 12 m de large : l'arrivée au nord, le joueur au sud. */
const COULOIR: Decor = {
  paves: [
    { type: 'sol', centre: [0, -0.5, 0], taille: [12, 1, 50] },
    { type: 'mur', centre: [-6.2, 2, 0], taille: [0.4, 4, 50] },
    { type: 'mur', centre: [6.2, 2, 0], taille: [0.4, 4, 50] },
  ],
  depart: { x: 0, z: 5 },
}
/** Une vague d'un seul ennemi, une tourelle qui ne fait pas mal : qui frappe quoi, et dans quel ordre. */
async function assaut(type: TypeEnnemi, ou: [number, number], solidite: number) {
  const vagues = [{ goules: +(type !== 'brute'), sprinteuses: +(type === 'sprinteuse'), brutes: +(type === 'brute'), cadence: 1 }]
  const partie = await creerPartie({ decor: COULOIR, difficulte: { ...COSTAUDS, vagues, tourelle: { ...B.tourelle, solidite, degats: 0.001 } }, kitsTourelle: 1 })
  poser(partie, ...ou)
  jouer(partie, 40, { ecourter: true })
  const suite: Evenement[] = []
  for (let n = 0; n < enPas(40) && !suite.some((e) => e.type === 'coup'); n++) suite.push(...jouer(partie, 1))
  return { partie, suite }
}

test.for(['goule', 'sprinteuse'] as const)('S14 : une %s plus près d’elle que du joueur s’en prend à elle ; détruite, elle s’arrête, tombe et ne revient pas', async (type) => {
  const { partie, suite } = await assaut(type, [3, 2.5], 3 * B.ennemis.goule.degats)
  expect(suite.filter((e) => ['frappe', 'chute', 'coup', 'explosion'].includes(e.type)).map((e) => e.type)).toEqual(['frappe', 'frappe', 'frappe', 'chute', 'coup'])
  expect(tourelle(partie)).toMatchObject({ etat: 'vide', solidite: 0 })
  expect(tirs(suite)).toBeGreaterThan(0)
  expect(tirs(suite.slice(suite.findIndex((e) => e.type === 'chute')))).toBe(0)
  expect(tirs(jouer(partie, 120))).toBe(0)
  expect([partie.etat.journal.vagues[0]!.detruites, partie.etat.compteurs.replacements]).toEqual([['pose-1'], 0])
  partie.liberer()
})

const pave = (type: Decor['paves'][number]['type'], centre: [number, number, number], taille: [number, number, number]) => ({ type, centre, taille })
test('S14 : dans un coin ou derrière une barricade, une goule vient la casser ; là où aucune n’irait, elle ne se pose pas', async () => {
  const cas: [string, Decor['paves'], [number, number], boolean][] = [
    ['dans un coin', [pave('mur', [2.2, 2, 1.8], [4, 4, 0.4]), pave('mur', [3.8, 2, 3.6], [0.4, 4, 4])], [3.07, 2.53], false],
    ['derrière une barricade, au fond d’un cul-de-sac', [pave('mur', [1.3, 2, 1], [0.4, 4, 5]), pave('mur', [4.7, 2, 1], [0.4, 4, 5]), pave('mur', [3, 2, 3.7], [3.8, 4, 0.4])], [3, 2.6], true],
  ]
  for (const [ou, paves, [x, z], barree] of cas) {
    const difficulte = { ...COSTAUDS, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], tourelle: { ...B.tourelle, solidite: 2 * B.ennemis.goule.degats, degats: 0.001 }, barricade: { ...B.barricade, solidite: B.ennemis.goule.degats } }
    const partie = await creerPartie({ decor: { ...COULOIR, paves: [...COULOIR.paves, ...paves], depart: barree ? { x: 3, z: 0 } : COULOIR.depart }, difficulte, kitsTourelle: 1, kits: 1 })
    poser(partie, x, z)
    if (barree) {
      poser(partie, 3, 1.2, 'barricade')
      // Il sort du cul-de-sac, le contourne et part au fond du couloir, plus loin qu'elle.
      jouer(partie, 30, { avant: 1 })
      jouer(partie, 40, { droite: -1 })
      jouer(partie, 200, { avant: -1 })
      expect(partie.etat.joueur.z).toBeGreaterThan(10)
    }
    jouer(partie, 40, { ecourter: true })
    const suite: Evenement[] = []
    for (let n = 0; n < enPas(40) && tourelle(partie).solidite > 0; n++) suite.push(...jouer(partie, 1))
    expect(tourelle(partie), ou).toMatchObject({ solidite: 0 })
    expect(suite.filter((e) => e.type === 'coup'), ou).toEqual([])
    expect(partie.etat.compteurs.replacements, ou).toBe(0)
    jouer(partie, 1)
    expect(tourelle(partie).proche, ou).toBeNull()
    partie.liberer()
  }
  // Un toit où ne mène aucun chemin : le joueur y est, les goules n'y vont pas.
  const toit = await creerPartie({ decor: { ...COULOIR, paves: [...COULOIR.paves, pave('dalle', [0, 1.5, 10], [10, 3, 8])] }, depart: { x: 0, z: 10, pieds: 3 }, difficulte: { ...B, vagues: [{ goules: 1, brutes: 0, cadence: 1 }] }, kitsTourelle: 1, kits: 1 })
  jouer(toit, 1, { apercu: { lacet: 0, sorte: 'tourelle', ou: { x: 2, z: 10 } }, poser: true })
  expect(toit.etat).toMatchObject({ kitsTourelle: 1, apercu: { refus: 'horsDAtteinte' } })
  jouer(toit, 1, { apercu: { lacet: 0, ou: { x: 2, z: 11 } } })
  expect(toit.etat.apercu!.refus).toBeNull()
  toit.liberer()
})

test('S14 : un mur la protège des goules : collée à lui, elle n’est frappée que de son côté', async () => {
  const difficulte = { ...COSTAUDS, vagues: [{ goules: 4, brutes: 0, cadence: 1 }], tourelle: { ...B.tourelle, solidite: 1e6, degats: 0.001 } }
  // Un mur mince en travers du couloir, ouvert à l'ouest ; la tourelle y est collée, au sud, près du passage : les goules, venues du nord, la
  // frôlent à travers lui avant de le contourner.
  const partie = await creerPartie({ decor: { ...COULOIR, paves: [...COULOIR.paves, pave('mur', [0.7, 2, 0], [10.6, 4, 0.2])], depart: { x: -3.4, z: 4 } }, difficulte, kitsTourelle: 1 })
  poser(partie, -3.4, 0.63)
  jouer(partie, 150, { avant: -1 })
  jouer(partie, 40, { ecourter: true })
  let coups = 0
  for (let n = 0; n < enPas(30); n++)
    for (const e of jouer(partie, 1))
      if (e.type === 'frappe') {
        coups++
        expect(partie.etat.ennemis.find((g) => g.id === e.ennemi)!.z, `pas ${n}`).toBeGreaterThan(0)
      }
  expect(coups).toBeGreaterThan(0)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

/** Une goule increvable, une tourelle qui ne fait pas mal : qui est frappé, et ce qui tombe, jusqu'à la tourelle ou au joueur. */
async function trajet(plus: Partial<Decor>, solidite: number, preparer: (partie: Partie) => void) {
  const difficulte = { ...COSTAUDS, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], tourelle: { ...B.tourelle, solidite: 1e6, degats: 0.001 }, barricade: { ...B.barricade, solidite } }
  const partie = await creerPartie({ decor: { ...COULOIR, ...plus, paves: [...COULOIR.paves, ...(plus.paves ?? [])] }, difficulte, kitsTourelle: 1, kits: 1 })
  preparer(partie)
  jouer(partie, 40, { ecourter: true })
  const vus: string[] = []
  for (let n = 0; n < enPas(40) && !vus.some((v) => v === 'coup' || v === 'frappe tourelle'); n++)
    for (const e of jouer(partie, 1)) {
      if (e.type === 'coup') vus.push('coup')
      if (e.type === 'frappe' || e.type === 'chute') vus.push(`${e.type} ${partie.etat.emplacements.find((x) => x.nom === e.emplacement)!.sorte}`)
    }
  partie.liberer()
  return vus
}

test('S14 : plus loin que le joueur, à l’écart de lui, elle ne détourne pas la goule', async () => {
  expect(await trajet({}, 1e6, (partie) => poser(partie, 2.9, 7.4))).toEqual(['coup'])
})

test('S14 : au bout d’une passerelle au-dessus du vide, la goule venue de biais la rejoint', async () => {
  // La goule et le joueur sont à 22,5° de la passerelle, entre deux des huit points d'approche ; le joueur est deux fois plus loin.
  const biais = (d: number) => ({ x: d * Math.sin(Math.PI / 8), z: d * Math.cos(Math.PI / 8) })
  const paves: Decor['paves'] = [pave('sol', [0, -0.5, 18], [30, 1, 30]), pave('sol', [0, -0.5, 1], [1.6, 1, 4])]
  const difficulte = { ...COSTAUDS, vagues: [{ goules: 1, brutes: 0, cadence: 1 }], tourelle: { ...B.tourelle, solidite: 1e6, degats: 0.001 } }
  arriverPar({ ...biais(8), pieds: 0 })
  const partie = await creerPartie({ decor: { paves, depart: { x: 0, z: 2.6 } }, difficulte, kitsTourelle: 1 })
  poser(partie, 0, 0)
  jouer(partie, 60, { avant: 1, lacet: Math.PI })
  const but = biais(22)
  for (let n = 0; n < enPas(10) && Math.hypot(but.x - partie.etat.joueur.x, but.z - partie.etat.joueur.z) > 0.3; n++)
    jouer(partie, 1, { avant: 1, lacet: Math.atan2(partie.etat.joueur.x - but.x, partie.etat.joueur.z - but.z) })
  jouer(partie, 40, { ecourter: true })
  const vises = new Set<unknown>()
  let premier: string | undefined
  for (let n = 0; n < enPas(20) && !premier; n++) {
    premier = jouer(partie, 1).find((e) => e.type === 'frappe' || e.type === 'coup')?.type
    for (const e of partie.etat.ennemis) vises.add(e.vise)
  }
  expect([premier, vises.size]).toEqual(['frappe', 1])
  partie.liberer()
})

test('S14 : derrière une barricade, la goule fait un petit détour, et la casse s’il est long', async () => {
  arriverPar({ x: 3, z: -20, pieds: 0 })
  const court = trajet({ depart: { x: 3, z: 3.6 } }, 1e6, (partie) => {
    poser(partie, 3, 5.6)
    poser(partie, 3, 1.6, 'barricade')
    jouer(partie, 60, { droite: -1 })
    jouer(partie, 180, { avant: -1 })
  })
  expect(await court).toEqual(['frappe tourelle'])
  // Un mur dans la longueur, une porte que la barricade ferme, le passage au bout.
  arriverPar({ x: -3, z: -20, pieds: 0 })
  const long = trajet({ paves: [pave('mur', [0, 2, -12], [0.4, 4, 26]), pave('mur', [0, 2, 12], [0.4, 4, 16])], depart: { x: 3, z: 4.5 } }, 1, (partie) => {
    poser(partie, 2.6, 2.5)
    poser(partie, 0, 2.5, 'barricade', Math.PI / 2)
    jouer(partie, 200, { avant: -1 })
  })
  expect(await long).toEqual(['frappe barricade', 'chute barricade', 'frappe tourelle'])
})

test('S6 : une tourelle juste derrière le joueur, dans un couloir : les goules qui attendent ne sont pas replacées', async () => {
  const etroit: Decor = { ...COULOIR, paves: [COULOIR.paves[0]!, pave('mur', [-1.7, 2, 0], [0.4, 4, 50]), pave('mur', [1.7, 2, 0], [0.4, 4, 50])], depart: { x: 0, z: 10 } }
  const difficulte = { ...B, vagues: [{ goules: 14, brutes: 0, cadence: 0.7 }], ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: 1e6, degats: 0.001 } }, tourelle: { ...B.tourelle, degats: 0.001 } }
  const partie = await creerPartie({ decor: etroit, difficulte, kitsTourelle: 1 })
  poser(partie, 0, 11.2)
  jouer(partie, 40, { ecourter: true })
  jouer(partie, enPas(60))
  expect(partie.etat.ennemis.length).toBeGreaterThan(10)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test.for(['brute', 'goule'] as const)('S14, %s : une tourelle posée sous un escalier ne barre pas les marches au-dessus d’elle', async (type) => {
  const pente = Math.atan(0.5)
  const paves: Decor['paves'] = [
    { type: 'rampe', centre: [4, 1.9, 0], taille: [8 / Math.cos(pente), 0.2, 3], pente },
    pave('dalle', [11, 3.9, 0], [6, 0.2, 3]),
    pave('sol', [0, -0.5, 0], [40, 1, 20]),
  ]
  const difficulte = { ...COSTAUDS, vagues: [{ goules: +(type === 'goule'), brutes: +(type === 'brute'), cadence: 1 }], tourelle: { ...B.tourelle, solidite: 1e6, degats: 0.001 } }
  arriverPar({ x: 12, z: 0, pieds: 4 })
  const partie = await creerPartie({ decor: { paves, depart: { x: 4.2, z: 3.5 } }, difficulte, kitsTourelle: 1 })
  poser(partie, 4.2, 0)
  // Au pied de l'escalier, à l'ouest : l'ennemi descend et passe au-dessus d'elle.
  for (const but of [{ x: -4, z: 3.5 }, { x: -6, z: 0 }])
    for (let n = 0; n < enPas(10) && Math.hypot(but.x - partie.etat.joueur.x, but.z - partie.etat.joueur.z) > 0.3; n++)
      jouer(partie, 1, { avant: 1, lacet: Math.atan2(partie.etat.joueur.x - but.x, partie.etat.joueur.z - but.z) })
  jouer(partie, 40, { ecourter: true })
  const suite = jouer(partie, enPas(20))
  expect(suite.some((e) => e.type === 'coup' || e.type === 'frappe')).toBe(true)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('S14 : une tourelle derrière le joueur ne détourne pas la goule ; la brute, elle, va droit au joueur', async () => {
  for (const [type, ou] of [['goule', [0, 8.5]], ['brute', [3, 2.5]]] as const) {
    const { partie, suite } = await assaut(type, [...ou], 1e6)
    expect(suite.filter((e) => e.type === 'frappe'), type).toEqual([])
    expect(suite.some((e) => e.type === 'coup'), type).toBe(true)
    partie.liberer()
  }
})

test.for(Object.entries(DECORS.xiguan.difficultes))('préréglage %s : elle coûte plus cher qu’une barricade, et, tournée vers elle, tue une goule seule avant d’en être atteinte', ([, { tourelle: t, barricade, ennemis }]) => {
  expect(t.prix).toBeGreaterThan(barricade.prix)
  // Le premier coup part dès qu’elle la voit.
  const temps = (Math.ceil(ennemis.goule.vie / t.degats) - 1) * t.delai
  expect(temps * ((ennemis as Difficulte['ennemis']).goule.vitesse ?? TYPES.goule.vitesse)).toBeLessThan(t.portee - TYPES.goule.rayon - TYPES.goule.portee)
})
