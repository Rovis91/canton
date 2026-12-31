// Le son du jeu suivi sur de vraies parties, avec un moteur qui ne fait que noter ; puis les cas qu'une partie donne rarement.
import { beforeEach, expect, test, vi } from 'vitest'
import type { Decor } from '../partie/decor.ts'
import { DECORS } from '../partie/decors.ts'
import { endroit } from '../partie/decor.ts'
import { HAUT_PARLEURS } from '../objets/hautParleurs.ts'
import type { EtatEnnemi } from '../partie/ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie, type Etat, type Evenement } from '../partie/partie.ts'
import { creerRobotJoueur } from '../partie/robots.ts'
import type { Lecture, Moteur } from './moteur.ts'
import type { ImageDuJeu } from '../jeu/modules.ts'
import { CHUTE } from '../jeu/mort.ts'
import { brancher } from './brancher.ts'
import { creerArme } from '../partie/arme.ts'
import { BANQUE, SONS } from './banque.ts'
import { creerFoulee, etouffement, placer } from './acoustique.ts'
import { DEPLACEMENT } from '../partie/deplacement.ts'
import { CHOIX_DU_JEU, creerSuivi } from './jeu.ts'

interface Note extends Lecture {
  nom: string
  arretee?: boolean
}
let notes: Note[] = []
let marches: { qui: string; metres: number; sol: string; lecture?: Lecture | undefined }[] = []
let appels: string[] = []
let oreilles: { lacet: number; zone: string | undefined }[] = []
let choisis: unknown[] = []
/** Où chaque haut-parleur a été placé en dernier. */
let pavillons: (Lecture | undefined)[] = []
/** Ce que chacun joue, et ce que la lecture a reçu. */
let sources: unknown[] = []
let recu: unknown
const moteur = {
  jouer(nom: string, lecture: Lecture = {}) {
    const note: Note = { nom, ...lecture }
    notes.push(note)
    return { placer: (position: Lecture['position'], endroit: Lecture['endroit'], degage?: boolean) => Object.assign(note, { position, endroit, degage }), arreter: () => (note.arretee = true) }
  },
  creerMarcheur: (qui: string) => (metres: number, sol: string, lecture?: Lecture) => void marches.push({ qui, metres, sol, lecture }),
  charger: async () => [],
  tampons: new Map([[BANQUE['fond-radio'].a![0]!.adresse, 'le souffle']]),
  pavillon: (entree: unknown) => {
    sources.push(entree)
    const rang = pavillons.push(undefined) - 1
    return (lecture?: Lecture) => void (pavillons[rang] = lecture)
  },
  ecouter: ({ lacet }: { lacet: number }, { zone }: { zone?: string }) => void oreilles.push({ lacet, zone }),
  choisir: (choix: unknown) => void choisis.push(choix),
  etat: {},
  ...Object.fromEntries(['taire', 'danger', 'avancer'].map((nom) => [nom, () => void appels.push(nom)])),
  ...Object.fromEntries(['fond', 'volumeGeneral', 'etouffer'].map((nom) => [nom, (valeur: unknown) => void appels.push(`${nom} ${String(valeur)}`)])),
} as unknown as Moteur
vi.mock('./moteur.ts', async (vrai) => ({ ...(await vrai<object>()), creerMoteur: () => moteur }))
vi.mock('./nasillard.ts', () => ({ nasillard: (_: unknown, entree: unknown) => `${String(entree)}, nasillard` }))
vi.mock('../jeu/radio.ts', () => ({ creerRadio: (_: unknown, options: unknown) => (appels.push('radio'), (recu = options), { sortie: 'la lecture', ...Object.fromEntries(['avancer', 'recommencer'].map((nom) => [nom, () => void appels.push(`radio ${nom}`)])) }) }))
vi.mock('./menu.ts', () => ({ creerMenu: () => Object.fromEntries(['bruit', 'ecran', 'volume'].map((nom) => [nom, (valeur: unknown) => void appels.push(`menu ${nom} ${String(valeur)}`)])) }))
beforeEach(() => void ([notes, marches, appels, oreilles, choisis, pavillons, sources] = [[], [], [], [], [], [], []]))
const joues = (nom: string) => notes.filter((n) => n.nom === nom)

const { decor, difficultes } = DECORS.xiguan

// Deux parties : dans l'une le robot finit une vague puis se laisse tuer, dans l'autre il en finit deux.
test.for([
  ['le joueur meurt à la deuxième vague', 3, { morts: 1, primes: 1 }],
  ['le joueur finit deux vagues', 7, { morts: 0, primes: 2 }],
] as const)('une vraie partie, %s : chaque événement a son bruit, et tout ce qui n’est pas du joueur a une place et un endroit', { tags: ['long'] }, async ([, graine, { morts, primes }]) => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B, graine, ouvert: true })
  const robot = await creerRobotJoueur('campeur', difficultes.B, graine, decor)
  const suivi = creerSuivi(moteur, () => 0.5)
  const vus: Partial<Record<Evenement['type'], number>> = {}
  let [signaux, mortels] = [0, 0]
  let avant: EtatEnnemi[] = []
  // Deux vagues au plus : assez pour des tirs, des rechargements, des morts et des coups.
  while (partie.etat.pas < 60 * 150 && !partie.etat.finie && partie.etat.vague < 3) {
    const commandes = morts && partie.etat.vague === 2 ? COMMANDES_NEUTRES : robot.commandes(partie.etat)
    partie.avancer(commandes)
    suivi.pas(partie.etat, decor, commandes.lacet)
    for (const { type } of partie.etat.evenements) vus[type] = (vus[type] ?? 0) + 1
    if (partie.etat.finie) mortels = partie.etat.evenements.filter((e) => e.type === 'coup').length
    signaux += partie.etat.ennemis.filter((e) => e.signal && !avant.find((a) => a.id === e.id)?.signal).length
    avant = partie.etat.ennemis
  }
  robot.liberer()
  partie.liberer()
  expect(vus.tir).toBeGreaterThan(5)
  expect(vus.mort).toBeGreaterThanOrEqual(3)
  expect(notes.filter((n) => n.nom.startsWith('tir-'))).toHaveLength(vus.tir!)
  expect(joues('goule-mort')).toHaveLength(vus.mort!)
  expect(joues('chute-corps')).toHaveLength(vus.mort!)
  // Le coup mortel a son propre bruit.
  expect(mortels).toBe(morts)
  expect(joues('joueur-mort')).toHaveLength(morts)
  if (morts) expect(vus.coup).toBeGreaterThan(mortels)
  expect(joues('joueur-touche')).toHaveLength((vus.coup ?? 0) - mortels)
  expect(joues('vague-debut')).toHaveLength(vus.vague!)
  expect(vus.prime ?? 0).toBe(primes)
  expect(joues('vague-fin')).toHaveLength(primes)
  expect(joues('panier-monte')).toHaveLength(vus.vague!)
  // Le bruit qui prévient : un par signal, aucun d'oublié ; et le cri de celle qui a tué.
  if (morts) expect(signaux).toBeGreaterThan(0)
  expect(joues('goule-attaque')).toHaveLength(signaux + morts)
  expect(notes.filter((n) => n.nom.startsWith('recharge-')).length).toBeGreaterThan(0)
  for (const n of notes.filter(({ nom }) => /^(goule|barricade|chute|fond|panier|bidon)/.test(nom))) expect(n, n.nom).toMatchObject({ position: { x: expect.any(Number) }, endroit: { lieu: expect.any(String) } })
  for (const n of notes.filter(({ nom }) => /^(tir|recharge|pas|joueur|vague-fin)/.test(nom))) expect(n.position, n.nom).toBeUndefined()
  // Les pas : le joueur et les goules, ces dernières toujours placées.
  expect(marches.filter((m) => m.qui === 'joueur' && m.metres > 0).length).toBeGreaterThan(60)
  expect(marches.filter((m) => m.qui === 'goule').length).toBeGreaterThan(60)
  for (const m of marches) if (m.qui === 'goule') expect(m.lecture?.position).toBeDefined()
  // L'eau du canal : une seule voix.
  expect(joues('fond-eau')).toHaveLength(1)
})

test('une vraie grenade, lancée devant soi : cordon, mèche, lancer, au moins un choc, puis l’explosion là où elle est', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B, graine: 3 })
  const suivi = creerSuivi(moteur, () => 0.5)
  const volantes: number[] = []
  for (let i = 0; i < 60 * 5; i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.PI, lancer: i === 5 })
    suivi.pas(partie.etat, decor, 0)
    if (partie.etat.grenades[0]) volantes.push(partie.etat.grenades[0].position[2])
  }
  partie.liberer()
  expect([...new Set(notes.map((n) => n.nom).filter((nom) => /^(grenade|geste)/.test(nom)))]).toEqual(['grenade-cordon', 'grenade-meche', 'geste', 'grenade-rebond', 'grenade-explosion'])
  expect(joues('grenade-meche')).toHaveLength(1)
  expect(joues('grenade-meche')[0]).toMatchObject({ arretee: true, position: { z: volantes.at(-1) } })
})

// Un décor de poche : deux salles que sépare un mur, et une barricade.
const POCHE = {
  depart: { x: 0, z: 0 },
  paves: [{ type: 'mur', centre: [5, 2, 0], taille: [0.4, 4, 10] }],
  emplacements: { porte: { centre: [0, 1, -4], taille: [2, 2, 0.4] } },
  pointsDAchat: { panier: { x: [6, 8], z: [6, 8], niveau: 0 } },
  endroits: [{ x: [-10, 10], z: [-10, 10], niveau: 0, lieu: 'cour au banian', nature: 'couvert' }],
} as unknown as Decor
const goule = (id: number, plus: Partial<EtatEnnemi> = {}): EtatEnnemi => ({ id, type: 'goule', x: 2, z: 0, pieds: 0, vie: 60, signal: false, vise: null, touche: false, ...plus }) as EtatEnnemi
function partieDePoche(hasard = 0) {
  const suivi = creerSuivi(moteur, () => hasard)
  const nouvelle = () => ({ pas: 0, joueur: { x: 0, z: 0, pieds: 0, auSol: true }, arme: { portees: [{ nom: 'pistolet' }, { nom: 'chasse' }], enMain: 0, recharge: 0 }, ennemis: [], gisants: [], grenades: [], feux: [], grappin: null, emplacements: [{ nom: 'porte', volume: POCHE.emplacements!.porte }], evenements: [], finie: false }) as unknown as Etat
  let etat = nouvelle()
  return {
    /** Un pas de la partie, avec ce qui change. */
    pas(plus: Partial<Etat> = {}, arme: Partial<Etat['arme']> = {}) {
      Object.assign(etat, { evenements: [] }, plus, { pas: etat.pas + 1, arme: { ...etat.arme, ...arme } })
      suivi.pas(etat, POCHE, 0)
    },
    rejouer() {
      etat = nouvelle()
      suivi.recommencer()
    },
  }
}

test('le rechargement dure ce que dit la partie, va à son bout, et se tait si l’arme change de main', () => {
  const partie = partieDePoche()
  partie.pas({}, { recharge: 66 })
  expect(notes.at(-1)).toMatchObject({ nom: 'recharge-pistolet', duree: 1.1 })
  partie.pas({}, { recharge: 1 })
  partie.pas({}, { recharge: 0 })
  expect(notes).toHaveLength(1)
  expect(notes[0]!.arretee).toBeUndefined()
  // « Mains sûres » : plus court.
  partie.pas({}, { recharge: 40 })
  expect(notes.at(-1)!.duree).toBeCloseTo(40 / 60)
  partie.pas({}, { recharge: 39 })
  partie.pas({}, { recharge: 0, enMain: 1 })
  expect(notes.at(-1)!.arretee).toBe(true)
  partie.pas({}, { recharge: 120 })
  expect(notes.at(-1)).toMatchObject({ nom: 'recharge-chasse', duree: 2 })
})

test('une goule : son cri en arrivant, son coup annoncé même contre une barricade, une seule bouche', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0)] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte'])
  partie.pas({ ennemis: [goule(0, { signal: true, vise: 'porte', x: 2.05 })] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte', 'goule-attaque'])
  expect(notes[0]!.arretee).toBe(true)
  // Le même signal ne crie qu'une fois ; la voix suit la goule.
  partie.pas({ ennemis: [goule(0, { signal: true, x: 2.1 })] })
  expect(notes).toHaveLength(2)
  expect(notes[1]!.position!.x).toBe(2.1)
  // Touchée : un bruit par pas, même si la marque de la balle d'avant se voit encore.
  partie.pas({ ennemis: [goule(0, { vie: 45, touche: true, x: 2.1 })] })
  partie.pas({ ennemis: [goule(0, { vie: 45, touche: true, x: 2.1 })] })
  partie.pas({ ennemis: [goule(0, { vie: 30, touche: true, x: 2.1 })] })
  expect(joues('goule-touchee')).toHaveLength(2)
  // Au repos, elle souffle 4 s après son dernier cri.
  for (let i = 0; i < 60 * 4; i++) partie.pas({ ennemis: [goule(0, { vie: 30, x: 2.1 })] })
  expect(joues('goule-repos')).toHaveLength(1)
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'brute', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('goule-repos')[0]!.arretee).toBe(true)
  expect(joues('goule-mort')[0]).toMatchObject({ vitesse: 0.75, plus: 3 })
  expect(joues('chute-corps')[0]!.dans).toBeGreaterThan(0)
})

test('un mort qui va se relever râle dès qu’il remue, d’où il gît, même dans le dos ; encore si sa place reste prise ; debout, il crie comme ceux qui arrivent', () => {
  const partie = partieDePoche()
  const gisant = (eveil: number) => ({ gisants: [{ ennemi: 0, type: 'goule' as const, x: 0, z: 3, pieds: 0, perdus: [], eveil }] })
  partie.pas(gisant(0))
  expect(notes).toHaveLength(0)
  partie.pas(gisant(1))
  expect(notes).toHaveLength(1)
  expect(notes[0]).toMatchObject({ nom: 'goule-alerte', position: { x: 0, z: 3 } })
  expect(SONS['goule-alerte'].plancher).toBeGreaterThan(0)
  for (let eveil = 2; eveil <= 150; eveil++) partie.pas(gisant(eveil))
  expect(notes).toHaveLength(1)
  for (let eveil = 151; eveil <= 300; eveil++) partie.pas(gisant(eveil))
  expect(notes).toHaveLength(2)
  partie.pas({ gisants: [], ennemis: [goule(7, { revenu: 0 })] })
  expect(notes[1]!.arretee).toBe(true)
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte', 'goule-alerte', 'goule-alerte'])
  // Une partie neuve : le même numéro râle à son tour.
  partie.pas({ ennemis: [], ...gisant(1) })
  partie.rejouer()
  partie.pas(gisant(1))
  expect(notes).toHaveLength(5)
})

test('une sprinteuse : sa voix et ses pas à elle, un halètement presque sans arrêt, le coup annoncé ; sa mort est celle d’une goule, plus aiguë', () => {
  const partie = partieDePoche()
  const elle = (plus: Partial<EtatEnnemi> = {}) => goule(0, { type: 'sprinteuse' as EtatEnnemi['type'], ...plus })
  partie.pas({ ennemis: [elle(), goule(1)] })
  expect(notes.map((n) => n.nom)).toEqual(['sprinteuse-alerte', 'goule-alerte'])
  expect(notes[0]).toMatchObject({ vitesse: 1, plus: 0, position: { x: 2 } })
  partie.pas({ ennemis: [elle({ x: 2.1 }), goule(1, { x: 2.1 })] })
  expect(marches.filter((m) => m.qui !== 'joueur').map((m) => [m.qui, m.lecture!.vitesse])).toEqual([['sprinteuse', 1], ['goule', 1]])
  for (let i = 0; i < 60 * 9; i++) partie.pas({ ennemis: [elle({ x: 2.1 }), goule(1, { x: 2.1 })] })
  expect([joues('sprinteuse-repos').length, joues('goule-repos').length]).toEqual([3, 2])
  partie.pas({ ennemis: [elle({ x: 2.1, signal: true, vie: 40 })] })
  expect(joues('sprinteuse-repos').at(-1)!.arretee).toBe(true)
  expect(notes.slice(-2).map((n) => [n.nom, n.vitesse])).toEqual([['sprinteuse-attaque', 1], ['goule-touchee', 1.2]])
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'sprinteuse', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('goule-mort')[0]).toMatchObject({ vitesse: 1.2 })
})

test('un échafaudeur : sa voix à lui, et le même grattement au sol et au mur, plus fort là-haut ; sa mort est celle d’une goule, plus aiguë', () => {
  const partie = partieDePoche()
  const lui = (plus: Partial<EtatEnnemi> = {}) => goule(0, { type: 'echafaudeur', passage: null, ...plus })
  partie.pas({ ennemis: [lui()] })
  partie.pas({ ennemis: [lui({ x: 2.1 })] })
  partie.pas({ ennemis: [lui({ x: 2.1, pieds: 0.05, passage: 'grimpe' })] })
  partie.pas({ ennemis: [lui({ x: 2.1, pieds: 0.05, passage: 'grimpe' })] })
  expect(marches.filter((m) => m.qui !== 'joueur').map((m) => [m.qui, Number(m.metres.toFixed(2)), m.lecture!.plus])).toEqual([['echafaudeur', 0.1, 0], ['echafaudeur', 0.05, 4]])
  partie.pas({ ennemis: [lui({ x: 2.1, signal: true, vie: 5 })] })
  expect(notes.map((n) => n.nom)).toEqual(['echafaudeur-alerte', 'echafaudeur-attaque', 'goule-touchee'])
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'echafaudeur', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('goule-mort')[0]).toMatchObject({ vitesse: 1.35 })
})

test('un chien : ses griffes, un halètement sans arrêt, un aboi quand il te voit, un grondement avant de mordre ; sa mort est celle d’une goule, plus aiguë', () => {
  const partie = partieDePoche()
  const lui = (plus: Partial<EtatEnnemi> = {}) => goule(0, { type: 'chien', ...plus })
  partie.pas({ ennemis: [lui()] })
  partie.pas({ ennemis: [lui({ x: 2.1 })] })
  expect(marches.filter((m) => m.qui !== 'joueur').map((m) => m.qui)).toEqual(['chien'])
  for (let i = 0; i < 60 * 9; i++) partie.pas({ ennemis: [lui({ x: 2.1 })] })
  expect(joues('sprinteuse-repos').length).toBeGreaterThanOrEqual(5)
  partie.pas({ ennemis: [lui({ x: 2.1, signal: true })] })
  expect(joues('goule-attaque').map((n) => n.vitesse)).toEqual([2.1, 1.45])
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'chien', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('goule-mort')[0]).toMatchObject({ vitesse: 1.6 })
})

test('un pêcheur : ses plombs préviennent dès qu’il balance, une fois, et se taisent s’il meurt ; puis le filet part, et retombe', () => {
  const partie = partieDePoche()
  const lui = (geste: string | null) => ({ ennemis: [goule(0, { type: 'pecheur', geste } as Partial<EtatEnnemi>)] })
  partie.pas(lui(null))
  partie.pas(lui('balance'))
  partie.pas(lui('balance'))
  expect(joues('filet-balance')).toHaveLength(1)
  const filet = (etape: string) => ({ evenements: [{ type: 'filet', etape, filet: 1, point: [3, 1, 0] } as unknown as Evenement] })
  partie.pas({ ...lui('reprise'), ...filet('lance') })
  partie.pas({ ...lui('reprise'), ...filet('retombe') })
  expect(notes.map((n) => n.nom).filter((nom) => nom.startsWith('filet'))).toEqual(['filet-balance', 'filet-lance', 'filet-tombe'])
  partie.pas(lui('balance'))
  expect(joues('filet-balance')[1]!.arretee).toBeFalsy()
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'pecheur', point: [2, 0, 0], cause: 'joueur' } as unknown as Evenement] })
  expect(joues('filet-balance')[1]!.arretee).toBe(true)
})

test('le boss : ses pas à lui, même de loin, sous une voix de goule grave ; une balle s’écrase sur son plomb, une plaque tombe', () => {
  const partie = partieDePoche()
  const lui = (x: number) => ({ ennemis: [goule(0, { type: 'boss', x })] })
  partie.pas(lui(45))
  partie.pas(lui(45.1))
  expect(marches.filter((m) => m.qui !== 'joueur').map((m) => [m.qui, Number(m.metres.toFixed(2))])).toEqual([['boss', 0.1]])
  expect(joues('goule-alerte')[0]!.vitesse).toBeLessThan(0.75)
  const plomb = (tombe: boolean) => ({ ...lui(45.1), evenements: [{ type: 'plomb', ennemi: 0, plaque: 'torse', tombe, point: [45, 1.5, 0], direction: [1, 0, 0] } as unknown as Evenement] })
  partie.pas(plomb(false))
  partie.pas(plomb(true))
  expect(notes.map((n) => n.nom).filter((nom) => nom.startsWith('plomb'))).toEqual(['plomb-coup', 'plomb-tombe'])
})

test('le grappin du boss : la chaîne prévient, le crochet part, accroche, cliquette tant qu’il tire, et se tait une fois rompue', () => {
  const partie = partieDePoche()
  const lui = (geste: string | null, etape?: string, tient = false) => ({
    ennemis: [goule(0, { type: 'boss', geste } as unknown as Partial<EtatEnnemi>)],
    grappin: tient ? { etape: 'tient', de: [2, 1.4, 0], bout: [0, 1, 0], reste: 1 } : null,
    evenements: etape ? [{ type: 'grappin', etape, ennemi: 0, point: [2, 1, 0] } as Evenement] : [],
  }) as unknown as Partial<Etat>
  partie.pas(lui('grappin', 'balance'))
  partie.pas(lui('grappin'))
  expect(joues('filet-balance')).toHaveLength(1)
  partie.pas(lui(null, 'lance'))
  expect(joues('filet-balance')[0]!.arretee).toBe(true)
  partie.pas(lui(null, 'prise', true))
  for (let i = 0; i < 60 * 3; i++) partie.pas(lui(null, undefined, true))
  expect(joues('panier-monte')).toHaveLength(2)
  partie.pas(lui(null, 'rompu'))
  expect(joues('panier-monte')[1]!.arretee).toBe(true)
  partie.pas(lui(null, 'retombe'))
  expect(notes.map((n) => n.nom).filter((nom) => /^(filet|plomb|panier)/.test(nom))).toEqual(['filet-balance', 'filet-lance', 'plomb-coup', 'panier-monte', 'panier-monte', 'plomb-tombe', 'filet-tombe'])
})

test('deux sprinteuses : chacune garde sa voix d’un cri à l’autre ; au plus long, une goule souffle toutes les 7 s, une sprinteuse toutes les 3,2 s', () => {
  const partie = partieDePoche(1)
  const elles = (plus: Partial<EtatEnnemi> = {}) => [0, 1].map((id) => goule(id, { type: 'sprinteuse' as EtatEnnemi['type'], ...plus }))
  partie.pas({ ennemis: elles() })
  partie.pas({ ennemis: elles({ signal: true }) })
  expect(notes.map((n) => [n.nom, n.prise])).toEqual([['sprinteuse-alerte', 0], ['sprinteuse-alerte', 1], ['sprinteuse-attaque', 0], ['sprinteuse-attaque', 1]])
  expect(['alerte', 'attaque'].map((cri) => BANQUE[`sprinteuse-${cri}` as 'sprinteuse-alerte'].a!.length)).toEqual([2, 2])
  for (let i = 0; i < 60 * 7; i++) partie.pas({ ennemis: [...elles(), goule(2)] })
  expect([joues('sprinteuse-repos').length, joues('goule-repos').length]).toEqual([4, 0])
  partie.pas({ ennemis: [...elles(), goule(2)] })
  expect(joues('goule-repos')).toHaveLength(1)
})

test('un mur entre les deux étouffe, une ligne libre non ; un ennemi replacé ne marche pas', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0, { x: 3 }), goule(1, { x: 8 })] })
  expect(notes.map((n) => n.degage)).toEqual([true, false])
  partie.pas({ ennemis: [goule(0, { x: 3.05 }), goule(1, { x: -8 })] })
  const pas = marches.filter((m) => m.qui === 'goule')
  expect(pas).toHaveLength(1)
  expect(pas[0]!.metres).toBeCloseTo(0.05)
})

test('trop loin, ni souffle ni pas ; le cri et le coup, toujours', () => {
  const partie = partieDePoche()
  for (let i = 0; i < 60 * 8; i++) partie.pas({ ennemis: [goule(0, { x: -45 + i * 0.001 })] })
  expect(notes.map((n) => n.nom)).toEqual(['goule-alerte'])
  expect(marches.filter((m) => m.qui === 'goule')).toEqual([])
  partie.pas({ ennemis: [goule(0, { x: -44, signal: true })] })
  expect(notes.at(-1)!.nom).toBe('goule-attaque')
})

test('barricades : le coup, la casse et la pose viennent de leur emplacement', () => {
  const partie = partieDePoche()
  const evenements = ['frappe', 'chute', 'pose'].map((type) => ({ type, emplacement: 'porte' })) as unknown as Evenement[]
  partie.pas({ evenements })
  expect(notes.map((n) => n.nom)).toEqual(['barricade-coup', 'barricade-casse', 'barricade-coup'])
  for (const n of notes) expect(n).toMatchObject({ position: { x: 0, y: 1, z: -4 }, endroit: { nature: 'couvert' } })
})

test('un bidon : sa mèche là où il est, coupée par l’explosion', () => {
  const partie = partieDePoche()
  const bidons = [{ nom: 'a', x: 3, z: 0, pieds: 0, etat: 'allume' }] as Etat['bidons']
  partie.pas({ bidons, evenements: [{ type: 'allumage', bidon: 'a' }] })
  expect(notes[0]).toMatchObject({ nom: 'bidon-meche', position: { x: 3, z: 0 }, degage: true })
  partie.pas({ bidons, evenements: [{ type: 'explosion', bidon: 'a', point: [3, 0.5, 0], rayon: 5, degats: 0 }] })
  expect(notes[0]!.arretee).toBe(true)
  expect(notes[1]).toMatchObject({ nom: 'bidon-explosion', position: { x: 3 } })
})

test('la grenade : sa mèche part de la main, la suit, et s’éteint à l’explosion ou dans l’eau', () => {
  const partie = partieDePoche()
  const vole = (id: number, x: number) => ({ id, position: [x, 1, 0], rotation: [0, 0, 0, 1] }) as Etat['grenades'][number]
  partie.pas({ evenements: [{ type: 'cordon', grenade: 1 }] })
  expect(notes.map((n) => n.nom)).toEqual(['grenade-cordon', 'grenade-meche'])
  expect(notes[1]!.position).toBeUndefined()
  partie.pas({ evenements: [{ type: 'lancer', grenade: 1 }], grenades: [vole(1, 3)] })
  partie.pas({ evenements: [{ type: 'cordon', grenade: 2 }] })
  const [une, deux] = joues('grenade-meche')
  expect(une).toMatchObject({ position: { x: 3, y: 1, z: 0 }, degage: true })
  expect(deux!.position).toBeUndefined()
  // De l'autre côté du mur ; un petit choc s'entend moins qu'un grand.
  partie.pas({ evenements: [1, 0.25].map((force) => ({ type: 'rebond', grenade: 1, point: [7, 0, 0], force })), grenades: [vole(1, 7)] })
  expect(une).toMatchObject({ position: { x: 7 }, degage: false })
  expect(joues('grenade-rebond').map((n) => Math.round(n.plus!))).toEqual([0, -12])
  partie.pas({ evenements: [{ type: 'explosion', bidon: null, grenade: 1, point: [7, 0, 0], rayon: 5, degats: 0 }], grenades: [] })
  expect([une!.arretee, deux!.arretee]).toEqual([true, undefined])
  expect(notes.at(-1)).toMatchObject({ nom: 'grenade-explosion', position: { x: 7 } })
  partie.pas({ evenements: [{ type: 'lancer', grenade: 2 }, { type: 'cordon', grenade: 3 }], grenades: [vole(2, 1)] })
  partie.pas({ evenements: [{ type: 'plouf', grenade: 2, point: [0, 0, 5] }], grenades: [] })
  expect(deux!.arretee).toBe(true)
  expect(notes.at(-1)).toMatchObject({ nom: 'grenade-plouf', position: { x: 0, y: 0, z: 5 } })
  // Passée par-dessus les murs du pourtour : aucun événement, elle n'est juste plus là.
  const trois = joues('grenade-meche')[2]!
  partie.pas({ evenements: [{ type: 'lancer', grenade: 3 }], grenades: [vole(3, 1)] })
  expect(trois.arretee).toBeUndefined()
  partie.pas({ grenades: [] })
  expect(trois.arretee).toBe(true)
})

test('le cocktail : le chiffon prend, il part, se brise là où il tombe ; chaque feu ronfle à sa place tant qu’il brûle, puis se tait', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B, graine: 3 })
  const suivi = creerSuivi(moteur)
  const { x, z, pieds } = partie.etat.joueur
  const feu = (id: number, loin: number) => ({ id, x: x + loin, z, pieds, rayon: 2, reste: 0.5 })
  const pas = (feux: object[], ...etapes: string[]) => suivi.pas({ ...partie.etat, feux, evenements: etapes.map((etape) => ({ type: 'cocktail', etape, cocktail: 1, point: [x + 4, pieds, z] })) } as unknown as Etat, decor, 0)
  pas([], 'allume')
  pas([], 'lance')
  expect(notes.map((n) => n.nom)).toEqual(expect.arrayContaining(['bidon-meche', 'geste']))
  expect(joues('fond-feu')).toEqual([])
  pas([feu(1, 4)], 'brise')
  expect(joues('cocktail-brise')).toMatchObject([{ position: { x: x + 4, y: expect.closeTo(pieds), z } }])
  pas([feu(1, 4), feu(2, -3)])
  pas([feu(1, 4), feu(2, -3)])
  expect(joues('fond-feu')).toMatchObject([{ boucle: true, position: { x: x + 4 } }, { boucle: true, position: { x: x - 3 } }])
  pas([feu(2, -3)])
  expect(joues('fond-feu').map((n) => n.arretee)).toEqual([true, undefined])
  suivi.pas({ ...partie.etat, feux: [feu(2, -3)], victoire: true }, decor, 0)
  expect(joues('fond-feu').map((n) => n.arretee), 'le silence de la victoire').toEqual([true, true])
  suivi.pas({ ...partie.etat, evenements: [{ type: 'brulure', feu: 2, point: [x, pieds, z], degats: 5 }] }, decor, 0)
  expect(joues('joueur-touche')).toHaveLength(1)
  partie.liberer()
})

test('le gong frappé sonne une fois, à sa place, même en pleine vague ; sans lui, le début de vague sonne partout', () => {
  const partie = partieDePoche()
  partie.pas({ evenements: [{ type: 'corpsACorps', touche: 'gong' }, { type: 'gong', point: [3, 1, 0] }, { type: 'vague', numero: 1 }] })
  expect(joues('vague-debut')).toHaveLength(1)
  expect(joues('vague-debut')[0]).toMatchObject({ position: { x: 3, y: 1, z: 0 } })
  partie.pas({ evenements: [{ type: 'corpsACorps', touche: 'gong' }, { type: 'gong', point: [3, 1, 0] }] })
  expect(joues('vague-debut')).toHaveLength(2)
  // Martelé, il ne s'empile pas ; et il porte jusqu'au bout de la place.
  expect(joues('vague-debut').map((n) => !!n.arretee)).toEqual([true, false])
  expect(SONS['vague-debut'].portee).toBeGreaterThanOrEqual(10)
  partie.pas({ evenements: [{ type: 'vague', numero: 2 }] })
  expect(joues('vague-debut').at(-1)!.position).toBeUndefined()
  // Frappé juste après le compte à rebours : le premier s'arrête.
  partie.pas({ evenements: [{ type: 'gong', point: [3, 1, 0] }] })
  expect(joues('vague-debut').map((n) => !!n.arretee)).toEqual([true, true, true, false])
})

test('les pas du joueur : rien en l’air, rien quand il est replacé plus loin', () => {
  const { pas } = suivre()
  pas({ joueur: a(0, 0) })
  pas({ joueur: a(0.2, 0.5, { auSol: false }) })
  pas({ joueur: a(9, 0) })
  expect(marches.map((m) => m.metres)).toEqual([0, 0, 0])
  pas({ joueur: a(9.2, 0) })
  expect(marches.at(-1)!.metres).toBeGreaterThan(0)
})

test('une image lente garde les pas d’une goule qui court, pas ceux d’une goule replacée', () => {
  const { pas } = suivre()
  const siens = () => marches.filter((m) => m.qui === 'goule')
  pas({ joueur: a(0, 0), ennemis: [goule(0)] })
  pas({ joueur: a(0, 0), ennemis: [goule(0, { x: 3.2 })] }, 3)
  expect(siens()).toHaveLength(1)
  pas({ joueur: a(0, 0), ennemis: [goule(0, { x: 9 })] }, 3)
  expect(siens()).toHaveLength(1)
})

test('la mailloche : un geste à chaque coup, le choc sur la goule touchée ou tuée à la place de la balle, le bois sur un objet', () => {
  const partie = partieDePoche()
  const coup = (touche: 'ennemi' | 'cassable' | null): Evenement => ({ type: 'corpsACorps', touche })
  const touche = (ennemi: number, cause: 'balle' | 'coup') => ({ type: 'touche', ennemi, cause }) as unknown as Evenement
  partie.pas({ ennemis: [goule(0)] })
  partie.pas({ ennemis: [goule(0)], evenements: [coup(null)] })
  expect([joues('geste').length, joues('mailloche-goule').length]).toEqual([1, 0])
  partie.pas({ ennemis: [goule(0, { vie: 20 })], evenements: [touche(0, 'coup'), coup('ennemi')] })
  expect(joues('mailloche-goule')[0]).toMatchObject({ position: { x: 2, z: 0 } })
  expect(joues('goule-touchee')).toEqual([])
  partie.pas({ ennemis: [], evenements: [{ type: 'mort', ennemi: 0, sorte: 'goule', point: [2, 0, 0], cause: 'coup', zone: null, direction: [1, 0, 0] }, coup('ennemi')] })
  expect(joues('mailloche-goule')).toHaveLength(2)
  expect(joues('mailloche-goule')[1]).toMatchObject({ position: { x: 2, z: 0 } })
  partie.pas({ evenements: [coup('cassable')] })
  expect(joues('geste')).toHaveLength(4)
  expect(joues('barricade-coup')).toHaveLength(1)
  partie.pas({ evenements: [{ type: 'mort', ennemi: 1, sorte: 'goule', point: [2, 0, 0], cause: 'balle', zone: null, direction: [1, 0, 0] }] })
  expect(joues('mailloche-goule')).toHaveLength(2)
  // Une image de plusieurs pas : la balle garde son bruit sur une goule, le coup le sien sur l'autre.
  notes = []
  partie.pas({ ennemis: [goule(2), goule(3, { x: 1 })] })
  partie.pas({ ennemis: [goule(2, { vie: 45 }), goule(3, { x: 1, vie: 20 })], evenements: [touche(2, 'balle'), touche(3, 'coup'), coup('ennemi')] })
  expect([joues('goule-touchee'), joues('mailloche-goule')].map((liste) => liste.map((n) => n.position!.x))).toEqual([[2], [1]])
})

test('le panier : le crayon à la commande et à la rature ; le palan monte une fois, à la commande ou à la vague, et redescend à sa fin, à sa place', () => {
  const partie = partieDePoche()
  partie.pas({ evenements: [{ type: 'achat', article: 'soins', point: 'panier', prix: 1 }, { type: 'rature', article: 'soins', prix: 1 }, { type: 'achat', article: 'soins', point: 'infirmerie', prix: 1 }] })
  expect(joues('papier-crayon')).toHaveLength(2)
  // Payée : un bruit de plus, et des articles qu'on met dans le panier.
  partie.pas({ evenements: [{ type: 'commande', lignes: [], total: 1 }] })
  expect([joues('papier-crayon').length, joues('livraison-prise').length]).toEqual([3, 1])
  partie.pas({ evenements: [{ type: 'vague', numero: 1 }] })
  partie.pas({ evenements: [{ type: 'prime', montant: 1 }] })
  for (const nom of ['panier-monte', 'panier-descend']) expect(joues(nom)[0]).toMatchObject({ position: { x: 7, z: 7 }, endroit: { lieu: 'cour au banian' } })
  // Il est parti avec la commande : la vague ne le fait pas remonter. Sans commande, c'est elle.
  expect(joues('panier-monte')).toHaveLength(1)
  partie.pas({ evenements: [{ type: 'vague', numero: 2 }] })
  expect(joues('panier-monte')).toHaveLength(2)
})

test('l’achat refusé et la livraison prise ; sous la grue, on ne fouille le panier qu’une fois descendu', () => {
  const partie = partieDePoche()
  partie.pas({ evenements: [{ type: 'refus', article: 'soins', raison: 'tropCher' }] })
  partie.pas({ evenements: [{ type: 'livraison', articles: ['soins'] }] })
  partie.pas({ evenements: [{ type: 'prime', montant: 1 }, { type: 'livraison', articles: ['soins'] }] })
  // Une seconde après, il descend encore.
  for (let i = 1; i < 60; i++) partie.pas()
  partie.pas({ evenements: [{ type: 'livraison', articles: ['soins'] }] })
  expect(joues('achat-refuse')).toHaveLength(1)
  expect(joues('livraison-prise').map((n) => +n.dans!.toFixed(2))).toEqual([0, 3.5, 2.5])
})

test('un mur a ses bruits, une barricade et un cassable gardent les leurs ; démontée, une pièce s’entend où elle était', () => {
  const partie = partieDePoche()
  const piece = (nom: string, x: number, sorte?: string) => ({ nom, sorte, volume: { centre: [x, 1, 0], taille: [2, 2, 0.4] } })
  const emplacements = [piece('pose-1', 3, 'mur'), piece('pose-2', 6, 'barricade'), piece('table', 9)] as unknown as Etat['emplacements']
  const sur = (type: string, emplacement: string) => ({ type, emplacement }) as unknown as Evenement
  const lieux = () => notes.splice(0).map((n) => `${n.nom} ${n.position?.x}`)
  notes.length = 0
  partie.pas({ emplacements, evenements: [sur('pose', 'pose-1'), sur('pose', 'pose-2')] })
  expect(lieux()).toEqual(['mur-pose 3', 'barricade-coup 6'])
  partie.pas({ emplacements, evenements: ['pose-1', 'pose-2', 'table'].flatMap((nom) => [sur('frappe', nom), sur('chute', nom)]) })
  expect(lieux()).toEqual(['mur-coup 3', 'mur-casse 3', 'barricade-coup 6', 'barricade-casse 6', 'barricade-coup 9', 'barricade-casse 9'])
  // La pièce a quitté l'état au pas de son événement, et sa chute n'est pas annoncée.
  partie.pas({ emplacements: [], evenements: [{ type: 'demontage', emplacement: 'pose-1', sorte: 'mur', volume: emplacements[0]!.volume }] })
  expect(lieux()).toEqual(['demontage 3'])
})

const tourelleEn = (x: number, plus = {}) => [{ nom: 'pose-1', sorte: 'tourelle', solidite: 0, volume: { centre: [x, 0.75, 0], taille: [1, 1.5, 1] }, ...plus }] as unknown as Etat['emplacements']
test('une tourelle a ses bruits : posée ou déplacée, frappée, tombée ; elle tire à sa place, et une pièce déjà partie ne coupe pas le son', () => {
  const partie = partieDePoche()
  const emplacements = tourelleEn(7)
  notes.length = 0
  const evenements = ['pose', 'tirTourelle', 'frappe', 'chute'].map((type) => ({ type, emplacement: 'pose-1' }) as unknown as Evenement)
  partie.pas({ emplacements, evenements: [{ type: 'pose', emplacement: 'partie', prix: 0 }, ...evenements] })
  expect(notes.map((n) => `${n.nom} ${n.position?.x}`)).toEqual(['tourelle-reprise 7', 'tir-assaut 7', 'tourelle-coup 7', 'tourelle-chute 7'])
  // Déplacée : un autre nom, et l'ancienne pièce n'est plus là.
  notes.length = 0
  partie.pas({ emplacements: tourelleEn(-4, { nom: 'pose-2' }), evenements: [{ type: 'pose', emplacement: 'pose-2', prix: 0 }] })
  expect(notes.map((n) => `${n.nom} ${n.position?.x}`)).toEqual(['tourelle-reprise -4'])
})

test('un tir de tourelle porte partout à découvert ; derrière un mur, à plus de 60 m, il ne prend la voix de personne', () => {
  const partie = partieDePoche()
  const tire = (x: number) => {
    notes.length = 0
    partie.pas({ emplacements: tourelleEn(x), evenements: [{ type: 'tirTourelle', emplacement: 'pose-1' }] })
    return joues('tir-assaut').length
  }
  // Le mur du banc est en x = 5.
  expect([tire(-90), tire(55), tire(65)]).toEqual([1, 1, 0])
})

test('le claquoir : lent sans ennemi, de plus en plus pressé quand il approche ; muet une fois la tourelle détruite, ou loin du joueur', () => {
  const partie = partieDePoche(0.5)
  const coups = (proche: number | null, plus = {}, x = 3, victoire = false) => {
    const emplacements = tourelleEn(x, { solidite: 100, proche, ...plus })
    notes.length = 0
    for (let n = 0; n < 60 * 10; n++) partie.pas({ emplacements, victoire })
    return joues('tourelle-claquoir').length
  }
  expect(coups(null)).toBeGreaterThanOrEqual(3)
  expect(coups(null)).toBeLessThanOrEqual(5)
  expect(coups(40)).toBeLessThanOrEqual(5)
  const [loin, moyen, pres] = [coups(15), coups(8), coups(2)]
  expect(moyen).toBeGreaterThan(loin * 1.5)
  expect(pres).toBeGreaterThan(moyen * 2)
  expect(joues('tourelle-claquoir')[0]!.position).toEqual({ x: 3, y: 1, z: 0 })
  expect(coups(2, { solidite: 0 })).toBe(0)
  expect(coups(2, {}, 30)).toBe(0)
  // Le silence qui précède le gong de la victoire.
  expect(coups(null, {}, 3, true)).toBe(0)
  // Rejouer repart du pas 0 : une tourelle du même nom n'attend pas la durée de la partie d'avant.
  partie.rejouer()
  expect(coups(2, {}, 3, false)).toBeGreaterThan(moyen * 2)
})

test('la victoire : le râle finit, un silence, puis le gong ; ni nappe ni panier ; le tir et la mort du même pas s’entendent', () => {
  const partie = partieDePoche()
  const mort = { type: 'mort', ennemi: 0, sorte: 'goule', point: [2, 0, 0], cause: 'joueur' }
  partie.pas({ evenements: [{ type: 'tir' }, mort, { type: 'prime', montant: 1 }, { type: 'victoire' }] as unknown as Evenement[] })
  expect(notes.map((n) => n.nom).sort()).toEqual(['chute-corps', 'goule-mort', 'tir-pistolet', 'victoire'])
  // Le râle dure 2,1 s ; l'écran de fin vient au bout de trois secondes.
  expect(joues('victoire')[0]!.dans).toBe(3)
  // Le panier ne redescend pas : ce qu'on y prend encore n'attend pas sa chaîne.
  partie.pas({ evenements: [{ type: 'livraison', articles: ['soins'] }] as unknown as Evenement[] })
  expect(joues('livraison-prise')[0]!.dans ?? 0).toBe(0)
  // Une vague ordinaire garde sa nappe et son panier.
  partie.pas({ evenements: [{ type: 'prime', montant: 1 }] })
  expect([joues('vague-fin').length, joues('panier-descend').length, joues('victoire').length]).toEqual([1, 1, 1])
})

test('rejouer oublie le panier qui descendait : la livraison de la partie neuve s’entend tout de suite', () => {
  const partie = partieDePoche()
  partie.pas({ evenements: [{ type: 'prime', montant: 1 }] })
  partie.rejouer()
  partie.pas({ evenements: [{ type: 'livraison', articles: ['soins'] }] })
  expect(joues('livraison-prise')[0]!.dans).toBe(0)
})

test('rejouer : tout se tait, le fond repart, et la goule 0 de la nouvelle partie crie à son tour', () => {
  const partie = partieDePoche()
  partie.pas({ ennemis: [goule(0)] })
  appels.length = 0
  partie.rejouer()
  partie.pas({ ennemis: [goule(0)] })
  expect(appels.slice(0, 2)).toEqual(['taire', 'fond true'])
  expect(joues('goule-alerte')).toHaveLength(2)
})

const image = (plus: Partial<Etat> = {}, ecoule = 1 / 60) =>
  ({ etat: { pas: 1, joueur: { x: 0, z: 0, pieds: 0, auSol: true }, arme: { portees: [{ nom: 'pistolet' }], enMain: 0, recharge: 0 }, ennemis: [], emplacements: [], grenades: [], gisants: [], feux: [], grappin: null, evenements: [], finie: false, ...plus }, vue: { lacet: 0, tangage: 0 }, ecoule, mains: true }) as unknown as ImageDuJeu
const TIR = { type: 'tir' } as Evenement
async function branche(ou = POCHE) {
  const contexte = { currentTime: 0, state: 'running', suspend: vi.fn(), resume: vi.fn() }
  vi.stubGlobal('AudioContext', function () { return contexte })
  const son = await brancher({ decor: ou })
  // Avant le premier clic, rien ne casse.
  son.volume(0.5)
  son.evenement(TIR)
  son.image(image())
  expect(son.etat).toMatchObject({ contexte: 'absent', volume: 0.5 })
  await Promise.all([son.demarrer(), son.demarrer()])
  expect(appels.filter((a) => a.startsWith('volumeGeneral'))).toEqual(['volumeGeneral 0.5'])
  contexte.resume.mockClear()
  return { son, contexte }
}

test('branché au jeu : tous les tirs d’une image de plusieurs pas, une seule fois', async () => {
  const { son } = await branche()
  son.evenement(TIR)
  son.evenement(TIR)
  son.image(image())
  son.image(image())
  expect(joues('tir-pistolet')).toHaveLength(2)
})

test('pause : le son se suspend aussitôt, même sans image suivante, et reprend', async () => {
  const { son, contexte } = await branche()
  son.image(image())
  expect(appels).toContain('avancer')
  // Un onglet caché met en pause, puis ne reçoit plus d'images.
  son.pause(true)
  expect(contexte.suspend).toHaveBeenCalledTimes(1)
  marches.length = appels.length = 0
  son.image(image({}, 0))
  expect(contexte.suspend).toHaveBeenCalledTimes(1)
  expect([...marches, ...appels]).toEqual([])
  son.pause(false)
  son.image(image())
  expect(contexte.resume).toHaveBeenCalledTimes(1)
})

test('à la mort, le son va jusqu’à l’écran de fin puis se tait, sans attendre d’image ; une nouvelle partie le rend', async () => {
  vi.useFakeTimers()
  try {
    const { son, contexte } = await branche()
    son.image(image())
    // La vue tombe : le temps passe encore, la partie est arrêtée. La pause arrive avec l'écran de fin.
    const mourir = () => {
      son.evenement({ type: 'coup' } as Evenement)
      for (let i = 0; i < 3; i++) son.image(image({ finie: true }))
    }
    mourir()
    appels.length = 0
    vi.advanceTimersByTime(CHUTE.ecran * 1000 - 100)
    expect(joues('joueur-mort')).toHaveLength(1)
    expect(contexte.suspend).not.toHaveBeenCalled()
    expect(appels).toEqual([])
    vi.advanceTimersByTime(200)
    son.pause(true)
    son.image(image({ finie: true }, 0))
    vi.advanceTimersByTime(20_000)
    // Le silence tombe deux fois, de l'écran de fin et de la pause : cela ne s'entend pas.
    expect(new Set(appels)).toEqual(new Set(['taire']))
    expect(contexte.suspend).toHaveBeenCalledTimes(1)
    const rejouer = () => {
      son.pause(false)
      son.nouvellePartie()
      son.image(image())
    }
    rejouer()
    expect(contexte.resume).toHaveBeenCalledTimes(1)
    expect(appels).toContain('fond true')
    // Rejouer avant la fin de la phrase : le silence prévu ne tombe pas sur la nouvelle partie.
    mourir()
    rejouer()
    vi.advanceTimersByTime(3000)
    expect(contexte.suspend).toHaveBeenCalledTimes(1)
    // Échap pendant la chute : l'écran de fin est là aussitôt, le silence aussi, une seule fois.
    mourir()
    appels.length = 0
    son.pause(true)
    expect(appels).toEqual(['taire'])
    // Ce qui s'éteint a le temps de finir avant que la sortie soit suspendue.
    vi.advanceTimersByTime(100)
    expect(contexte.suspend).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(appels).toEqual(['taire'])
    expect(contexte.suspend).toHaveBeenCalledTimes(2)
    // Une autre partie préparée depuis l'écran de fin, sans la commencer : toujours rien.
    son.nouvellePartie()
    expect(contexte.suspend).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})

test('la mort du joueur : le coup et le cri, le corps quand la vue touche le sol, la goule la plus proche dans un monde étouffé, une seule fois', () => {
  const suivi = creerSuivi(moteur, () => 0.5)
  const etat = (plus: Partial<Etat>) => ({ ...image().etat, ennemis: [goule(1, { x: 9 }), goule(2, { x: -3 })], ...plus }) as Etat
  const pas = (plus: Partial<Etat> = {}) => suivi.pas(etat(plus), POCHE, 0)
  const coup = { type: 'coup' } as Evenement
  pas({ evenements: [coup] })
  expect(joues('joueur-touche')).toHaveLength(1)
  notes.length = appels.length = 0
  // Gagné n'est pas mort.
  pas({ finie: true, victoire: true })
  expect(notes.filter((n) => n.nom.startsWith('joueur-'))).toEqual([])
  pas({ finie: true, victoire: false, evenements: [coup] })
  pas({ finie: true, victoire: false })
  expect(notes.filter((n) => /^joueur-|attaque/.test(n.nom))).toEqual([
    { nom: 'joueur-mort' },
    { nom: 'joueur-chute', dans: CHUTE.auSol },
    expect.objectContaining({ nom: 'goule-attaque', position: { x: -3, y: 1, z: 0 }, dans: expect.any(Number) }),
  ])
  expect(appels).toEqual(['etouffer true'])
  // Rejouer : le monde redevient clair, et on peut mourir de nouveau, même seul, de sa propre grenade.
  suivi.recommencer()
  pas({ ennemis: [] })
  expect(appels).toContain('etouffer false')
  pas({ finie: true, victoire: false, ennemis: [] })
  expect(joues('joueur-mort')).toHaveLength(2)
  expect(joues('goule-attaque')).toHaveLength(1)
  // Le son chargé après la mort ne la raconte pas.
  suivi.recommencer()
  pas({ pas: 900, finie: true, victoire: false })
  expect(joues('joueur-mort')).toHaveLength(2)
})

test('gagné : le gong finit sur l’écran de fin, puis tout se tait, une seule fois, même sans pause', async () => {
  vi.useFakeTimers()
  try {
    for (const enPause of [true, false]) {
      const { son, contexte } = await branche()
      son.image(image())
      // L'image où la partie s'arrête n'a ni durée ni événement.
      const fin = image({ finie: true, victoire: true } as Partial<Etat>, 0)
      son.image(fin)
      if (enPause) son.pause(true)
      vi.advanceTimersByTime(5400)
      expect(contexte.suspend).not.toHaveBeenCalled()
      appels.length = 0
      vi.advanceTimersByTime(200)
      expect(appels).toEqual(['taire'])
      // L'écran de fin reste affiché : ses images ne relancent rien.
      son.image(fin)
      vi.advanceTimersByTime(20_000)
      expect(contexte.suspend).toHaveBeenCalledTimes(1)
      expect(appels).toEqual(['taire'])
    }
  } finally {
    vi.useRealTimers()
  }
})

test('un navigateur qui refuse le son n’empêche pas de jouer', async () => {
  vi.stubGlobal('AudioContext', function () {
    throw new Error('refusé')
  })
  const son = await brancher({ decor: POCHE })
  let essai: Promise<void> | undefined
  expect(() => (essai = son.demarrer())).not.toThrow()
  await expect(essai).rejects.toThrow('refusé')
  expect(() => (son.evenement(TIR), son.image(image()), son.pause(true), son.nouvellePartie(), son.volume(1))).not.toThrow()
})

test('le réglage du volume agit aussi pendant la partie, et le regard tourne les oreilles', async () => {
  const { son } = await branche()
  appels.length = 0
  son.volume(0.2)
  expect(appels).toEqual(['volumeGeneral 0.2', 'menu volume 0.2'])
  son.image({ ...image(), vue: { lacet: 1.5, tangage: 0 } })
  expect(oreilles.at(-1)!.lacet).toBe(1.5)
})

test('le tir du pistolet est le A de la page, demandé par le porteur après sa première partie', async () => {
  await branche()
  expect(choisis).toEqual([CHOIX_DU_JEU])
  expect(CHOIX_DU_JEU['tir-pistolet'] ?? 'a').toBe('a')
  expect(Object.keys(BANQUE['tir-pistolet'])).toContain('a')
})

test.each([1, 3, 6])('en courant, les pas s’allongent au lieu de s’affoler, à %i pas de partie par image', (avance) => {
  const parSeconde = (vitesse: number) => {
    const { pas } = suivre()
    const compter = creerFoulee('joueur')
    marches = []
    for (let i = 0, x = 0; i < 600 / avance; i++) pas({ joueur: a((x += (vitesse * avance) / 60), 0) }, avance)
    return marches.filter((m) => compter(m.metres)).length / 10
  }
  expect(Math.abs(parSeconde(DEPLACEMENT.marche) - 2.4)).toBeLessThan(0.15)
  expect(Math.abs(parSeconde(DEPLACEMENT.sprint) - 3.1)).toBeLessThan(0.15)
})

test('l’ouverture : la poulie roule pendant la descente, s’arrête quand les pieds touchent ou quand on la passe', async () => {
  const { son } = await branche()
  const vue = (pieds: number, z: number, mains = false) => son.image({ ...image({ pas: 0, joueur: a(0, pieds, { z, auSol: false }) }), mains })
  vue(5, 0)
  expect(joues('tyrolienne')).toEqual([])
  for (const z of [0.1, 0.2, 0.3]) vue(5, z)
  expect(joues('tyrolienne')).toHaveLength(1)
  expect(joues('tyrolienne')[0]!.arretee).toBeUndefined()
  vue(0, 0.3)
  expect(joues('tyrolienne')[0]!.arretee).toBe(true)
  expect(joues('pas-pierre')).toHaveLength(1)
  vue(0, 0.3, true)
  expect(joues('pas-pierre')).toHaveLength(1)
  // Passée d'un clic en pleine descente.
  son.nouvellePartie()
  vue(5, 0)
  vue(5, 0.1)
  vue(0, 9, true)
  expect(joues('tyrolienne')[1]!.arretee).toBe(true)
  // Rejouée en pleine descente : la poulie d'avant ne retient pas la nouvelle.
  for (let tour = 2; tour < 4; tour++) {
    son.nouvellePartie()
    vue(5, 0)
    vue(5, 0.1)
    expect(joues('tyrolienne')).toHaveLength(tour + 1)
  }
})

test('un coup de mailloche en plein saut cache les mains : ni poulie, ni fausse réception', async () => {
  const partie = await creerPartie({ decor, difficulte: difficultes.B, graine: 1 })
  const { son } = await branche(decor)
  let [coups, haut] = [0, 0]
  for (let i = 0; i < 180; i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, saut: i >= 60 && i < 63, frapper: i === 70 })
    for (const e of partie.etat.evenements) {
      son.evenement(e)
      if (e.type === 'corpsACorps') coups = i
    }
    haut = Math.max(haut, partie.etat.joueur.pieds)
    son.image({ ...image(), etat: partie.etat, mains: !coups || i > coups + 21 })
  }
  partie.liberer()
  expect(coups).toBeGreaterThan(0)
  expect(haut).toBeGreaterThan(0.5)
  expect(joues('tyrolienne')).toEqual([])
  expect(joues('pas-pierre')).toHaveLength(1)
})

test('les menus : leurs gestes, leurs écrans et le volume passent à leur propre sortie, même sans partie', async () => {
  const son = await brancher({ decor: POCHE })
  son.volume(0.3)
  son.bruit('choix')
  son.ecran('pause')
  expect(appels).toEqual(['menu volume 0.3', 'menu bruit choix', 'menu ecran pause'])
})

test('les quatre haut-parleurs du quartier : à leur place, muets une fois gagné ; leur musique attend que la partie commence, et change avec elle', async () => {
  const { son } = await branche(decor)
  const radio = () => appels.filter((a) => a.startsWith('radio'))
  expect(radio()).toEqual(['radio'])
  // Une seule lecture, qui a le souffle de la banque ; le timbre est entre elle et chaque pavillon.
  expect(recu).toEqual({ souffle: 'le souffle' })
  expect(sources).toEqual(Array(4).fill('la lecture, nasillard'))
  son.image(image({ pas: 0 }))
  expect(radio()).toEqual(['radio'])
  expect(pavillons.map((p) => p?.endroit)).toMatchObject([{ zone: 'quai' }, { zone: 'place' }, { zone: 'marche' }, { zone: 'street_6' }])
  expect(pavillons.map((p) => p!.position!.y)).toEqual([3.26, 5.08, 3.26, 3.26].map((y) => expect.closeTo(y, 1)))
  son.image(image())
  son.pause(true)
  son.image(image({}, 0))
  son.pause(false)
  son.image(image({ finie: true }))
  expect(radio()).toEqual(['radio', 'radio avancer'])
  son.nouvellePartie()
  expect(radio().at(-1)).toBe('radio recommencer')
  son.image(image({ victoire: true } as Partial<Etat>))
  expect(pavillons).toEqual(Array(4).fill(undefined))
})

test('la musique porte : dans un tiers du quartier, à peu près aussi forte qu’un pas de goule tout proche ; dans la moitié, bien au-dessus des pas du joueur', () => {
  const lectures: Lecture[] = []
  const suivi = creerSuivi(moteur, () => 0.5, HAUT_PARLEURS.map((point, i) => ({ point, placer: (l: Lecture = {}) => void (lectures[i] = l) })))
  const son = SONS['fond-radio']
  const forces: number[] = []
  // Une oreille tous les trois mètres, sur chaque sol.
  for (const ici of decor.endroits!)
    for (let x = ici.x[0] + 1; x < ici.x[1]; x += 3)
      for (let z = ici.z[0] + 1; z < ici.z[1]; z += 3) {
        if (endroit(decor, x, ici.niveau, z) !== ici) continue
        suivi.pas(image({ joueur: { x, z, pieds: ici.niveau, auSol: true } } as Partial<Etat>).etat, decor, 0)
        const energie = lectures.reduce((somme, l) => somme + placer(son.niveau, son, { x, y: ici.niveau + 1.6, z, lacet: 0 }, l.position, etouffement(ici, l.endroit ?? ici, l.degage)).volume ** 2, 0)
        forces.push(10 * Math.log10(energie))
      }
  forces.sort((a, b) => b - a)
  expect(forces.length).toBeGreaterThan(500)
  // Même là où plusieurs s'ajoutent, le cri de celle qui va frapper passe, un mur entre elle et le joueur.
  const cri = SONS['goule-attaque']
  expect(forces[0]).toBeLessThan(20 * Math.log10(placer(cri.niveau, cri, { x: 0, y: 0, z: 0, lacet: 0 }, { x: 6, y: 0, z: 0 }, 1).volume) - 1.5)
  expect(forces[Math.floor(forces.length / 3)]).toBeGreaterThan(SONS['goule-pas-pierre'].niveau - 1.5)
  expect(forces[Math.floor(forces.length / 2)]).toBeGreaterThan(SONS['pas-pierre'].niveau + 9)
})

test('les haut-parleurs n’attirent pas les goules : le son lit la partie, il n’y change rien', async () => {
  const { son } = await branche(decor)
  const vue = image({ ennemis: [goule(1, { x: 60, z: 50 }), goule(2, { x: 80, z: 60 })] })
  const avant = structuredClone(vue)
  for (let i = 0; i < 3; i++) son.image(vue)
  expect(pavillons).toHaveLength(4)
  expect(vue).toEqual(avant)
})

test('un autre décor que le quartier n’a pas de haut-parleurs', async () => {
  await branche()
  expect(appels).not.toContain('radio')
  expect(pavillons).toEqual([])
})

test('en panne, le son se tait avant que le jeu ne le débranche', async () => {
  const { son, contexte } = await branche()
  son.evenement({ type: 'allumage', bidon: 'inconnu' } as unknown as Evenement)
  expect(() => son.image(image())).toThrow()
  expect(contexte.suspend).toHaveBeenCalled()
})

// Deux sols côte à côte : la rue en bas, un étage de bois ; et un canal de part et d'autre.
const ETAGE = {
  ...POCHE,
  paves: [{ type: 'dalle', centre: [5, 2.8, 0], taille: [10, 0.4, 20] }, ...[-8, 8].map((z) => ({ type: 'eau', centre: [0, 0, z], taille: [20, 0.2, 2] }))],
  endroits: [
    { x: [-10, 0], z: [-10, 10], niveau: 0, lieu: 'marché', nature: 'rue', zone: 'street_6' },
    { x: [0, 10], z: [-10, 10], niveau: 3, lieu: 'marché', nature: 'couvert', zone: 'mezz' },
  ],
} as unknown as Decor
function suivre(decor = ETAGE) {
  const suivi = creerSuivi(moteur, () => 0)
  let pas = 0
  return { suivi, pas: (plus: Partial<Etat> = {}, avance = 1) => suivi.pas({ ...image().etat, pas: (pas += avance), ...plus }, decor, 0) }
}
const a = (x: number, pieds: number, plus = {}) => ({ x, z: 1, pieds, auSol: true, ...plus }) as unknown as Etat['joueur']

test('l’écho et les pas suivent le sol de chacun : le joueur en haut sur le bois, la goule en bas sur la pierre', () => {
  const { pas } = suivre()
  pas({ joueur: a(-3, 0), ennemis: [goule(0, { x: 3, pieds: 3 })] })
  pas({ joueur: a(-3.1, 0), ennemis: [goule(0, { x: 3.1, pieds: 3 })] })
  expect(oreilles.at(-1)!.zone).toBe('street_6')
  expect(marches.at(-2)).toMatchObject({ qui: 'joueur', sol: 'pierre' })
  expect(marches.at(-1)).toMatchObject({ qui: 'goule', sol: 'bois', lecture: { endroit: { zone: 'mezz' } } })
  pas({ joueur: a(3, 3), ennemis: [goule(0, { x: -3, pieds: 0 })] })
  pas({ joueur: a(3.1, 3), ennemis: [goule(0, { x: -3.1, pieds: 0 })] })
  expect(oreilles.at(-1)!.zone).toBe('mezz')
  expect(marches.at(-2)).toMatchObject({ qui: 'joueur', sol: 'bois' })
  expect(marches.at(-1)).toMatchObject({ qui: 'goule', sol: 'pierre' })
})

test('chaque arme a son tir et son rechargement', () => {
  const { pas } = suivre()
  for (const [nom, recharge] of [['pistolet', 'recharge-pistolet'], ['chasse', 'recharge-chasse'], ['assaut', 'recharge-assaut']] as const) {
    notes = []
    const arme = { portees: [{ nom }], enMain: 0, recharge: 0 } as unknown as Etat['arme']
    pas({ arme, evenements: [TIR] })
    pas({ arme: { ...arme, recharge: 60 } })
    expect(notes.filter((n) => /^(tir|recharge)/.test(n.nom)).map((n) => n.nom)).toEqual([`tir-${nom}`, recharge])
  }
})

test('la sulfateuse a le tir du fusil d’assaut, plus grave et plus fort ; une longue rafale ne tient jamais plus de six voix', () => {
  const { pas } = suivre()
  const arme = { portees: [{ nom: 'sulfateuse' }], enMain: 0, recharge: 0 } as unknown as Etat['arme']
  for (let i = 0; i < 30; i++) pas({ arme, evenements: [TIR] })
  const tirs = notes.filter((n) => n.nom.startsWith('tir-'))
  expect(tirs).toHaveLength(30)
  expect(tirs[0]).toMatchObject({ nom: 'tir-assaut', vitesse: expect.any(Number), plus: 2 })
  expect(tirs[0]!.vitesse).toBeLessThan(1)
  expect(tirs.filter((n) => !n.arretee)).toHaveLength(6)
  pas({ arme: { ...arme, recharge: 190 } })
  expect(notes.at(-1)!.nom).toBe('recharge-chasse')
})

test('une arme vide prise en plein rechargement d’une autre : son propre rechargement remplace le premier', () => {
  const arme = creerArme(() => 0.5)
  arme.porter('assaut')
  arme.porter('chasse')
  arme.etat.portees[1]!.balles = 1
  arme.etat.portees[2]!.balles = 0
  const { pas } = suivre()
  const commandes = { tir: false, viser: false, recharger: false, prendre: null, rechargement: 1, lacet: 0, tangage: 0 }
  const avancer = (plus: object) => (arme.avancer({ ...commandes, ...plus }), pas({ arme: structuredClone(arme.etat) }))
  avancer({ recharger: true })
  avancer({})
  avancer({ tir: true, prendre: 2 })
  expect(arme.etat.recharge).toBeGreaterThan(0)
  const sons = notes.filter((n) => n.nom.startsWith('recharge-'))
  expect(sons).toHaveLength(2)
  expect(sons.map((n) => n.arretee)).toEqual([true, undefined])
})

test('la réception d’un saut s’entend, pas celle d’une marche', () => {
  const { pas } = suivre()
  pas({ joueur: a(-3, 0) })
  for (let i = 0; i < 3; i++) pas({ joueur: a(-3, 0, { auSol: false }) })
  pas({ joueur: a(-3, 0) })
  expect(joues('pas-pierre')).toEqual([])
  for (let i = 0; i < 30; i++) pas({ joueur: a(-3, 0, { auSol: false }) })
  pas({ joueur: a(-3, 0) })
  expect(joues('pas-pierre')).toHaveLength(1)
})

test('l’eau suit le joueur au bord le plus proche, et revient à la partie suivante', () => {
  const { suivi, pas } = suivre()
  pas({ joueur: a(-3, 0) })
  expect(joues('fond-eau')).toMatchObject([{ boucle: true, position: { x: -3, z: 7 } }])
  pas({ joueur: { ...a(-4, 0), z: -2 } })
  expect(joues('fond-eau')).toMatchObject([{ position: { x: -4, z: -7 } }])
  suivi.recommencer()
  pas()
  expect(joues('fond-eau')).toHaveLength(2)
})

test('une dalle entre deux étages étouffe comme un mur', () => {
  const { pas } = suivre()
  pas({ joueur: a(3, 0), ennemis: [goule(0, { x: 8, z: 1, pieds: 3 })] })
  expect(joues('goule-alerte')[0]!.degage).toBe(false)
})

test('une partie reprise en cours, après la mesure : ses goules ne crient pas leur arrivée une seconde fois', () => {
  const { suivi, pas } = suivre()
  pas({}, 100)
  suivi.recommencer()
  notes = []
  pas({ ennemis: [goule(0), goule(1)] })
  expect(joues('goule-alerte')).toEqual([])
  pas({ ennemis: [goule(0), goule(1), goule(2)] })
  expect(joues('goule-alerte')).toHaveLength(1)
})

test('le village flottant : chaque moment du crabe, de l’eau, du bateau et des alliés a ses bruits, à leur place', async () => {
  const { decor: village, difficultes: siennes } = DECORS.village
  const partie = await creerPartie({ decor: village, difficulte: siennes.B, graine: 1 })
  const suivi = creerSuivi(moteur, () => 0.5)
  partie.avancer(COMMANDES_NEUTRES)
  suivi.pas(partie.etat, village, 0)
  expect(joues('fond-eau')).toHaveLength(1)
  const point: [number, number, number] = [40, 0, 95]
  const muets = []
  for (const e of [
    ...(['bulles', 'sort', 'plonge', 'signal', 'carapace', 'touche', 'ficelle', 'travee', 'mort'] as const).map((etape) => ({ type: 'crabe' as const, etape, point })),
    ...(['pince', 'balayage', 'masse', 'ecume'] as const).map((sorte) => ({ type: 'crabe' as const, etape: 'coup' as const, sorte, point })),
    ...(['entre', 'sort', 'froid'] as const).map((etape) => ({ type: 'eau' as const, etape, point })),
    ...(['cloche', 'amarre', 'part'] as const).map((etape) => ({ type: 'bateau' as const, etape, escale: 'jonque' })),
    { type: 'surgit', ennemi: 1, point }, { type: 'plonge', ennemi: 1, point }, { type: 'bulles', point }, { type: 'tirAllie', auteur: 'compagnon', de: point, vers: point }, { type: 'compagnon', etape: 'aTerre' }, { type: 'parole', phrase: 'eau' },
  ] satisfies Evenement[]) {
    const avant = notes.length
    suivi.pas({ ...partie.etat, evenements: [e] }, village, 0)
    if (notes.length === avant) muets.push(e)
  }
  expect(muets).toEqual([])
  expect(joues('filet-lance').every((n) => n.position?.x === 40)).toBe(true)
  partie.liberer()
})
