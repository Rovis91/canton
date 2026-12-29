// Ticket #14 : vagues, intermède, vie et mort, par l'interface de la partie. Critères de la spec E2 : C10, C11 (première partie),
// C12, C14 (sans barricade), C20, C23 (gains). Les valeurs de sensation se lisent dans le code ; les 45 s de l'intermède, la
// demi-seconde de la touche et les 30 ennemis en jeu sont fixés par la spec.
// Ticket #22 : C11 bis, aucune apparition à une entrée que le joueur voit (amendement 1 de la spec) ; le replacement est dans ennemis.test.ts.
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { PISTOLET } from './arme.ts'
import { STAND_DE_TIR } from './decor.ts'
import { DIFFICULTES, composerVague, sansDegat, type Difficulte } from './difficulte.ts'
import { GRENADE } from '../grenade/grenade.ts'
import { ANGLE_DE_VUE, DERNIERS, HATE, PAS_SIGNAL, TYPES, entreCentres, type TypeEnnemi } from './ennemis.ts'
import type { Journal } from './journal.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, JOUEUR, PAS_DE_VICTOIRE, RAYON_JOUEUR, creerPartie, type Commandes, type Options, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { creerRobot } from './robot.ts'

const { B } = DIFFICULTES
const INTERMEDE = 45 * 60
const DEMI_SECONDE = 30
const EN_JEU_AU_PLUS = 30
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const ecourter = (partie: Partie) => avancer(partie, DEMI_SECONDE, { ecourter: true })
const evenements = (partie: Partie, type: string) => partie.etat.evenements.filter((e) => e.type === type)

/** Un pas où le joueur, immobile, tire sur l'ennemi le plus proche, en retranchant ce qu'il reste du recul. */
function tirerSurLePlusProche(partie: Partie) {
  const { joueur, ennemis, arme } = partie.etat
  const auSol = (e: { x: number; z: number }) => Math.hypot(e.x - joueur.x, e.z - joueur.z)
  const e = ennemis.toSorted((a, b) => auSol(a) - auSol(b))[0]
  if (!e) return avancer(partie, 1)
  avancer(partie, 1, {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + TYPES[e.type].rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(e)) - (arme.recul * Math.PI) / 180,
    tir: partie.etat.pas % 2 === 0,
  })
}

/** Le préréglage B, sans dégât, avec ces seules vagues écrites. */
const avecVagues = (...vagues: Difficulte['vagues']): Difficulte => ({ ...sansDegat(B), vagues })

// --- C10, C12 : l'intermède ---

test.for(Object.entries(DIFFICULTES))('C10, C12, préréglage %s : la partie commence par un intermède, qui dure 45 s si le joueur ne fait rien ; à son terme le numéro de vague monte et la vague commence', async ([, difficulte]) => {
  const partie = await creerPartie({ decor: ARENE, difficulte })
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, compteARebours: INTERMEDE, restants: 0, ennemis: [], finie: false })
  expect(partie.etat).toMatchObject({ vie: JOUEUR.vie, armure: 0, argent: difficulte.argentDeDepart })
  avancer(partie, INTERMEDE - 1)
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, compteARebours: 1, ennemis: [] })
  avancer(partie, 1)
  const premiere = composerVague(difficulte, 1).ennemis
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 1, compteARebours: 0, restants: premiere.length })
  expect(evenements(partie, 'vague')).toEqual([{ type: 'vague', numero: 1 }])
  // Son premier ennemi apparaît aussitôt, à son entrée.
  expect(partie.etat.ennemis).toHaveLength(1)
  expect(partie.etat.ennemis[0]).toMatchObject({ type: premiere[0]!.type, vie: premiere[0]!.vie })
  partie.liberer()
})

test('C12 : la touche tenue une demi-seconde termine l’intermède ; un appui plus court, même répété, ne fait rien', async () => {
  const partie = await creerPartie({ decor: ARENE })
  for (let n = 0; n < 3; n++) {
    avancer(partie, DEMI_SECONDE - 1, { ecourter: true })
    avancer(partie, 1)
  }
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, compteARebours: INTERMEDE - 3 * DEMI_SECONDE })
  avancer(partie, DEMI_SECONDE - 1, { ecourter: true })
  expect(partie.etat.moment).toBe('intermede')
  avancer(partie, 1, { ecourter: true })
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 1, compteARebours: 0 })
  // Pendant la vague, la touche ne fait rien.
  avancer(partie, 2 * DEMI_SECONDE, { ecourter: true })
  expect(partie.etat).toMatchObject({ moment: 'vague', vague: 1 })
  partie.liberer()
})

test('des ennemis posés à la création remplacent les vagues : la partie reste dans son premier intermède (circuit du robot, mesure, décors de test)', async () => {
  const partie = await creerPartie({ decor: ARENE, ennemis: [] })
  avancer(partie, INTERMEDE + 60, { ecourter: true })
  expect(partie.etat).toMatchObject({ moment: 'intermede', vague: 0, ennemis: [], finie: false })
  expect(partie.etat.evenements).toEqual([])
  partie.liberer()
})

// --- C10, C23 : fin de vague, gains et prime ---

test('C10, C23 : chaque ennemi tué verse le gain de son type ; la vague finit au pas où son dernier ennemi meurt, sa prime est versée et l’intermède commence ; le numéro ne monte qu’au terme de l’intermède', async () => {
  // Deux vagues écrites, des deux types, par l'entrée au sud de la place, à dix mètres du joueur.
  const difficulte = avecVagues({ goules: 2, brutes: 1, entrees: [2], cadence: 0.5 }, { goules: 3, brutes: 0, entrees: [2], cadence: 0.5 })
  const partie = await creerPartie({ decor: ARENE, difficulte, hasard: () => 0 })
  let argent = difficulte.argentDeDepart
  for (const numero of [1, 2]) {
    ecourter(partie)
    expect(partie.etat).toMatchObject({ moment: 'vague', vague: numero, argent })
    const vague = composerVague(difficulte, numero).ennemis
    let restants = vague.length
    for (let n = 0; partie.etat.moment === 'vague' && n < 3000; n++) {
      const avant = partie.etat.ennemis
      tirerSurLePlusProche(partie)
      const { tues } = partie.etat.compteurs
      const morts = avant.filter((a) => !partie.etat.ennemis.some((e) => e.id === a.id))
      expect(morts.length).toBeLessThanOrEqual(1)
      for (const mort of morts) {
        restants--
        argent += difficulte.ennemis[mort.type].gain
      }
      expect(tues).toBe(composerVague(difficulte, 1).ennemis.length * (numero - 1) + vague.length - restants)
      if (restants > 0) {
        expect(partie.etat).toMatchObject({ moment: 'vague', argent, restants })
        expect(evenements(partie, 'prime')).toEqual([])
      } else expect(partie.etat.moment, 'au pas où le dernier meurt').toBe('intermede')
    }
    // Le pas où le dernier meurt : prime versée, intermède commencé pour ses 45 s, numéro inchangé.
    expect(restants).toBe(0)
    argent += difficulte.prime
    expect(partie.etat).toMatchObject({ moment: 'intermede', vague: numero, argent, restants: 0, compteARebours: INTERMEDE, ennemis: [] })
    expect(evenements(partie, 'prime')).toEqual([{ type: 'prime', montant: difficulte.prime }])
    // Un appui d'un seul pas, au premier pas de cet intermède, ne l'écourte pas : la touche tenue avant la vague ne compte plus.
    avancer(partie, 1, { ecourter: true })
    expect(partie.etat).toMatchObject({ moment: 'intermede', vague: numero, argent, compteARebours: INTERMEDE - 1 })
  }
  // Les deux types ont été tués : leurs gains diffèrent, la somme les distingue.
  expect(difficulte.ennemis.brute.gain).not.toBe(difficulte.ennemis.goule.gain)
  partie.liberer()
})

// --- C11, première partie : 30 en jeu au plus, tous apparaissent, chacun à une entrée de sa vague ---

/** Le préréglage B avec cette seule vague écrite, où une balle suffit à tuer et où les coups ne retirent rien : pour vider vite une grosse vague. */
const fragiles = (vague: Difficulte['vagues'][number]): Difficulte => ({
  ...B,
  ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, vie: PISTOLET.degats, degats: 0 }, brute: { ...B.ennemis.brute, vie: PISTOLET.degats, degats: 0 } },
  vagues: [vague],
})

test(`C11 : une vague de plus de ${EN_JEU_AU_PLUS} ennemis n’en met jamais plus de ${EN_JEU_AU_PLUS} en jeu ; le surplus attend, puis tous apparaissent, chacun à une entrée de sa vague`, async () => {
  // Quarante-deux ennemis sans délai (cadence nulle : un par pas) par deux entrées, dont celle de l'étage.
  const difficulte = fragiles({ goules: 38, brutes: 4, entrees: [2, 4], cadence: 0 })
  const entrees = [ARENE.entrees![2]!, ARENE.entrees![4]!]
  const partie = await creerPartie({ decor: ARENE, difficulte, hasard: () => 0 })
  ecourter(partie)
  const vus = new Map<number, TypeEnnemi>()
  let enJeuAuPlus = 0
  let ontAttendu = 0
  const relever = () => {
    const { ennemis, restants } = partie.etat
    enJeuAuPlus = Math.max(enJeuAuPlus, ennemis.length)
    ontAttendu = Math.max(ontAttendu, restants - ennemis.length)
    expect(ennemis.length).toBeLessThanOrEqual(EN_JEU_AU_PLUS)
    for (const e of ennemis) {
      if (vus.has(e.id)) continue
      vus.set(e.id, e.type)
      // Dans le carré de 4 m d'une entrée de la vague, à son niveau.
      expect(entrees.some((entree) => Math.max(Math.abs(e.x - entree.x), Math.abs(e.z - entree.z)) <= 2 && Math.abs(e.pieds - entree.pieds) < 0.1), `ennemi ${e.id} apparu en (${e.x} ; ${e.pieds} ; ${e.z})`).toBe(true)
    }
  }
  relever()
  // D'abord sans tirer : les entrées se dégagent, la limite est atteinte et le surplus attend.
  for (let n = 0; n < 600; n++) avancer(partie, 1), relever()
  expect(enJeuAuPlus).toBe(EN_JEU_AU_PLUS)
  expect(partie.etat.restants).toBe(42)
  expect(ontAttendu).toBeGreaterThanOrEqual(42 - EN_JEU_AU_PLUS)
  // Puis le joueur tire : chaque mort laisse entrer un ennemi qui attendait, jusqu'au dernier.
  for (let n = 0; partie.etat.moment === 'vague' && n < 6000; n++) tirerSurLePlusProche(partie), relever()
  expect(partie.etat).toMatchObject({ moment: 'intermede', restants: 0 })
  expect(vus.size).toBe(42)
  expect([...vus.values()].filter((type) => type === 'brute')).toHaveLength(4)
  expect(partie.etat.compteurs.tues).toBe(42)
  partie.liberer()
})

test('C11 : une entrée encombrée ne perd aucun ennemi ; aucun n’apparaît sur un autre ni sur le joueur ; la vague finit quand même', async () => {
  // Le joueur se tient au milieu de la seule entrée du décor : il la voit, mais il n'y en a pas d'autre (C11 bis). Les ennemis
  // s'arrêtent autour de lui, sur les places de l'entrée.
  const difficulte = fragiles({ goules: 24, brutes: 4, entrees: [0], cadence: 0 })
  const partie = await creerPartie({ decor: { ...ARENE, entrees: [ARENE.entrees![2]!] }, depart: ARENE.entrees![2], difficulte, hasard: () => 0 })
  ecourter(partie)
  const vus = new Set<number>()
  let attentesDevantLEntree = 0
  const relever = () => {
    const { ennemis, joueur, restants } = partie.etat
    const nouveaux = ennemis.filter((e) => !vus.has(e.id))
    for (const e of nouveaux) {
      vus.add(e.id)
      // Apparu un pas plus tôt, il a pu avancer de sa vitesse pendant ce pas : c'est la marge.
      const marge = TYPES[e.type].vitesse / 60 + 0.01
      expect(Math.hypot(e.x - joueur.x, e.z - joueur.z)).toBeGreaterThan(TYPES[e.type].rayon + RAYON_JOUEUR - marge)
      for (const autre of ennemis)
        if (autre !== e) expect(entreCentres({ type: e.type, corps: e }, { type: autre.type, corps: autre })).toBeGreaterThan(TYPES[e.type].rayon + TYPES[autre.type].rayon - 2 * marge)
    }
    // Il reste des ennemis à faire entrer, il y a de la place en jeu, et pourtant aucun n'est apparu : l'entrée était encombrée.
    if (nouveaux.length === 0 && restants > ennemis.length && ennemis.length < EN_JEU_AU_PLUS) attentesDevantLEntree++
  }
  for (let n = 0; n < 600; n++) avancer(partie, 1), relever()
  expect(attentesDevantLEntree).toBeGreaterThan(300)
  expect(vus.size).toBeLessThan(28)
  expect(partie.etat.restants).toBe(28)
  for (let n = 0; partie.etat.moment === 'vague' && n < 6000; n++) tirerSurLePlusProche(partie), relever()
  expect(partie.etat).toMatchObject({ moment: 'intermede', restants: 0 })
  expect(vus.size).toBe(28)
  expect(partie.etat.compteurs.tues).toBe(28)
  partie.liberer()
})

// --- C11 bis (amendement 1 de la spec) : aucun ennemi n'apparaît à une entrée que le joueur voit ---

// Les entrées de l'arène, par leur rang.
const [RUE, OUEST, SUD, HALLE] = [0, 1, 2, 3]
/** Le lacet qui tourne la vue vers ce côté. */
const VERS = { ouest: Math.PI / 2, sud: Math.PI, est: -Math.PI / 2 }
const TROIS_DEGRES = Math.PI / 60
/** Plus que la demi-largeur du carré d'une entrée vue du départ, à 20 m : au-delà, aucune de ses places n'est dans l'angle. */
const DIX_DEGRES = Math.PI / 18
/** Deux entrées pour le stand de tir, devant le joueur tourné vers le sud, sans rien entre elles et lui : à 6 m, puis à 11 m. */
const DEVANT = [{ x: -2, z: 6, pieds: 0 }, { x: 2, z: 11, pieds: 0 }]
/** Dans le carré de 4 m de cette entrée, à son niveau. */
const dansLeCarre = (e: { x: number; z: number; pieds: number }, entree: { x: number; z: number; pieds: number }) =>
  Math.max(Math.abs(e.x - entree.x), Math.abs(e.z - entree.z)) <= 2 && Math.abs(e.pieds - entree.pieds) < 0.1

/**
 * Le rang, parmi les entrées du décor, de celle où apparaît chaque goule d'une vague qui en fait entrer une par pas, tour à tour
 * par ces entrées, devant un joueur immobile qui garde ce lacet. Sans décor donné : l'arène, le joueur au milieu de la place.
 */
async function apparitions(lacet: number, entrees: number[], goules: number, options: Options = {}) {
  const decor = options.decor ?? ARENE
  const partie = await creerPartie({ decor, difficulte: avecVagues({ goules, brutes: 0, entrees, cadence: 0 }), ...options })
  const rangs: number[] = []
  for (let n = 0; n < DEMI_SECONDE + goules - 1; n++) {
    avancer(partie, 1, { ecourter: true, lacet })
    const apparue = partie.etat.ennemis[rangs.length]
    if (apparue) rangs.push(decor.entrees!.findIndex((entree) => dansLeCarre(apparue, entree)))
  }
  partie.liberer()
  return rangs
}

test.for<[string, number, number[], number[], Options?]>([
  ['il tourne le dos à l’entrée de l’ennemi : l’ennemi y apparaît', VERS.est, [OUEST], [OUEST]],
  ['il regarde la seule entrée de la vague : l’ennemi prend l’entrée du décor hors de vue la plus éloignée de lui', VERS.ouest, [OUEST], [HALLE]],
  ['l’entrée est à trois degrés en deçà de l’angle du code : il la voit, l’ennemi en prend une autre', VERS.ouest + ANGLE_DE_VUE - TROIS_DEGRES, [OUEST], [HALLE]],
  ['le carré de l’entrée est tout entier au-delà de l’angle du code, son centre à dix degrés : il ne la voit pas, l’ennemi y apparaît', VERS.ouest + ANGLE_DE_VUE + DIX_DEGRES, [OUEST], [OUEST]],
  ['le centre de l’entrée est à trois degrés au-delà de l’angle du code, mais une de ses places est dedans : il la voit, l’ennemi en prend une autre', VERS.ouest + ANGLE_DE_VUE + TROIS_DEGRES, [OUEST], [HALLE]],
  ['un mur de la halle entre lui et l’entrée, dans l’axe de sa vue : l’ennemi y apparaît', VERS.sud, [OUEST], [OUEST], { depart: { x: 2, z: 12 } }],
  ['il voit l’entrée par une porte que ferme une barricade, qui ne cache pas : l’ennemi en prend une autre', VERS.sud, [OUEST], [SUD], { depart: { x: 6, z: 12 }, barricades: ['porteSudOuest'] }],
  ['il regarde la deuxième entrée de la vague : son ennemi prend la suivante dans l’ordre de la vague, ni la première, ni la plus éloignée du décor', VERS.sud, [OUEST, SUD, RUE], [OUEST, RUE]],
  ['il regarde la dernière entrée de la vague : son ennemi reprend au début de la vague, pas à la plus éloignée du décor', VERS.sud, [OUEST, SUD], [OUEST, OUEST]],
  ['il voit toutes les entrées du décor : l’ennemi prend la plus éloignée de lui', VERS.sud, [0], [1], { decor: { ...STAND_DE_TIR, entrees: DEVANT } }],
  ['le décor n’a qu’une entrée, qu’il regarde : l’ennemi y apparaît', VERS.sud, [0], [0], { decor: { ...STAND_DE_TIR, entrees: DEVANT.slice(0, 1) } }],
])('C11 bis, %s', async ([, lacet, entrees, attendues, options]) => {
  expect(await apparitions(lacet, entrees, attendues.length, options)).toEqual(attendues)
})

test('C11 bis : un joueur immobile qui regarde la seule entrée de la vague 1 voit quand même la vague entière apparaître, par une autre entrée ; aucun ennemi n’apparaît à l’entrée regardée', async () => {
  const difficulte = sansDegat(B)
  const { ennemis: vague, cadence } = composerVague(difficulte, 1)
  expect(new Set(vague.map((e) => e.entree)).size).toBe(1)
  const regardee = ARENE.entrees![vague[0]!.entree]!
  const partie = await creerPartie({ decor: ARENE, difficulte })
  const { joueur } = partie.etat
  const lacet = Math.atan2(joueur.x - regardee.x, joueur.z - regardee.z)
  const vus = new Set<number>()
  for (let n = 0; n < DEMI_SECONDE + Math.ceil(cadence * 60) * (vague.length - 1); n++) {
    avancer(partie, 1, { ecourter: true, lacet })
    for (const e of partie.etat.ennemis) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      expect(dansLeCarre(e, regardee), `ennemi ${e.id} apparu à l’entrée regardée`).toBe(false)
      expect(ARENE.entrees!.some((entree) => dansLeCarre(e, entree)), `ennemi ${e.id} apparu en (${e.x} ; ${e.pieds} ; ${e.z})`).toBe(true)
    }
  }
  expect(partie.etat.joueur).toMatchObject({ x: joueur.x, z: joueur.z })
  expect(vus.size).toBe(vague.length)
  expect(partie.etat).toMatchObject({ moment: 'vague', restants: vague.length })
  partie.liberer()
})

// --- C14, C20 : signal, dégât, vie, armure, mort ---

test('C14, C20 sans armure : tout dégât est précédé du signal complet du même ennemi, teinte et bord d’écran ; chaque coup retire à la vie les dégâts de son type ; à zéro la partie est finie, le dit, et n’avance plus', async () => {
  const partie = await creerPartie({ ennemis: [{ type: 'goule', x: 3, z: 0 }, { type: 'brute', x: -4, z: 0 }, { type: 'goule', x: 0, z: 5 }] })
  const teintes = new Map<number, boolean[]>()
  const bord: boolean[] = []
  const frappeurs = new Set<TypeEnnemi>()
  let coups = 0
  while (!partie.etat.finie && partie.etat.pas < 6000) {
    const { vie } = partie.etat
    avancer(partie, 1)
    const recus = partie.etat.evenements.filter((e) => e.type === 'coup')
    let degats = 0
    for (const coup of recus) {
      const type = partie.etat.ennemis.find((e) => e.id === coup.ennemi)!.type
      frappeurs.add(type)
      expect(coup.degats).toBe(B.ennemis[type].degats)
      degats += coup.degats
      // Les pas du signal, juste avant : cet ennemi-là avait sa teinte de signal et le bord de l'écran était allumé.
      expect(teintes.get(coup.ennemi)!.slice(-PAS_SIGNAL)).toEqual(Array(PAS_SIGNAL).fill(true))
      expect(bord.slice(-PAS_SIGNAL)).toEqual(Array(PAS_SIGNAL).fill(true))
    }
    coups += recus.length
    // La vie ne baisse que par les coups, de leurs dégâts, et s'arrête à zéro.
    expect(partie.etat.vie).toBe(Math.max(0, vie - degats))
    expect(partie.etat.armure).toBe(0)
    for (const e of partie.etat.ennemis) teintes.set(e.id, [...(teintes.get(e.id) ?? []), e.signal])
    bord.push(partie.etat.signal)
    expect(partie.etat.signal).toBe(partie.etat.ennemis.some((e) => e.signal))
  }
  expect(partie.etat).toMatchObject({ finie: true, vie: 0 })
  expect(frappeurs).toEqual(new Set(['goule', 'brute']))
  expect(partie.etat.compteurs.coupsRecus).toBe(coups)
  expect(bord).toContain(false)
  // Finie, elle n'avance plus : son état ne change pas, quelles que soient les commandes.
  const fin = structuredClone(partie.etat)
  avancer(partie, 120, { avant: 1, tir: true, saut: true, ecourter: true })
  expect(partie.etat).toEqual(fin)
  partie.liberer()
})

// --- S19 (spec #68) : la victoire ---

/** La partie gagnée au dernier ennemi de sa seconde vague, une goule par vague. */
const enDeuxVagues: Difficulte = { ...avecVagues({ goules: 1, brutes: 0, entrees: [0], cadence: 1 }, { goules: 1, brutes: 0, entrees: [0], cadence: 1 }), derniere: 2 }

test('S19 : au dernier ennemi de la dernière vague, prime, victoire à l’état, au journal et en événement ; puis trois secondes où l’on bouge et où rien n’arrive, et la partie s’arrête', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: enDeuxVagues })
  const { etat } = partie
  ecourter(partie)
  while (etat.moment === 'vague' && etat.pas < 6000) tirerSurLePlusProche(partie)
  expect(etat).toMatchObject({ vague: 1, moment: 'intermede', victoire: false, finie: false })
  ecourter(partie)
  const { argent } = etat
  while (!etat.victoire && etat.pas < 12_000) tirerSurLePlusProche(partie)
  expect(etat).toMatchObject({ vague: 2, victoire: true, finie: false, moment: 'vague', restants: 0, argent: argent + B.ennemis.goule.gain + B.prime })
  expect(etat.evenements.slice(-2)).toEqual([{ type: 'prime', montant: B.prime }, { type: 'victoire' }])
  expect(etat.journal).toMatchObject({ victoire: true, vagueDeMort: null })
  expect(etat.journal.vagues).toHaveLength(2)
  const { duree } = etat.journal.vagues[1]!
  const { x, z } = etat.joueur
  const suite: string[] = []
  avancer(partie, 1, { avant: 1, ecourter: true, lancer: true })
  expect(PAS_DE_VICTOIRE).toBe(180)
  for (let n = 2; n < PAS_DE_VICTOIRE; n++) {
    avancer(partie, 1, { avant: n < 60 ? 1 : 0, ecourter: true })
    suite.push(...etat.evenements.map((e) => e.type))
  }
  expect(etat).toMatchObject({ victoire: true, finie: false, vague: 2, moment: 'vague', ennemis: [] })
  expect(Math.hypot(etat.joueur.x - x, etat.joueur.z - z)).toBeGreaterThan(1)
  expect(suite).not.toContain('vague')
  expect(suite).not.toContain('victoire')
  avancer(partie, 1)
  expect(etat).toMatchObject({ finie: true, vie: JOUEUR.vie })
  expect(etat.journal.vagues.map((v) => v.duree)).toEqual([etat.journal.vagues[0]!.duree, duree])
  const { pas } = etat
  avancer(partie, 60, { avant: 1 })
  expect(etat.pas).toBe(pas)
  partie.liberer()
})

test('S19 : une grenade qui éclate après la victoire ne tue plus ; mourir au pas où tombe le dernier ennemi est une mort', async () => {
  for (const avantLaFin of [false, true]) {
    // Un joueur dont la vie tient à un souffle, une goule qui ne le blesse pas : la grenade lancée à ses pieds décide.
    const partie = await creerPartie({ decor: ARENE, difficulte: { ...enDeuxVagues, derniere: 1 } })
    const { etat } = partie
    ecourter(partie)
    while (!etat.ennemis.some((e) => Math.hypot(e.x - etat.joueur.x, e.z - etat.joueur.z) < 1.2) && etat.pas < 6000) avancer(partie, 1)
    expect(etat.ennemis).toHaveLength(1)
    etat.vie = 1
    avancer(partie, 1, { lancer: true, tangage: -Math.PI / 2 })
    avancer(partie, enPas(GRENADE.geste) + 1, { tangage: -Math.PI / 2 })
    const eclate = () => etat.evenements.find((e) => e.type === 'explosion')
    if (!avantLaFin) {
      avancer(partie, enPas(GRENADE.delai - GRENADE.geste) - 60)
      while (!etat.victoire && !eclate()) tirerSurLePlusProche(partie)
      expect(etat.victoire).toBe(true)
    }
    for (let n = 0; n < enPas(GRENADE.delai) + 60 && !eclate(); n++) avancer(partie, 1)
    const { point, degats } = eclate()!
    expect(Math.hypot(point[0] - etat.joueur.x, point[2] - etat.joueur.z)).toBeLessThan(GRENADE.rayon / 2)
    expect(degats > 0).toBe(avantLaFin)
    expect(etat).toMatchObject(avantLaFin ? { victoire: false, finie: true, vie: 0, ennemis: [], journal: { victoire: false, vagueDeMort: 1 } } : { victoire: true, vie: 1, journal: { victoire: true, vagueDeMort: null } })
    partie.liberer()
  }
})

test('C20 : tant qu’il en reste, l’armure prend sa part de chaque coup, dans la limite de ce qu’il en reste, et la vie prend le reste ; sans armure, la vie prend tout', async () => {
  const { degats } = B.ennemis.goule
  const part = degats * JOUEUR.partArmure
  expect(part).toBeGreaterThan(0)
  expect(part).toBeLessThan(degats)
  // De quoi prendre sa part d'un coup, puis la moitié de sa part du suivant.
  const partie = await creerPartie({ armure: 1.5 * part, ennemis: [{ type: 'goule', x: 2, z: 0 }] })
  expect(partie.etat).toMatchObject({ vie: JOUEUR.vie, armure: 1.5 * part })
  const apres: { vie: number; armure: number }[] = []
  while (apres.length < 3 && partie.etat.pas < 3000) {
    avancer(partie, 1)
    if (evenements(partie, 'coup').length) apres.push({ vie: partie.etat.vie, armure: partie.etat.armure })
  }
  expect(apres).toHaveLength(3)
  expect(apres[0]!.armure).toBeCloseTo(0.5 * part, 9)
  expect(apres[0]!.vie).toBeCloseTo(JOUEUR.vie - (degats - part), 9)
  expect(apres[1]!.armure).toBe(0)
  expect(apres[1]!.vie).toBeCloseTo(apres[0]!.vie - (degats - 0.5 * part), 9)
  expect(apres[2]!.armure).toBe(0)
  expect(apres[2]!.vie).toBeCloseTo(apres[1]!.vie - degats, 9)
  partie.liberer()
})

test('C20 : un coup plus fort que ce qu’il reste de vie la laisse à zéro, jamais dessous', async () => {
  // Des dégâts qui ne tombent pas pile : les deux tiers de la vie à chaque coup.
  const degats = (2 * JOUEUR.vie) / 3
  const difficulte = { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats } } }
  const partie = await creerPartie({ difficulte, ennemis: [{ type: 'goule', x: 2, z: 0 }] })
  while (!partie.etat.finie && partie.etat.pas < 3000) avancer(partie, 1)
  expect(partie.etat.compteurs.coupsRecus).toBe(2)
  expect(partie.etat).toMatchObject({ finie: true, vie: 0 })
  partie.liberer()
})

// --- Rejeu ---

test('une partie rejouée d’après son journal (décor, préréglage, graine) avec les mêmes commandes, le robot du circuit tirant sur les vagues : le même état, pas après pas, jusqu’à la mort, et le même journal', async () => {
  async function jouer(options: Options) {
    const partie = await creerPartie(options)
    const robot = creerRobot(ARENE.circuit!)
    const etats: unknown[] = []
    for (let n = 0; n < 60 * 60 && !partie.etat.finie; n++) {
      // Il tire droit devant lui, et écourte chaque intermède.
      partie.avancer({ ...robot.commandes(partie.etat), tir: true, ecourter: true })
      if (n % 60 === 0) etats.push(structuredClone(partie.etat))
    }
    const fin = { etat: structuredClone(partie.etat), etats }
    partie.liberer()
    return fin
  }
  const a = await jouer({ decor: ARENE, graine: 7, difficulte: DIFFICULTES.C, rang: 3, date: '2026-12-25T10:00:00.000Z', version: 'essai' })
  // Le journal tel qu'un fichier exporté le rend : il dit de quoi recréer la partie.
  const journal: Journal = JSON.parse(JSON.stringify(a.etat.journal))
  const rejouee = await jouer({
    decor: [ARENE].find((decor) => decor.nom === journal.decor),
    difficulte: Object.values(DIFFICULTES).find((difficulte) => difficulte.nom === journal.difficulte),
    graine: journal.graine,
    rang: journal.rang!,
    date: journal.date!,
    version: journal.version!,
  })
  expect(rejouee).toEqual(a)
  expect(journal).toEqual(a.etat.journal)
  expect(journal).toMatchObject({ decor: ARENE.nom, difficulte: DIFFICULTES.C.nom, graine: 7, duree: a.etat.pas })
  // La partie a été mouvementée : une vague au moins, des coups reçus.
  expect(a.etat.vague).toBeGreaterThanOrEqual(1)
  expect(a.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  expect(a.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
})

test('une table de vagues qui cite une entrée que le décor n’a pas arrête la création de la partie, en nommant le décor, la vague et le préréglage', async () => {
  const quatreEntrees = { ...ARENE, entrees: ARENE.entrees!.slice(0, 4) }
  await expect(creerPartie({ decor: quatreEntrees, difficulte: B })).rejects.toThrow('Le décor « arène » n\'a pas l\'entrée de rang 4 que cite la vague 4 du préréglage « tendu »')
  // Des ennemis posés tiennent lieu de vagues : la table n'est pas lue.
  ;(await creerPartie({ decor: quatreEntrees, difficulte: B, ennemis: [] })).liberer()
})

test('les trois derniers ennemis d’une vague pressent le pas, pas avant', async () => {
  const plusVite = async (goules: number) => {
    const vagues = DIFFICULTES.B.vagues.map((v) => ({ ...v, goules, brutes: 0, cadence: 0.1 }))
    const partie = await creerPartie({ decor: ARENE, difficulte: { ...DIFFICULTES.B, vagues } })
    let vitesse = 0
    for (let pas = 0; pas < 60 * 12 && !partie.etat.finie; pas++) {
      const avant = new Map(partie.etat.ennemis.map((e) => [e.id, e]))
      const complete = partie.etat.moment === 'vague' && partie.etat.ennemis.length === goules
      partie.avancer({ ...COMMANDES_NEUTRES, ecourter: true })
      if (complete) for (const e of partie.etat.ennemis) vitesse = Math.max(vitesse, Math.hypot(e.x - avant.get(e.id)!.x, e.z - avant.get(e.id)!.z) * 60)
    }
    partie.liberer()
    return vitesse
  }
  const allure = DIFFICULTES.B.ennemis.goule.vitesse
  expect(await plusVite(DERNIERS)).toBeCloseTo(allure * HATE, 0)
  expect(await plusVite(DERNIERS + 1)).toBeCloseTo(allure, 0)
})
