// Les grenades dans la partie (ticket #67) : la réserve, le geste, l'explosion et le panier. Leur vol est essayé dans src/grenade/.
import { expect, test } from 'vitest'
import { FEU, GRENADE } from '../grenade/grenade.ts'
import { ARTICLES, COCKTAILS, GRENADES } from './achats.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DIFFICULTES
/** Une goule qui ne blesse pas : seule la grenade compte. */
const DOUCE = { ...B, ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats: 0 } } }
const PLACE: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }],
  depart: { x: 0, z: 0 },
  emplacements: { tas: { centre: [4, 0.6, 0], taille: [2, 1.2, 2] } },
  cassables: { tas: 'tas' },
  surfaces: { tas: { min: [2.3, -0.5, -1.7], max: [5.7, 2, 1.7] } },
  bidons: { fut: { centre: [-4, 0.45, 0], taille: [0.6, 0.9, 0.6] } },
}
/** Joue ces pas et rend tous leurs événements, chacun avec son pas. */
function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}) {
  const tous: (Evenement & { pas: number })[] = []
  for (let n = 0; n < pas; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    tous.push(...partie.etat.evenements.map((e) => ({ ...e, pas: partie.etat.pas })))
  }
  return tous
}
const des = (evenements: Evenement[], ...types: Evenement['type'][]) => evenements.filter((e) => types.includes(e.type)).map((e) => e.type)

test('une grenade par lancer, ôtée de la réserve au cordon ; sans réserve, plus rien ne part', async () => {
  const partie = await creerPartie({ ennemis: [] })
  expect(partie.etat).toMatchObject({ reserveDeGrenades: GRENADES.depart, grenades: [] })
  expect(des(jouer(partie, 1, { lancer: true }), 'cordon', 'lancer')).toEqual(['cordon'])
  expect(partie.etat.reserveDeGrenades).toBe(GRENADES.depart - 1)
  // Le geste : la touche ne tire pas un second cordon, et la grenade quitte la main à sa fin.
  expect(des(jouer(partie, enPas(GRENADE.geste) - 1, { lancer: true }), 'cordon')).toEqual([])
  jouer(partie, 2)
  expect(partie.etat.grenades).toHaveLength(1)
  const suite = jouer(partie, enPas(10), { lancer: true })
  expect(des(suite, 'cordon')).toHaveLength(GRENADES.depart - 1)
  expect(des(suite, 'explosion')).toHaveLength(GRENADES.depart)
  expect(partie.etat).toMatchObject({ reserveDeGrenades: 0, grenades: [] })
  partie.liberer()
})

test('le lancer interrompt le rechargement ; le temps du geste, ni tir ni coup ; pendant un coup, pas de lancer', async () => {
  const partie = await creerPartie({ ennemis: [] })
  jouer(partie, 1, { tir: true })
  jouer(partie, 1, { recharger: true })
  expect(partie.etat.arme.recharge).toBeGreaterThan(0)
  jouer(partie, 1, { lancer: true })
  expect(partie.etat.arme.recharge).toBe(0)
  // Un clic par pas : le pistolet tirerait.
  const geste = Array.from({ length: enPas(GRENADE.geste) - 1 }, (_, n) => jouer(partie, 1, { tir: n % 2 === 0, frapper: n % 2 === 0 })).flat()
  expect(des(geste, 'tir', 'corpsACorps')).toEqual([])
  jouer(partie, 2)
  expect(des(jouer(partie, 1, { frapper: true }), 'corpsACorps')).toHaveLength(1)
  expect(des(jouer(partie, 1, { lancer: true }), 'cordon')).toEqual([])
  partie.liberer()
})

test('l’explosion tue la goule, blesse le joueur de la moitié, entame le cassable et allume le bidon', async () => {
  // Des caisses assez solides pour rester debout.
  const tasSolide = 2 * GRENADE.degats
  const partie = await creerPartie({ decor: PLACE, difficulte: { ...DOUCE, cassables: { ...B.cassables, tas: tasSolide } }, ennemis: [{ type: 'goule', x: 0, z: -4 }], armure: 100 })
  // Lâchée à ses pieds ; la goule vient au contact.
  jouer(partie, 1, { lancer: true, tangage: -1.5 })
  const tous = jouer(partie, enPas(GRENADE.delai), { tangage: -1.5 })
  const [mort, explosion] = [tous.find((e) => e.type === 'mort')!, tous.find((e) => e.type === 'explosion')!]
  expect(mort).toMatchObject({ cause: 'explosion', zone: null })
  expect(tous.indexOf(explosion)).toBeGreaterThan(tous.indexOf(mort))
  if (explosion.type !== 'explosion') throw new Error()
  expect(explosion).toMatchObject({ bidon: null, grenade: 0, rayon: GRENADE.rayon })
  // À ses pieds, il en prend sa part, pas plus.
  expect(explosion.degats).toBeGreaterThan(0)
  expect(explosion.degats).toBeLessThanOrEqual(GRENADE.degats * GRENADE.auLanceur)
  expect(100 - partie.etat.vie + 100 - partie.etat.armure).toBeCloseTo(explosion.degats)
  const tas = partie.etat.emplacements[0]!
  expect(tas.solidite).toBeGreaterThan(0)
  expect(tas.solidite).toBeLessThan(tasSolide)
  expect(partie.etat.bidons[0]!.etat).toBe('allume')
  partie.liberer()
})

test('au panier : deux grenades par article, et pas un lot qui ne tiendrait pas sur soi', async () => {
  const vague = { goules: 0, brutes: 0, cadence: 1 }
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...B, argentDeDepart: 5000, vagues: [vague, vague] } })
  const acheter = ARTICLES.panier.indexOf('grenades')
  jouer(partie, 1, { acheter })
  expect(partie.etat.liste!.total).toBe(B.prix.grenades)
  expect(jouer(partie, 1, { acheter })).toMatchObject([{ type: 'refus', article: 'grenades', raison: 'inscrit' }])
  jouer(partie, 1, { valider: true })
  expect(partie.etat.reserveDeGrenades).toBe(GRENADES.depart)
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, reserveDeGrenades: GRENADES.auPlus })
  // Les poches pleines, plus rien à vendre ; deux lancées, un lot de nouveau.
  jouer(partie, 60)
  const grenades = () => partie.etat.liste!.articles[acheter]!.etat
  expect([partie.etat.moment, grenades()]).toEqual(['intermede', 'plein'])
  jouer(partie, enPas(2), { lancer: true, tangage: 0.5 })
  expect(partie.etat.reserveDeGrenades).toBeLessThanOrEqual(GRENADES.auPlus - GRENADES.lot)
  expect(grenades()).toBe('disponible')
  partie.liberer()
})

/** La vitesse de la grenade au premier pas où elle vole, lancée après ces pas de marche. */
async function elan(decor: Decor, pas: number, commandes: Partial<Commandes>) {
  const partie = await creerPartie({ decor, ennemis: [] })
  jouer(partie, pas, commandes)
  const [premier, second] = [0, 0].map((_, n) => {
    if (n === 0) jouer(partie, 1, { ...commandes, lancer: true })
    for (let attente = 0; !partie.etat.grenades.length && attente < enPas(2); attente++) jouer(partie, 1, commandes)
    if (n === 1) jouer(partie, 1, commandes)
    return partie.etat.grenades[0]!.position
  })
  partie.liberer()
  return [0, 1, 2].map((axe) => (second![axe]! - premier![axe]!) * enPas(1))
}

test('l’élan du joueur s’ajoute au lancer ; franchir un rebord n’est pas un saut', async () => {
  const immobile = await elan(PLACE, 30, {})
  const course = await elan(PLACE, 60, { avant: 1, sprint: true })
  expect(course[2]! - immobile[2]!).toBeLessThan(-4)
  // Le saut compte aussi, dans un sens ou dans l'autre.
  const enSaut = await elan(PLACE, 1, { saut: true })
  expect(Math.abs(enSaut[1]! - immobile[1]!)).toBeGreaterThan(0.5)
  // Des rebords de 25 cm tous les 40 cm : un au moins se franchit au pas du lâcher.
  const marches: Decor = { ...PLACE, paves: [...PLACE.paves, ...Array.from({ length: 24 }, (_, n) => ({ type: 'estrade' as const, centre: [0, 0.125 * (n + 1), -2 - 0.4 * n] as [number, number, number], taille: [4, 0.25 * (n + 1), 0.4] as [number, number, number] }))] }
  for (let pas = 40; pas < 60; pas++) expect((await elan(marches, pas, { avant: 1 }))[1], String(pas)).toBeLessThan(immobile[1]! + 1)
})

test('deux parties de mêmes graine et commandes lancent les mêmes grenades', async () => {
  const [une, autre] = [await creerPartie({ decor: PLACE, difficulte: DOUCE, ennemis: [{ type: 'goule', x: 0, z: -9 }], graine: 3 }), await creerPartie({ decor: PLACE, difficulte: DOUCE, ennemis: [{ type: 'goule', x: 0, z: -9 }], graine: 3 })]
  const suite = (partie: Partie) => [jouer(partie, 200, { avant: 0.3, lancer: true, lacet: 0.4, tangage: 0.2 }), partie.etat]
  expect(JSON.stringify(suite(une))).toBe(JSON.stringify(suite(autre)))
  une.liberer()
  autre.liberer()
})

/** Une porte dans un mur, à 3 m devant le départ, qu'une barricade ferme. */
const PORTE: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 60] }, { type: 'mur', centre: [-10.5, 4, -3], taille: [19, 8, 0.4] }, { type: 'mur', centre: [10.5, 4, -3], taille: [19, 8, 0.4] }, { type: 'dalle', centre: [0, 5.5, -3], taille: [2, 5, 0.4] }],
  depart: { x: 0, z: 0 },
  emplacements: { porte: { centre: [0, 1.5, -3], taille: [2, 3, 0.4] } },
  surfaces: { porte: { min: [-1.3, -0.5, -3.7], max: [1.3, 2, -2.3] } },
}
/** Le plus loin où va une grenade lancée devant soi ; `enVol` est joué dès qu'elle a quitté la main. */
async function lancerDevant(options: Parameters<typeof creerPartie>[0], enVol: (partie: Partie) => void = () => {}, tangage = 0) {
  const partie = await creerPartie({ difficulte: DOUCE, ennemis: [], ...options })
  jouer(partie, 2)
  let loin = 0
  for (let n = 0; n < enPas(GRENADE.geste + GRENADE.delai) + 2; n++) {
    const avant = partie.etat.grenades.length
    jouer(partie, 1, { lancer: n === 0, tangage })
    if (partie.etat.grenades.length > avant) enVol(partie)
    loin = Math.min(loin, ...partie.etat.grenades.map((g) => g.position[2]))
  }
  partie.liberer()
  return loin
}

test('une barricade debout arrête la grenade ; tombée pendant le vol, elle laisse passer', async () => {
  const debout = await lancerDevant({ decor: PORTE, barricades: ['porte'] })
  expect(debout).toBeGreaterThan(-3)
  const tombee = await lancerDevant({ decor: PORTE, barricades: ['porte'] }, (partie) => (partie.etat.emplacements[0]!.solidite = 0))
  expect(tombee).toBeLessThan(-6)
})

test('une goule sur le chemin arrête la grenade', async () => {
  const libre = await lancerDevant({ decor: PLACE }, undefined, -0.3)
  const genee = await lancerDevant({ decor: PLACE, ennemis: [{ type: 'goule', x: 0, z: -5 }] }, undefined, -0.3)
  expect(libre).toBeLessThan(-10)
  expect(genee).toBeGreaterThan(-6)
})

test('un bidon entier arrête la grenade ; explosé, il la laisse passer', async () => {
  const decor: Decor = { ...PLACE, bidons: { fut: { centre: [0.25, 0.45, -5.5], taille: [0.6, 0.9, 0.6] } } }
  expect(await lancerDevant({ decor }, undefined, -0.3)).toBeGreaterThan(-6)
  expect(await lancerDevant({ decor }, (partie) => (partie.etat.bidons[0]!.etat = 'explose'), -0.3)).toBeLessThan(-10)
})

test('un cocktail laisse un feu qui brûle qui s’y tient, allume un bidon, laisse les pièces, puis s’éteint', async () => {
  const goule = { type: 'goule' as const, x: 0.25, z: -9 }
  // Deux brûlures la tuent : elle ne sort pas des flammes.
  const partie = await creerPartie({ decor: PLACE, difficulte: { ...DOUCE, ennemis: { ...DOUCE.ennemis, goule: { ...DOUCE.ennemis.goule, vie: 2 * FEU.degats } } }, ennemis: [goule] })
  const { solidite } = partie.etat.emplacements[0]!
  // Un lancer court, dans ses pieds.
  const lance = jouer(partie, 1, { cocktail: true, tangage: -0.5 })
  expect(partie.etat.reserveDeCocktails).toBe(COCKTAILS.depart - 1)
  for (let n = 0; n < enPas(3) && !partie.etat.feux.length; n++) lance.push(...jouer(partie, 1, { tangage: -0.5 }))
  expect(lance.filter((e) => e.type === 'cocktail').map((e) => e.etape)).toEqual(['allume', 'lance', 'brise'])
  const [feu] = partie.etat.feux
  expect(feu).toMatchObject({ rayon: FEU.rayon, pieds: expect.closeTo(0, 2) })
  const brise = lance.at(-1)!.pas
  const suite = jouer(partie, enPas(FEU.duree) + 2)
  // La goule vient au joueur à travers les flammes.
  const mort = suite.find((e) => e.type === 'mort')
  expect(mort).toMatchObject({ cause: 'feu', zone: null })
  expect(des(suite, 'allumage')).toEqual([]) // celui du décor est loin
  expect(partie.etat.feux).toEqual([])
  expect(suite.filter((e) => e.type === 'cocktail')).toEqual([])
  expect(mort!.pas - brise).toBeGreaterThanOrEqual(enPas(FEU.tic))
  expect(partie.etat.emplacements[0]!.solidite).toBe(solidite)
  partie.liberer()
  const auBidon = await creerPartie({ decor: { ...PLACE, bidons: { fut: { centre: [1.5, 0.45, -3.5], taille: [0.6, 0.9, 0.6] } } }, ennemis: [] })
  expect(des([...jouer(auBidon, 1, { cocktail: true, tangage: -0.5 }), ...jouer(auBidon, enPas(4), { tangage: -0.5 })], 'allumage')).toHaveLength(1)
  auBidon.liberer()
})

test('le feu brûle aussi le joueur, moins, par à-coups et pas avant le premier ; une barricade debout l’en protège', async () => {
  for (const abri of [false, true]) {
    const partie = await creerPartie({ decor: PLACE, difficulte: B, ennemis: [], kitsMur: 1 })
    // À deux pas de lui.
    jouer(partie, 1, { cocktail: true, tangage: -0.7 })
    for (let n = 0; n < enPas(3) && !partie.etat.feux.length; n++) jouer(partie, 1, { tangage: -0.7 })
    const [feu] = partie.etat.feux
    const loin = Math.hypot(feu!.x, feu!.z)
    expect(loin).toBeLessThan(FEU.rayon)
    if (abri) {
      jouer(partie, 1, { apercu: { lacet: 0, sorte: 'mur', ou: { x: 0, z: feu!.z / 2 } }, poser: true })
      if (!partie.etat.emplacements.some((e) => e.sorte === 'mur')) throw new Error(`mur refusé : ${partie.etat.apercu?.refus}, feu à ${loin} m`)
    }
    const depart = partie.etat.pas
    const brulures = jouer(partie, enPas(FEU.tic) * 3 + 1).filter((e) => e.type === 'brulure')
    if (abri) expect([brulures, partie.etat.vie]).toEqual([[], partie.etat.vieMax])
    else {
      expect(brulures.length).toBe(3)
      expect(brulures[0]!.pas - depart).toBeGreaterThanOrEqual(enPas(FEU.tic) - 1)
      expect(brulures[0]!.degats).toBe(Math.round(FEU.degats * FEU.auLanceur))
      expect(partie.etat.vie).toBe(partie.etat.vieMax - 3 * brulures[0]!.degats)
      expect(partie.etat.journal.vagues[0]!.degats.every((d) => d.signal >= enPas(FEU.tic))).toBe(true)
    }
    partie.liberer()
  }
})

test('une pièce posée sur le feu l’éteint', async () => {
  const partie = await creerPartie({ decor: PLACE, difficulte: B, ennemis: [], kitsMur: 1 })
  jouer(partie, 1, { cocktail: true, tangage: -0.5 })
  for (let n = 0; n < enPas(3) && !partie.etat.feux.length; n++) jouer(partie, 1, { tangage: -0.5 })
  const { x, z } = partie.etat.feux[0]!
  jouer(partie, enPas(FEU.tic) * 2)
  expect(partie.etat.feux).toHaveLength(1)
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'mur', ou: { x, z } }, poser: true })
  jouer(partie, enPas(FEU.tic) * 2)
  expect([partie.etat.emplacements.filter((e) => e.sorte === 'mur').length, partie.etat.feux.length]).toEqual([1, 0])
  partie.liberer()
})

test('les cocktails se commandent au panier, par deux, sans dépasser ce qu’on peut porter', () => {
  expect(ARTICLES.panier).toContain('cocktails')
  expect(COCKTAILS.auPlus % COCKTAILS.lot).toBe(0)
})
