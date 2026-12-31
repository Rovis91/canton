import { afterEach, expect, test } from 'vitest'
import { COUP, bronze } from './corpsACorps.ts'
import type { Decor, Volume } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Partie } from './partie.ts'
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
  partie = await creerPartie({ decor: XIGUAN, ouvert: true, depart: devantLeGong })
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

test('dans le quartier, rien ne vient tant qu’on ne sonne pas : dix minutes sans toucher à rien ne changent ni la vie, ni l’argent, ni le panier', { tags: ['long'] }, async () => {
  partie = await creerPartie({ decor: XIGUAN, ouvert: true })
  const { compteARebours, vie, argent, panier } = structuredClone(partie.etat)
  pas({}, enPas(600))
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, compteARebours, vie, argent, panier, ennemis: [] })
})

/** Le regard de ces pieds vers ce point. */
const vers = ({ x, z, pieds }: { x: number; z: number; pieds: number }, [cx, cy, cz]: readonly number[]) => ({ lacet: Math.atan2(x - cx!, z - cz!), tangage: Math.atan2(cy! - pieds - HAUTEUR_YEUX, Math.hypot(cx! - x, cz! - z)) })
test.for([['gong', -12], ['cloche', -6]] as const)('une balle dans le bronze, de loin, sonne et appelle la vague : %s ; une rafale ne sonne qu’une fois, à côté ou derrière un mur rien', async ([nom, dz]) => {
  const volume: Volume = XIGUAN[nom]!
  const cible = bronze(volume, nom === 'cloche').centre
  const ici = { x: volume.centre[0], z: volume.centre[2] + dz, pieds: 0 }
  // La première vague est vide : elle finit aussitôt, la rafale dure encore, et la seconde ne doit pas partir.
  const vide = { goules: 0, brutes: 0, cadence: 1 }
  const creer = (decor: Decor = XIGUAN) => creerPartie({ decor, ouvert: true, depart: ici, seconde: 'assaut', difficulte: { ...DIFFICULTES.B, vagues: [vide, vide, vide] }, hasard: () => 0.5 })
  const sons = (evenements: { type: string }[]) => evenements.filter((e) => e.type === 'gong' || e.type === 'vague').map((e) => e.type)
  partie = await creer()
  pas({}, 10)
  const vise = vers(ici, cible)
  // À travers le portique, sous le bronze : rien.
  expect(sons(pas({ ...vise, tangage: vise.tangage - 0.13, tir: true }, 5))).toEqual([])
  pas({}, 60)
  const rafale = pas({ ...vise, tir: true }, 100)
  expect(rafale.filter((e) => e.type === 'tir').length).toBeGreaterThan(5)
  expect(sons(rafale)).toEqual(['gong', 'vague'])
  expect(rafale.find((e) => e.type === 'gong')).toEqual({ type: 'gong', point: volume.centre, ...(nom === 'cloche' && { cloche: true }) })
  // Un autre tir, plus tard, en est un autre.
  pas({}, 200)
  expect(sons(pas({ ...vise, tir: true }, 5))).toEqual(['gong', 'vague'])
  partie.liberer()
  partie = await creer({ ...XIGUAN, paves: [...XIGUAN.paves, { type: 'mur', centre: [ici.x, 2, ici.z - Math.sign(dz) * 2], taille: [3, 4, 0.2] }] })
  pas({}, 10)
  expect(sons(pas({ ...vise, tir: true }, 60))).toEqual([])
})

test('après une vague non plus : dix minutes de calme, puis le coup de gong ; sonner ne rapporte rien', { tags: ['long'] }, async () => {
  const vide = { goules: 0, brutes: 0, cadence: 1 }
  partie = await creerPartie({ decor: XIGUAN, ouvert: true, depart: devantLeGong, difficulte: { ...DIFFICULTES.B, vagues: [vide, { ...vide, goules: 1 }] } })
  const { compteARebours, argent } = partie.etat
  pas({ lacet: Math.PI, frapper: true })
  pas({}, enPas(600))
  // La vague 1, sans personne, n'a versé que sa prime.
  const calme = { vague: 1, argent: argent + DIFFICULTES.B.prime }
  expect(partie.etat).toMatchObject({ ...calme, moment: 'intermede', compteARebours })
  pas({ lacet: Math.PI, frapper: true })
  expect(partie.etat).toMatchObject({ ...calme, vague: 2, moment: 'vague' })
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
  const [x, , z] = XIGUAN.emplacements!.tasDuQuai!.centre
  partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 1.5, z }, ennemis: [{ type: 'brute', x: x + 1.5, z }] })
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
  partie = await creerPartie({ decor: XIGUAN, ouvert: true, graine: 1 })
  const vus: string[] = []
  for (let n = 0; n < enPas(60) && !partie.etat.vague; n++) {
    partie.avancer(robot.commandes(partie.etat))
    vus.push(...partie.etat.evenements.map((e) => e.type))
  }
  robot.liberer()
  expect(vus).toContain('gong')
  expect(partie.etat.vague).toBe(1)
})

test('de chacun de ses recoins, le campeur sonne avant une minute et demie, même si le panier refuse tout', { tags: ['long'] }, async () => {
  for (let graine = 0; graine < XIGUAN.robots!.recoins.length; graine++) {
    // Tout lui est offert et rien ne se vend : sans patience, il commanderait sans fin.
    const robot = await creerRobotJoueur('campeur', { ...DIFFICULTES.B, prix: { ...DIFFICULTES.B.prix, chasse: 0 } }, graine, XIGUAN)
    partie = await creerPartie({ decor: XIGUAN, ouvert: true, graine, difficulte: { ...DIFFICULTES.B, argentDeDepart: 0 } })
    for (let n = 0; n < enPas(90) && !partie.etat.vague; n++) partie.avancer(robot.commandes(partie.etat))
    expect(partie.etat.vague, `recoin ${graine}`).toBe(1)
    robot.liberer()
    if (graine < XIGUAN.robots!.recoins.length - 1) partie.liberer()
  }
})

test('le gong arrête le joueur qui marche dessus', async () => {
  const [, , z] = XIGUAN.gong!.centre
  partie = await creerPartie({ decor: XIGUAN, depart: { ...devantLeGong, z: z + 2 }, ennemis: [] })
  pas({ avant: 1 }, 60)
  expect(partie.etat.joueur.z).toBeGreaterThan(z + XIGUAN.gong!.taille[2] / 2)
})
