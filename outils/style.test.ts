// Le style commun (src/style/style.json) et son contrôle (outils/style.ts).
import { rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import style from '../src/style/style.json'
import { controler, ecarts, presque, recouvrement } from './style.ts'

const chemin = (c: string) => fileURLToPath(new URL(`../${c}`, import.meta.url))

test('le facettage mesuré est la flèche entre la rondeur et ses plats', () => {
  // Un tube de 10 cm de rayon à 8 côtés : la flèche vaut r (1 − cos 22,5°) = 7,6 mm.
  const [n, r] = [8, 0.1]
  const P = Array.from({ length: 2 * n }, (_, i) => [r * Math.cos((2 * Math.PI * (i % n)) / n), i < n ? 0 : 1, r * Math.sin((2 * Math.PI * (i % n)) / n)])
  const index = Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + i, (i + 1) % n, n + ((i + 1) % n), n + i]).flat()
  expect(presque(ecarts(P, index, 75).mesures)).toBeCloseTo(r * 1000 * (1 - Math.cos(Math.PI / n)), 2)
})

test('un plat redécoupé compte à plat ; deux triangles au même endroit de l’image se voient', () => {
  const [n, grille, faces]: [number, number[][], number[]] = [6, [], []]
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) grille.push([i, 0, k])
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) for (const [a, b] of [[0, 1], [1, 1], [0, 0], [1, 1], [1, 0], [0, 0]]) faces.push((i + a!) * (n + 1) + k + b!)
  expect(ecarts(grille, faces, 75).plates / (2 * n * n)).toBeGreaterThan(0.6)
  expect(ecarts([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [0, 1, 2, 0, 2, 3], 75).plates).toBe(0) // un carré coupé en deux n'est pas redécoupé
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]
  expect(recouvrement(uv, [0, 1, 2, 0, 2, 3])).toBe(0)
  expect(recouvrement(uv, [0, 1, 2, 0, 1, 2])).toBe(1)
})

test('les armes sont dans le style ; prises pour un corps, elles en sortent, et on sait pourquoi', () => {
  expect(controler('arme', chemin('src/objets/modeles/armes.glb')).fautes).toEqual([])
  const fautes = controler('personnage', chemin('src/objets/modeles/armes.glb')).fautes.join('\n')
  for (const raison of ['un squelette attendu', 'aucun mouvement', 'NORMAL']) expect(fautes).toContain(raison)
})

test('un modèle grossier, avec sa propre image et une matière inconnue, est refusé', () => {
  const P = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0]), uv = new Float32Array([0, 0, 0.1, 0, 0.1, 0.1]), rangs = new Float32Array([99, 0, 99, 0, 99, 0]), c = new Float32Array(12), index = new Uint32Array([0, 1, 2])
  const vues = [P, uv, rangs, c, index].map((t) => Buffer.from(t.buffer))
  const acces = (bufferView: number, type: string, componentType = 5126) => ({ bufferView, componentType, count: 3, type })
  let debut = 0
  const json = Buffer.from(JSON.stringify({
    nodes: [{ name: 'corps', mesh: 0 }], images: [{}], accessors: [acces(0, 'VEC3'), acces(1, 'VEC2'), acces(2, 'VEC2'), acces(3, 'VEC4'), acces(4, 'SCALAR', 5125)],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1, TEXCOORD_1: 1, TEXCOORD_2: 2, COLOR_0: 3 }, indices: 4 }] }],
    bufferViews: vues.map((v) => ({ byteOffset: (debut += v.length) - v.length, byteLength: v.length })),
  }).padEnd(4))
  const [entete, corps] = [Buffer.alloc(20), Buffer.alloc(8)]
  entete.writeUInt32LE(0x46546c67, 0)
  entete.writeUInt32LE(json.length, 12)
  const fichier = join(tmpdir(), `canton-style-${process.pid}.glb`)
  writeFileSync(fichier, Buffer.concat([entete, json, corps, ...vues]))
  const fautes = controler('decor', fichier).fautes.join('\n')
  rmSync(fichier)
  for (const raison of ['sa propre image', 'hors de la liste commune', 'attendu entre 2']) expect(fautes).toContain(raison)
})

test('les listes se suivent : les modèles déjà faits retiennent le rang de leur matière et de leur teinte', () => {
  const couches = Object.keys(style.textures.couches)
  expect(couches.slice(0, 21).join()).toBe('enduit,brique,beton,bois,tole,tuile,rouille,dalle,vase,mousse,toile,verre,feuille,ecorce,vannerie,acier,faience,peau,plaque,coton,cheveux')
  expect(Object.keys(style.palette).slice(0, 43).join()).toBe('peinture,brut,ivoire,jade,ocre,charbon,rouille,acier,brun,vert,herbe,orange,corde,neuf,pourri,ciment,laque,bambou,bambou-vif,terre,argile,verre-bleu,verre-vert,verre-jaune,verre-rouge,cuivre,vert-de-gris,email,laiton,bleui,noyer,cuir,papier,indigo,drap,porcelaine,kaki,peau-grise,peau-plombee,coton-noir,coton-ecru,coton-vert,cheveux-noirs')
  for (const c of Object.values(style.textures.couches)) expect(couches).toContain(c.dessous)
  expect(couches.length * style.textures.taille).toBeLessThanOrEqual(16383) // le plus grand côté d'une image WebP
})
