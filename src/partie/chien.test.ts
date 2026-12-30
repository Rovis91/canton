// Le chien (#111) : rare, fragile, très rapide. Chaque règle tient à un essai ; les valeurs de sensation se lisent dans le code.
import { expect, test } from 'vitest'
import { PISTOLET } from './arme.ts'
import type { Decor } from './decor.ts'
import { DECORS } from './decors.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, composerVague, type Difficulte } from './difficulte.ts'
import { DERNIERS, PAS_SIGNAL, TYPES } from './ennemis.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Evenement, type Options, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { BARBELE, MINE } from './pose.ts'
import { creerRevenants } from './revenants.ts'
import { XIGUAN } from './xiguan.ts'
import { MESURES } from './zones.ts'

const B: Difficulte = DIFFICULTES.B
const PLACE: Decor = { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 60] }], depart: { x: 0, z: 0 } }
const chien = (x: number, z: number) => ({ type: 'chien' as const, x, z })
const creer = (options: Options) => creerPartie({ decor: PLACE, difficulte: B, ...options })
function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}, fini: () => boolean = () => false): Evenement[] {
  const suite: Evenement[] = []
  for (let n = 0; n < pas && !fini(); n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    suite.push(...partie.etat.evenements)
  }
  return suite
}
const morts = (suite: Evenement[]) => suite.filter((e) => e.type === 'mort')
/** Droit sur un chien au nord, à cette hauteur. */
const versLui = (partie: Partie, haut: number) => ({ tangage: Math.atan2(haut - partie.etat.joueur.yeux, partie.etat.joueur.z - partie.etat.ennemis[0]!.z) })

test('le chien va plus vite que tous les autres, et moins vite que le joueur qui sprinte ; parmi les derniers de la vague, il ne presse pas le pas', async () => {
  for (const [type, { vitesse }] of Object.entries(TYPES)) if (type !== 'chien') expect(TYPES.chien.vitesse, type).toBeGreaterThan(vitesse)
  expect(TYPES.chien.vitesse).toBeLessThan(DEPLACEMENT.sprint)
  // Un mur au nord : sans lui, personne n'a où apparaître caché.
  const decor: Decor = { ...PLACE, paves: [...PLACE.paves, { type: 'mur', centre: [0, 2, -15], taille: [30, 4, 0.4] }] }
  const partie = await creer({ decor, difficulte: { ...B, vagues: [{ goules: 1, chiens: 1, brutes: 0, cadence: 1 }] } })
  jouer(partie, 60, { ecourter: true }, () => partie.etat.ennemis.length > 0)
  expect(partie.etat.ennemis.length).toBeLessThanOrEqual(DERNIERS)
  let auPlus = 0
  for (let n = 0; n < enPas(1.5) && !partie.etat.ennemis[0]!.signal; n++) {
    const { x, z } = partie.etat.ennemis[0]!
    jouer(partie, 1)
    auPlus = Math.max(auPlus, Math.hypot(partie.etat.ennemis[0]!.x - x, partie.etat.ennemis[0]!.z - z) / PAS)
  }
  expect(auPlus).toBeGreaterThan(TYPES.chien.vitesse * 0.95)
  expect(auPlus).toBeLessThan(TYPES.chien.vitesse * 1.05)
  partie.liberer()
})

test.for(Object.entries(DIFFICULTES) as [string, Difficulte][])('préréglage %s : une balle de pistolet ou deux le tuent, il est le plus fragile, et rapporte comme la goule dont il prend la place', ([, { ennemis }]) => {
  expect(Math.ceil(ennemis.chien.vie / PISTOLET.degats)).toBeLessThanOrEqual(2)
  for (const [type, { vie }] of Object.entries(ennemis)) if (type !== 'chien') expect(ennemis.chien.vie, type).toBeLessThan(vie)
  expect([ennemis.chien.degats, ennemis.chien.gain]).toEqual([ennemis.goule.degats, ennemis.goule.gain])
})

test('deux balles de pistolet au corps l’abattent, une seule à la tête', async () => {
  for (const [haut, balles] of [[MESURES.chien.bassin + 0.02, 2], [MESURES.chien.tete.haut, 1]] as const) {
    const partie = await creer({ ennemis: [chien(0, -12)] })
    let touches = 0
    for (let n = 0; n < enPas(2) && !morts(partie.etat.evenements).length; n++) {
      jouer(partie, 1, { ...(partie.etat.ennemis[0] && versLui(partie, haut)), viser: true, tir: partie.etat.pas % 12 === 0 })
      touches += partie.etat.evenements.filter((e) => e.type === 'touche').length
    }
    expect([touches, partie.etat.compteurs.tues]).toEqual([balles, 1])
    partie.liberer()
  }
})

test('sa morsure s’annonce comme le coup d’une goule, le signal entier avant la dent', async () => {
  const partie = await creer({ ennemis: [chien(0, -8)] })
  const signaux: boolean[] = []
  const coups: Evenement[] = []
  for (let n = 0; n < enPas(3) && !coups.length; n++) {
    coups.push(...jouer(partie, 1).filter((e) => e.type === 'coup'))
    signaux.push(partie.etat.ennemis[0]!.signal)
  }
  expect(coups).toHaveLength(1)
  expect(signaux.filter(Boolean)).toHaveLength(PAS_SIGNAL)
  expect(partie.etat.vie).toBe(partie.etat.vieMax - B.ennemis.chien.degats)
  partie.liberer()
})

test.for(Object.entries(DECORS.xiguan.difficultes))('quartier, préréglage %s : aucun chien avant la cinquième vague, puis un ou deux, sauf à la nuée des sprinteuses ; jamais un ennemi de plus, même accès ouverts', ([, d]: [string, Difficulte]) => {
  const chiens = (e: { type: string }[]) => e.filter(({ type }) => type === 'chien').length
  for (const [i] of d.vagues.entries()) {
    const numero = i + 1
    const { ennemis } = composerVague(d, numero)
    const sans = composerVague({ ...d, vagues: d.vagues.map((v) => ({ ...v, chiens: 0 })) }, numero).ennemis
    expect(ennemis.length, `vague ${numero}`).toBe(sans.length)
    if (numero < 5 || numero === 11) expect(chiens(ennemis), `vague ${numero}`).toBe(0)
    else expect([1, 2], `vague ${numero}`).toContain(chiens(ennemis))
    // Au milieu des autres : ni le premier, ni après toutes les goules.
    if (chiens(ennemis)) expect(ennemis.findIndex((e) => e.type === 'chien') / ennemis.findLastIndex((e) => e.type === 'goule'), `vague ${numero}`).toSatisfy((part: number) => part > 0.1 && part < 0.8)
    // Un accès ouvert ajoute des goules, pas des chiens ; il ajoute autant d'ennemis qu'avant.
    const ouverts = composerVague(d, numero, 4).ennemis
    expect([chiens(ouverts), ouverts.length], `vague ${numero}`).toEqual([chiens(ennemis), composerVague({ ...d, vagues: d.vagues.map((v) => ({ ...v, chiens: 0 })) }, numero, 4).ennemis.length])
  }
  // Le boss garde son escorte de goules : le chien n'en est pas.
  expect(composerVague(d, 15).ennemis.slice(composerVague(d, 15).ennemis.findIndex((e) => e.type === 'boss')).map((e) => e.type)).not.toContain('chien')
  // Sans fin, le facteur multiplie la vague, pas ses chiens.
  expect(chiens(composerVague({ ...d, facteur: 2 }, d.vagues.length + 3).ennemis)).toBe(2)
})

test('il passe un petit trou sans ralentir, là où la sprinteuse se baisse', async () => {
  const [trou] = XIGUAN.trous!
  const pres = (recul: number) => (trou!.axe === 'x' ? { x: trou!.x + recul, z: trou!.z } : { x: trou!.x, z: trou!.z + recul })
  const passer = async (type: 'chien' | 'sprinteuse') => {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: pres(3), ennemis: [{ type, ...pres(-3), pieds: 0 }] })
    let dedans = 0
    jouer(partie, enPas(5), {}, () => ((dedans += +(partie.etat.ennemis[0]?.passage === 'trou')), partie.etat.ennemis[0]?.signal ?? false))
    partie.liberer()
    return dedans * TYPES[type].vitesse
  }
  const [lui, elle] = [await passer('chien'), await passer('sprinteuse')]
  expect(lui).toBeGreaterThan(0)
  expect(lui).toBeLessThan(elle * 0.8)
})

test('les barbelés le freinent, et il reprend sa course en sortant', async () => {
  const partie = await creer({ kitsBarbele: 1, ennemis: [chien(0, -14)] })
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'barbele', ou: { x: 0, z: -4 } }, poser: true })
  expect(partie.etat.barbeles).toHaveLength(1)
  const allures: { z: number; v: number }[] = []
  while (allures.length < enPas(5) && !partie.etat.ennemis[0]!.signal) {
    const { z } = partie.etat.ennemis[0]!
    jouer(partie, 1)
    allures.push({ z: partie.etat.ennemis[0]!.z, v: (partie.etat.ennemis[0]!.z - z) / PAS })
  }
  const entre = (de: number, a: number) => allures.filter(({ z }) => z > de && z < a).map(({ v }) => v)
  // Lancé, il lui faut un demi-mètre de barbelés pour perdre son allure.
  expect(Math.max(...entre(-4, -3.5))).toBeLessThan(TYPES.chien.vitesse * BARBELE.frein * 1.1)
  expect(Math.max(...entre(-2.8, 0))).toBeGreaterThan(TYPES.chien.vitesse * 0.9)
  partie.liberer()
})

test('il déclenche une mine et n’en réchappe pas, si vite qu’il coure', async () => {
  const partie = await creer({ kitsMine: 1, depart: { x: 0, z: 14 }, ennemis: [chien(0, -14)] })
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'mine', ou: { x: 0, z: 10.5 } }, poser: true })
  expect(partie.etat.mines).toHaveLength(1)
  const suite = jouer(partie, enPas(5), {}, () => partie.etat.ennemis.length === 0 && partie.etat.pas > 5)
  expect(suite.some((e) => e.type === 'declic')).toBe(true)
  expect(morts(suite)).toMatchObject([{ sorte: 'chien', cause: 'explosion' }])
  expect(MINE.meche * TYPES.chien.vitesse).toBeLessThan(MINE.rayon) // il est encore dans son souffle quand elle saute
  partie.liberer()
})

test('une tourelle le vise au corps et le tue', async () => {
  const partie = await creer({ difficulte: { ...B, tourelle: { ...B.tourelle, solidite: 1e6 } }, kitsTourelle: 1, depart: { x: 0, z: 10 }, ennemis: [chien(0, -13)] })
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'tourelle', ou: { x: 2, z: 8 } }, poser: true })
  expect(morts(jouer(partie, enPas(10), {}, () => partie.etat.ennemis.length === 0 && partie.etat.pas > 5))).toMatchObject([{ sorte: 'chien', cause: 'tourelle' }])
  partie.liberer()
})

test('le feu d’un cocktail le brûle et le tue', async () => {
  const partie = await creer({ depart: { x: 0, z: 8 }, ennemis: [chien(0, -21)] })
  const suite = jouer(partie, enPas(6), { cocktail: true, tangage: -0.5 }, () => partie.etat.ennemis.length === 0 && partie.etat.pas > 5)
  expect(morts(suite)).toMatchObject([{ sorte: 'chien', cause: 'feu' }])
  partie.liberer()
})

test('touché aux pattes, il garde ses quatre pattes ; mort, il ne se relève pas', async () => {
  const difficulte = { ...B, ennemis: { ...B.ennemis, chien: { ...B.ennemis.chien, vie: 60, degats: 0 } } }
  const partie = await creer({ difficulte, ennemis: [chien(0, -12)] })
  let touches = 0
  for (let n = 0; n < enPas(4) && partie.etat.ennemis.length + +(n < 2); n++) {
    jouer(partie, 1, { ...(partie.etat.ennemis[0] && versLui(partie, 0.15)), viser: true, tir: partie.etat.pas % 12 === 0 })
    touches += partie.etat.evenements.filter((e) => e.type === 'touche' && e.zone === 'jambes').length
    expect(partie.etat.ennemis[0]?.perdus).toBeUndefined()
  }
  expect(touches).toBeGreaterThanOrEqual(3)
  partie.liberer()
  const revenants = creerRevenants(() => 0, 15, 1)
  const mort = { ennemi: 1, x: 0, z: 0, pieds: 0, perdus: [] }
  expect([revenants.tomber({ ...mort, type: 'chien' }, 5, false), revenants.tomber({ ...mort, type: 'goule' }, 5, false)]).toEqual([false, true])
})
