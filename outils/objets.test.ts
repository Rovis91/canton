// Le décor du quartier et les armes (issue #40) relus sur le disque, sans navigateur : le catalogue, les modèles, les poses, les volumes, les gestes.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { avancer, DUREES } from '../src/objets/armes.ts'
import { DEPART, lieuDe, ORDRE_DES_LIEUX, type Armes, type Quartier, type Trio } from '../src/objets/donnees.ts'
import { dessinerZones } from '../src/objets/matiere.ts'

const lire = (chemin: string) => readFileSync(new URL(`../${chemin}`, import.meta.url))
const json = <T>(chemin: string) => JSON.parse(lire(chemin).toString()) as T
const glb = (chemin: string) => {
  const o = lire(chemin)
  return new Promise<GLTF>((ok, echec) => new GLTFLoader().parse(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer, '', ok, echec))
}
const quartier = json<Quartier>('src/objets/modeles/quartier.json')
const armes = json<Armes>('src/objets/modeles/armes.json')
const couches = json<{ couches: unknown[] }>('src/objets/images/couches.json').couches.length
const noms = Object.keys(quartier.objets)
const fiches = [...quartier.fiches, ...armes.fiches]

test('O1 : chaque fiche dit quoi, où, de quel temps et pourquoi ; la liste du dépôt est la même', () => {
  expect(new Set(fiches.map((f) => f.nom)).size).toBe(fiches.length)
  const liste = lire('docs/OBJETS_3D.md').toString()
  for (const f of fiches) {
    expect(f.temps, f.nom).toMatch(/^(avant|pendant|après)(, (pendant|après))*$/)
    expect(f.source, f.nom).toMatch(/^(vu|décrit|supposé)$/)
    expect(f.pourquoi.length, f.nom).toBeGreaterThan(20)
    expect(f.pourquoi.length, f.nom).toBeLessThanOrEqual(240)
    expect(ORDRE_DES_LIEUX, f.nom).toContain(lieuDe(f))
    expect(liste, f.nom).toContain(`| ${f.nom} | ${f.lieu} | ${f.temps} | ${f.source} | ${f.pourquoi} |`)
  }
  // Aucun modèle sans raison d'être : tout ce qui est posé appartient à une fiche, et toute fiche montre un modèle posé.
  const montres = new Set(quartier.fiches.flatMap((f) => f.modeles))
  expect(noms.filter((n) => !montres.has(n))).toEqual([])
  expect(quartier.fiches.filter((f) => !noms.includes(f.modeles[0]!))).toEqual([])
})

test('réglages voulus par le porteur : destruction et usure à fond', () => {
  expect(quartier.destruction).toBeGreaterThanOrEqual(0.9)
  expect(DEPART.usure).toBe(1)
})

function verifier(nom: string, g: THREE.BufferGeometry, teintes: number) {
  for (const a of ['uv', 'uv1', 'uv2', 'color']) expect(g.getAttribute(a), `${nom}.${a}`).toBeDefined()
  const [lumiere, rangs] = [g.getAttribute('uv1'), g.getAttribute('uv2')]
  for (let i = 0; i < rangs.count; i++) {
    if (rangs.getX(i) >= couches || rangs.getY(i) >= teintes) throw new Error(`${nom} : matière ${rangs.getX(i)}, teinte ${rangs.getY(i)}`)
    if (Math.min(lumiere.getX(i), lumiere.getY(i)) < 0 || Math.max(lumiere.getX(i), lumiere.getY(i)) > 1) throw new Error(`${nom} : hors de son rectangle de lumière`)
  }
}

test('le quartier : chaque modèle est posé et porte ce que la page lit', async () => {
  const { scene } = await glb('src/objets/modeles/quartier.glb')
  expect(new Set(quartier.poses.map((p) => p[0])).size).toBe(noms.length)
  for (const nom of noms) {
    const g = (scene.getObjectByName(nom) as THREE.Mesh).geometry
    expect(g.index!.count / 3, nom).toBe(quartier.objets[nom]!.triangles)
    verifier(nom, g, quartier.teintes.length)
  }
  expect((scene.userData as { pasUv: number }).pasUv).toBeGreaterThan(0)
})

test('le quartier : deux poses ne partagent aucun pixel de lumière', () => {
  const rects = quartier.poses.map((p) => p.slice(9)).sort((a, b) => a[0]! - b[0]!)
  for (const [i, a] of rects.entries()) {
    expect(Math.min(a[0]!, a[1]!, 1 - a[0]! - a[2]!, 1 - a[1]! - a[3]!)).toBeGreaterThanOrEqual(-1e-5)
    for (let j = i + 1; j < rects.length && rects[j]![0]! < a[0]! + a[2]! - 2e-5; j++) {
      const b = rects[j]!
      if (a[1]! + a[3]! > b[1]! + 2e-5 && b[1]! + b[3]! > a[1]! + 2e-5) throw new Error(`rectangles ${a} et ${b}`)
    }
  }
})

// Cotes des blocs du plan (carte E4, commit 8926c52) et des objets cassables qu'elle annonce : centre depuis le pied de l'objet, taille.
const BLOCS: [string, Trio, Trio][] = [
  ['caisses', [0, 0.85, 0], [4, 1.7, 3]], ['etal', [0, 0.65, 0], [6, 1.3, 3]], ['borne', [0, 0.5, 0], [0.8, 1, 0.8]], ['grue', [0, 7, 0], [1.2, 14, 1.2]], ['panier', [0, 0.4, 0], [1, 0.8, 1]],
  ['banian', [0, 2.5, 0], [1, 5, 1]], ['arbre', [0, 2.5, 0], [1, 5, 1]],
  ...['cloison', 'cloison-abimee', 'palissade', 'palissade-abimee'].map((n): [string, Trio, Trio] => [n, [0, 1.5, 0], [6, 3, 0.4]]),
  ...['tas-caisses', 'tas-caisses-abime'].map((n): [string, Trio, Trio] => [n, [0, 0.6, 0], [2, 1.2, 2]]),
  ...['bidon', 'bidon-allume'].map((n): [string, Trio, Trio] => [n, [0, 0.45, 0], [0.6, 0.9, 0.6]]),
]
test('O3 : les volumes simples sont ceux du plan, à 5 cm près', () => {
  for (const [nom, centre, taille] of BLOCS) for (const k of [0, 1, 2]) {
    const v = quartier.objets[nom]!.volumes[0]!
    expect(Math.abs(v.centre[k]! - centre[k]!), `${nom}, centre ${k}`).toBeLessThanOrEqual(0.05)
    expect(Math.abs(v.taille[k]! - taille[k]!), `${nom}, taille ${k}`).toBeLessThanOrEqual(0.05)
  }
  for (const nom of noms) for (const v of quartier.objets[nom]!.volumes) expect(Math.min(...v.taille), nom).toBeGreaterThan(0)
})

test('O5 : même sans aucune lumière, le ton final laisse 8 sur 255', () => {
  // La mesure sur capture est dans docs/recherche/mesures-objets.md ; ici, le voile constant du programme, aux deux bouts de la teinte.
  const voile = /e \+= mix\(vec3\(([^)]+)\), vec3\(([^)]+)\), vert\)/.exec(lire('src/objets/matiere.ts').toString())!
  for (const v of voile.slice(1)) {
    const [r, g, b] = v.split(',').map(Number)
    expect((0.2126 * r! + 0.7152 * (g ?? r!) + 0.0722 * (b ?? r!)) * 12.92 * 255).toBeGreaterThan(8)
  }
})

test('la verdure suit l’eau et les zones ; la pluie connaît les toits', () => {
  const { data, width } = dessinerZones([[60, 80, 4]], [{ x: [40, 80], z: [40, 60], y: 8 }]).image as { data: Uint8Array; width: number }
  const lu = (x: number, z: number, canal: number) => data[(Math.floor(((z + 20) / 160) * width) * width + Math.floor(((x + 20) / 160) * width)) * 2 + canal]!
  expect(lu(30, 2.5, 0)).toBeGreaterThan(lu(30, 9, 0))
  expect(lu(60, 80, 0)).toBeGreaterThan(220)
  expect(lu(30, 80, 0)).toBe(0)
  expect([lu(60, 50, 1), lu(60, 70, 1)]).toEqual([128, 0])
})

test('les armes : chaque pièce existe, bouge pendant son geste et revient à sa place', async () => {
  const { scene } = await glb('src/objets/modeles/armes.glb')
  for (const [nom, arme] of Object.entries(armes.armes)) {
    for (const piece of Object.keys(arme.pieces)) verifier(piece, (scene.getObjectByName(piece) as THREE.Mesh).geometry, armes.teintes.length)
    for (const geste of ['tir', 'recharge'] as const) {
      const duree = DUREES[nom]![geste]
      const bouge = new Map<string, number>()
      for (let t = 0; t < duree; t += 1 / 240) for (const [p, k] of Object.entries(avancer(nom, arme, geste, t).course)) {
        expect(arme.pieces[p], p).toBeDefined()
        expect(k).toBeGreaterThanOrEqual(0)
        expect(k).toBeLessThanOrEqual(1)
        bouge.set(p, Math.max(bouge.get(p) ?? 0, k))
      }
      expect(bouge.get(`${nom}-culasse`), `${nom}, ${geste}`).toBeGreaterThan(0.9)
      if (geste === 'recharge' && nom !== 'pompe') expect(bouge.get(`${nom}-chargeur`)).toBe(1)
      const fin = avancer(nom, arme, geste, duree)
      expect(Object.values(fin.course).every((k) => k < 1e-6), `${nom}, ${geste} : ${JSON.stringify(fin.course)}`).toBe(true)
      expect(fin.recul).toBeLessThan(1e-6)
    }
  }
})
