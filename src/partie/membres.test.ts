// Les membres perdus par un ennemi vivant (#102) : quand, lequel, et ce qu'il lui reste.
import { expect, test } from 'vitest'
import { FEU, GRENADE } from '../grenade/grenade.ts'
import { ARMES, PISTOLET } from './arme.ts'
import { STAND_DE_TIR } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { PAS_SIGNAL, TITUBE, TYPES, creerEnnemis, hauteurDe, type TypeEnnemi } from './ennemis.ts'
import { PART_ARRACHE, RAMPER, RENVERSE, SONNE, UN_SEUL_BRAS, couche, partDuCoup, perd, rampe } from './membres.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Evenement } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { XIGUAN } from './xiguan.ts'
import { COUCHE, MESURES, tailleCouche } from './zones.ts'

const { B } = DIFFICULTES
const MUTILABLES = (Object.keys(TYPES) as TypeEnnemi[]).filter((type) => type !== 'boss' && type !== 'chien' && type !== 'dragon')
const LOIN = { x: 0, z: 12, pieds: 0, lacet: 0 }

/** Un ennemi seul dans le stand, le joueur loin au sud ou là où l'on dit. */
async function seul(type: TypeEnnemi, vie: number, joueur = LOIN) {
  const physique = await creerPhysique(STAND_DE_TIR.paves, STAND_DE_TIR.depart)
  const ennemis = creerEnnemis(await creerNavigation(STAND_DE_TIR), physique.lancerRayon, () => 0)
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

test('dans les jambes d’une goule, une balle de pistolet la met à terre en clément, il en faut deux en normal et en rude, sans la tuer', async () => {
  for (const [{ ennemis: table }, balles] of [[DIFFICULTES.A, 1], [DIFFICULTES.B, 2], [DIFFICULTES.C, 2]] as const) {
    const { ennemis, lui, tirer } = await seul('goule', table.goule.vie)
    for (let n = 1; n <= balles; n++) {
      expect(tirer(0.4, 0, PISTOLET.degats)).toMatchObject({ mort: false, zone: 'jambes' })
      expect(rampe(lui())).toBe(n === balles)
    }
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

test('repoussée à la hallebarde, elle recule sans se retourner : touchée du côté de l’est, c’est toujours son bras gauche ; puis elle se reprend', async () => {
  const { ennemis, lui, vivre, tirer } = await seul('goule', 1000)
  vivre(30)
  const avant = lui()
  expect(avant.sonne).toBeUndefined()
  ennemis.faucher({ x: avant.x, z: avant.z + 1.5, pieds: 0, lacet: 0 })
  vivre(15)
  expect(avant.z - lui().z).toBeGreaterThan(1.5)
  expect(lui().sonne).toBe(true)
  for (let k = 0; k < 2; k++) tirer(auBuste('goule'), auBras('goule'), (PART_ARRACHE * 1000) / 2)
  expect(lui().perdus).toEqual(['bras_g'])
  vivre(enPas(SONNE) + 1)
  expect(lui().sonne).toBeUndefined()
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

test('au mur, l’échafaudeur sans jambe se dresse : une balle au dos l’atteint à mi-hauteur ; de même quand il redescend ou lâche prise ; au pied et à la crête, où il rampe, elle atteint ses jambes derrière lui', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const navigation = await creerNavigation(XIGUAN)
  const joueur = { x: 51, z: 21, pieds: 4.5, lacet: 0 }
  /** Le même trajet à chaque fois, sans une balle après celle qui l'estropie : touché au mur, il lâcherait prise. */
  const passage = (chaque: (tirer: (haut: number, derriere: number, cote: boolean) => unknown, k: number, bouge: { dy: number; dh: number }) => boolean) => {
    const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0)
    ennemis.ajouter('echafaudeur', { x: 51, z: 17 }, 1000)
    const lui = () => ennemis.etat()[0]!
    ennemis.avancer(joueur)
    ennemis.tirer([lui().x, lui().pieds + 0.3, lui().z - 3], [0, 0, 1], 20, 500)
    for (let [pas, k] = [0, 0]; pas < 1200 && !lui().signal; pas++) {
      const { x, z, pieds } = lui()
      ennemis.avancer(joueur)
      const la = lui()
      if (la.passage !== 'grimpe') continue
      expect(rampe(la)).toBe(true)
      const tirer = (haut: number, derriere: number, cote: boolean) =>
        cote ? ennemis.tirer([la.x - 1, la.pieds + haut, la.z - derriere], [1, 0, 0], 2, 0) : ennemis.tirer([la.x, la.pieds + haut, la.z - 1.5], [0, 0, 1], 10, 0)
      if (!chaque(tirer, k++, { dy: la.pieds - pieds, dh: Math.hypot(la.x - x, la.z - z) })) break
    }
    ennemis.souffler(() => 1e6, [0, 0, 0]) // il laisse la place au suivant
  }
  const [monte, descend, plat]: number[][] = [[], [], []]
  passage((_, k, { dy, dh }) => ((dy > dh ? monte! : -dy > dh ? descend! : plat!).push(k), true))
  expect(monte!.length).toBeGreaterThan(20)
  const milieu = (l: number[]) => l[l.length >> 1]!
  const [pied, crete] = [plat!.filter((k) => k < milieu(monte!)), plat!.filter((k) => k > milieu(monte!))]
  expect([pied.length > 5, crete.length > 5]).toEqual([true, true])
  const essayer = (quand: number, haut: number, derriere: number, cote: boolean) => {
    let touche: unknown
    passage((tirer, k) => k !== quand || ((touche = tirer(haut, derriere, cote)), false))
    return touche
  }
  for (const haut of [0.4, 0.7]) expect(essayer(milieu(monte!), haut, 0, false), `au mur, à ${haut} m de ses pieds`).toBeTruthy()
  expect(descend!.length).toBeGreaterThan(10)
  expect(essayer(milieu(descend!), 0.7, 0, false), 'en redescendant').toBeTruthy()
  // Touché à mi-hauteur ou à la crête, il lâche prise : chaque pas de sa chute, une partie rejouée, une balle.
  for (const [ou, lache, pas] of [['à un demi-mètre du sol', monte![12]!, 12], ['au mur', milieu(monte!), 6], ['à la crête', milieu(crete), 6]] as const) for (let apres = 1; apres <= pas; apres++) {
    let [touche, tombe]: [unknown, boolean] = [undefined, false]
    passage((tirer, k, { dy }) => {
      if (k === lache) expect(tirer(0.3, 0, false)).toBeTruthy()
      if (k !== lache + apres) return true
      ;[touche, tombe] = [tirer(0.7, 0, false), dy < 0]
      return false
    })
    expect([tombe, !!touche], `${ou}, ${apres} pas après avoir lâché prise`).toEqual([true, true])
  }
  for (const quand of [pied, crete]) for (const derriere of [0.5, 0.7]) expect(essayer(milieu(quand), 0.2, derriere, true), `à plat, à ${derriere} m derrière lui`).toBeTruthy()
})

test('la tourelle vise une rampante là où elle est, et la tue', async () => {
  const partie = await estropier('brute', 35, 0.35, 0)
  expect(rampe(partie.etat.ennemis[0]!)).toBe(true)
  poserTourelle(partie, -2, 11)
  let touches = 0
  for (let pas = 0; pas < 400 && partie.etat.ennemis.length; pas++) {
    partie.avancer(COMMANDES_NEUTRES)
    touches += partie.etat.evenements.filter((v) => v.type === 'touche' && v.cause === 'tourelle').length
  }
  expect([touches > 0, partie.etat.ennemis.length]).toEqual([true, 0])
  partie.liberer()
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

test('ce qui survit au souffle recule selon ce qu’il reçoit, son coup perdu ; un feu ne pousse pas ; ni la brute, ni le boss, ni le dragon ne reculent', async () => {
  /** De combien il s'éloigne d'une explosion au nord de lui, contre la marche qui le mène au sud vers le joueur. */
  const recul = async (type: TypeEnnemi, degats: number, arrache = true) => {
    const { ennemis, lui, vivre } = await seul(type, 10_000, { ...LOIN, z: -12 })
    vivre(20)
    const avant = lui().z
    ennemis.souffler(() => degats, [lui().x, 1, avant - 3], arrache)
    vivre(30) // il glisse de moins en moins vite
    return lui().z - avant
  }
  const [faible, plein, enorme] = [await recul('goule', TITUBE.degats / 4), await recul('goule', TITUBE.degats), await recul('goule', 100 * TITUBE.degats)]
  expect(plein).toBeGreaterThan(faible + 0.5)
  expect(plein).toBeGreaterThan(TITUBE.recul * 0.8)
  expect(Math.abs(enorme - plein)).toBeLessThan(0.1)
  expect(await recul('goule', TITUBE.degats, false)).toBeLessThan(0)
  for (const type of ['brute', 'boss', 'dragon'] as const) expect(await recul(type, TITUBE.degats), type).toBeLessThan(0.05)
  // Au contact, le signal en cours s'arrête, et il ne refrappe qu'une fois remis.
  const { ennemis, lui, vivre } = await seul('goule', 10_000, { ...LOIN, z: 0.9 })
  for (let n = 0; n < 60 && !lui().signal; n++) vivre(1)
  expect(lui().signal).toBe(true)
  ennemis.souffler(() => TITUBE.degats, [lui().x, 1, lui().z + 0.5], true)
  expect(vivre(enPas(SONNE) - 1).flatMap((v) => v.coups)).toEqual([])
  expect(lui().signal).toBe(false)
})

test('contre un mur, le souffle ne le fait passer ni à travers ni hors du sol', async () => {
  // Le mur du stand va de z = 1,75 à 2,25 ; il est poussé vers lui.
  const { ennemis, lui, vivre } = await seul('goule', 10_000)
  ennemis.oter(lui().id)
  ennemis.ajouter('goule', { x: -6, z: 1 }, 10_000)
  vivre(1)
  for (let n = 0; n < 5; n++) {
    ennemis.souffler(() => 1000, [-6, 1, -1], true)
    for (let k = 0; k < enPas(SONNE); k++) {
      vivre(1)
      expect(lui().z).toBeLessThan(1.75)
    }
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

/** Une goule tirée par le joueur jusqu'à ce qu'elle perde un membre : `haut` et `cote` de la balle, vus d'elle. */
async function estropier(type: TypeEnnemi, vie: number, haut: number, cote: number, degatsTourelle = B.tourelle.degats) {
  const partie = await creerPartie({
    decor: { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [60, 1, 60] }], depart: { x: 0, z: 12 } },
    difficulte: { ...B, tourelle: { ...B.tourelle, degats: degatsTourelle }, ennemis: { ...B.ennemis, [type]: { ...B.ennemis[type], vie } } },
    kitsTourelle: 1, ennemis: [{ type, x: 0, z: 0 }],
  })
  for (let pas = 0; pas < 300 && !partie.etat.ennemis[0]?.perdus; pas++) {
    const { ennemis: [e], joueur } = partie.etat
    const [dx, dy, dz] = e ? [e.x + cote - joueur.x, haut - 1.7, e.z - joueur.z] : [0, 0, -1]
    partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.atan2(-dx, -dz), tangage: Math.atan2(dy, Math.hypot(dx, dz)), viser: true, tir: !!e && pas % 20 === 19 })
  }
  return partie
}
const poserTourelle = (partie: Awaited<ReturnType<typeof estropier>>, x: number, z: number) => {
  partie.avancer({ ...COMMANDES_NEUTRES, apercu: { lacet: 0, sorte: 'tourelle', ou: { x, z } }, poser: true })
  expect(partie.etat.emplacements).toHaveLength(1)
}

test('un seul bras : une pièce posée prend elle aussi un coup réduit d’autant', async () => {
  const partie = await estropier('goule', 100, auBuste('goule'), auBras('goule'), 0)
  // Touchée de loin, elle arrive jusqu'où l'on peut poser.
  for (let pas = 0; pas < 300 && partie.etat.ennemis[0]!.z < 9.5; pas++) partie.avancer(COMMANDES_NEUTRES)
  const [e] = partie.etat.ennemis
  expect(e!.perdus).toEqual(['bras_g'])
  poserTourelle(partie, e!.x - 2.2, e!.z + 0.3)
  const coups: number[] = []
  for (let pas = 0; pas < 600 && !coups.length; pas++) {
    partie.avancer(COMMANDES_NEUTRES)
    coups.push(...partie.etat.evenements.flatMap((v: Evenement) => (v.type === 'frappe' ? [v.degats] : [])))
  }
  expect(coups[0]).toBeCloseTo(B.ennemis.goule.degats * UN_SEUL_BRAS)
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
      const bas = couche(ennemis.etat()[0]!)
      const touche = tirer(bas ? 0.3 : i % 2 ? auBuste(type) : 0.2, !bas && i % 2 ? auBras(type) : 0, degats)
      recu += touche?.degats ?? 0
      membres = Math.max(membres, ennemis.etat()[0]?.perdus?.length ?? 0)
      vivre(enPas(delai) - 1)
    }
    expect(ennemis.etat(), type).toHaveLength(0)
    expect(recu).toBeGreaterThanOrEqual(300)
    expect(recu).toBeLessThan(300 + 2 * degats)
    if (TYPES[type].vitesse < RENVERSE.allure) expect(membres).toBeGreaterThan(0) // les plus vives s'étalent d'abord, et la rafale les prend alors par la tête
    expect(membres).toBeLessThanOrEqual(2)
  }
})

test('hors du mur, une goule sans jambe reste couchée, même en tombant d’un étage : une balle à 0,7 m de ses pieds passe au-dessus', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const ennemis = creerEnnemis(await creerNavigation(XIGUAN), physique.lancerRayon, () => 0)
  const joueur = { x: 51, z: 14, pieds: 0, lacet: 0 }
  ennemis.ajouter('goule', { x: 51, z: 21, pieds: 4.5 }, 1e5)
  const lui = () => ennemis.etat()[0]!
  ennemis.avancer(joueur)
  ennemis.tirer([lui().x, lui().pieds + 0.3, lui().z - 3], [0, 0, 1], 20, 5e4)
  let tombe = 0
  for (let pas = 0; pas < 1200 && !lui().signal; pas++) {
    const { pieds } = lui()
    ennemis.avancer(joueur)
    if (lui().passage !== 'saut' || lui().pieds > pieds - 0.1) continue
    tombe++
    expect(rampe(lui())).toBe(true)
    expect(ennemis.tirer([lui().x, lui().pieds + 0.7, lui().z - 1], [0, 0, 1], 2, 0)).toBeNull()
    expect(ennemis.tirer([lui().x, lui().pieds + 0.2, lui().z - 1], [0, 0, 1], 2, 0)).not.toBeNull()
  }
  expect(tombe).toBeGreaterThan(5)
})

test('fauchée aux jambes en pleine course, une sprinteuse s’étale plus loin, reste touchable à terre, puis se relève et repart ; elle ne tombe qu’une fois', async () => {
  const { ennemis, lui, vivre, tirer } = await seul('sprinteuse', 1000)
  vivre(35)
  const { z } = lui()
  expect(tirer(0.3, 0, 5)).toMatchObject({ zone: 'jambes', mort: false })
  expect(lui()).toMatchObject({ renverse: 'fauche', sonne: true, signal: false })
  vivre(enPas(RENVERSE.terre) - 2)
  expect(lui().renverse).toBe('fauche')
  expect(Math.abs(lui().z - z)).toBeGreaterThan(1.2)
  expect(hauteurDe(lui())).toBe(RAMPER.hauteur)
  // Une balle à hauteur de buste passe au-dessus ; au ras du sol, elle porte. Montrée la tête vers l'est, c'est là qu'elle se touche.
  expect(ennemis.tirer([lui().x, lui().pieds + 1.1, lui().z + 3], [0, 0, -1], 20, 0)).toBeNull()
  const versLEst = new Map([[lui().id, { ecart: [0.5, 0.15, 0] as [number, number, number], rayon: 0.13 }]])
  const auSol = (cote: number) => ennemis.tirer([lui().x + cote, lui().pieds + 0.15, lui().z + 3], [0, 0, -1], 20, 0, versLEst)
  expect([auSol(0.5)?.zone, auSol(-0.9)?.zone, auSol(1.2)]).toEqual(['tete', 'jambes', null])
  vivre(2)
  expect(lui().renverse).toBe('leve')
  const couchee = lui().z
  vivre(enPas(RENVERSE.leve) - 2)
  expect(lui().z).toBeCloseTo(couchee, 1)
  vivre(3)
  expect(lui()).not.toHaveProperty('renverse')
  vivre(15)
  const repartie = lui().z
  vivre(1)
  expect(Math.abs(lui().z - repartie) / PAS, 'elle court de nouveau').toBeGreaterThan(RENVERSE.allure)
  expect(tirer(0.3, 0, 5)).toMatchObject({ zone: 'jambes' })
  expect(lui()).not.toHaveProperty('renverse')
})

test('à la marche, une balle dans les jambes ne renverse pas ; une explosion proche couche une goule, jamais une brute ni un chien', async () => {
  for (const type of ['goule', 'brute', 'chien'] as const) {
    const { ennemis, lui, vivre, tirer } = await seul(type, 10000)
    vivre(60)
    if (type !== 'chien') tirer(0.3, 0, 5)
    expect(lui(), type).not.toHaveProperty('renverse')
    ennemis.souffler(() => TITUBE.degats, [lui().x + 1, lui().pieds, lui().z], true)
    expect(lui().renverse, type).toBe(type === 'goule' ? 'souffle' : undefined)
    const { x } = lui()
    vivre(30)
    if (type === 'goule') expect(x - lui().x).toBeCloseTo(TITUBE.recul, 1)
  }
})

test('à terre, ni une bousculade ni la hallebarde ne la relèvent plus tôt, et une jambe perdue la laisse ramper', async () => {
  const { ennemis, lui, vivre } = await seul('goule', 1000)
  ennemis.souffler(() => TITUBE.degats, [lui().x, 0, lui().z - 1], true)
  vivre(5)
  ennemis.repousser(lui(), 2)
  let pas = 5
  while (lui().sonne && pas < 400) (vivre(1), pas++)
  expect(pas).toBe(enPas(RENVERSE.terre + RENVERSE.leve))
  ennemis.souffler(() => TITUBE.degats, [lui().x, 0, lui().z - 1], true)
  ennemis.tirer([lui().x, lui().pieds + 0.1, lui().z + 3], [0, 0, -1], 20, 900, new Map([[lui().id, { ecart: [0, 0.15, -0.5], rayon: 0.13 }]]))
  vivre(enPas(RENVERSE.terre + RENVERSE.leve) + 2)
  expect(lui()).not.toHaveProperty('renverse')
  expect(rampe(lui())).toBe(true)
})

test('repoussée, une balle dans les jambes ne la renvoie pas vers le joueur', async () => {
  const { ennemis, lui, vivre, tirer } = await seul('sprinteuse', 10000)
  vivre(30)
  ennemis.faucher({ x: lui().x, z: lui().z + 1.5, pieds: 0, lacet: 0 })
  vivre(3)
  const { z } = lui()
  expect(tirer(0.3, 0, 5)).toMatchObject({ zone: 'jambes' })
  expect(lui()).not.toHaveProperty('renverse')
  vivre(10)
  expect(lui().z).toBeLessThan(z)
})

test('un ami en ligne, dont l’écran a quatre pas de retard, la fauche aussi', async () => {
  const { ennemis, lui, balle } = await seul('sprinteuse', 10000)
  for (let pas = 0; pas < 30; pas++) ennemis.avancer([LOIN, { ...LOIN, x: 1 }])
  ennemis.aRebours(4, () => balle(0.3, 0, 5))
  expect(lui().renverse).toBe('fauche')
})

test('elle se relève : tant que sa tête est basse, on la touche couchée, de tout son long', async () => {
  const { ennemis, lui, vivre } = await seul('goule', 10000)
  ennemis.souffler(() => TITUBE.degats, [lui().x, 0, lui().z - 1], true)
  vivre(enPas(RENVERSE.terre) + 1)
  expect(lui().renverse).toBe('leve')
  const aux = (cote: number, haut: number) => ennemis.tirer([lui().x + cote, lui().pieds + 0.12, lui().z + 3], [0, 0, -1], 20, 0, new Map([[lui().id, { ecart: [0.5, haut, 0] as [number, number, number], rayon: 0.13 }]]))
  expect(aux(-0.9, 0.3)?.zone).toBe('jambes')
  expect(aux(-0.9, 1.4)).toBeNull()
})

test('un grimpeur tué au mur tombe sur ceux d’en dessous et les renverse, le temps d’arriver à eux', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const ennemis = creerEnnemis(await creerNavigation(XIGUAN), physique.lancerRayon, () => 0)
  const joueur = { x: 49.2, z: 22, pieds: 4.5, lacet: 0 }
  ennemis.ajouter('echafaudeur', { x: 49.2, z: 17 }, 100)
  let haut = null
  for (let pas = 0; pas < 1800 && !haut; pas++) {
    ennemis.avancer(joueur)
    const lui = ennemis.etat()[0]!
    if (lui.passage === 'grimpe' && lui.pieds > 3.3) haut = lui
  }
  expect(haut, 'il a grimpé').not.toBeNull()
  const { x, z, pieds, id } = haut!
  ennemis.ajouter('goule', { x, z: z - 0.3 }, 100)
  ennemis.repousser({ x, z }, 1) // elle attend au pied du mur
  const dessous = () => ennemis.etat().find((e) => e.id !== id)!
  expect(Math.hypot(dessous().x - x, dessous().z - z), 'au pied du mur').toBeLessThan(RENVERSE.pres)
  expect(ennemis.tirer([x, pieds + 1, z], [0, 1e-9, 1], 1, 500, new Map([[id, { ecart: [0, 1, 0], rayon: 0.5 }]]))?.mort).toBe(true)
  let pas = 0
  while (!dessous().renverse && pas < 120) (ennemis.avancer(joueur), pas++)
  expect(dessous().renverse).toBe('souffle')
  expect(pas * PAS).toBeCloseTo(Math.sqrt((pieds - dessous().pieds - TYPES.goule.hauteur) / 4.9), 1)
})
