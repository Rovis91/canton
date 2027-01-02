// Les goules montent sur leurs morts (#125) : le tas au pied d'une construction finit par leur servir de rampe.
import { expect, test } from 'vitest'
import type { Decor, Pave } from './decor.ts'
import { DIFFICULTES } from './difficulte.ts'
import { creerEnnemis, type Barricade, type TypeEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { creerPhysique, type Physique } from './physique.ts'

const { B } = DIFFICULTES
const PORTE = { centre: [0, 1.5, 0] as [number, number, number], taille: [3, 3, 0.4] as [number, number, number] }
/** Un couloir de 3 m, une barricade en travers, le joueur derrière. */
const COULOIR: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [4, 1, 40] }, ...[-1.75, 1.75].map((x): Pave => ({ type: 'mur', centre: [x, 5, 0], taille: [0.5, 10, 40] }))],
  depart: { x: 0, z: 8 },
  emplacements: { porte: PORTE },
  surfaces: { porte: { min: [-1.5, -0.5, -0.9], max: [1.5, 2, 0.9] } },
}
const JOUEUR = { x: 0, z: 8, pieds: 0, lacet: 0 }

/** Il est là où les morts le portent. */
function surLesMorts(physique: Physique, ennemis: ReturnType<typeof creerEnnemis>) {
  physique.placerJoueur(JOUEUR.x, JOUEUR.z)
  physique.entasser(ennemis.tas())
  for (let n = 0; n < 60; n++) physique.deplacerJoueur(0, -0.005, 0)
  expect(physique.joueur().auSol).toBe(true)
  expect(physique.joueurDansLeDecor()).toBe(false)
  return { ...JOUEUR, pieds: physique.joueur().y }
}

/** Tant de morts au pied de la barricade, du côté `cote` (-1 : celui des goules), puis tant de goules qui arrivent. */
async function assaut(tues: number, { explosions = 0, cote = -1, goules = 1, plein = false } = {}) {
  const physique = await creerPhysique(COULOIR.paves, COULOIR.depart)
  if (plein) physique.barricade(physique.ajouter(PORTE, true), true)
  const navigation = await creerNavigation(COULOIR)
  navigation.fermer('porte', true)
  const forces = Object.fromEntries(Object.entries(B.ennemis).map(([type, { degats }]) => [type, { degats }])) as Record<TypeEnnemi, { degats: number }>
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0, COULOIR.emplacements, forces)
  const porte = { nom: 'porte', solidite: B.barricade.solidite, etat: 'intacte', touche: false } as Barricade
  ennemis.avancer(JOUEUR, [porte])
  for (let n = 0; n < tues; n++) {
    ennemis.ajouter('goule', { x: (n % 5) * 0.5 - 1, z: cote * (1 + 0.3 * (n % 3)) }, 1)
    ennemis.souffler(() => 100, [0, 0, 0], false)
  }
  for (let n = 0; n < explosions; n++) ennemis.souffler(() => 0, [0, 1.5, -1.3], true)
  for (let n = 0; n < goules; n++) ennemis.ajouter('goule', { x: (n % 3) - 1, z: -8 - Math.floor(n / 3) }, 1000)
  const vu = { haut: 0, frappes: 0, passe: false, saut: 0, bord: 9 }
  let avant = ennemis.etat()[0]!
  for (let n = 0; n < 900 && !vu.passe; n++) {
    vu.frappes += ennemis.avancer(JOUEUR, [porte]).frappes.length
    const e = ennemis.etat()[0]!
    vu.haut = Math.max(vu.haut, e.pieds)
    vu.saut = Math.max(vu.saut, Math.abs(e.pieds - avant.pieds))
    for (const { z, pieds } of ennemis.etat()) if (Math.abs(z) < 0.08) vu.bord = Math.min(vu.bord, pieds)
    vu.passe = e.z > 2 && e.pieds < 1
    avant = e
  }
  navigation.liberer()
  return vu
}

test('au pied nu de la barricade, elle tape dedans ; devant une dune de morts, elle monte dessus, passe par-dessus et retombe de l’autre côté', async () => {
  expect(await assaut(0)).toMatchObject({ passe: false, haut: 0 })
  const par = await assaut(40)
  expect(par).toMatchObject({ passe: true, frappes: 0 })
  expect(par.haut).toBeGreaterThan(2)
  // Par-dessus, pas à travers : au milieu de la barricade, ses pieds sont près du bord.
  expect(par.bord).toBeGreaterThan(2.4)
  // Ni escalier ni téléportation : au plus ce qu'elle grimpe ou tombe en un pas.
  expect(par.saut).toBeLessThan(0.2)
  // Deux grenades au sommet : la dune ne monte plus assez haut.
  expect(await assaut(40, { explosions: 2 })).toMatchObject({ passe: false })
  // Les morts sont du côté du joueur : de l'autre, la barricade est nue.
  expect(await assaut(60, { cote: 1 })).toMatchObject({ passe: false, haut: 0 })
  // En foule, aucune ne la traverse à mi-corps.
  expect((await assaut(40, { goules: 10 })).bord).toBeGreaterThan(2)
  // Une pièce pleine, que les rayons voient (une porte du quartier), non plus.
  const pleine = await assaut(40, { plein: true })
  expect(pleine).toMatchObject({ passe: true })
  expect(pleine.bord).toBeGreaterThan(2)
})

test('qui tient un couloir plein de morts reste frappé, si haut que soient les goules sur le tas', async () => {
  const fond: Decor = { ...COULOIR, emplacements: {}, surfaces: {}, paves: [...COULOIR.paves, { type: 'mur', centre: [0, 5, 9.25], taille: [3, 10, 0.5] }] }
  const [physique, navigation] = [await creerPhysique(fond.paves, fond.depart), await creerNavigation(fond)]
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0, {}, { goule: { degats: 10 } } as Record<TypeEnnemi, { degats: number }>)
  for (let n = 0; n < 200; n++) {
    ennemis.ajouter('goule', { x: (n % 5) * 0.5 - 1, z: 6.8 - 0.3 * (n % 4) }, 1)
    ennemis.souffler(() => 100, [0, 0, 0], false)
  }
  for (let n = 0; n < 3; n++) ennemis.ajouter('goule', { x: n - 1, z: -2 }, 1000)
  const joueur = surLesMorts(physique, ennemis)
  expect(joueur.pieds).toBeGreaterThan(1.5)
  // De là-haut, il prend encore ce qui est au sol.
  expect(Math.abs(ennemis.descendu(joueur).pieds)).toBeLessThan(0.1)
  let [coups, haut] = [0, 0]
  for (let n = 0; n < 900; n++) {
    coups += ennemis.avancer(joueur).coups.length
    haut = Math.max(haut, ...ennemis.etat().map((e) => e.pieds))
  }
  expect(haut).toBeGreaterThan(2)
  expect(coups).toBeGreaterThan(10)
  // Et lui, d'un coup de mailloche, celle qui est devant lui, là-haut.
  const proche = ennemis.etat().toSorted((a, b) => Math.hypot(a.x - JOUEUR.x, a.z - JOUEUR.z) - Math.hypot(b.x - JOUEUR.x, b.z - JOUEUR.z))[0]!
  expect(proche.pieds).toBeGreaterThan(1.8)
  expect(ennemis.cogner({ ...joueur, lacet: Math.atan2(JOUEUR.x - proche.x, JOUEUR.z - proche.z), tangage: 0 }, 10, 2)).toBeTruthy()
  navigation.liberer()
})

test('sous un étage, le tas s’arrête au plafond : aucun coup à travers le plancher, et le joueur peut rendre chacun', async () => {
  const dalle: Pave = { type: 'sol', centre: [0, 4.25, 0], taille: [4, 0.5, 40] }
  const decor: Decor = { ...COULOIR, emplacements: {}, surfaces: {}, paves: [...COULOIR.paves, dalle, { type: 'mur', centre: [0, 5, 9.25], taille: [3, 10, 0.5] }] }
  const [physique, navigation] = [await creerPhysique(decor.paves, decor.depart), await creerNavigation(decor)]
  // Trois goules en bas, puis trois à l'étage ; des morts aux deux.
  for (const etage of [0, 4.5]) {
    const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0, {}, { goule: { degats: 10 } } as Record<TypeEnnemi, { degats: number }>)
    for (let n = 0; n < 400; n++) {
      ennemis.ajouter('goule', { x: (n % 5) * 0.5 - 1, z: 6.8 - 0.3 * (n % 4), pieds: n % 4 ? 0 : 4.5 }, 1)
      ennemis.souffler(() => 100, [0, 0, 0], false)
    }
    for (let n = 0; n < 3; n++) ennemis.ajouter('goule', { x: n - 1, z: 2, pieds: etage }, 1000)
    const joueur = surLesMorts(physique, ennemis)
    let [coups, haut] = [0, 0]
    for (let n = 0; n < 900; n++) {
      for (const { ennemi } of ennemis.avancer(joueur).coups) {
        const e = ennemis.etat().find(({ id }) => id === ennemi)!
        coups++
        expect(ennemis.cogner({ ...joueur, lacet: Math.atan2(JOUEUR.x - e.x, JOUEUR.z - e.z), tangage: 0 }, 0.01, 1.9)).toBeTruthy()
      }
      haut = Math.max(haut, ...ennemis.etat().map((e) => e.pieds - etage))
    }
    expect(haut).toBeGreaterThan(1)
    if (etage) expect(coups).toBe(0)
    else expect([coups > 10, haut < 4 - 1.8 + 0.1]).toEqual([true, true])
  }
  navigation.liberer()
})

test('au bord d’un étage, une goule sur des morts là-haut n’atteint pas le joueur d’en bas, si haut que soit le tas autour de lui', async () => {
  const dalle: Pave = { type: 'sol', centre: [0, 2.75, -10], taille: [4, 0.5, 20] }
  const decor: Decor = { ...COULOIR, emplacements: {}, surfaces: {}, paves: [...COULOIR.paves, dalle] }
  const [physique, navigation] = [await creerPhysique(decor.paves, decor.depart), await creerNavigation(decor)]
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0, {}, { goule: { degats: 10 } } as Record<TypeEnnemi, { degats: number }>)
  const joueur = { ...JOUEUR, z: 0.6 }
  for (let n = 0; n < 350; n++) {
    ennemis.ajouter('goule', n < 40 ? { x: (n % 5) * 0.5 - 1, z: -0.7 - 0.3 * (n % 3), pieds: 3 } : { x: (n % 5) * 0.5 - 1, z: 1 + 0.3 * (n % 5) }, 1)
    ennemis.souffler(() => 100, [0, 0, 0], false)
  }
  for (let n = 0; n < 3; n++) ennemis.ajouter('goule', { x: n - 1, z: -5, pieds: 3 }, 1000)
  let coups = 0
  for (let n = 0; n < 900; n++) coups += ennemis.avancer(joueur).coups.length
  expect(ennemis.etat().some((e) => e.pieds > 4 && e.z > -1)).toBe(true)
  expect(coups).toBe(0)
  navigation.liberer()
})

test('au bord d’un auvent qui lui cache le buste, le joueur frappe quand même la goule perchée qui l’atteint', async () => {
  const paves: Pave[] = [...COULOIR.paves, { type: 'sol', centre: [0, 0.6, -5.5], taille: [3, 1.2, 10] }, { type: 'sol', centre: [0, 2.05, 5], taille: [3, 0.4, 10] }]
  const [physique, navigation] = [await creerPhysique(paves, COULOIR.depart), await creerNavigation({ ...COULOIR, emplacements: {}, surfaces: {}, paves })]
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, () => 0, {}, { goule: { degats: 10 } } as Record<TypeEnnemi, { degats: number }>)
  ennemis.ajouter('goule', { x: 0, z: -0.8, pieds: 1.2 }, 1000)
  const joueur = { ...JOUEUR, z: 0.5 }
  let coups = 0
  for (let n = 0; n < 300; n++) coups += ennemis.avancer(joueur).coups.length
  expect(coups).toBeGreaterThan(0)
  expect(ennemis.cogner({ ...joueur, tangage: 0 }, 1, 1.9)).toBeTruthy()
  navigation.liberer()
})
