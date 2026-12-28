// Où brûle un feu : partout dans la zone de la partie, jamais dans le vide ni derrière un mur.
import * as THREE from 'three'
import { expect, test } from 'vitest'
import type { Decor, Pave, Volume } from '../partie/decor.ts'
import { creerFeux, planter, type Feu } from './feux.ts'

const sol: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [10, 1, 10] }
const feu = (plus: Partial<Feu> = {}): Feu => ({ id: 1, x: 0, z: 0, pieds: 0, rayon: 2, reste: 1, ...plus })
const langues = (paves: Pave[], plus?: Partial<Feu>) => planter({ paves }, feu(plus)).map((l) => l.pied)

test('les langues couvrent toute la zone et n’en sortent pas', () => {
  const pieds = langues([sol])
  const loin = pieds.map(([x, , z]) => Math.hypot(x, z))
  expect(Math.max(...loin)).toBeLessThanOrEqual(2)
  for (let a = 0; a < 8; a++) for (const d of [0.3, 1, 1.8]) expect(Math.min(...pieds.map(([x, , z]) => Math.hypot(x - d * Math.cos(a), z - d * Math.sin(a)))), `${a} ${d}`).toBeLessThan(0.5)
})

test('au bord du vide, derrière un mur : rien ; sur une marche ou une rampe, à leur hauteur', () => {
  expect(Math.max(...langues([sol], { x: 4 }).map(([x]) => x))).toBeLessThanOrEqual(5)
  const mur: Pave = { type: 'mur', centre: [1.1, 2, 0], taille: [0.2, 4, 10] }
  expect(Math.max(...langues([sol, mur]).map(([x]) => x))).toBeLessThan(1.01)
  const marche: Pave = { type: 'marche', centre: [2, 0.15, 0], taille: [2, 0.3, 10] }
  for (const [x, y] of langues([sol, marche])) expect(y).toBeCloseTo(x > 1 ? 0.3 : 0)
  const rampe: Pave = { type: 'dalle', centre: [0, 0, 0], taille: [10, 0.2, 10], pente: 0.2 }
  for (const [x, y] of langues([rampe])) expect(y).toBeCloseTo(x * Math.tan(0.2) + 0.1 / Math.cos(0.2))
})

test('une cloison debout arrête le feu et sa lueur ; tombée, il pousse derrière', () => {
  const cloison: Volume = { centre: [1, 1, 0], taille: [0.1, 2, 10] }
  const debout = planter({ paves: [sol] }, feu(), [cloison])
  expect(Math.max(...debout.map((l) => l.pied[0]))).toBeLessThan(1)
  for (const { pied: [x], lueur } of debout) expect(x + lueur).toBeLessThan(1.6)
  const feux = creerFeux(new THREE.Scene(), { paves: [sol] } as unknown as Decor, { value: 0 })
  const combien = (poses: Volume[]) => feux.image([feu()], poses)[0]!
  expect(combien([cloison]).langues).toHaveLength(debout.length)
  expect(combien([])).toMatchObject({ neuf: false })
  expect(combien([]).langues.length).toBeGreaterThan(debout.length)
})

test('sur un tas de caisses, sur un mur posé dans les flammes, contre une tourelle déplacée : il y a toujours des langues, au bon endroit', () => {
  const tas: Volume = { centre: [0, 0.6, 0], taille: [2, 1.2, 2], lacet: 0.4 }
  const dessus = planter({ paves: [sol] }, feu({ pieds: 1.2 }), [tas])
  expect(dessus.length).toBeGreaterThan(10)
  for (const { pied } of dessus) expect(pied[1]).toBeCloseTo(1.2)
  expect(planter({ paves: [sol] }, feu(), [{ centre: [0, 1.5, 0], taille: [3, 3, 0.3] }]).length).toBeGreaterThan(30)
  const feux = creerFeux(new THREE.Scene(), { paves: [sol] } as unknown as Decor, { value: 0 })
  const aDroite = (x: number) => feux.image([feu()], [{ centre: [x, 1, 0], taille: [0.6, 2, 0.6] }])[0]!.langues.filter((l) => l.pied[0] > 1.4 && Math.abs(l.pied[2]) < 0.3).length
  expect(aDroite(1)).toBe(0)
  expect(aDroite(-1)).toBeGreaterThan(0)
})

test('brisée sur une caisse basse, l’essence coule : des langues dessus et par terre autour, là où la partie brûle un corps debout ; pas un étage plus bas', () => {
  const caisse: Volume = { centre: [0, 0.4, 0], taille: [1, 0.8, 1] }
  const hauteurs = (pieds: number) => new Set(planter({ paves: [sol] }, feu({ pieds }), [caisse]).map((l) => l.pied[1].toFixed(1)))
  expect(hauteurs(0.8)).toEqual(new Set(['0.8', '0.0']))
  // La lueur du dessus ne flotte pas autour de la caisse.
  for (const { pied: [x, y, z], lueur } of planter({ paves: [sol] }, feu({ pieds: 0.8 }), [caisse])) if (y > 0.4) expect(lueur + Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(0.95)
  expect(planter({ paves: [sol] }, feu({ pieds: 3 }))).toEqual([])
})

test('un feu prend, brûle, faiblit et s’efface ; plusieurs se dessinent ensemble', () => {
  const scene = new THREE.Scene()
  const instant = { value: 10 }
  const feux = creerFeux(scene, { paves: [sol] } as unknown as Decor, instant)
  const lot = scene.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>
  expect(feux.image([feu()])).toMatchObject([{ neuf: true, ardeur: 0 }])
  instant.value += 1
  expect(feux.image([feu({ reste: 0.8 }), feu({ id: 2, x: 3 })])).toMatchObject([{ neuf: false, ardeur: 1 }, { neuf: true }])
  const deux = lot.geometry.instanceCount
  expect(feux.image([feu({ reste: 0.05 })])[0]!.ardeur).toBeCloseTo(0.2)
  expect(lot.geometry.instanceCount).toBeLessThan(deux)
  feux.image([])
  expect(lot.visible).toBe(false)
})
