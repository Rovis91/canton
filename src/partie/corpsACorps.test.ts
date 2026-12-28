import { afterEach, expect, test } from 'vitest'
import { COUP } from './corpsACorps.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { creerRobotJoueur } from './robots.ts'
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
/** Le gong du quartier est sur l'estrade de la place : à un pas devant lui. */
const devantLeGong = { x: XIGUAN.gong!.centre[0], z: XIGUAN.gong!.centre[2] - 1.4, pieds: XIGUAN.gong!.centre[1] - XIGUAN.gong!.taille[1] / 2 }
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
const { degats, delai } = DIFFICULTES.B.corpsACorps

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
  pas({}, enPas(delai))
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
  expect(await jouer(12, 10, EST)).toEqual([{ type: 'corpsACorps', touche: 'ennemi' }, degats])
  expect(await jouer(12, 10, -EST)).toEqual([{ type: 'corpsACorps', touche: null }, 0])
  expect(await jouer(14, 10, EST)).toEqual([{ type: 'corpsACorps', touche: null }, 0])
  partie = await creerPartie({ decor: SALLE, depart: { x: 10, z: 7.5 }, ennemis: [{ type: 'brute', x: 10, z: 5.6 }] })
  pas()
  expect(pas({ frapper: true })).toContainEqual({ type: 'corpsACorps', touche: null })
  expect(partie.etat.ennemis[0]!.vie).toBe(vie)
})

test('tuer au corps à corps paie comme une balle et se dit dans l’événement', async () => {
  partie = await creerPartie({ decor: { ...SALLE, gong: undefined }, ennemis: [{ type: 'goule', x: 11.5, z: 10 }], difficulte: { ...DIFFICULTES.B, ennemis: { ...DIFFICULTES.B.ennemis, goule: { vie: degats, degats: 0, gain: 10 } } } })
  pas()
  const { argent } = partie.etat
  expect(pas({ frapper: true, lacet: EST }).find((e) => e.type === 'mort')).toMatchObject({ cause: 'coup', sorte: 'goule' })
  expect(partie.etat.argent).toBe(argent + 10)
})

test('dans le quartier, un coup sur le gong appelle la vague ; à côté, rien, et pendant la vague il ne fait que sonner', async () => {
  partie = await creerPartie({ decor: XIGUAN, depart: devantLeGong })
  pas({}, 5)
  // Dos au gong.
  expect(pas({ frapper: true }).map((e) => e.type)).toEqual(['corpsACorps'])
  expect(partie.etat.moment).toBe('intermede')
  pas({}, 60)
  expect(pas({ frapper: true, lacet: Math.PI }).map((e) => e.type)).toEqual(['corpsACorps', 'gong', 'vague'])
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 1 })
  pas({}, 60)
  expect(pas({ frapper: true, lacet: Math.PI }).map((e) => e.type)).toEqual(['corpsACorps', 'gong'])
  expect(partie.etat.vague).toBe(1)
})

test('dans le quartier, rien ne vient tant qu’on ne sonne pas : dix minutes sans toucher à rien ne changent ni la vie, ni l’argent, ni le panier', async () => {
  partie = await creerPartie({ decor: XIGUAN })
  const { compteARebours, vie, argent, panier } = structuredClone(partie.etat)
  pas({}, enPas(600))
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, compteARebours, vie, argent, panier, ennemis: [] })
}, 30_000)

test('après une vague non plus : dix minutes de calme, puis le coup de gong ; sonner ne rapporte rien', async () => {
  const vide = { goules: 0, brutes: 0, entrees: [0], cadence: 1 }
  partie = await creerPartie({ decor: XIGUAN, depart: devantLeGong, difficulte: { ...DIFFICULTES.B, vagues: [vide, { ...vide, goules: 1 }] } })
  const { compteARebours, argent } = partie.etat
  pas({ lacet: Math.PI, frapper: true })
  pas({}, enPas(600))
  // La vague 1, sans personne, n'a versé que sa prime.
  const calme = { vague: 1, argent: argent + DIFFICULTES.B.prime }
  expect(partie.etat).toMatchObject({ ...calme, moment: 'intermede', compteARebours })
  pas({ lacet: Math.PI, frapper: true })
  expect(partie.etat).toMatchObject({ ...calme, vague: 2, moment: 'vague' })
}, 30_000)

test('le gong ne cache pas l’arrivée du sud : aucune goule n’y naît sous les yeux de celui qui vient de sonner', async () => {
  const sud = XIGUAN.entrees!.findIndex((e) => e.z === 111)
  for (const [lacet, attendu] of [[Math.PI, false], [0, true]] as const) {
    partie = await creerPartie({ decor: XIGUAN, depart: devantLeGong, difficulte: { ...DIFFICULTES.B, vagues: [{ goules: 4, brutes: 0, entrees: [sud, 0], cadence: 0.5 }] } })
    pas({ lacet: Math.PI, frapper: true })
    const nees = new Map<number, number>()
    for (let n = 0; n < enPas(4); n++) {
      pas({ lacet })
      for (const e of partie.etat.ennemis) if (!nees.has(e.id)) nees.set(e.id, e.z)
    }
    expect(nees.size).toBe(4)
    expect([...nees.values()].some((ou) => ou > 105), `regard ${lacet}`).toBe(attendu)
    if (!attendu) partie.liberer()
  }
})

test('un cassable tombe sous les coups, et le journal dit par quoi', async () => {
  const volume = XIGUAN.emplacements!.tasDuQuai!
  partie = await creerPartie({ decor: XIGUAN, depart: { x: volume.centre[0] + 1.6, z: volume.centre[2] }, ennemis: [] })
  pas({}, 5)
  for (let n = 0; n < Math.ceil(DIFFICULTES.B.cassables.tas / degats); n++) {
    expect(pas({ frapper: true, lacet: -EST })).toContainEqual({ type: 'corpsACorps', touche: 'cassable' })
    pas({}, enPas(delai))
  }
  expect(partie.etat.emplacements.find((e) => e.nom === 'tasDuQuai')!.solidite).toBe(0)
  expect(partie.etat.journal.vagues[0]!.casses).toEqual([{ nom: 'tasDuQuai', cause: 'coup' }])
})

test('portée, dégâts et délai viennent de la difficulté', async () => {
  const corpsACorps = { degats: 7, portee: 3.5, delai: 2 }
  partie = await creerPartie({ decor: { ...SALLE, gong: undefined }, ennemis: [{ type: 'brute', x: 14, z: 10 }], difficulte: { ...DIFFICULTES.B, corpsACorps } })
  pas()
  pas({ frapper: true, lacet: EST })
  expect(partie.etat.ennemis[0]!.vie).toBe(DIFFICULTES.B.ennemis.brute.vie - 7)
  pas({}, enPas(1.5))
  expect(pas({ frapper: true }).some((e) => e.type === 'corpsACorps')).toBe(false)
  pas({}, enPas(0.5))
  expect(pas({ frapper: true }).some((e) => e.type === 'corpsACorps')).toBe(true)
})

test('le coup ne traverse pas un cassable debout, et interrompt le rechargement', async () => {
  const [x, , z] = XIGUAN.emplacements!.cloisonDesAteliers!.centre
  partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 1, z }, ennemis: [{ type: 'brute', x: x + 1, z }] })
  pas({ tir: true })
  pas({ recharger: true }, 5)
  expect(partie.etat.arme.recharge).toBeGreaterThan(0)
  const { vie } = partie.etat.ennemis[0]!
  expect(pas({ frapper: true, lacet: EST })).toContainEqual({ type: 'corpsACorps', touche: 'cassable' })
  expect(partie.etat.ennemis[0]!.vie).toBe(vie)
  expect(partie.etat.arme.recharge).toBe(0)
})

test('le robot économe appelle la première vague au gong', async () => {
  const robot = await creerRobotJoueur('econome', DIFFICULTES.B, 1, XIGUAN)
  partie = await creerPartie({ decor: XIGUAN, graine: 1 })
  const vus: string[] = []
  for (let n = 0; n < enPas(60) && !partie.etat.vague; n++) {
    partie.avancer(robot.commandes(partie.etat))
    vus.push(...partie.etat.evenements.map((e) => e.type))
  }
  robot.liberer()
  expect(vus).toContain('gong')
  expect(partie.etat.vague).toBe(1)
})

test('de chacun de ses recoins, le campeur sonne avant une minute et demie, même si le panier refuse tout', async () => {
  for (let graine = 0; graine < XIGUAN.robots!.recoins.length; graine++) {
    // Tout lui est offert et rien ne se vend : sans patience, il commanderait sans fin.
    const robot = await creerRobotJoueur('campeur', { ...DIFFICULTES.B, prix: { ...DIFFICULTES.B.prix, chasse: 0 } }, graine, XIGUAN)
    partie = await creerPartie({ decor: XIGUAN, graine, difficulte: { ...DIFFICULTES.B, argentDeDepart: 0 } })
    for (let n = 0; n < enPas(90) && !partie.etat.vague; n++) partie.avancer(robot.commandes(partie.etat))
    expect(partie.etat.vague, `recoin ${graine}`).toBe(1)
    robot.liberer()
    if (graine < XIGUAN.robots!.recoins.length - 1) partie.liberer()
  }
}, 60_000)

test('le gong arrête le joueur qui marche dessus', async () => {
  const [, , z] = XIGUAN.gong!.centre
  partie = await creerPartie({ decor: XIGUAN, depart: { ...devantLeGong, z: z + 2 }, ennemis: [] })
  pas({ avant: 1 }, 60)
  expect(partie.etat.joueur.z).toBeGreaterThan(z + XIGUAN.gong!.taille[2] / 2)
})
