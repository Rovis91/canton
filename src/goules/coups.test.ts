import { expect, test } from 'vitest'
import type { Zone } from '../partie/zones.ts'
import type { Triplet } from './chute.ts'
import { detendre, pousser, ressorts, secouer } from './coups.ts'

/** Le plus loin que tourne chaque partie en une demi-seconde après un coup venu de face. */
function secousse(zone: Zone, cote = 0, type: 'goule' | 'brute' = 'goule', coups = 1) {
  const lui = ressorts()
  const pire = { buste: [0, 0, 0], tete: [0, 0, 0], bassin: [0, 0, 0], bras_g: [0, 0, 0], bras_d: [0, 0, 0] }
  const parties = Object.keys(pire) as (keyof typeof pire)[]
  for (let i = 0; i < 60; i++) {
    if (i < coups) secouer(lui, type, zone, [0, 0, -1], cote)
    for (const nom of parties) detendre(lui[nom], 1 / 60)
    for (const nom of parties) lui[nom].angle.forEach((v, axe) => Math.abs(v) > Math.abs(pire[nom][axe]!) && (pire[nom][axe] = v))
  }
  return { ...pire, reste: Math.max(...parties.flatMap((nom) => lui[nom].angle.map(Math.abs))) }
}

test('chaque zone a sa secousse, et tout revient en place', () => {
  const [tete, buste, brasG, brasD, jambes] = [secousse('tete'), secousse('buste'), secousse('bras', 1), secousse('bras', -1), secousse('jambes')]
  // De face : la tête part en arrière (autour de x, vers les négatifs), plus que le buste.
  expect(tete.tete[0]).toBeCloseTo(-0.75, 1)
  expect(tete.buste[0]).toBeCloseTo(-0.45, 1)
  expect(buste.buste[0]).toBeCloseTo(-0.3, 1)
  // Touché à gauche, son épaule gauche recule : il tourne vers sa gauche.
  expect(brasG.buste[1]).toBeCloseTo(0.85, 1)
  expect(brasD.buste[1]).toBeCloseTo(-0.85, 1)
  // Ce bras-là, qui pend, part en arrière (autour de x, vers les positifs) et en dehors ; l'autre ne bouge pas, le bassin suit un peu.
  expect(brasG.bras_g[0]).toBeCloseTo(0.8, 1)
  expect(brasG.bras_g[1]).toBeCloseTo(0.5, 1)
  expect(brasD.bras_d[1]).toBeCloseTo(-0.5, 1)
  for (const immobile of [brasG.bras_d, brasD.bras_g, buste.bras_g]) expect(immobile).toEqual([0, 0, 0])
  expect(brasG.bassin[1]).toBeCloseTo(0.34, 1)
  expect(jambes.buste[0]).toBeCloseTo(0.65, 1)
  for (const s of [tete, buste, brasG, jambes]) expect(s.reste).toBeLessThan(0.01)
})

test('une brute bouge moins, et une rafale ne casse personne en deux', () => {
  expect(Math.abs(secousse('tete', 0, 'brute').tete[0]!)).toBeLessThan(0.4)
  for (const zone of ['tete', 'buste', 'bras', 'jambes'] as const) for (const v of [...secousse(zone, 1, 'goule', 30).buste, ...secousse(zone, 1, 'goule', 30).tete]) expect(Math.abs(v)).toBeLessThan(1)
})

test('la mort pousse ce qui est touché ; une explosion soulève tout le corps', () => {
  const sens: Triplet = [0, 0, -1]
  const fort = (zone: Zone, cote = 0) => Object.entries(pousser(zone, sens, cote)).sort((a, b) => Math.hypot(...b[1]) - Math.hypot(...a[1]))[0]![0]
  expect([fort('tete'), fort('buste'), fort('bras', 1), fort('bras', -1), fort('jambes', 1), fort('jambes', -1)]).toEqual(['cou', 'poitrine', 'bras_g', 'bras_d', 'jambe_g', 'jambe_d'])
  // Jambes fauchées : le haut part à l'opposé, vers le tireur.
  expect(pousser('jambes', sens, 0).poitrine![2]).toBeGreaterThan(0)
  for (const [, haut] of Object.values(pousser(null, sens, 0))) expect(haut).toBeGreaterThanOrEqual(3)
  // La sulfateuse, le fusil de chasse et la mailloche poussent plus fort qu'une balle.
  for (const facon of ['rafale', 'charge', 'coup'] as const) expect(pousser('buste', sens, 0, facon).poitrine![2]).toBeLessThan(1.2 * pousser('buste', sens, 0).poitrine![2])
})
