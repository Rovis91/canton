// Les membres perdus par un ennemi vivant (#102) : quand, lequel, et ce qu'il lui reste.
import { expect, test } from 'vitest'
import { FEU, GRENADE } from '../grenade/grenade.ts'
import { ARMES, PISTOLET } from './arme.ts'
import { STAND_DE_TIR } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { PAS_SIGNAL, TYPES, creerEnnemis, hauteurDe, type TypeEnnemi } from './ennemis.ts'
import { PART_ARRACHE, RAMPER, SONNE, UN_SEUL_BRAS, partDuCoup, perd, rampe } from './membres.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Evenement } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { COUCHE, MESURES, tailleCouche } from './zones.ts'

const { B } = DIFFICULTES
const MUTILABLES = (Object.keys(TYPES) as TypeEnnemi[]).filter((type) => type !== 'boss')
const LOIN = { x: 0, z: 12, pieds: 0, lacet: 0 }

/** Un ennemi seul dans le stand, le joueur loin au sud ou là où l'on dit. */
async function seul(type: TypeEnnemi, vie: number, joueur = LOIN) {
  const physique = await creerPhysique(STAND_DE_TIR.paves, STAND_DE_TIR.depart)
  const ennemis = creerEnnemis(await creerNavigation(STAND_DE_TIR), physique.lancerRayon, [])
  ennemis.ajouter(type, { x: 0, z: 0 }, vie)
  const vivre = (pas: number) => Array.from({ length: pas }, () => ennemis.avancer(joueur))
  vivre(1)
  const lui = () => ennemis.etat()[0]!
  const balle = (haut: number, cote: number, degats: number) => ennemis.tirer([lui().x + cote, lui().pieds + haut, lui().z + 5], [0, 0, -1], 20, degats)
  /** Une balle venue du sud, à plat, à cette hauteur et à cet écart de son axe, et le pas qui suit. */
  const tirer = (haut: number, cote: number, degats: number) => {
    const touche = balle(haut, cote, degats)
    vivre(1)
    return touche
  }
  return { ennemis, lui, vivre, balle, tirer }
}
const auBras = (type: TypeEnnemi) => (MESURES[type].buste + MESURES[type].corps) / 2
const auBuste = (type: TypeEnnemi) => MESURES[type].bassin + 0.05

test('un membre part à la part dite de la vie de départ, du côté touché, un bras et une jambe au plus ; jamais pour un coup au buste ou à la tête', () => {
  const [juste, moins] = [PART_ARRACHE * 100, PART_ARRACHE * 100 - 1]
  expect([perd([], 'jambes', juste, 100, 1), perd([], 'jambes', juste, 100, -1), perd([], 'bras', juste, 100, 1), perd([], 'bras', juste, 100, -1)]).toEqual(['jambe_g', 'jambe_d', 'bras_g', 'bras_d'])
  for (const zone of ['bras', 'jambes'] as const) expect(perd([], zone, moins, 100, 1)).toBeNull()
  for (const zone of ['tete', 'buste'] as const) expect(perd([], zone, 100, 100, 1)).toBeNull()
  expect(perd(['jambe_g'], 'jambes', 99, 100, -1)).toBeNull()
  expect(perd(['jambe_g'], 'bras', 99, 100, -1)).toBe('bras_d')
})

test('une balle de pistolet dans les jambes d’une goule la met à terre, dans les trois difficultés, sans la tuer', async () => {
  for (const { ennemis: table } of Object.values(DIFFICULTES)) {
    const { ennemis, lui, tirer } = await seul('goule', table.goule.vie)
    expect(tirer(0.4, 0, PISTOLET.degats)).toMatchObject({ mort: false, zone: 'jambes' })
    expect(rampe(lui())).toBe(true)
    expect(ennemis.etat()).toHaveLength(1)
  }
})

test.each(MUTILABLES)('%s : ses blessures s’ajoutent jusqu’au membre, touché à gauche il perd le gauche ; il finit par en mourir', async (type) => {
  // Il court vers le sud, face au tireur : sa gauche est à l'est.
  for (const [cote, membre] of [[1, 'bras_g'], [-1, 'bras_d']] as const) {
    const { ennemis, lui, vivre, tirer } = await seul(type, 100)
    vivre(30)
    const coup = (PART_ARRACHE * 100) / 2
    expect(tirer(auBuste(type), cote * auBras(type), coup)?.zone).toBe('bras')
    expect(lui().perdus).toBeUndefined()
    tirer(auBuste(type), cote * auBras(type), coup)
    expect(lui().perdus).toEqual([membre])
    expect(lui().vie).toBeCloseTo(100 - 2 * coup)
    expect(tirer(auBuste(type), 0, 100)).toMatchObject({ mort: true })
    expect(ennemis.etat()).toHaveLength(0)
  }
})

test.each(MUTILABLES)('%s à terre : il s’effondre, puis rampe à la part dite de son allure, jamais sous le minimum', async (type) => {
  const { lui, vivre, tirer } = await seul(type, 100)
  vivre(20)
  tirer(0.2, 0, 50)
  expect(rampe(lui())).toBe(true)
  const chute = lui().z
  vivre(enPas(SONNE) - 2)
  expect(lui().z - chute).toBeLessThan(0.5) // emporté par son élan
  vivre(60)
  const depart = lui().z
  vivre(60)
  const vitesse = (lui().z - depart) / (60 * PAS)
  const voulue = Math.max(RAMPER.auMoins, TYPES[type].vitesse * RAMPER.part)
  expect(vitesse).toBeGreaterThan(voulue * 0.9)
  expect(vitesse).toBeLessThan(voulue * 1.1)
})

test.each(MUTILABLES)('%s à terre se touche là où on le voit : la tête, le dos, la jambe derrière, et rien au-dessus', async (type) => {
  const { ennemis, lui, vivre, tirer } = await seul(type, 1000)
  vivre(60)
  tirer(0.2, 0, 500)
  vivre(60)
  const taille = tailleCouche(type)
  /** Une balle d'aplomb, au-dessus de ce point : `avance` vers le joueur, `cote` à l'est. */
  const dessus = (avance: number, cote = 0) => ennemis.tirer([lui().x + cote * taille, 3, lui().z + avance * taille], [0, -1, 0], 10, 1)
  expect(dessus(COUCHE.tete[0] + 0.05)?.zone).toBe('tete')
  expect(dessus(0.05)?.zone).toBe('buste')
  expect(dessus(0.1, 0.23)?.zone).toBe('bras')
  expect(dessus(-0.7)?.zone).toBe('jambes')
  expect(dessus(-1.6)).toBeNull()
  expect(dessus(0, 0.6)).toBeNull()
  // À hauteur de buste d'un homme debout, la balle passe ; au corps à corps, le joueur l'atteint.
  expect(tirer(1.2, 0, 1)).toBeNull()
  expect(tirer(0.3, 0, 1)).not.toBeNull()
  const { x, z } = lui()
  expect(ennemis.cogner({ x, z: z + 1.5, pieds: 0, lacet: 0, tangage: -0.8 }, 1, 1.9)).not.toBeNull()
  expect(hauteurDe(lui())).toBe(RAMPER.hauteur)
})

test('tous les plombs d’un même tir touchent celui qu’on visait debout : il ne s’effondre qu’au pas suivant', async () => {
  const { lui, vivre, balle } = await seul('brute', 100)
  balle(0.4, 0, 45)
  expect(balle(1.3, 0, 10)).toMatchObject({ zone: 'buste' })
  expect(rampe(lui())).toBe(false)
  vivre(1)
  expect(rampe(lui())).toBe(true)
})

test('le boss ne perd jamais un membre', async () => {
  const { ennemis, lui, vivre, tirer } = await seul('boss', 1000)
  for (let i = 0; i < 60 && ennemis.etat()[0]!.vie > 100; i++) for (const haut of [0.4, 1.3]) tirer(haut, haut > 1 ? 0.45 : 0, 60)
  ennemis.souffler(() => 60, [0, 0, 1], true)
  vivre(1)
  expect(lui().perdus).toBeUndefined()
})

test('une explosion emporte une jambe à qui y survit de justesse ; un éclat lointain, ou un feu, non', async () => {
  for (const [degats, arrache, tombe] of [[50, true, true], [PART_ARRACHE * 100 - 1, true, false], [50, false, false]] as const) {
    const { ennemis, lui, vivre } = await seul('brute', 100)
    ennemis.souffler(() => degats, [1, 0, 0], arrache)
    vivre(1)
    expect(rampe(lui()), `${degats} ${arrache}`).toBe(tombe)
  }
})

test('dans la partie, la grenade arrache et le feu non', async () => {
  for (const [commande, duree] of [['lancer', GRENADE.delai + 1.5], ['cocktail', FEU.duree]] as const) {
    // Assez de vie pour y survivre, assez peu pour que chaque coup passe la part qui arrache.
    const vie = commande === 'lancer' ? 200 : 2 * FEU.degats
    const table = { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats: 0, vie } } }
    const partie = await creerPartie({ difficulte: table, depart: { x: 0, z: 8 }, ennemis: [{ type: 'goule', x: 0, z: 4 }] })
    let [blessee, aTerre] = [false, false]
    for (let pas = 0; pas < enPas(duree) && !partie.etat.finie; pas++) {
      partie.avancer({ ...COMMANDES_NEUTRES, [commande]: pas === 0, tangage: -0.9 })
      for (const e of partie.etat.ennemis) (blessee ||= e.vie < vie), (aTerre ||= rampe(e))
    }
    expect([commande, blessee, aTerre]).toEqual([commande, true, commande === 'lancer'])
    partie.liberer()
  }
})

test.each([['un bras', ['bras']], ['une jambe', ['jambe']], ['un bras et une jambe', ['bras', 'jambe']]] as const)('%s en moins, il frappe encore, son signal toujours entier avant chaque coup, et le coup commencé est perdu', async (_, membres) => {
  const { ennemis, lui, tirer } = await seul('goule', 100, { ...LOIN, z: 1.2 })
  const joueur = { ...LOIN, z: 1.2 }
  for (let i = 0; i < 100 && !lui().signal; i++) ennemis.avancer(joueur)
  expect(lui().signal).toBe(true)
  for (const m of membres) tirer(m === 'bras' ? 1.0 : 0.4, m === 'bras' ? 0.24 : 0, PART_ARRACHE * 100)
  expect(lui().perdus).toHaveLength(membres.length)
  expect(lui().signal).toBe(false)
  let [signal, coups, depuis] = [0, 0, 0]
  for (let pas = 0; pas < 400; pas++) {
    depuis++
    const { coups: portes } = ennemis.avancer(joueur)
    for (const { part } of portes) {
      expect(signal).toBe(PAS_SIGNAL)
      if (!coups) expect(depuis).toBeGreaterThanOrEqual(enPas(SONNE) + PAS_SIGNAL - 2)
      expect(part).toBe(membres[0] === 'bras' ? UN_SEUL_BRAS : 1)
      coups++
    }
    signal = lui().signal ? signal + 1 : 0
  }
  expect(coups).toBeGreaterThan(2)
})

test('un seul bras : le joueur, et ce qu’il a construit, perdent d’autant moins', async () => {
  expect([partDuCoup([]), partDuCoup(['jambe_g']), partDuCoup(['jambe_g', 'bras_d'])]).toEqual([1, 1, UN_SEUL_BRAS])
  const partie = await creerPartie({ difficulte: { ...B, ennemis: { ...B.ennemis, brute: { ...B.ennemis.brute, vie: 35 } } }, depart: { x: 0, z: 6 }, ennemis: [{ type: 'brute', x: 0, z: 0 }] })
  // Une balle à son bras gauche, à l'est.
  partie.avancer(COMMANDES_NEUTRES)
  const recus: number[] = []
  for (let pas = 0; pas < 500 && !partie.etat.finie; pas++) {
    const [e] = partie.etat.ennemis
    const vise = e && !e.perdus
    const [dx, dy, dz] = vise ? [e.x + 0.32 - partie.etat.joueur.x, 1.35 - 1.7, e.z - partie.etat.joueur.z] : [0, 0, -1]
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)), viser: true, tir: !!vise && pas % 40 === 39 })
    recus.push(...partie.etat.evenements.flatMap((v: Evenement) => (v.type === 'coup' ? [v.degats] : [])))
  }
  expect(recus.length).toBeGreaterThan(0)
  expect(recus.at(-1)).toBeCloseTo(B.ennemis.brute.degats * UN_SEUL_BRAS)
  partie.liberer()
})

test('un pêcheur estropié ne lance plus son filet', async () => {
  for (const entier of [true, false]) {
    const joueur = { ...LOIN, z: 8 }
    const { ennemis, tirer } = await seul('pecheur', 100, joueur)
    if (!entier) tirer(1.0, 0.24, 50)
    let lances = 0
    for (let pas = 0; pas < 200; pas++) lances += ennemis.avancer(joueur).lancers.length
    expect(lances > 0).toBe(entier)
  }
})

test('sous la sulfateuse, un estropié n’est ni immortel ni figé : il perd deux membres au plus et meurt au compte juste de ses points de vie', async () => {
  const { degats, delai } = ARMES.sulfateuse
  // Balayée des jambes aux bras.
  for (const type of MUTILABLES) {
    const { ennemis, vivre, tirer } = await seul(type, 300)
    let [recu, membres] = [0, 0]
    for (let i = 0; i < 40 && ennemis.etat().length; i++) {
      const bas = rampe(ennemis.etat()[0]!)
      const touche = tirer(bas ? 0.3 : i % 2 ? auBuste(type) : 0.2, !bas && i % 2 ? auBras(type) : 0, degats)
      recu += touche?.degats ?? 0
      membres = Math.max(membres, ennemis.etat()[0]?.perdus?.length ?? 0)
      vivre(enPas(delai) - 1)
    }
    expect(ennemis.etat(), type).toHaveLength(0)
    expect(recu).toBeGreaterThanOrEqual(300)
    expect(recu).toBeLessThan(300 + 2 * degats)
    expect(membres).toBeGreaterThan(0)
    expect(membres).toBeLessThanOrEqual(2)
  }
})
