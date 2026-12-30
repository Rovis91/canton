// Les ennemis se partagent les accès du joueur (#96) : la situation du porteur, posé dans la pièce aux caisses, à l'étage de l'auberge.
import { expect, test } from 'vitest'
import { COINS_DU_QUARTIER } from './arrivees.ts'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { ANGLE_DE_VUE, creerEnnemis, type TypeEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie } from './partie.ts'
import { XIGUAN } from './xiguan.ts'

const PIECE_AUX_CAISSES = { x: 99, z: 55, pieds: 4.5 }
type Lieu = 'escalier' | 'pont' | 'brèche' | 'fenêtre'

/** La fenêtre ouverte de l'ouest (#105) : comme la brèche, dans le dos de qui regarde les deux portes. */
const parLaFenetre = (passage: unknown, x: number, z: number) => passage === 'grimpe' && x < 90 && Math.abs(z - 47.6) < 1

/** Par où chacun entre, posés tour à tour aux bords de l'ouest et du nord : l'escalier et le pont y sont à peu près aussi loin. */
async function entrer(types: TypeEnnemi[], lacet = 0) {
  const coins = [0, 2, 6, 7, 8].map((rang) => COINS_DU_QUARTIER[rang]!)
  const ennemis = types.map((type, i) => ({ type, ...coins[i % coins.length]!, x: coins[i % coins.length]!.x + 1.5 * Math.floor(i / coins.length) }))
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: sansDegat(DIFFICULTES.B), depart: PIECE_AUX_CAISSES, ennemis })
  const par = new Map<number, Lieu>()
  for (let n = 0; n < 60 * 60 && par.size < types.length; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, lacet })
    for (const { id, x, z, pieds, passage } of partie.etat.ennemis) {
      if (par.has(id)) continue
      if (passage === 'grimpe' && z < 45 && x > 90) par.set(id, 'brèche')
      else if (parLaFenetre(passage, x, z)) par.set(id, 'fenêtre')
      else if (pieds > 4 && x > 80 && x < 88 && z > 69) par.set(id, 'pont')
      else if (pieds > 1 && x > 103 && z > 70 && z < 80) par.set(id, 'escalier')
    }
  }
  partie.liberer()
  const combien = (lieu: Lieu) => [...par.values()].filter((l) => l === lieu).length
  return { escalier: combien('escalier'), pont: combien('pont'), breche: combien('brèche'), fenetre: combien('fenêtre') }
}

test('le joueur dans la pièce aux caisses : les goules se partagent l’escalier de la terrasse et le pont du marché', async () => {
  const { escalier, pont, breche } = await entrer(Array<TypeEnnemi>(15).fill('goule'))
  expect(escalier + pont).toBe(15)
  expect(Math.min(escalier, pont)).toBeGreaterThanOrEqual(5)
  expect(breche).toBe(0)
})

test('le joueur dos au mur nord : les échafaudeurs entrent par sa brèche et la fenêtre ouverte ; la brute va toujours au plus court', async () => {
  const grimpeurs = await entrer(Array<TypeEnnemi>(5).fill('echafaudeur'), Math.PI)
  expect([grimpeurs.escalier, grimpeurs.pont, grimpeurs.breche + grimpeurs.fenetre]).toEqual([0, 0, 5])
  expect(grimpeurs.breche).toBeGreaterThan(0)
  const brutes = await entrer(Array<TypeEnnemi>(4).fill('brute'))
  expect(brutes.breche + brutes.fenetre).toBe(0)
})

test('le joueur sur la place : aucun ne refait sans fin le même passage', async () => {
  const types: TypeEnnemi[] = Array.from({ length: 12 }, (_, i) => (i % 3 === 2 ? 'goule' : 'echafaudeur'))
  for (const depart of [{ x: 55, z: 80 }, { x: 52, z: 82 }]) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(DIFFICULTES.B), depart, ennemis: types.map((type, i) => ({ type, ...COINS_DU_QUARTIER[i % COINS_DU_QUARTIER.length]! })) })
    const passages = new Map<number, number>()
    let avant = new Set<number>()
    for (let n = 0; n < 45 * 60; n++) {
      partie.avancer(COMMANDES_NEUTRES)
      const dedans = new Set(partie.etat.ennemis.filter((e) => e.passage).map((e) => e.id))
      for (const id of dedans) if (!avant.has(id)) passages.set(id, (passages.get(id) ?? 0) + 1)
      avant = dedans
    }
    partie.liberer()
    expect(Math.max(0, ...passages.values())).toBeLessThan(6)
  }
})

/** Ce point, à (dx, dz) du joueur, est hors de son champ. */
const horsDuRegard = (lacet: number, dx: number, dz: number) => -Math.sin(lacet) * dx - Math.cos(lacet) * dz <= Math.cos(ANGLE_DE_VUE) * Math.hypot(dx, dz)

/** Neuf échafaudeurs partis des bords, le joueur immobile, regardant là : combien arrivent à six pas de lui hors de son champ, combien devant, et combien de passages le plus agité a pris. */
async function surprendre(depart: { x: number; z: number; pieds: number }, lacet: number) {
  const ennemis = Array.from({ length: 9 }, (_, i) => ({ type: 'echafaudeur' as const, ...COINS_DU_QUARTIER[i]! }))
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: sansDegat(DIFFICULTES.B), depart, ennemis })
  const arrives = new Map<number, boolean>()
  const passages = new Map<number, number>()
  let avant = new Set<number>()
  for (let n = 0; n < 40 * 60; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, lacet })
    const { joueur } = partie.etat
    for (const e of partie.etat.ennemis) {
      const [dx, dz] = [e.x - joueur.x, e.z - joueur.z]
      const loin = Math.hypot(dx, dz)
      if (loin < 6 && Math.abs(e.pieds - joueur.pieds) < 1.5 && !arrives.has(e.id)) arrives.set(e.id, horsDuRegard(lacet, dx, dz))
    }
    const dedans = new Set(partie.etat.ennemis.filter((e) => e.passage).map((e) => e.id))
    for (const id of dedans) if (!avant.has(id)) passages.set(id, (passages.get(id) ?? 0) + 1)
    avant = dedans
  }
  partie.liberer()
  const dos = [...arrives.values()].filter(Boolean).length
  return { dos, devant: arrives.size - dos, passages: Math.max(...passages.values()) }
}
const [NORD, OUEST, SUD] = [0, Math.PI / 2, Math.PI]
test.for([
  ['à l’étage de l’auberge, la brèche dans son dos', { x: 99, z: 55, pieds: 4.5 }, SUD, 7],
  ['dans l’angle de l’auberge, la brèche sur son flanc', { x: 109, z: 46.5, pieds: 4.5 }, SUD, 8],
  ['dans l’angle des logements, la planche sur son flanc', { x: 30, z: 48, pieds: 4.5 }, OUEST, 5],
  ['à l’angle du marché, à l’étage, face au nord', { x: 78, z: 80, pieds: 4.5 }, NORD, 8],
  ['au même angle, face à l’ouest', { x: 78, z: 80, pieds: 4.5 }, OUEST, 7],
  ['au sol, dans l’angle de la halle aux poissons', { x: 110, z: 24, pieds: 0 }, OUEST, 6],
] as const)('%s : les échafaudeurs arrivent hors de son regard, sans refaire sans fin le même passage', async ([, depart, lacet, auMoins]) => {
  const { dos, devant, passages } = await surprendre(depart, lacet)
  expect(dos + devant).toBe(9)
  expect(dos).toBeGreaterThanOrEqual(auMoins)
  expect(passages).toBeLessThan(6)
})

test('un seul échafaudeur, le joueur qui a couru de place en place puis s’installe face à la fenêtre ouverte : il arrive à lui, à l’étage, hors de son champ', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const ennemis = creerEnnemis(navigation, () => null, () => 0)
  ennemis.ajouter('echafaudeur', COINS_DU_QUARTIER[0]!, 100)
  // Des places où il a le temps de choisir un accès : ses détours sont finis.
  for (const place of [{ x: 78, z: 80 }, { x: 30, z: 48 }, { x: 78, z: 80 }, { x: 60, z: 26 }, { x: 78, z: 80 }]) for (let n = 0; n < 210; n++) ennemis.avancer({ ...place, pieds: 4.5, lacet: 0 })
  // Face à l'ouest : au plus court, il entrerait par la fenêtre ouverte, sous les yeux du joueur.
  const joueur = { ...PIECE_AUX_CAISSES, lacet: OUEST }
  // Il part de l'étage d'un autre bâtiment : seul compte l'étage où il remonte, une fois passé par la rue.
  let [descendu, vu, loin] = [false, false, Infinity]
  for (let n = 0; n < 45 * 60; n++) {
    ennemis.avancer(joueur)
    const [{ x, z, pieds }] = ennemis.etat() as [ReturnType<typeof ennemis.etat>[number]]
    const [dx, dz] = [x - joueur.x, z - joueur.z]
    const aLEtage = Math.abs(pieds - joueur.pieds) < 1.5
    descendu ||= pieds < 1
    vu ||= descendu && aLEtage && !horsDuRegard(joueur.lacet, dx, dz)
    loin = descendu && aLEtage ? Math.hypot(dx, dz) : Infinity
  }
  expect(loin).toBeLessThan(2)
  expect(vu).toBe(false)
  navigation.liberer()
})

test.for([
  ['auberge, côté ouest', { x: 92, z: 47.6 }, { x: 89, z: 47.6 }, { x: 86, z: 47.6 }],
  ['logements, côté est', { x: 28, z: 46.6 }, { x: 31, z: 46.6 }, { x: 34, z: 46.6 }],
  ['marché, côté nord', { x: 71.1, z: 45 }, { x: 71.1, z: 42 }, { x: 71.1, z: 39 }],
  ['marché, côté ouest', { x: 44, z: 62 }, { x: 41, z: 62 }, { x: 38, z: 62 }],
] as const)('fenêtre ouverte (#105), %s : l’échafaudeur venu de la rue entre par elle et frappe le joueur retranché derrière', async ([, joueur, fenetre, rue]) => {
  const partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(DIFFICULTES.B), depart: { ...joueur, pieds: 4.5 }, ennemis: [{ type: 'echafaudeur', ...rue, pieds: 0 }] })
  let [par, frappe] = [false, false]
  // Dos à la fenêtre.
  const lacet = Math.atan2(fenetre.x - joueur.x, fenetre.z - joueur.z)
  for (let n = 0; n < 20 * 60 && !frappe; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, lacet })
    for (const e of partie.etat.evenements) frappe ||= e.type === 'coup'
    for (const { passage, x, z, pieds } of partie.etat.ennemis) par ||= passage === 'grimpe' && pieds > 4 && Math.hypot(x - fenetre.x, z - fenetre.z) < 1
  }
  partie.liberer()
  expect([par, frappe]).toEqual([true, true])
})
