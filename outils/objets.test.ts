// Le premier lot d'objets 3D (issue #40) relu sur le disque, sans navigateur : la liste, les fiches de la page, les modèles, les volumes.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { ETATS, FICHES, SOL, type Etat, type Maquette } from '../src/objets/donnees.ts'

const lire = (chemin: string) => readFileSync(new URL(`../${chemin}`, import.meta.url))
const maquette = (etat: Etat) => JSON.parse(lire(`src/objets/modeles/pose-${etat}.json`).toString()) as Maquette
const modeles = (etat: Etat) => {
  const o = lire(`src/objets/modeles/objets-${etat}.glb`)
  return new Promise<GLTF>((ok, echec) => new GLTFLoader().parse(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer, '', ok, echec))
}
const couches = (JSON.parse(lire('src/objets/images/couches.json').toString()) as { couches: unknown[] }).couches.length

test('O1 : une fiche par ligne de la liste, dans le même ordre, même époque', () => {
  const lignes = lire('docs/OBJETS_3D.md').toString().split('\n').filter((l) => /^\| (?!Quoi|---)/.test(l)).map((l) => l.split('|').map((c) => c.trim()))
  expect(lignes.length).toBe(FICHES.length)
  for (const [i, f] of FICHES.entries()) {
    // Le nom de la fiche peut abréger celui de la liste (« Étal de poissonnier, ses couteaux… ») : le premier mot suffit à l'ordre.
    expect(lignes[i]![1]!.split(/[ ,]/)[0], f.nom).toBe(f.nom.replace('Pile de caisses', 'Pile').split(/[ ,]/)[0])
    expect(lignes[i]![3]!.toLowerCase(), f.nom).toBe(f.temps)
  }
})

test.each(ETATS)('état « %s » : chaque objet fabriqué est posé et a sa fiche, le modèle porte ce que la page lit', async (etat) => {
  const m = maquette(etat)
  const noms = Object.keys(m.objets).sort()
  expect([...new Set([...FICHES.flatMap((f) => f.modeles), ...SOL])].sort()).toEqual(noms)
  expect([...new Set(m.poses.map((p) => p.objet))].sort()).toEqual(noms)
  const { scene } = await modeles(etat)
  for (const nom of noms) {
    const g = (scene.getObjectByName(nom) as THREE.Mesh).geometry
    expect((g.index?.count ?? g.getAttribute('position').count) / 3, nom).toBe(m.objets[nom]!.triangles)
    for (const a of ['uv', 'uv1', 'uv2', 'color']) expect(g.getAttribute(a), `${nom}.${a}`).toBeDefined()
    const [lumiere, rangs] = [g.getAttribute('uv1'), g.getAttribute('uv2')]
    for (let i = 0; i < rangs.count; i++) {
      // Même lecture que src/objets/matiere.ts : rang de matière, rang de teinte (l'export a retourné le second nombre).
      const [couche, teinte] = [Math.round(rangs.getX(i)), Math.floor(1 - rangs.getY(i) + 0.004)]
      if (couche < 0 || couche >= couches || teinte < 0 || teinte >= m.teintes.length) throw new Error(`${nom} : matière ${couche}, teinte ${teinte}`)
      if (Math.min(lumiere.getX(i), lumiere.getY(i)) < -1e-3 || Math.max(lumiere.getX(i), lumiere.getY(i)) > 1.001) throw new Error(`${nom} : hors de son rectangle de lumière`)
    }
  }
  // Deux poses ne partagent aucun pixel de lumière.
  for (const [i, { rect: a }] of m.poses.entries()) {
    expect(Math.min(a[0], a[1], 1 - a[0] - a[2], 1 - a[1] - a[3])).toBeGreaterThanOrEqual(-1e-5)
    for (const { rect: b } of m.poses.slice(i + 1)) if (a[0] + a[2] > b[0] + 1e-5 && b[0] + b[2] > a[0] + 1e-5 && a[1] + a[3] > b[1] + 1e-5 && b[1] + b[3] > a[1] + 1e-5) throw new Error(`rectangles ${a} et ${b}`)
  }
})

// Cotes des blocs du plan : docs/carte/Xiguan.json et src/partie/xiguan.ts, commit 9b1ba55 (tableau de l'issue #40). Centre depuis le
// pied de l'objet, taille.
type Trio = [number, number, number]
const BLOCS: [string, number, Trio, Trio][] = [
  ['caisses', 0, [0, 0.85, 0], [4, 1.7, 3]], ['etal', 0, [0, 0.65, 0], [6, 1.3, 3]], ['borne', 0, [0, 0.5, 0], [0.8, 1, 0.8]],
  ['grue', 0, [0, 7, 0], [1.2, 14, 1.2]], ['grue', 1, [0, 13.5, -4], [0.8, 1, 14]],
  ['passerelle', 0, [0, 4.34, 0], [2, 0.32, 6]], ['passerelle', 1, [0, 5.025, -2.9], [2, 1.05, 0.2]], ['passerelle', 2, [0, 5.025, 2.9], [2, 1.05, 0.2]],
]
/** Murs du plan : 0,42 m d'épaisseur ; 4,18 m de haut au rez-de-chaussée, 3,4 m à l'étage, posé à 4,5 m. */
const [EPAISSEUR, ETAGE, MUR_ETAGE] = [0.42, 4.5, 3.4]
/** Objets sans corps solide : câble, fils, herbes, lianes. */
const SANS_VOLUME = ['cable', 'fils', 'herbe', 'fougere', 'liane']
test.each(ETATS)('O3, état « %s » : volumes simples, ceux du plan à 5 cm près', (etat) => {
  const { objets } = maquette(etat)
  for (const [nom, { volumes }] of Object.entries(objets)) {
    expect(volumes.length > 0, nom).toBe(!SANS_VOLUME.includes(nom))
    for (const v of volumes) expect(Math.min(...v.taille), nom).toBeGreaterThan(0)
  }
  for (const [nom, i, centre, taille] of BLOCS) for (const k of [0, 1, 2]) {
    expect(Math.abs(objets[nom]!.volumes[i]!.centre[k]! - centre[k]!), `${nom} ${i}, centre`).toBeLessThanOrEqual(0.05)
    expect(Math.abs(objets[nom]!.volumes[i]!.taille[k]! - taille[k]!), `${nom} ${i}, taille`).toBeLessThanOrEqual(0.05)
  }
  for (const nom of ['travee-planches', 'travee-porte', 'travee-ouverte']) {
    const murs = objets[nom]!.volumes.filter((v) => v.centre[1] < ETAGE && Math.abs(v.centre[2] + 3.21) < 0.3)
    expect(murs.length, nom).toBe(3)
    for (const v of murs) expect(Math.abs(v.taille[2] - EPAISSEUR), nom).toBeLessThanOrEqual(0.05)
    const hauts = objets[nom]!.volumes.filter((v) => v.centre[1] > ETAGE)
    expect(hauts.length, nom).toBeGreaterThan(0)
    for (const v of hauts) {
      expect(v.centre[1] + v.taille[1] / 2, nom).toBeLessThanOrEqual(ETAGE + MUR_ETAGE + 0.05)
      expect(Math.min(v.taille[0], v.taille[2]), nom).toBeLessThanOrEqual(EPAISSEUR + 0.05)
    }
  }
})

test('O5 : même sans aucune lumière, le ton final laisse 8 sur 255', () => {
  // La mesure sur capture est dans docs/recherche/mesures-objets.md ; ici, le voile constant du programme, aux deux bouts de la teinte.
  const voile = /e \+= mix\(vec3\(([^)]+)\), vec3\(([^)]+)\), vert\)/.exec(lire('src/objets/matiere.ts').toString())!
  for (const v of voile.slice(1)) {
    const [r, g, b] = v.split(',').map(Number)
    expect((0.2126 * r! + 0.7152 * (g ?? r!) + 0.0722 * (b ?? r!)) * 12.92 * 255).toBeGreaterThan(8)
  }
})

test('la destruction change la géométrie', () => {
  const t = ETATS.map((e) => lire(`src/objets/modeles/objets-${e}.glb`))
  expect(t[0]!.equals(t[1]!) || t[1]!.equals(t[2]!)).toBe(false)
})
