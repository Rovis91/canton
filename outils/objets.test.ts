// Le décor du quartier et les armes (issue #40) relus sur le disque, sans navigateur : le catalogue, les modèles, les poses, les volumes, les gestes.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import * as THREE from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import style from '../src/style/style.json'
import { controler } from './style.ts'
import { ChargeurDeModeles, detasser } from '../src/objets/glb.ts'
import { avancer, dureeDuGeste, DUREES, mainGauche, poserMain, type GesteDeMain } from '../src/objets/armes.ts'
import { DEPART, lieuDe, ORDRE_DES_LIEUX, type Armes, type Fiche, type Quartier, type Trio, type Volume } from '../src/objets/donnees.ts'
import { HAUT_PARLEURS } from '../src/objets/hautParleurs.ts'
import { TAILLES } from '../src/partie/pose.ts'
import { MATERIAUX } from '../src/partie/decor.ts'
import { OBJETS, XIGUAN, retoucher } from '../src/partie/xiguan.ts'
import { caseDe, CASES, lireVues, marqueDuModele } from '../src/objets/vues.ts'
import { dessinerZones, ETALONNAGE, MASQUES, TEINTES } from '../src/style/matiere.ts'

const lire = (chemin: string) => readFileSync(new URL(`../${chemin}`, import.meta.url))
const json = <T>(chemin: string) => JSON.parse(lire(chemin).toString()) as T
const glb = (chemin: string) => {
  const o = lire(chemin)
  return new Promise<GLTF>((ok, echec) => new ChargeurDeModeles().parse(o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer, '', ok, echec))
}
const quartier = json<Quartier>('src/objets/modeles/quartier.json')
const armes = json<Armes>('src/objets/modeles/armes.json')
const mobiles = json<{ objets: Record<string, { triangles: number; volumes: Volume[] }>; fiches: Fiche[] }>('src/objets/modeles/mobiles.json')
const noms = Object.keys(quartier.objets)
const fiches = [...quartier.fiches, ...mobiles.fiches, ...armes.fiches]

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

function verifier(nom: string, g: THREE.BufferGeometry) {
  for (const a of ['uv', 'uv1', 'uv2', 'color']) expect(g.getAttribute(a), `${nom}.${a}`).toBeDefined()
  const [lumiere, rangs] = [g.getAttribute('uv1'), g.getAttribute('uv2')]
  for (let i = 0; i < rangs.count; i++) {
    if (rangs.getX(i) > MASQUES /* le rang de plus : les papiers */ || rangs.getY(i) >= TEINTES.length) throw new Error(`${nom} : matière ${rangs.getX(i)}, teinte ${rangs.getY(i)}`)
    if (Math.min(lumiere.getX(i), lumiere.getY(i)) < 0 || Math.max(lumiere.getX(i), lumiere.getY(i)) > 1) throw new Error(`${nom} : hors de son rectangle de lumière`)
  }
}

test('le quartier : chaque modèle est posé et porte ce que la page lit', async () => {
  const { scene } = await glb('src/objets/modeles/quartier.glb')
  expect(new Set(quartier.poses.map((p) => p[0])).size).toBe(noms.length)
  for (const nom of noms) {
    const g = (scene.getObjectByName(nom) as THREE.Mesh).geometry
    expect(g.index!.count / 3, nom).toBe(quartier.objets[nom]!.triangles)
    verifier(nom, g)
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

test('ce qui change en jeu : chaque modèle existe, à la bonne taille, et le quartier figé n’en garde aucun', async () => {
  const { scene } = await glb('src/objets/modeles/mobiles.glb')
  for (const [nom, { triangles }] of Object.entries(mobiles.objets)) {
    const g = (scene.getObjectByName(nom) as THREE.Mesh).geometry
    expect(g.index!.count / 3, nom).toBe(triangles)
    verifier(nom, g)
    expect(noms, nom).not.toContain(nom)
  }
  // Les places viennent du décor de la partie ; ici, on vérifie que ses volumes sont ceux des modèles, étirés dans la largeur seulement.
  const SORTES = { cloison: 'cloison', palissade: 'palissade', tas: 'tas-caisses' }
  for (const [nom, { taille }] of Object.entries(XIGUAN.emplacements!)) {
    const sorte = XIGUAN.cassables?.[nom]
    if (sorte === 'mobilier') continue // dessiné avec le quartier : src/objets/brancher.test.ts
    const v = mobiles.objets[sorte ? SORTES[sorte] : 'barricade']!.volumes[0]!
    expect([taille[1], Math.min(taille[0], taille[2])].map((c) => Math.round(c * 1000) / 1000), nom).toEqual([v.taille[1], v.taille[2]])
  }
  for (const [nom, { taille }] of Object.entries(XIGUAN.bidons!)) expect(taille, nom).toEqual(mobiles.objets.bidon!.volumes[0]!.taille)
  expect(mobiles.objets.mine!.volumes[0]!.taille).toEqual(TAILLES.mine)
  // Deux murs côte à côte se touchent ; les restes d'un kit gardent les pieds du joueur à découvert et débordent peu.
  const boite = (nom: string) => new THREE.Box3().setFromObject(scene.getObjectByName(nom)!, true)
  // Ce qui sert à fabriquer et à ouvrir a la taille que la partie lui donne (#103), et le décor laisse sa place nette (`NETS`, quartier.py).
  const nets = [...lire('outils/blender/decor/quartier.py').toString().match(/^NETS = (.*)$/m)![1]!.matchAll(/\(([\d.]+), ([\d.]+), ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number))
  for (const { centre: [x, , z] } of [XIGUAN.atelier!.volume, ...Object.values(XIGUAN.scelles!).map((s) => s.volume)]) expect(nets.some(([a, b, r]) => Math.hypot(x - a!, z - b!) < r!), `${x} ; ${z}`).toBe(true)
  const volume = (nom: string) => mobiles.objets[nom]!.volumes[0]!.taille
  expect(volume('atelier')).toEqual(XIGUAN.atelier!.volume.taille)
  for (const { sorte, volume: { taille } } of Object.values(XIGUAN.scelles!))
    for (const nom of sorte === 'porte' ? ['porte-fermee', 'porte-ouverte'] : ['egout-ferme', 'egout-ouvert']) expect(volume(nom), nom).toEqual(taille)
  for (const sorte of MATERIAUX) {
    const { min, max } = boite(`materiau-${sorte}`)
    expect(Math.max(max.x - min.x, max.z - min.z), sorte).toBeLessThanOrEqual(0.95)
    expect(max.y, `${sorte} : sans fanion, il tient sur une table`).toBeLessThan(0.8)
  }
  for (const nom of ['mur', 'mur-abime']) expect([boite(nom).min.x, boite(nom).max.x].map((x) => Math.round(x * 100) / 100), nom).toEqual([-1.5, 1.5])
  for (const nom of ['barricade-detruite', 'mur-detruit']) {
    expect(boite(nom).max.y, nom).toBeLessThan(0.2)
    expect(Math.max(-boite(nom).min.z, boite(nom).max.z), nom).toBeLessThan(0.75)
  }
  // La vigie (#74) : 1,50 m, pieds dans un cercle d'un mètre, posée au sol ; ses pièces mobiles tournent autour de l'origine ; des restes qu'on enjambe.
  for (const nom of ['tourelle-pied', 'tourelle-pied-abime', 'tourelle-detruite']) {
    const { min, max } = boite(nom)
    expect(Math.max(-min.x, max.x, -min.z, max.z), nom).toBeLessThan(0.6)
    expect(Math.abs(min.y), nom).toBeLessThan(0.01)
  }
  expect(boite('tourelle-detruite').max.y).toBeLessThan(0.3)
  const { pieces, bouche } = json<{ vigie: { pieces: Record<string, Trio>; bouche: Trio } }>('src/objets/modeles/mobiles.json').vigie
  expect(pieces['tourelle-tete']![1] + bouche[1]).toBeCloseTo(1.25)
  expect(pieces['tourelle-fourche']![1] + boite('tourelle-fourche').max.y).toBeCloseTo(1.5, 1)
  expect(boite('tourelle-tete').min.z).toBeCloseTo(bouche[2], 1)
  // Son poids, montée (#86) : le porteur la veut plus légère que la première (8 738).
  for (const etat of [['tourelle-pied', 'tourelle-fourche', 'tourelle-tete', 'tourelle-claquoir'], ['tourelle-pied-abime', 'tourelle-fourche-abimee', 'tourelle-tete', 'tourelle-claquoir'], ['tourelle-detruite']])
    expect(etat.reduce((n, nom) => n + mobiles.objets[nom]!.triangles, 0), etat[0]).toBeLessThanOrEqual(5000)
})

test('la liste rendue à la carte ne redit pas ses cassables', () => {
  const rendus = json<{ objet: string; min: Trio; size: Trio }[]>('outils/blender/decor/emplacements.json')
  expect(rendus.length).toBeGreaterThan(100)
  expect(rendus.map((r) => r.objet)).toContain('haut-parleur')
  for (const r of rendus) {
    expect(Object.keys(mobiles.objets), r.objet).not.toContain(r.objet)
    if (!process.env.VUES_EN_ATTENTE) expect(noms, `${r.objet} arrêterait le joueur sans se voir`).toContain(r.objet) // le décor neuf arrive avec sa lumière
    expect(Math.min(...r.size), r.objet).toBeGreaterThan(0)
    if (r.objet === 'poteau') expect(r.size[0], 'un poteau penché n’arrête pas dans le vide').toBeLessThan(0.6)
  }
  expect(rendus.filter((r) => r.objet === 'mailloches' && r.min[1] < 1.62 && r.min[1] + r.size[1] > 1.62 && r.min[0] < 66.5 && r.min[0] + r.size[0] > 66.5), 'sous la planche aux mailloches, une balle passe').toEqual([])
})

test('des fougères poussent dans les cases de la verrière tombée du marché', () => {
  const [, x, , z] = quartier.poses.find((p) => noms[p[0]!] === 'chassis-verriere')!
  expect(quartier.poses.filter((p) => noms[p[0]!] === 'fougere' && Math.abs(p[1]! - x!) < 1 && Math.abs(p[3]! - z!) < 1.7).length).toBeGreaterThanOrEqual(5)
})

test.skipIf(process.env.VUES_EN_ATTENTE)('cinq lampes allumées dans tout le quartier, pas une de plus', () => {
  const posees = quartier.poses.map((p) => noms[p[0]!]).filter((nom) => ['lampe-braise', 'balise', 'lampe-posee'].includes(nom!))
  expect(posees.sort()).toEqual(['balise', 'lampe-braise', 'lampe-braise', 'lampe-posee', 'lampe-posee'])
})

test('le décor et les armes tiennent le style commun', () => {
  expect(controler('decor', 'src/objets/modeles/quartier.glb').fautes).toEqual([])
  expect(controler('decor', 'src/objets/modeles/mobiles.glb').fautes).toEqual([])
  expect(controler('arme', 'src/objets/modeles/armes.glb').fautes).toEqual([])
  expect(controler('decor', 'src/objets/modeles/mains.glb').fautes).toEqual([])
  const poids = (...chemins: string[]) => chemins.reduce((s, c) => s + gzipSync(lire(c)).length, 0)
  expect(poids('src/style/images/couches.webp', 'src/style/images/reliefs.webp')).toBeLessThanOrEqual(style.budgets.matieres)
  expect(poids('src/objets/modeles/lumiere.webp', 'src/objets/modeles/sondes.webp')).toBeLessThanOrEqual(style.budgets.lumiere)
})

// Cotes des blocs du plan (carte E4, commit 8926c52) et des objets cassables qu'elle annonce : centre depuis le pied de l'objet, taille.
const BLOCS: [string, Trio, Trio][] = [
  ['caisses', [0, 0.85, 0], [4, 1.7, 3]], ['etal', [0, 0.65, 0], [6, 1.3, 3]], ['borne', [0, 0.5, 0], [0.8, 1, 0.8]], ['grue', [0, 7, 0], [1.2, 14, 1.2]], ['appui-panier', [0, 0.4, 0], [1, 0.8, 1]],
  ['banian', [0, 2.5, 0], [1, 5, 1]], ['arbre', [0, 2.5, 0], [1, 5, 1]],
  ...['cloison', 'cloison-abimee', 'palissade', 'palissade-abimee'].map((n): [string, Trio, Trio] => [n, [0, 1.5, 0], [6, 3, 0.4]]),
  ...['tas-caisses', 'tas-caisses-abime'].map((n): [string, Trio, Trio] => [n, [0, 0.6, 0], [2, 1.2, 2]]),
  ...['bidon', 'bidon-allume'].map((n): [string, Trio, Trio] => [n, [0, 0.45, 0], [0.6, 0.9, 0.6]]),
]
test('O3 : les volumes simples sont ceux du plan, à 5 cm près', () => {
  for (const [nom, centre, taille] of BLOCS) for (const k of [0, 1, 2]) {
    const v = (quartier.objets[nom] ?? mobiles.objets[nom])!.volumes[0]!
    expect(Math.abs(v.centre[k]! - centre[k]!), `${nom}, centre ${k}`).toBeLessThanOrEqual(0.05)
    expect(Math.abs(v.taille[k]! - taille[k]!), `${nom}, taille ${k}`).toBeLessThanOrEqual(0.05)
  }
  for (const nom of noms) for (const v of quartier.objets[nom]!.volumes) expect(Math.min(...v.taille), nom).toBeGreaterThan(0)
})

test('O5 : même sans aucune lumière, le ton final laisse 8 sur 255', () => {
  // La mesure sur capture est dans docs/recherche/mesures-objets.md ; ici, le voile constant du programme, aux deux bouts de la teinte.
  const voile = /e \+= mix\(vec3\(([^)]+)\), vec3\(([^)]+)\), vert\)/.exec(ETALONNAGE)!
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
    for (const piece of Object.keys(arme.pieces)) verifier(piece, (scene.getObjectByName(piece) as THREE.Mesh).geometry)
    for (const geste of ['tir', 'recharge'] as const) {
      const duree = DUREES[nom]![geste]
      const bouge = new Map<string, number>()
      for (let t = 0; t < duree; t += 1 / 240) for (const [p, k] of Object.entries(avancer(nom, arme, geste, t).course)) {
        expect(arme.pieces[p], p).toBeDefined()
        expect(k).toBeGreaterThanOrEqual(0)
        expect(k).toBeLessThanOrEqual(1)
        bouge.set(p, Math.max(bouge.get(p) ?? 0, k))
      }
      const attendues = nom !== 'chasse' ? (geste === 'tir' ? ['culasse'] : ['culasse', 'chargeur']) : geste === 'tir' ? ['detente'] : ['clef', 'canons', 'cartouches']
      for (const p of attendues) expect(bouge.get(`${nom}-${p}`), `${nom}, ${geste}, ${p}`).toBeGreaterThan(0.9)
      const fin = avancer(nom, arme, geste, duree)
      expect(Object.values(fin.course).every((k) => k < 1e-6), `${nom}, ${geste} : ${JSON.stringify(fin.course)}`).toBe(true)
      expect(fin.recul).toBeLessThan(1e-6)
      expect(fin.cartouche ?? 0).toBeLessThan(1e-6)
    }
    // La main gauche part, puis revient à sa place avant la fin de la recharge.
    const { recharge } = DUREES[nom]!
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => mainGauche(nom, (i / 100) * recharge))), nom).toBe(1)
    for (const t of [0, recharge]) expect(mainGauche(nom, t), nom).toBe(0)
  }
  const mains = (await glb('src/objets/modeles/mains.glb')).scene
  for (const nom of Object.keys(armes.armes)) for (const cote of ['droite', 'gauche']) verifier(`${nom}-${cote}`, (mains.getObjectByName(`${nom}-${cote}`) as THREE.Mesh).geometry)
})

test('un modèle tassé rend exactement ses nombres', () => {
  // Deux points (3 ; -2) puis (1 ; 300), en écarts : 3, -2 puis -2, +302 ; en zigzag : 6, 3 puis 3, 604 ; octets bas puis hauts, nombre par nombre.
  const entete = Buffer.from(JSON.stringify({ asset: { extras: { tasse: true } }, accessors: [{ bufferView: 0, componentType: 5122, count: 2, type: 'VEC2' }], bufferViews: [{}] }))
  const pleine = Buffer.concat([entete, Buffer.alloc(-entete.length & 3, ' ')])
  const tete = Buffer.alloc(20)
  tete.writeUInt32LE(pleine.length, 12)
  const fichier = new Uint8Array(Buffer.concat([tete, pleine, Buffer.alloc(8), Buffer.from([6, 3, 0, 0, 3, 604 & 255, 0, 604 >> 8])])).buffer
  expect([...new Int16Array(detasser(fichier).slice(28 + pleine.length))]).toEqual([3, -2, 1, 300])
})

test('le manche de la mailloche finit dans le poing : son bout ne se voit jamais', async () => {
  const mains = (await glb('src/objets/modeles/mains.glb')).scene
  expect(new THREE.Box3().setFromObject(mains.getObjectByName('mailloche')!).min.y).toBeGreaterThan(-0.028) // le gant se referme plus bas (mains.py, mailloche_droite)
})

test('les gestes d’une main : le bout de la manche ne se voit jamais, et la main sort du champ à la fin', () => {
  const COUDES = { coup: [0.15, -0.26, 0.4], gong: [0.15, -0.26, 0.4], grenade: [0.14, -0.3, 0.41] } as const // mains.py, poing
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 10)
  const vu = (geste: GesteDeMain, t: number, point: readonly [number, number, number], marge: number) => {
    const { place, tourne } = poserMain(geste, t)
    const p = new THREE.Vector3(...point).applyEuler(new THREE.Euler(...tourne)).add(new THREE.Vector3(...place))
    if (p.z > -0.05) return false
    p.applyMatrix4(camera.projectionMatrix)
    return Math.abs(p.x) < 1 + marge && Math.abs(p.y) < 1 + marge
  }
  for (const geste of ['coup', 'gong', 'grenade'] as const) {
    for (let t = 0; t <= dureeDuGeste(geste); t += 0.01) expect(vu(geste, t, COUDES[geste], 0), `${geste} à ${t.toFixed(2)} s`).toBe(false)
    expect(vu(geste, dureeDuGeste(geste), [0, 0, 0], 0), geste).toBe(false)
  }
})

test('chaque haut-parleur posé dans le quartier joue, du bout de son pavillon, celui de la place compris (#82)', () => {
  const attendus = [[72.89, 3.26, 17.81], [45.11, 5.08, 100.91], [46.51, 3.26, 43.19], [87.81, 3.26, 62.11]]
  const noms = Object.keys(quartier.objets)
  expect(quartier.poses.filter((p) => noms[p[0]]!.startsWith('haut-parleur'))).toHaveLength(attendus.length)
  expect(HAUT_PARLEURS.map((p) => p.map((v) => +v.toFixed(2)))).toEqual(attendus)
})

// Hors de `main`, le hook laisse le décor attendre son calcul (docs/WORKFLOW.md, « Quel contrôle »).
test.skipIf(process.env.VUES_EN_ATTENTE)('la liste de ce qui se voit est celle de ce décor (sinon : npm run lumiere), et du départ elle écarte une bonne part du quartier', () => {
  const lu = lire('src/objets/modeles/vues.bin')
  expect(lu.readUInt32LE(4), 'le modèle du quartier ou les sols ont changé').toBe(marqueDuModele(lire('src/objets/modeles/quartier.glb'), XIGUAN.paves))
  const voit = lireVues(lu.buffer.slice(lu.byteOffset, lu.byteOffset + lu.byteLength) as ArrayBuffer)
  expect(voit).not.toBeNull()
  // Sauté de la terrasse vers le quai, l'œil est encore haut et déjà dehors : tout se dessine.
  expect(quartier.poses.every((_, i) => voit!(caseDe(58.5, 5.4, 16.35), i))).toBe(true)
  expect(caseDe(54.72, 5.39, 18.3)).toBe(-1)
  const { x, z } = XIGUAN.depart
  const fixes = quartier.poses.slice(0, quartier.papiers)
  // Les pièces légères se dessinent toujours : seules les autres disent ce que la liste écarte (39 % d'entre elles se voient du départ, le 2026-12-28).
  const triangles = Object.values(quartier.objets).map((o) => o.triangles)
  const lourdes = fixes.flatMap((p, i) => (triangles[p[0]!]! > CASES.leger ? [i] : []))
  const vues = lourdes.filter((i) => voit!(caseDe(x, 1.65, z), i)).length
  expect(vues).toBeGreaterThan(200)
  expect(vues).toBeLessThan(lourdes.length * 0.42)
})

test('le plan que lit Blender est celui du jeu : ni pont tombé encore dessiné, ni éboulement invisible', () => {
  const rond = (v: number) => Math.round(v * 1e4) / 1e4
  const blocs = (liste: { id: string; min: number[]; size: number[] }[]) => new Map(liste.map(({ id, min, size }) => [id, [...min, ...size].map(rond).join()]))
  const dessines = blocs(json<{ blocs: { id: string; min: number[]; size: number[] }[] }>('outils/blender/decor/quartier.json').blocs)
  const objets = new Set(OBJETS.map((o) => o.id))
  expect(dessines).toEqual(blocs(retoucher(json<Parameters<typeof retoucher>[0]>('docs/carte/Xiguan.json')).parts.filter((b) => !objets.has(b.id))))
})
