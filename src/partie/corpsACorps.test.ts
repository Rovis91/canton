import { afterEach, expect, test } from 'vitest'
import { COUP } from './corpsACorps.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { XIGUAN } from './xiguan.ts'

let partie: Partie
afterEach(() => partie.liberer())
const pas = (commandes: Partial<Commandes> = {}, fois = 1) => {
  const evenements = []
  for (let n = 0; n < fois; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    evenements.push(...partie.etat.evenements)
  }
  return evenements
}
/** Un sol nu, un mur au nord à 3 m, un gong à l'est. */
const SALLE: Decor = {
  nom: 'essai',
  depart: { x: 10, z: 10 },
  paves: [
    { type: 'sol', centre: [10, -0.5, 10], taille: [20, 1, 20] },
    { type: 'mur', centre: [10, 1.5, 6.9], taille: [6, 3, 0.2] },
  ],
  gong: { centre: [12, 1.1, 10], taille: [0.5, 2.2, 1.6] },
}
const EST = -Math.PI / 2

test('un coup par appui, au plus un par délai, et l’arme à feu se tait pendant le geste', async () => {
  partie = await creerPartie({ decor: SALLE, ennemis: [] })
  pas({}, 10)
  const coups = (evenements: { type: string }[]) => evenements.filter((e) => e.type === 'corpsACorps').length
  expect(coups(pas({ frapper: true }, 120))).toBe(1)
  pas()
  expect(coups(pas({ frapper: true }))).toBe(1)
  // Relâchée puis reprise trop tôt : rien.
  pas()
  expect(coups(pas({ frapper: true }))).toBe(0)
  pas({}, enPas(COUP.delai))
  const suite = [...pas({ frapper: true, tir: true }), ...pas({ tir: true }, enPas(COUP.arme) - 1)]
  expect(suite.some((e) => e.type === 'tir')).toBe(false)
  expect(partie.etat.arme.portees[0]!.balles).toBe(8)
})

test('le coup touche le plus proche des ennemis devant, pas derrière, ni trop loin, ni à travers un mur', async () => {
  const { vie } = DIFFICULTES.B.ennemis.brute
  const jouer = async (x: number, z: number, lacet: number) => {
    partie = await creerPartie({ decor: { ...SALLE, gong: undefined }, ennemis: [{ type: 'brute', x, z }] })
    pas()
    const [evenement] = pas({ frapper: true, lacet }).filter((e) => e.type === 'corpsACorps')
    const perdu = vie - partie.etat.ennemis[0]!.vie
    partie.liberer()
    return [evenement, perdu]
  }
  expect(await jouer(12, 10, EST)).toEqual([{ type: 'corpsACorps', touche: 'ennemi' }, COUP.degats])
  expect(await jouer(12, 10, -EST)).toEqual([{ type: 'corpsACorps', touche: null }, 0])
  expect(await jouer(14, 10, EST)).toEqual([{ type: 'corpsACorps', touche: null }, 0])
  partie = await creerPartie({ decor: SALLE, depart: { x: 10, z: 7.5 }, ennemis: [{ type: 'brute', x: 10, z: 5.6 }] })
  pas()
  expect(pas({ frapper: true })).toContainEqual({ type: 'corpsACorps', touche: null })
  expect(partie.etat.ennemis[0]!.vie).toBe(vie)
})

test('tuer au corps à corps paie comme une balle et se dit dans l’événement', async () => {
  partie = await creerPartie({ decor: { ...SALLE, gong: undefined }, ennemis: [{ type: 'goule', x: 11.5, z: 10 }], difficulte: { ...DIFFICULTES.B, ennemis: { ...DIFFICULTES.B.ennemis, goule: { vie: COUP.degats, degats: 0, gain: 10 } } } })
  pas()
  const { argent } = partie.etat
  expect(pas({ frapper: true, lacet: EST }).find((e) => e.type === 'mort')).toMatchObject({ cause: 'coup', sorte: 'goule' })
  expect(partie.etat.argent).toBe(argent + 10)
})

test('dans le quartier, un coup sur le gong appelle la vague ; à côté, rien, et pendant la vague il ne fait que sonner', async () => {
  const [x, , z] = XIGUAN.gong!.centre
  partie = await creerPartie({ decor: XIGUAN, depart: { x, z: z + 1.4 } })
  pas({}, 5)
  // Dos au gong.
  expect(pas({ frapper: true, lacet: Math.PI }).map((e) => e.type)).toEqual(['corpsACorps'])
  expect(partie.etat.moment).toBe('intermede')
  pas({}, 60)
  expect(pas({ frapper: true }).map((e) => e.type)).toEqual(['corpsACorps', 'gong', 'vague'])
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 1 })
  pas({}, 60)
  expect(pas({ frapper: true }).map((e) => e.type)).toEqual(['corpsACorps', 'gong'])
  expect(partie.etat.vague).toBe(1)
})

test('un cassable tombe sous les coups, et le journal dit par quoi', async () => {
  const volume = XIGUAN.emplacements!.tasDuQuai!
  partie = await creerPartie({ decor: XIGUAN, depart: { x: volume.centre[0] + 1.6, z: volume.centre[2] }, ennemis: [] })
  pas({}, 5)
  for (let n = 0; n < Math.ceil(DIFFICULTES.B.cassables.tas / COUP.degats); n++) {
    expect(pas({ frapper: true, lacet: -EST })).toContainEqual({ type: 'corpsACorps', touche: 'cassable' })
    pas({}, enPas(COUP.delai))
  }
  expect(partie.etat.emplacements.find((e) => e.nom === 'tasDuQuai')!.solidite).toBe(0)
  expect(partie.etat.journal.vagues[0]!.casses).toEqual([{ nom: 'tasDuQuai', cause: 'coup' }])
})
