import { expect, test } from 'vitest'
import { arcDeBrosse } from '../interface/dessin.ts'
import { cote, creerMarques } from './marques.ts'

const QUART = Math.PI / 2
const ici = { x: 10, z: 5 }

test('devant, à droite, derrière, à gauche : l’arc est du côté du danger, où que l’on regarde', () => {
  // Lacet 0 : on regarde vers -z, la droite est vers +x. Un quart de tour à gauche : on regarde vers -x.
  const cas = [[0, 0, -3, 0], [0, 3, 0, QUART], [0, -3, 0, -QUART], [QUART, -3, 0, 0], [QUART, 0, -3, QUART], [QUART, 0, 3, -QUART]] as const
  for (const [lacet, dx, dz, attendu] of cas) expect(cote(lacet, ici, { x: 10 + dx, z: 5 + dz })).toBeCloseTo(attendu, 9)
  expect(Math.abs(cote(0, ici, { x: 10, z: 9 }))).toBeCloseTo(Math.PI, 9)
})

test('l’arc est centré sur sa direction, et un tracé rend toujours le même dessin', () => {
  const trait = { rayon: 97, demi: 0.72, epais: 15, poils: 7, tailles: 3, graine: 11 }
  const trace = arcDeBrosse(trait)
  expect(arcDeBrosse(trait)).toBe(trace)
  const angles = [...trace.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => Math.atan2(Number(x), -Number(y)))
  const [gauche, droite] = [Math.min(...angles), Math.max(...angles)]
  expect(Math.abs(gauche + droite) / 2).toBeLessThan(0.12)
  expect(droite - gauche).toBeLessThan(Math.PI * 0.6)
})

test('un ennemi qui arme son coup contre le joueur se marque ; le coup reste marqué, pâlit et disparaît, même son auteur mort', () => {
  const marques = creerMarques(null as never)
  const goule = { id: 7, x: 10, z: 8, signal: true, vise: null }
  const etat = (plus: object) => ({ pas: 100, joueur: ici, ennemis: [goule], evenements: [], ...plus }) as never
  expect(marques.lister(etat({}), 0)).toMatchObject([{ sorte: 'signal', reste: 1 }])
  // Il en veut à une barricade : ce n'est pas pour le joueur.
  expect(marques.lister(etat({ ennemis: [{ ...goule, vise: 'pose-1' }] }), 0)).toEqual([])
  // Une mine tue l'auteur au pas même de son coup.
  marques.pas(etat({ ennemis: [], evenements: [{ type: 'coup', ennemi: 7, degats: 12 }, { type: 'explosion', point: [13, 0, 5], degats: 0 }] }), [goule] as never)
  const seul = (pas: number) => etat({ pas, ennemis: [] })
  expect(marques.lister(seul(100), 0)).toMatchObject([{ sorte: 'coup', reste: 1 }])
  marques.pas(seul(130), [])
  const [apres] = marques.lister(seul(130), 0)
  expect(apres!.reste).toBeGreaterThan(0)
  expect(apres!.reste).toBeLessThan(1)
  marques.pas(seul(400), [])
  expect(marques.lister(seul(400), 0)).toEqual([])
  // Une explosion qui blesse se marque ; la partie d'après n'en garde rien.
  marques.pas(etat({ pas: 500, ennemis: [], evenements: [{ type: 'explosion', point: [13, 0, 5], degats: 20 }] }), [])
  expect(marques.lister(seul(500), 0)).toMatchObject([{ sorte: 'coup', angle: expect.closeTo(QUART, 9) }])
  expect(marques.lister(seul(0), 0)).toEqual([])
  marques.pas(seul(1), [])
  expect(marques.lister(seul(1), 0)).toEqual([])
})
