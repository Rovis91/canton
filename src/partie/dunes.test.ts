import { expect, test } from 'vitest'
import type { Volume } from './decor.ts'
import { DUNE, creerDunes } from './dunes.ts'
import { creerPhysique, type Triplet } from './physique.ts'

const RIEN = () => null
/** Un couloir de 3 m, fermé au nord par un mur en z = 0. */
const couloir = ({ x, z }: { x: number; z: number }) => (Math.abs(x) <= 1.5 && z >= 0 && z < 40 ? 0 : null)
const PORTE: Volume = { centre: [0, 1.5, 10], taille: [3, 3, 0.4] }

test('les morts font une dune : aussi haute et étalée que les corps empilés par le moteur physique, jamais plus raide que sa pente', () => {
  const dunes = creerDunes(() => 0, RIEN)
  for (let n = 0; n < 40; n++) dunes.verser(0.35 * Math.cos(2.4 * n), 0.35 * Math.sin(2.4 * n), 0, DUNE.mort)
  const profil = [0, 1, 2, 3].map((x) => dunes.hauteur(x, 0, 0))
  // Relevé : 1,27 m au milieu, 0,77 à un mètre, 0,39 à deux, moins ce qu'on enjambe.
  expect(profil[0]).toBeGreaterThan(0.8)
  expect(profil[0]).toBeLessThan(1.5)
  for (const [i, h] of profil.entries()) if (i) expect(profil[i - 1]! - h, `à ${i} m`).toBeLessThan(DUNE.pente + 0.1)
  expect(profil[3]).toBeLessThan(0.3)
})

test('le joueur gravit le tas et le redescend sans le traverser ni décoller ; d’un seul corps, il monte d’un pas ; d’en haut, il saute', async () => {
  const traversee = async (morts: number) => {
    const dunes = creerDunes(() => 0, RIEN)
    for (let n = 0; n < morts; n++) dunes.verser(0.35 * Math.cos(2.4 * n), 0.35 * Math.sin(2.4 * n), 0, DUNE.mort)
    const physique = await creerPhysique([{ type: 'sol', centre: [0, -0.5, 0], taille: [60, 1, 60] }], { x: -6, z: 0 })
    physique.entasser(dunes.relief())
    let [haut, enLAir] = [0, 0]
    for (let n = 0; n < 120; n++) {
      physique.deplacerJoueur(0.1, -0.005, 0)
      const { x, y, auSol } = physique.joueur()
      haut = Math.max(haut, y)
      if (!auSol) enLAir++
      if (n > 5) expect(Math.abs(y - dunes.hauteur(x, 0, 0)), `à ${x.toFixed(1)} m`).toBeLessThan(0.07)
    }
    expect(physique.joueur().x).toBeGreaterThan(5)
    physique.placerJoueur(0, 0, 3)
    for (let n = 0; n < 90; n++) physique.deplacerJoueur(0, -0.05, 0)
    const pose = physique.joueur()
    physique.deplacerJoueur(0, 0.1, 0)
    const saute = physique.joueur().y - pose.y
    physique.liberer()
    return { haut, enLAir, pose, saute, la: dunes.hauteur(0, 0, 0) }
  }
  const [un, tas] = [await traversee(1), await traversee(40)]
  expect([un.haut > 0.15, un.haut < 0.35]).toEqual([true, true])
  expect(tas.haut).toBeGreaterThan(1)
  for (const { enLAir, la, pose, saute } of [un, tas]) {
    expect(enLAir).toBeLessThan(5)
    expect(pose.auSol).toBe(true)
    expect(Math.abs(pose.y - la)).toBeLessThan(0.07)
    expect(saute).toBeGreaterThan(0.08)
  }
})

test('sous un plafond trop bas, le tas n’ouvre pas la barricade', () => {
  const ouvre = (plafond: number) => {
    const dunes = creerDunes(couloir, ((_: Triplet, [, dy]: Triplet) => (dy === 1 ? plafond - 0.3 : null)) as never)
    dunes.dresser(new Map([['porte', PORTE]]))
    for (let n = 0; n < 200; n++) dunes.verser((n % 5) * 0.5 - 1, 11, 0, DUNE.mort)
    return dunes.franchissables([{ x: 0, z: 7 }]).size
  }
  expect([ouvre(5), ouvre(4.5)]).toEqual([1, 0])
})

test('une porte sous son linteau ne s’escalade pas, même si le tas est à ciel ouvert', () => {
  const ouvre = (linteau: boolean) => {
    // Le linteau : au-dessus de la porte seulement, posé sur elle.
    const dunes = creerDunes(couloir, (([, y, z]: Triplet, [, dy]: Triplet) => (linteau && dy === 1 && y >= 3 && Math.abs(z - 10) < 0.2 ? 0 : null)) as never)
    dunes.dresser(new Map([['porte', PORTE]]))
    for (let n = 0; n < 200; n++) dunes.verser((n % 5) * 0.5 - 1, 11, 0, DUNE.mort)
    return dunes.franchissables([{ x: 0, z: 7 }]).size
  }
  expect([ouvre(false), ouvre(true)]).toEqual([1, 0])
})

test('une pièce pleine tombée sous un plafond : à sa place non plus, le tas ne monte pas dans le plafond', () => {
  // Le rayon vers le haut : arrêté net dans l'épaisseur de la pièce, sinon par le plafond à 3,2 m.
  const dunes = creerDunes(couloir, (([, y, z]: Triplet, [, dy]: Triplet) => (dy !== 1 ? null : y < 3 && Math.abs(z - 10) < 0.2 ? 0 : 3.2 - y)) as never)
  dunes.dresser(new Map([['pleine', PORTE]]))
  const tuer = (combien: number) => { for (let n = 0; n < combien; n++) dunes.verser((n % 5) * 0.5 - 1, 10.5, 0, DUNE.mort) }
  tuer(60)
  dunes.dresser(new Map())
  tuer(120)
  expect(dunes.hauteur(0, 10, 0)).toBeGreaterThan(1)
  expect(dunes.hauteur(0, 10, 0)).toBeLessThan(1.41)
})

test('un seul corps n’est qu’un pas à monter ; un tas ne traverse ni mur mince ni étage', () => {
  const dunes = creerDunes(() => 0, (([x]: Triplet, [dx]: Triplet, portee: number) => ((x - 1.2) * (x + dx * portee - 1.2) < 0 ? 0.1 : null)) as never)
  dunes.verser(0, 0, 0, DUNE.mort)
  expect(dunes.hauteur(0, 0, 0)).toBeLessThan(0.35)
  for (let n = 0; n < 40; n++) dunes.verser(0.5, 0, 0, DUNE.mort)
  expect(dunes.hauteur(0.5, 0, 0)).toBeGreaterThan(1)
  expect(dunes.hauteur(2, 0, 0)).toBe(0)
  expect(dunes.hauteur(0.5, 0, 4)).toBe(0)
})

test('contre une construction le tas s’appuie, puis on passe par-dessus ; soufflé, il s’abaisse ; elle tombée, il s’étale', () => {
  const dunes = creerDunes(couloir, RIEN)
  dunes.dresser(new Map([['porte', PORTE]]))
  let morts = 0
  for (; morts < 200 && !dunes.franchissables([{ x: 0, z: 7 }]).size; morts++) dunes.verser((morts % 5) * 0.5 - 1, 11, 0, DUNE.mort)
  expect([...dunes.franchissables([{ x: 0, z: 7 }])]).toEqual(['porte'])
  expect(morts).toBeGreaterThan(15)
  expect(morts).toBeLessThan(60)
  expect(dunes.hauteur(0, 9, 0)).toBe(0)
  // Sur la pièce, on est à son sommet ou plus haut.
  expect(dunes.hauteur(0, 10, 0)).toBeGreaterThan(2.5)
  const avant = dunes.hauteur(0, 11, 0)
  dunes.souffler(0, 11, 0)
  expect(dunes.hauteur(0, 11, 0)).toBeLessThan(avant - 0.2)
  for (let n = 0; n < 40; n++) dunes.verser((n % 5) * 0.5 - 1, 11, 0, DUNE.mort)
  const plein = dunes.hauteur(0, 11, 0)
  dunes.dresser(new Map())
  expect(dunes.franchissables([{ x: 0, z: 7 }]).size).toBe(0)
  expect(dunes.hauteur(0, 11, 0)).toBeLessThan(plein - 0.5)
  expect(dunes.hauteur(0, 9.5, 0)).toBeGreaterThan(0.1)
})

test('les morts couchés sur une pièce s’en vont avec elle ; ceux du sol, à côté, restent', () => {
  const dunes = creerDunes(() => 0, RIEN)
  dunes.dresser(new Map([['caisse', { centre: [0, 0.5, 0], taille: [3, 1, 3] }]]))
  for (let n = 0; n < 6; n++) dunes.verser(0, 0, 0, DUNE.mort)
  for (let n = 0; n < 6; n++) dunes.verser(6, 0, 0, DUNE.mort)
  expect(dunes.hauteur(0, 0, 0, true)).toBeGreaterThan(0.1)
  dunes.dresser(new Map())
  expect([dunes.hauteur(0, 0, 0), dunes.sous({ x: 0, z: 0, pieds: 0 })]).toEqual([0, 0])
  expect(dunes.hauteur(6, 0, 0)).toBeGreaterThan(0.1)
})

test('une dune à l’étage n’ouvre pas la barricade du dessous ; un mort relevé quitte le tas', () => {
  // Deux sols l'un sur l'autre, la barricade en bas.
  const dunes = creerDunes(({ x, y }) => (Math.abs(x) < 1.6 ? (y > 2 ? 3.5 : 0) : null), RIEN)
  dunes.dresser(new Map([['porte', PORTE]]))
  for (let n = 0; n < 60; n++) dunes.verser((n % 5) * 0.5 - 1, 11, 3.5, DUNE.mort)
  expect(dunes.hauteur(0, 11, 3.5)).toBeGreaterThan(1)
  expect(dunes.franchissables([{ x: 0, z: 7 }]).size).toBe(0)
  const avant = dunes.hauteur(0, 11, 3.5)
  for (let n = 0; n < 5; n++) dunes.verser(0, 11, 3.5, -DUNE.mort)
  expect(dunes.hauteur(0, 11, 3.5)).toBeLessThan(avant)
})

test('une barricade posée de biais ne s’ouvre que du côté opposé au joueur', () => {
  for (const lacet of [Math.PI / 6, Math.PI / 4, Math.PI / 2, 2.4]) {
    const dunes = creerDunes(() => 0, RIEN)
    dunes.dresser(new Map([['porte', { ...PORTE, lacet }]]))
    const [nx, nz] = [Math.sin(lacet), Math.cos(lacet)]
    for (let n = 0; n < 150; n++) dunes.verser(nx, 10 + nz, 0, DUNE.mort)
    const ouvre = (cote: number) => dunes.franchissables([{ x: cote * 4 * nx, z: 10 + cote * 4 * nz }]).size
    expect([ouvre(-1), ouvre(1)], `${lacet}`).toEqual([1, 0])
  }
})
