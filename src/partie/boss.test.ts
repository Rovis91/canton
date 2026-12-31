// Le boss, le soldat aux braises (#89) : ses plaques, son allure, ce qui l'attire, son arrivée, et qu'on n'est nulle part à l'abri de lui.
import { beforeEach, expect, test, vi } from 'vitest'
import { COINS_DU_QUARTIER, arriverPar, imposer } from './arrivees.ts'
import { BOSS, PLAQUES, plaqueSoufflee, plaqueTouchee, type Plaque } from './boss.ts'
import { DECORS } from './decors.ts'
import type { Decor, Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, composerVague, sansDegat, type Difficulte } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { COMMANDES_NEUTRES as N, JOUEUR, PAS, SEISME, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { MESURES } from './zones.ts'
import { XIGUAN } from './xiguan.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))
beforeEach(() => arriverPar({ x: 0, z: -25, pieds: 0 }))

const B = sansDegat(DIFFICULTES.B)
const SOL: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [60, 1, 60] }
const PLACE: Decor = { paves: [SOL], depart: { x: 0, z: 10 } }
const lui = (partie: Partie) => partie.etat.ennemis.find((e) => e.type === 'boss')

/** Le regard du joueur vers cette hauteur du boss. */
function viser(partie: Partie, haut: number, avance = 0): Partial<Commandes> {
  const { joueur } = partie.etat
  const e = lui(partie)!
  const [dx, dz] = [e.x - joueur.x, e.z - joueur.z]
  return { lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(e.pieds + haut - joueur.pieds - joueur.yeux, Math.hypot(dx, dz) - avance) }
}
/** Joue jusqu'à ce que ce soit vrai, ou tant de secondes ; rend les événements et le temps. */
function jouer(partie: Partie, secondes: number, commander: (n: number) => Partial<Commandes>, fini: () => boolean = () => false) {
  const vus: Evenement[] = []
  let n = 0
  for (; n < secondes / PAS && !fini(); n++) {
    partie.avancer({ ...N, ...commander(n) })
    vus.push(...partie.etat.evenements)
  }
  return { vus, secondes: n * PAS, fini: fini() }
}

test('chaque zone a sa plaque, selon le côté d’où vient le coup ; un souffle prend d’abord celle qui lui fait face, la tête en dernier', () => {
  // Tourné vers +z : sa gauche est vers +x.
  const cas: [Parameters<typeof plaqueTouchee>[0], [number, number], Plaque][] = [['tete', [0, 1], 'tete'], ['jambes', [0, -1], 'jambes'], ['buste', [0.1, 1], 'torse'], ['buste', [0.1, -1], 'dos'], ['bras', [1, 0.2], 'epauleGauche'], ['bras', [-1, 0.2], 'epauleDroite']]
  for (const [zone, de, plaque] of cas) {
    expect(plaqueTouchee(zone, de, 0)).toBe(plaque)
    // La même chose, tout tourné d'un quart de tour.
    expect(plaqueTouchee(zone, [de[1], -de[0]], Math.PI / 2)).toBe(plaque)
  }
  const reste = new Map(PLAQUES.map((plaque) => [plaque, 1]))
  const ordre: Plaque[] = []
  for (let plaque; (plaque = plaqueSoufflee(reste, [0, -1], 0)); reste.delete(plaque)) ordre.push(plaque)
  expect([ordre[0], ordre.at(-1), new Set(ordre).size]).toEqual(['dos', 'tete', PLAQUES.length])
})

test('une plaque entière arrête les balles ; elle saute, il accélère ; dessous, la tête compte double', async () => {
  const partie = await creerPartie({ decor: PLACE, difficulte: B, ennemis: [{ type: 'boss', x: 0, z: -15 }], hasard: () => 0 })
  jouer(partie, 0.5, () => ({}))
  const vie = lui(partie)!.vie
  const { haut, avance } = MESURES.boss.tete
  const { vus } = jouer(partie, 20, (n) => ({ ...viser(partie, haut, avance), tir: n % 2 === 0 }), () => !lui(partie)!.plaques!.includes('tete'))
  const plombs = vus.filter((e) => e.type === 'plomb')
  expect(plombs.length).toBe(Math.ceil(BOSS.plaque / (15 * BOSS.balle)))
  expect(plombs.map((e) => e.tombe)).toEqual([...Array(plombs.length - 1).fill(false), true])
  expect(vus.some((e) => e.type === 'touche')).toBe(false)
  expect(lui(partie)).toMatchObject({ vie, plaques: PLAQUES.filter((p) => p !== 'tete') })
  const dessous = jouer(partie, 3, (n) => ({ ...viser(partie, haut, avance), tir: n % 2 === 0 }), () => lui(partie)!.vie < vie).vus.find((e) => e.type === 'touche')
  expect(dessous).toMatchObject({ zone: 'tete', degats: 30, sorte: 'boss' })
  partie.liberer()
  // Son allure : plus lent qu'une goule avec tout son plomb ; nu, plus vite que le joueur qui marche, jamais autant que celui qui court.
  expect(TYPES.boss.vitesse).toBeLessThan(TYPES.goule.vitesse)
  const nu = TYPES.boss.vitesse + PLAQUES.length * BOSS.parPlaque
  expect(nu).toBeGreaterThan(DEPLACEMENT.marche)
  expect(nu).toBeLessThan(0.75 * DEPLACEMENT.sprint)
})

test('la grenade et le fusil de chasse font sauter une plaque bien plus vite ; la mailloche et le pistolet y arrivent aussi, et le tuent', async () => {
  const essai = async (options: Parameters<typeof creerPartie>[0], commander: (partie: Partie, n: number) => Partial<Commandes>, secondes: number, mort = false) => {
    const partie = await creerPartie({ decor: PLACE, difficulte: B, ...options })
    jouer(partie, 0.1, () => ({}))
    const suite = jouer(partie, secondes, (n) => commander(partie, n), () => (mort ? !lui(partie) : lui(partie)!.plaques!.length < PLAQUES.length))
    const allure = suite.vus.filter((e) => e.type === 'plomb').length
    partie.liberer()
    return { ...suite, allure }
  }
  const tirer = (partie: Partie, n: number) => ({ ...viser(partie, MESURES.boss.bassin + 0.2), tir: n % 2 === 0 })
  const loin = [{ type: 'boss' as const, x: 0, z: 2 }]
  const pistolet = await essai({ ennemis: loin }, tirer, 20)
  const chasse = await essai({ ennemis: loin, seconde: 'chasse' }, tirer, 20)
  expect([pistolet.fini, chasse.fini]).toEqual([true, true])
  expect(chasse.secondes).toBeLessThan(pistolet.secondes / 4)
  // Une grenade à ses pieds fait sauter une plaque, une seule.
  const souffle = await essai({ ennemis: [{ type: 'boss', x: 0, z: 4 }] }, (partie, n) => ({ ...viser(partie, 0), lancer: n === 0 }), 6)
  expect(souffle.vus.filter((e) => e.type === 'plomb')).toEqual([expect.objectContaining({ tombe: true })])
  // Sans rien d'autre que la mailloche, sur un joueur que rien ne blesse ; puis le pistolet seul, dont la réserve ne finit pas.
  expect((await essai({ ennemis: [{ type: 'boss', x: 0, z: 8.3 }] }, (partie, n) => ({ ...viser(partie, 1.4), frapper: n % 2 === 0 }), 180, true)).fini).toBe(true)
  const fusillade = await essai({ ennemis: loin }, (partie, n) => ({ ...viser(partie, MESURES.boss.bassin + 0.2), tir: n % 2 === 0, recharger: partie.etat.arme.portees[0]!.balles === 0 }), 180, true)
  expect(fusillade.vus.some((e) => e.type === 'mort' && e.sorte === 'boss')).toBe(true)
})

test('son coup prévient deux fois plus longtemps que celui d’une goule, et ne tue jamais d’un coup un joueur en pleine vie', async () => {
  for (const { ennemis } of Object.values(DIFFICULTES)) {
    expect(ennemis.boss.degats).toBeLessThan(0.6 * JOUEUR.vie)
    expect(ennemis.boss.degats).toBeGreaterThan(ennemis.brute.degats)
  }
  const partie = await creerPartie({ decor: PLACE, difficulte: DIFFICULTES.B, ennemis: [{ type: 'boss', x: 0, z: 7 }] })
  let signal = 0
  for (let n = 0; n < 600; n++) {
    partie.avancer(N)
    if (partie.etat.evenements.some((e) => e.type === 'coup')) break
    signal = lui(partie)?.signal ? signal + 1 : 0
  }
  expect(signal * PAS).toBeCloseTo(BOSS.signal, 2)
  expect(partie.etat.vie).toBe(JOUEUR.vie - DIFFICULTES.B.ennemis.boss.degats)
  partie.liberer()
})

test('les tourelles le visent avant un ennemi plus proche ; il va droit à la tourelle, et casse un mur en peu de coups', async () => {
  // Le mur, puis la tourelle derrière lui, loin du joueur ; posés une fois la terre calmée (#122).
  arriverPar({ x: 0, z: -20, pieds: 0 })
  const couloir: Decor = { paves: [SOL, ...[-2, 2].map((x): Pave => ({ type: 'mur', centre: [x, 5, 0], taille: [1, 10, 60] }))], depart: { x: 0, z: 10 } }
  const partie = await creerPartie({ decor: couloir, difficulte: { ...DIFFICULTES.B, vagues: [{ goules: 0, brutes: 0, cadence: 0.1, boss: true }] }, kitsMur: 1, kitsTourelle: 1 })
  jouer(partie, 1, () => ({ ecourter: true }), () => partie.etat.moment === 'vague')
  jouer(partie, PAS, () => ({ apercu: { lacet: 0, ou: { x: 0, z: 7.3 }, sorte: 'mur' }, poser: true }))
  jouer(partie, PAS, () => ({ apercu: { lacet: 0, ou: { x: 0, z: 9 }, sorte: 'tourelle' }, poser: true }))
  expect(partie.etat.emplacements.map((e) => e.sorte)).toEqual(['mur', 'tourelle'])
  const { vus } = jouer(partie, 60, () => ({}), () => partie.etat.emplacements.every((e) => e.solidite <= 0))
  const frappes = vus.filter((e) => e.type === 'frappe').map((e) => e.emplacement)
  expect(frappes.filter((nom) => nom === 'pose-1').length).toBeLessThanOrEqual(5)
  expect([...new Set(frappes)]).toEqual(['pose-1', 'pose-2'])
  partie.liberer()

  // Une goule à trois mètres de la tourelle, lui à dix : la première balle est pour lui.
  const place = await creerPartie({ decor: { ...PLACE, depart: { x: 20, z: 10 } }, difficulte: B, kitsTourelle: 1, ennemis: [{ type: 'goule', x: 18, z: 4 }, { type: 'boss', x: 24, z: -2 }] })
  const tirs = jouer(place, 6, (n) => (n === 0 ? { apercu: { lacet: 0, ou: { x: 18, z: 7.5 }, sorte: 'tourelle' }, poser: true } : {})).vus
  expect(tirs.find((e) => e.type === 'plomb' || (e.type === 'touche' && e.cause === 'tourelle'))).toMatchObject({ type: 'plomb' })
  place.liberer()
})

test.for([8, 14])('un mur ferme le seul passage, %i goules y sont avant lui : il fend la foule et le casse en peu de coups', async (goules) => {
  const mur = (x: number, z: number, l: number, p: number): Pave => ({ type: 'mur', centre: [x, 5, z], taille: [l, 10, p] })
  // Une porte de 3 m, puis un couloir de 3 m de large.
  for (const paves of [[SOL, mur(-15.75, 0, 28.5, 1), mur(15.75, 0, 28.5, 1)], [SOL, mur(-2, 0, 1, 60), mur(2, 0, 1, 60)]]) {
    const difficulte = { ...DIFFICULTES.B, vagues: [{ goules, brutes: 0, cadence: 0.3, boss: true }] }
    const partie = await creerPartie({ decor: { paves, depart: { x: 0, z: 3 } }, difficulte, kitsMur: 1 })
    jouer(partie, PAS, () => ({ apercu: { lacet: 0, ou: { x: 0, z: 0 }, sorte: 'mur' }, poser: true }))
    expect(partie.etat.emplacements).toHaveLength(1)
    const { fini, vus } = jouer(partie, 40, () => ({ ecourter: true }), () => partie.etat.emplacements[0]!.solidite <= 0)
    expect([fini, vus.filter((e) => e.type === 'frappe' && e.degats > 100).length <= 5]).toEqual([true, true])
    partie.liberer()
  }
})

test('seizième vague : lui seul ; on ne gagne pas avant qu’il tombe', async () => {
  for (const d of Object.values(DECORS.xiguan.difficultes)) {
    for (const numero of d.vagues.keys()) {
      const { ennemis } = composerVague(d, numero + 1)
      const rang = ennemis.findIndex((e) => e.type === 'boss')
      expect(rang >= 0, `vague ${numero + 1}`).toBe(numero + 1 === d.derniere)
      if (rang < 0) continue
      expect(ennemis.filter((e) => e.type === 'boss')).toHaveLength(1)
      // Seul face au joueur (#122).
      expect(ennemis).toHaveLength(1)
    }
  }
  const difficulte: Difficulte = { ...B, derniere: 1, vagues: [{ goules: 1, brutes: 0, cadence: 0.1, boss: true }], ennemis: { ...B.ennemis, boss: { vie: 15, degats: 0, gain: 0 } } }
  const partie = await creerPartie({ decor: PLACE, difficulte, hasard: () => 0 })
  jouer(partie, 1 + SEISME, () => ({ ecourter: true }), () => partie.etat.ennemis.length === 2)
  const sur = (type: string, haut: number) => (n: number): Partial<Commandes> => {
    const e = partie.etat.ennemis.find((e) => e.type === type)!
    const { joueur } = partie.etat
    return { lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z), tangage: Math.atan2(haut - joueur.yeux, Math.hypot(e.x - joueur.x, e.z - joueur.z)), tir: n % 2 === 0, recharger: partie.etat.arme.portees[0]!.balles === 0 }
  }
  jouer(partie, 60, sur('goule', 1), () => !partie.etat.ennemis.some((e) => e.type === 'goule'))
  expect([partie.etat.ennemis.map((e) => e.type), partie.etat.victoire]).toEqual([['boss'], false])
  jouer(partie, 60, sur('boss', 1.4), () => partie.etat.ennemis.length === 0)
  expect(partie.etat.victoire).toBe(true)
  partie.liberer()
})

test('du quai, il rejoint et frappe le joueur au sol et à chaque étage, sans être replacé', { tags: ['long'] }, async () => {
  const lieux = [XIGUAN.depart, ...XIGUAN.robots!.recoins.map(({ ou }) => ({ x: ou.x, z: ou.z, pieds: ou.y })), ...Object.values(XIGUAN.caisses!).map(({ volume: { centre: [x, y, z] } }) => ({ x, z, pieds: y + 0.3 }))]
  expect(new Set(lieux.map((l) => Math.round(l.pieds ?? 0))).size).toBeGreaterThan(1)
  for (const depart of lieux) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: DIFFICULTES.B, depart, ennemis: [{ type: 'boss', ...COINS_DU_QUARTIER[0]! }] })
    const { vus } = jouer(partie, 120, () => ({}), () => partie.etat.compteurs.coupsRecus > 0)
    expect(vus.some((e) => e.type === 'coup'), JSON.stringify(depart)).toBe(true)
    expect(partie.etat.compteurs.replacements, JSON.stringify(depart)).toBe(0)
    partie.liberer()
  }
})

test('le boss arrive : la terre tremble, tout ce qui est construit tombe, et lui ne paraît qu’après', async () => {
  const difficulte = { ...DIFFICULTES.B, vagues: [{ goules: 0, brutes: 0, cadence: 0.1, boss: true }] }
  const partie = await creerPartie({ decor: PLACE, difficulte, kits: 1, kitsMine: 1, kitsBarbele: 1 })
  for (const sorte of ['barricade', 'mine', 'barbele'] as const) {
    const pose = { apercu: { lacet: 0, sorte }, tangage: -0.6, lacet: sorte === 'barricade' ? 0 : sorte === 'mine' ? 2 : 4 }
    jouer(partie, 2, () => pose)
    jouer(partie, 1, () => ({ ...pose, poser: true }))
    jouer(partie, 0.2, () => ({}))
  }
  const { etat } = partie
  expect([etat.emplacements.filter((e) => e.posee && e.solidite > 0).length, etat.mines.length, etat.barbeles.length]).toEqual([1, 1, 1])
  let seisme = false
  jouer(partie, 1, () => ({ ecourter: true }), () => (seisme ||= etat.evenements.some((e) => e.type === 'seisme')))
  expect([seisme, etat.vague]).toEqual([true, 1])
  expect([etat.emplacements.filter((e) => e.posee && e.solidite > 0).length, etat.mines.length, etat.barbeles.length]).toEqual([0, 0, 0])
  jouer(partie, SEISME - 0.5, () => ({}))
  expect(etat.ennemis).toEqual([])
  jouer(partie, 3, () => ({}), () => etat.ennemis.length > 0)
  expect(etat.ennemis.map((e) => e.type)).toEqual(['boss'])
  partie.liberer()
})
