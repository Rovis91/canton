// L'entrée du décor dans le jeu, avec les vrais modèles et une carte graphique factice : ce que la partie dit se retrouve-t-il dans la scène ?
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { beforeAll, expect, test, vi } from 'vitest'
import type { ImageDuJeu, Module, Socle } from '../jeu/modules.ts'
import { CONTENUS, type Contenu } from '../partie/caisses.ts'
import type { Volume } from '../partie/decor.ts'
import { creerPartie, type Etat, type Evenement } from '../partie/partie.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { NOMBRE } from './effets.ts'
import { NOMBRE_BRULURES, NOMBRE_MARES, NOMBRE_TRACES } from './traces.ts'
import { reglages } from '../style/matiere.ts'
import { qualite } from './quartier.ts'

vi.mock('../style/images.ts', () => {
  const image = {}
  const moyennes = new Proxy({}, { get: () => [1, 1, 1] })
  return { chargerCouches: async () => ({ couches: image, moyennes }), chargerLumiere: async () => image, chargerPapiers: async () => image, mesurerJour: () => () => 0.5, chargerSondes: async (_: string, grille: object) => ({ ...grille, image }) }
})
const MODELES = import.meta.glob<string>('./modeles/*.glb', { query: '?url&inline', import: 'default', eager: true })
let refuse = ''
GLTFLoader.prototype.loadAsync = async function (this: GLTFLoader, url: string) {
  const nom = /(quartier|mobiles|armes|mains)[^/]*$/.exec(url)![1]!
  if (nom === refuse) throw new Error(`refusé : ${nom}`)
  const o = Uint8Array.from(atob(MODELES[`./modeles/${nom}.glb`]!.split(',')[1]!), (c) => c.charCodeAt(0))
  return new Promise((ok, echec) => this.parse(o.buffer, '', ok, echec))
}
const dessin = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })
vi.stubGlobal('document', { createElement: () => ({ getContext: () => dessin }) })
const moteur = {
  capabilities: { getMaxAnisotropy: () => 4 }, coordinateSystem: THREE.WebGLCoordinateSystem, compileAsync: async () => {}, getContext: () => ({ depthRange() {} }),
  domElement: { addEventListener() {} }, render() {}, getRenderTarget: () => null, setRenderTarget() {}, getDrawingBufferSize: (v: THREE.Vector2) => v.set(1000, 800),
} as unknown as THREE.WebGLRenderer

let depart: Etat
beforeAll(async () => {
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true })
  depart = structuredClone(partie.etat)
  partie.liberer()
})
async function monde() {
  const { brancher } = await import('./brancher.ts')
  const [scene, camera] = [new THREE.Scene(), new THREE.PerspectiveCamera(75, 1, 0.05, 420)]
  scene.add(camera)
  return { scene, camera, monter: () => brancher({ scene, camera, moteur, decor: XIGUAN } satisfies Socle) }
}
function montrer(module: Module, etat: Etat, images: number, plus: Partial<ImageDuJeu> = {}) {
  for (let i = 0; i < images; i++) module.image!({ avant: { joueur: etat.joueur, ennemis: [] }, etat, part: 1, vue: { lacet: 0, tangage: 0 } as ImageDuJeu['vue'], ecoule: 1 / 60, mains: true, ...plus })
}
/** Où sont les pièces de ce qui a cédé. */
const pieces = (scene: THREE.Scene) => {
  const lot = scene.getObjectByName('debris') as THREE.BatchedMesh
  const lieux: THREE.Vector3[] = []
  for (let i = 0; i < lot.maxInstanceCount; i++) try { lieux.push(new THREE.Vector3().setFromMatrixPosition(lot.getMatrixAt(i, new THREE.Matrix4()))) } catch { /* place libre */ }
  return lieux
}
const auPlusHaut = (scene: THREE.Scene) => Math.max(...pieces(scene).map((p) => p.y))
const vus = (racine: THREE.Object3D) => {
  let n = 0
  racine.traverseVisible((o) => void ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite ? n++ : 0))
  return n
}

test('un fichier refusé : rien n’entre dans la scène', { tags: ['long'], timeout: 60_000 }, async () => {
  for (refuse of ['quartier', 'mobiles', 'armes', 'mains']) {
    const { scene, camera, monter } = await monde()
    await expect(monter()).rejects.toThrow(refuse)
    await new Promise((r) => setTimeout(r, 300)) // les autres fichiers finissent d'arriver
    expect(scene.children, refuse).toEqual([camera])
  }
  refuse = ''
})

test('l’arme : absente pendant l’ouverture, en main ensuite, éteinte et rangée à la mort', async () => {
  const { camera, monter } = await monde()
  const module = await monter()
  const etat = structuredClone(depart)
  montrer(module, etat, 60, { mains: false })
  expect(vus(camera)).toBe(0)
  montrer(module, etat, 60)
  const rangee = vus(camera)
  expect(rangee).toBeGreaterThan(0)
  module.evenement!({ type: 'tir' }, etat)
  montrer(module, etat, 1)
  expect(vus(camera)).toBe(rangee + 1) // l'éclair
  expect(reglages.lampe.value).toBeGreaterThan(0)
  montrer(module, { ...etat, finie: true }, 5, { ecoule: 0 })
  expect(vus(camera)).toBe(0)
  expect(reglages.lampe.value).toBe(0)
}, 60_000)

test('la barricade en main se voit en blanc, en rouge si elle est refusée ; posée, elle est là, tournée comme elle, et une autre partie l’oublie', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const volume: Volume = { centre: [60.5, 1.5, 13.5], taille: [3, 3, 0.4], lacet: Math.PI / 12 }
  montrer(module, depart, 1)
  const fantome = scene.getObjectByName('fantome')!
  const [avant, enPlace] = [vus(scene), () => scene.getObjectsByProperty('name', 'barricade').filter((o) => o.visible && o.parent !== fantome && o.parent!.position.x === 60.5)]
  expect([fantome.visible, enPlace().length]).toEqual([false, 0])
  const teinte = () => ((fantome.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms['teinte']!.value.toArray()
  montrer(module, { ...depart, apercu: { sorte: 'barricade', volume, refus: null } }, 1)
  expect([fantome.visible, fantome.rotation.y, teinte()]).toEqual([true, Math.PI / 12, [1, 1, 1]])
  montrer(module, { ...depart, apercu: { sorte: 'mur', volume, refus: 'encombre' } }, 1)
  expect(fantome.children.filter((o) => o.visible).map((o) => o.name)).toEqual(['mur'])
  expect(teinte()[1]).toBeLessThan(0.5)
  const posee = { nom: 'pose-1', volume, solidite: 100, etat: 'intacte' as const, touche: false, posee: true as const }
  montrer(module, { ...depart, emplacements: [...depart.emplacements, posee] }, 2)
  expect([fantome.visible, enPlace().length, enPlace()[0]!.parent!.rotation.y, enPlace()[0]!.parent!.scale.x]).toEqual([false, 1, Math.PI / 12, 1])
  module.evenement!({ type: 'chute', emplacement: 'pose-1' }, { ...depart, emplacements: [...depart.emplacements, posee] })
  // Abattue, ses planches tombent une à une de là où elles étaient, et restent au sol.
  const abattue = { ...depart, emplacements: [...depart.emplacements, { ...posee, solidite: 0, etat: 'vide' as const }] }
  montrer(module, abattue, 1)
  const [naissance, combien] = [auPlusHaut(scene), pieces(scene).length]
  expect([combien > 15, naissance > 2, enPlace().length]).toEqual([true, true, 0])
  montrer(module, abattue, 480)
  expect([pieces(scene).length, auPlusHaut(scene) < 1.7]).toEqual([combien, true])
  for (const p of pieces(scene)) expect([p.y > -0.05, Math.hypot(p.x - 60.5, p.z - 13.5) < 4]).toEqual([true, true])
  // Détruite, elle laisse ses planches et sa tache d'ombre ; un mur montre un mur.
  const mur = { ...posee, nom: 'pose-2', volume: { ...volume, centre: [66.5, 1.5, 13.5] as Volume['centre'] }, sorte: 'mur' as const }
  montrer(module, { ...depart, emplacements: [...depart.emplacements, { ...posee, solidite: 0, etat: 'vide' as const }, mur] }, 120)
  const visibles = (x: number) => scene.getObjectsByProperty('visible', true).filter((o) => o.parent?.visible && o.parent.name !== 'fantome' && o.parent.position.x === x && (o as THREE.Mesh).isMesh).map((o) => o.name).sort()
  expect([visibles(60.5), visibles(66.5)]).toEqual([['', 'barricade-detruite'], ['', 'mur']])
  // Démonté, le mur quitte l'état : il n'en reste rien, et le remonter le montre à nouveau.
  montrer(module, { ...depart, emplacements: [...depart.emplacements, { ...posee, solidite: 0, etat: 'vide' as const }] }, 1)
  expect([visibles(60.5), visibles(66.5)]).toEqual([['', 'barricade-detruite'], []])
  montrer(module, { ...depart, emplacements: [...depart.emplacements, mur] }, 1)
  expect([visibles(60.5), visibles(66.5)]).toEqual([[], ['', 'mur']])
  module.nouvellePartie!()
  montrer(module, depart, 1)
  expect([enPlace().length, vus(scene)]).toEqual([0, avant])
}, 60_000)

test('les barbelés : en main, posés, usés à mi-course, puis à plat ; une autre partie les oublie', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  expect(module.remplace).toContain('barbeles')
  const fantome = scene.getObjectByName('fantome')!
  const vus = () => scene.getObjectsByProperty('visible', true).filter((o) => o.name.startsWith('barbeles') && o.parent !== fantome).map((o) => [o.name, o.parent!.position.x])
  montrer(module, { ...depart, apercu: { sorte: 'barbele', volume: { centre: [60, 0.5, 12], taille: [3, 1, 1], lacet: 0.3 }, refus: null } }, 1)
  expect([fantome.visible, fantome.scale.x, fantome.rotation.y, fantome.children.filter((o) => o.visible).map((o) => o.name), vus()]).toEqual([true, 1, 0.3, ['barbeles'], []])
  const kit = (n: number, reste: number) => ({ nom: `barbele-${n}`, x: 50 + n, z: 12, pieds: 0, lacet: 0, reste })
  montrer(module, { ...depart, barbeles: [kit(1, 1), kit(2, 0.5)] }, 1)
  expect([fantome.visible, vus()]).toEqual([false, [['barbeles', 51], ['barbeles-abimes', 52]]])
  montrer(module, { ...depart, barbeles: [kit(1, 0.4)] }, 1)
  expect(vus()).toEqual([['barbeles-abimes', 51], ['barbeles-detruits', 52]])
  // Quarante debout se voient tous, celui qui est à plat aussi ; écrasés à leur tour, seuls les vingt-quatre derniers restent.
  const beaucoup = [kit(1, 0.4), ...Array.from({ length: 39 }, (_, i) => kit(i + 3, 1))]
  montrer(module, { ...depart, barbeles: beaucoup }, 3)
  expect([vus().length, vus().some(([, x]) => x === 52)]).toEqual([41, true])
  montrer(module, depart, 1)
  montrer(module, { ...depart, barbeles: Array.from({ length: 20 }, (_, i) => kit(i + 60, 1)) }, 1)
  expect([vus().length, vus().filter(([nom]) => nom === 'barbeles').length, vus().some(([, x]) => x === 52)]).toEqual([44, 20, false])
  module.nouvellePartie!()
  montrer(module, depart, 1)
  expect(vus()).toEqual([])
}, 60_000)

test('la mine : en main, posée, son signal avant de sauter, puis plus rien ; une autre partie l’oublie', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  expect(module.remplace).toContain('mines') // sinon le disque de secours reste à la même place
  const fantome = scene.getObjectByName('fantome')!
  const vues = () => scene.getObjectsByProperty('name', 'mine').filter((o) => o.parent !== fantome && o.parent!.visible).map((o) => o.parent!)
  const mine = { nom: 'mine-1', x: 60, z: 12, pieds: 4.5, armee: 60, saute: null as number | null }
  const signale = (g: THREE.Object3D) => g.children.some((o) => (o as THREE.Sprite).isSprite && o.visible)
  montrer(module, { ...depart, apercu: { sorte: 'mine', volume: { centre: [60, 0.06, 12], taille: [0.4, 0.12, 0.4] }, refus: null } }, 1)
  expect([fantome.visible, fantome.scale.x, fantome.children.filter((o) => o.visible).map((o) => o.name), vues().length]).toEqual([true, 1, ['mine'], 0])
  montrer(module, { ...depart, mines: [mine, { ...mine, nom: 'mine-2', x: 63 }] }, 1)
  expect([fantome.visible, vues().map((g) => [g.position.toArray(), signale(g)])]).toEqual([false, [[[60, 4.5, 12], false], [[63, 4.5, 12], false]]])
  montrer(module, { ...depart, mines: [mine, { ...mine, nom: 'mine-2', x: 63, saute: 90 }] }, 1)
  expect(vues().map(signale)).toEqual([false, true])
  montrer(module, { ...depart, mines: [{ ...mine, saute: 90 }, { ...mine, nom: 'mine-2', x: 63 }] }, 1)
  expect(vues().map(signale)).toEqual([true, false])
  // La première partie, la seconde prend son rang : elle garde sa place et son signal à elle.
  montrer(module, { ...depart, mines: [{ ...mine, nom: 'mine-2', x: 63 }] }, 1)
  expect(vues().map((g) => [g.position.x, signale(g)])).toEqual([[63, false]])
  module.nouvellePartie!()
  montrer(module, depart, 1)
  expect(vues().length).toBe(0)
}, 60_000)

test('la caisse scellée : ses scellés partent et son couvercle se rabat quand elle s’ouvre ; à la partie suivante, elle est scellée de nouveau', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const caisse = { nom: 'caisse-1', volume: { centre: [12, 4.8, 50], taille: [1.1, 0.6, 0.6], lacet: 0.5 } satisfies Volume, ouverte: false, force: 0, contenu: 'munitions' as const, reste: 1 }
  const avec = (plus: object) => ({ ...depart, caisses: [{ ...caisse, ...plus }] })
  const lire = () => {
    const [couvercle, scelles] = ['caisse-munitions-couvercle', 'caisse-munitions-scelles'].map((nom) => scene.getObjectsByProperty('name', nom)) as [THREE.Object3D[], THREE.Object3D[]]
    return { combien: couvercle.length, groupe: couvercle[0]!.parent!.parent!, leve: -couvercle[0]!.parent!.rotation.x, scellee: scelles[0]!.visible, scelles: scelles[0]!.getWorldPosition(new THREE.Vector3()) }
  }
  montrer(module, avec({}), 2)
  expect(lire()).toMatchObject({ combien: 1, scellee: true })
  expect(lire().leve).toBeCloseTo(0)
  expect([lire().groupe.position.toArray(), lire().groupe.rotation.y]).toEqual([[12, 4.5, 50], 0.5])
  expect(lire().scelles.distanceTo(new THREE.Vector3(12, 4.5, 50))).toBeLessThan(1e-6) // les bandes, faites dans le repère de la caisse
  montrer(module, avec({ force: 0.8 }), 5)
  expect(lire().leve).toBeGreaterThan(0)
  expect(lire().leve).toBeLessThan(0.05)
  montrer(module, avec({ ouverte: true }), 6)
  expect(lire().scellee).toBe(false)
  expect(lire().leve).toBeLessThan(1.5)
  montrer(module, avec({ ouverte: true }), 60)
  expect(lire().leve).toBeCloseTo(1.6)
  module.nouvellePartie!()
  montrer(module, { ...depart, caisses: [] }, 1)
  expect(scene.getObjectsByProperty('name', 'caisse-munitions-couvercle')).toEqual([])
  montrer(module, avec({}), 1)
  expect(lire()).toMatchObject({ combien: 1, scellee: true })
  expect(lire().leve).toBeCloseTo(0)
  // La caisse à grenades n'en montre qu'une (grenades_contenu, mobiles.py) : à refaire si elle en donne plus.
  expect(CONTENUS.grenades).toBe(1)
  // À chaque contenu sa caisse, et elle seule, la même pour grenades et mine ; il se voit une fois ouverte, tant qu'il en reste.
  for (const contenu of Object.keys(CONTENUS) as Contenu[]) {
    const vus = () => { const l: string[] = []; scene.traverseVisible((o) => void (o.name.startsWith('caisse-') && l.push(o.name))); return l.sort() }
    const [corps, couvercle, contenue, bandes] = ['', '-couvercle', '-contenu', '-scelles'].map((quoi) => `caisse-${contenu === 'mine' ? 'grenades' : contenu}${quoi}`) as [string, string, string, string]
    const dedans = contenu === 'mine' ? 'caisse-grenades-mine' : contenue
    module.nouvellePartie!()
    montrer(module, avec({ contenu, reste: CONTENUS[contenu] }), 1)
    expect(vus()).toEqual([corps, couvercle, bandes])
    montrer(module, avec({ contenu, ouverte: true, reste: CONTENUS[contenu] / 2 }), 1)
    expect(vus()).toEqual([corps, dedans, couvercle].sort())
    montrer(module, avec({ contenu, ouverte: true, reste: 0 }), 1)
    expect(vus()).toEqual([corps, couvercle])
  }
}, 60_000)

test('l’horloge part de sept heures et quart à chaque partie, et sa grande aiguille des secondes avance dans le bon sens', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const tours = () => ['heures', 'minutes', 'secondes'].map((nom) => +(-scene.getObjectByName(`horloge-${nom}`)!.rotation.z / (2 * Math.PI)).toFixed(4) + 0)
  montrer(module, depart, 1)
  expect(tours()).toEqual([0.6042, 0.25, 0])
  montrer(module, depart, 5 * 60)
  expect(tours()).toEqual([0.6043, 0.2514, 0.0833])
  module.nouvellePartie!()
  montrer(module, depart, 1)
  expect(tours()).toEqual([0.6042, 0.25, 0])
}, 60_000)

test('l’ombre au soleil : refaite quand une pièce arrive, se pose, tombe ou s’en va, et jamais autrement', async () => {
  const { monter } = await monde()
  const module = await monter()
  const prises: number[] = []
  const dessiner = vi.spyOn(moteur, 'render').mockImplementation((scene) => {
    if ((scene as THREE.Scene).overrideMaterial) prises.push(scene.children.length)
  })
  const mur = { nom: 'pose-1', sorte: 'mur' as const, volume: { centre: [60, 1.5, 12], taille: [3, 3, 0.4], lacet: 0.4 } satisfies Volume, solidite: 100, etat: 'intacte' as const, touche: false, posee: true as const }
  const avec = (etat: 'intacte' | 'abimee' | 'vide'): Etat => ({ ...depart, emplacements: [...depart.emplacements, { ...mur, etat }] })
  const faites = () => prises.splice(0)
  // Avec elles, les rues qui ne s'ouvrent jamais.
  montrer(module, depart, 30)
  const n = faites()[0]!
  expect(n).toBeGreaterThanOrEqual(depart.emplacements.filter((e) => e.cassable !== 'mobilier').length) // lui est dans le quartier
  for (const etat of [avec('intacte'), avec('abimee'), avec('vide'), depart]) montrer(module, etat, 30)
  expect(faites()).toEqual([n + 1, n + 1, n, n])
  module.nouvellePartie!()
  montrer(module, depart, 30)
  expect(faites()).toEqual([n])
  // La tourelle compte plusieurs morceaux ; déplacée, haussée ou tournée, son ombre la suit.
  for (const [y, lacet] of [[0.75, 0], [1.65, 0], [1.65, 0.4]] as const) montrer(module, { ...depart, emplacements: [...depart.emplacements, { ...mur, sorte: 'tourelle', volume: { centre: [60, y, 12], taille: [1, 1.5, 1], lacet } }] } as unknown as Etat, 30)
  expect(faites()).toEqual(Array(3).fill(n + 4))
  dessiner.mockRestore()
}, 60_000)

test('la vigie : elle regarde où la partie le dit, son claquoir presse quand on approche, elle se déplace, et détruite elle ne laisse que ses restes', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const volume: Volume = { centre: [60.5, 0.75, 13.5], taille: [1, 1.5, 1], lacet: 0.4 }
  const posee = { nom: 'pose-1', sorte: 'tourelle' as const, volume, solidite: 100, etat: 'intacte' as const, touche: false, posee: true as const, regard: { lacet: Math.PI / 2, tangage: 0.5 }, proche: null as number | null }
  const avec = (plus: object) => ({ ...depart, emplacements: [...depart.emplacements, { ...posee, ...plus }] })
  const vues = (nom: string) => scene.getObjectsByProperty('name', nom).filter((o) => {
    let vu = true
    for (let p: THREE.Object3D | null = o; p; p = p.parent) vu &&= p.visible
    return vu && (o as THREE.Mesh).isMesh
  })
  montrer(module, { ...depart, apercu: { volume, refus: null, sorte: 'tourelle' } }, 1)
  expect(['tourelle-pied', 'tourelle-tete', 'barricade'].map((n) => vues(n).some((o) => ((o as THREE.Mesh).material as THREE.Material).transparent))).toEqual([true, true, false])
  montrer(module, avec({}), 2)
  // Le canon est modelé vers -z : un quart de tour à gauche le met vers -x, son pied tourné ou non.
  const tete = vues('tourelle-tete')[0]!
  tete.updateWorldMatrix(true, false)
  const vise = (o: THREE.Object3D) => new THREE.Vector3(0, 0, -1).transformDirection(o.matrixWorld).toArray().map((c) => Math.round(c * 100) / 100 + 0)
  expect(vise(tete)).toEqual([-0.88, 0.48, 0])
  const coups = (proche: number | null) => {
    let [n, avant] = [0, 0]
    for (let i = 0; i < 240; i++) {
      montrer(module, avec({ proche }), 1)
      const lame = vues('tourelle-claquoir')[0]!.parent!.rotation.x
      if (lame > 0.01 && avant <= 0.01) n++
      avant = lame
    }
    return n
  }
  expect(coups(null)).toBeLessThanOrEqual(3)
  expect(coups(3)).toBeGreaterThan(20)
  montrer(module, avec({ volume: { ...volume, centre: [50, 0.75, 13.5] } }), 1)
  expect(vues('tourelle-pied')[0]!.getWorldPosition(new THREE.Vector3()).x).toBe(50)
  const eclair = () => vues('tourelle-tete')[0]!.parent!.children.some((o) => (o as THREE.Sprite).isSprite && o.visible)
  expect(eclair()).toBe(false)
  module.evenement!({ type: 'tirTourelle', emplacement: 'pose-1' }, avec({}))
  montrer(module, avec({}), 1)
  expect(eclair()).toBe(true)
  montrer(module, avec({}), 30)
  expect(eclair()).toBe(false)
  montrer(module, avec({ etat: 'abimee' }), 1)
  expect(['tourelle-fourche', 'tourelle-fourche-abimee', 'tourelle-pied-abime'].map((n) => vues(n).length)).toEqual([0, 1, 1])
  const penchee = vues('tourelle-tete')[0]!
  penchee.updateWorldMatrix(true, false)
  expect(vise(penchee)).toEqual([-0.88, 0.48, 0]) // elle penche, mais vise toujours juste
  expect(new THREE.Vector3(0, 1, 0).transformDirection(penchee.parent!.parent!.matrixWorld).y).toBeLessThan(0.97)
  montrer(module, avec({ etat: 'vide', solidite: 0 }), 120)
  expect(['tourelle-pied-abime', 'tourelle-fourche-abimee', 'tourelle-detruite'].map((n) => vues(n).length)).toEqual([0, 0, 1])
}, 60_000)

test('les trous de balle partent avec le cassable qui les portait, les autres restent', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const nom = Object.keys(XIGUAN.cassables!)[0]!
  const { centre } = XIGUAN.emplacements![nom]!
  module.evenement!({ type: 'impact', point: centre }, depart)
  module.evenement!({ type: 'impact', point: [centre[0] + 9, 1, centre[2]] }, depart)
  const points = scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points
  const trous = () => Array.from({ length: NOMBRE }, (_, i) => points.geometry.getAttribute('cours').getY(i)).filter((vie) => vie === 20).length
  expect(trous()).toBe(2)
  module.evenement!({ type: 'chute', emplacement: nom }, depart)
  expect(trous()).toBe(1)
}, 60_000)

test('un ennemi touché saigne : une tache par ennemi et par tir, non par plomb, devant lui même d’un coup, un nombre borné, et une autre partie les efface', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const { x, z } = XIGUAN.depart
  const touche = (ennemi: number, dx = 0, dz = 0) => module.evenement!({ type: 'touche', ennemi, sorte: 'goule', zone: 'buste', point: [x + dx, 1.2, z + dz], direction: [0, 0, 1], degats: 15, cause: 'balle' }, depart)
  const taches = () => {
    const trace = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.getAttribute('trace')
    return Array.from({ length: trace.count }, (_, i) => trace.getW(i)).filter((rayon) => rayon > 0).length
  }
  montrer(module, depart, 1)
  for (let i = 0; i < 8; i++) touche(1 + (i % 2))
  expect(taches()).toBe(2)
  // Un coup est dit au milieu du corps : le sang naît devant le plus gros torse (0,32 m), du côté du joueur.
  const position = (scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points).geometry.getAttribute('position')
  const avant = Array.from({ length: position.count }, (_, i) => position.getZ(i))
  module.evenement!({ type: 'touche', ennemi: 3, sorte: 'brute', zone: 'buste', point: [x, 1.2, z + 5], direction: [0, 0, 1], degats: 30, cause: 'coup' }, depart)
  const nes = avant.map((_, i) => position.getZ(i)).filter((ici, i) => ici !== avant[i])
  expect(nes.length).toBeGreaterThan(0)
  expect(Math.max(...nes)).toBeLessThan(z + 5 - 0.35)
  for (let i = 0; i < 3 * NOMBRE_TRACES; i++) touche(i, ((i * 7) % 24) - 12, (i * 5) % 9)
  expect(taches()).toBe(NOMBRE_TRACES)
  module.nouvellePartie!()
  expect(taches()).toBe(0)
  // Collé à une façade du pourtour, qui ne porte pas de tache : elle tombe à ses pieds.
  module.evenement!({ type: 'touche', ennemi: 999, sorte: 'goule', zone: 'buste', point: [60, 1.2, 112.6], direction: [0, 0, 1], degats: 15, cause: 'balle' }, depart)
  expect(taches()).toBe(1)
}, 60_000)

test('chaque mort répand son sang : plus à la sulfateuse et à la grenade qu’au pistolet, rien au feu, qui fume ; une mare sous le corps, même tué en l’air', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const { x, z } = XIGUAN.depart
  const points = scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points
  const trace = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.getAttribute('trace')
  const avec = (nom: string) => ({ ...depart, arme: { ...depart.arme, enMain: 0, portees: [{ ...depart.arme.portees[0]!, nom }] } }) as Etat
  /** Les points rouges et les mares nés de cette mort. */
  const mort = (nom: string, cause: string) => {
    module.nouvellePartie!()
    module.evenement!({ type: 'mort', ennemi: 1, sorte: 'goule', cause, zone: cause === 'explosion' || cause === 'feu' ? null : 'buste', point: [x, 0, z], direction: [0, 0, 1] } as Evenement, avec(nom))
    const [cours, teinte, lueur] = ['cours', 'teinte', 'lueur'].map((a) => points.geometry.getAttribute(a))
    const nes = Array.from({ length: NOMBRE }, (_, i) => i).filter((i) => cours!.getY(i) > 0)
    const rouges = nes.filter((i) => teinte!.getX(i) > 5 * teinte!.getY(i))
    const taches = Array.from({ length: trace.count }, (_, i) => i).filter((i) => trace.getW(i) > 0 && trace.getY(i) > 0).length
    return { rouges: rouges.length, lambeaux: rouges.filter((i) => lueur!.getY(i) === 3).length, bouffees: nes.filter((i) => lueur!.getY(i) === 0 && teinte!.getX(i) < 0.1).length, taches, mares: Array.from({ length: trace.count }, (_, i) => i).filter((i) => trace.getW(i) > 0 && trace.getY(i) < 0).map((i) => trace.getW(i)) }
  }
  const [pistolet, coup, sulfateuse, grenade, feu] = [mort('pistolet', 'balle'), mort('pistolet', 'coup'), mort('sulfateuse', 'balle'), mort('pistolet', 'explosion'), mort('pistolet', 'feu')]
  expect(pistolet.mares).toHaveLength(1)
  expect(sulfateuse.mares).toHaveLength(1)
  expect(sulfateuse.mares[0]).toBeGreaterThan(pistolet.mares[0]!)
  expect(coup.rouges).toBeGreaterThan(pistolet.rouges)
  expect(sulfateuse.rouges).toBeGreaterThan(2 * pistolet.rouges)
  expect(grenade.rouges).toBeGreaterThan(2 * pistolet.rouges)
  expect(feu).toMatchObject({ rouges: 0, mares: [], taches: 0 })
  expect(feu.bouffees).toBeGreaterThan(3)
  expect([pistolet.lambeaux, pistolet.taches]).toEqual([0, 0])
  expect(coup.taches).toBe(1)
  for (const dure of [sulfateuse, grenade, mort('chasse', 'balle')]) expect([dure.lambeaux > 5, dure.taches > 1]).toEqual([true, true])
  // Abattu en haut d'un mur : sa mare est au sol, sous lui.
  module.nouvellePartie!()
  const meurt = (ennemi: number, pieds: number, zone = 'buste') => ({ type: 'mort', ennemi, sorte: 'goule', cause: 'balle', zone, point: [x, pieds, z], direction: [0, 0, 1] }) as Evenement
  const mares = () => Array.from({ length: trace.count }, (_, i) => i).filter((i) => trace.getW(i) > 0 && trace.getY(i) < 0).length
  module.evenement!(meurt(1, 4.4), avec('pistolet'))
  expect(mares()).toBe(1)
  // Vingt morts à la fois, leurs taches et celles d'une rafale : aucune mare n'en efface une autre.
  for (let i = 2; i <= 30; i++) module.evenement!(meurt(i, 0), avec('sulfateuse'))
  expect(mares()).toBe(30)
  expect(NOMBRE_MARES).toBeGreaterThanOrEqual(30)
  // Il saigne d'où il vient d'être touché.
  module.nouvellePartie!()
  const position = points.geometry.getAttribute('position')
  const avant = Array.from({ length: NOMBRE }, (_, i) => position.getX(i))
  module.evenement!({ type: 'touche', ennemi: 1, sorte: 'goule', zone: 'buste', point: [x, 0.2, z], direction: [0, 0, 1], degats: 15, cause: 'balle' }, avec('pistolet'))
  module.evenement!(meurt(1, 0), avec('pistolet'))
  const nes = avant.map((_, i) => i).filter((i) => position.getX(i) !== avant[i])
  expect(nes.length).toBeGreaterThan(10)
  expect(Math.max(...nes.map((i) => position.getY(i)))).toBeLessThan(0.7)
}, 60_000)

test('un membre perdu saigne une fois ; à terre, il laisse une traînée tant qu’il avance', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const { x, z } = XIGUAN.depart
  const trace = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.getAttribute('trace')
  const taches = () => Array.from({ length: trace.count }, (_, i) => trace.getW(i)).filter((r) => r > 0).length
  const lui = { id: 1, type: 'goule', x, z, pieds: 0 }
  const avec = (e: object) => ({ ...depart, ennemis: [e] }) as Etat
  montrer(module, avec(lui), 5)
  expect(taches()).toBe(0)
  const cours = (scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points).geometry.getAttribute('cours')
  const voles = () => Array.from({ length: NOMBRE }, (_, i) => i).filter((i) => cours.getY(i) > 0).length
  const avantDeLePerdre = voles()
  montrer(module, avec({ ...lui, perdus: ['jambe_g'] }), 30)
  expect(voles(), 'une gerbe, une seule').toBe(avantDeLePerdre + 19)
  expect(taches()).toBe(1)
  for (let k = 1; k <= 60; k++) montrer(module, avec({ ...lui, z: z - 0.05 * k, perdus: ['jambe_g'] }), 1)
  expect(taches()).toBeGreaterThanOrEqual(4)
  expect(taches()).toBeLessThanOrEqual(6)
  const avant = taches()
  montrer(module, avec({ ...lui, id: 2, perdus: ['bras_g'] }), 1)
  for (let k = 1; k <= 60; k++) montrer(module, avec({ ...lui, id: 2, z: z - 0.05 * k, perdus: ['bras_g'] }), 1)
  expect(taches()).toBe(avant + 1) // debout, pas de traînée
  montrer(module, avec({ ...lui, id: 3, revenu: 2, perdus: ['bras_g'] }), 30)
  expect(taches(), 'un revenant ne saigne pas de ce qu’il avait déjà perdu').toBe(avant + 1)
}, 60_000)

test('le cocktail : la bouteille en main mèche allumée, une par cocktail en vol, puis plus rien ; la grenade reste la grenade', async () => {
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 420)
  const { creerArmeEnMain } = await import('./enMain.ts')
  const main = await creerArmeEnMain(moteur, camera)
  const flammes = (racine: THREE.Object3D) => {
    let n = 0
    racine.traverseVisible((o) => void ((o as THREE.Sprite).isSprite && n++))
    return n
  }
  const image = (ecoule: number) => main.image({ avant: { joueur: depart.joueur, ennemis: [] }, etat: depart, part: 1, vue: { lacet: 0, tangage: 0 } as ImageDuJeu['vue'], ecoule, mains: true })
  image(1 / 60)
  expect(flammes(camera)).toBe(0)
  main.degoupiller('cocktail')
  image(0.2)
  expect(flammes(camera)).toBe(1)
  image(0.35) // lâchée : la main est vide
  expect(flammes(camera)).toBe(0)
  const vol = (id: number) => ({ id, position: [id, 2, 3] as [number, number, number], rotation: [0, 0, 0, 1] as [number, number, number, number] })
  main.voler([vol(1), vol(2)], 'cocktail')
  main.envol.updateMatrixWorld(true)
  const boite = new THREE.Box3().setFromObject(main.envol.children[1]!.children[0]!)
  expect(boite.getSize(new THREE.Vector3()).y).toBeCloseTo(0.284, 2) // une bouteille, à sa taille et à sa place
  expect(boite.getCenter(new THREE.Vector3()).distanceTo(new THREE.Vector3(2, 2, 3))).toBeLessThan(0.02)
  const flamme = main.envol.children[1]!.children[1]!
  expect(flamme.getWorldPosition(new THREE.Vector3()).y).toBeCloseTo(2.138) // au bout de la mèche, petite dès sa première image
  expect(flamme.scale.y).toBeLessThan(0.2)
  main.voler([vol(3)])
  expect([vus(main.envol), flammes(main.envol)]).toEqual([5, 2]) // deux bouteilles et leurs flammes, une grenade
  main.voler([], 'cocktail')
  expect([vus(main.envol), flammes(main.envol)]).toEqual([1, 0])
  main.degoupiller()
  image(0.2)
  expect(flammes(camera)).toBe(0)
}, 60_000)

test('le cocktail dans la partie : en main quand sa mèche s’allume, puis un en vol par cocktail de la partie', async () => {
  const { scene, camera, monter } = await monde()
  const module = await monter()
  for (const part of ['cocktails', 'feux'] as const) expect(module.remplace).toContain(part) // sinon la bouteille et la flamme de secours restent
  const flammes = () => {
    const n = [0, 0]
    scene.traverseVisible((o) => {
      if (!(o as THREE.Sprite).isSprite || o.scale.y > 0.2 || o.scale.y < 0.1) return
      let pere: THREE.Object3D | null = o
      while (pere && pere !== camera) pere = pere.parent
      n[pere ? 0 : 1]!++
    })
    return n
  }
  const etat = structuredClone(depart)
  montrer(module, etat, 1)
  expect(flammes()).toEqual([0, 0])
  module.evenement!({ type: 'cocktail', etape: 'allume', cocktail: 1, point: [0, 1, 0] }, etat)
  montrer(module, etat, 12)
  expect(flammes()).toEqual([1, 0])
  etat.cocktails = [{ id: 1, position: [60, 2, 8], rotation: [0, 0, 0, 1] }]
  montrer(module, etat, 24)
  expect(flammes()).toEqual([0, 1])
  etat.cocktails = []
  const eclats = () => {
    const cours = (scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points).geometry.getAttribute('cours')
    return Array.from({ length: NOMBRE }, (_, i) => cours.getY(i)).filter((v) => v > 0).length
  }
  expect(eclats()).toBe(0)
  module.evenement!({ type: 'cocktail', etape: 'brise', cocktail: 1, point: [60, 0, 8], sol: 0 }, etat)
  expect(eclats()).toBeGreaterThan(20)
  const { x, z, pieds = 0 } = XIGUAN.depart
  expect(scene.getObjectByName('feux')!.visible).toBe(false)
  etat.feux = [{ id: 1, x, z, pieds, rayon: 2, reste: 1 }]
  montrer(module, etat, 1)
  expect(scene.getObjectByName('feux')!.visible).toBe(true)
  etat.feux = []
  montrer(module, etat, 1)
  expect(flammes()).toEqual([0, 0])
}, 60_000)

test('une explosion marque le sol sans effacer le sang, neuf n’y laissent que huit brûlures ; en l’air, aucune', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const { x, z } = XIGUAN.depart
  const marques = () => {
    const trace = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.getAttribute('trace')
    return Array.from({ length: trace.count }, (_, i) => i).filter((i) => trace.getW(i) > 0)
  }
  montrer(module, depart, 1)
  module.evenement!({ type: 'touche', ennemi: 1, sorte: 'goule', zone: 'buste', point: [x, 1.2, z], direction: [0, 0, 1], degats: 15, cause: 'balle' }, depart)
  const exploser = (y: number) => module.evenement!({ type: 'explosion', bidon: null, point: [x, y, z], rayon: 9, degats: 0 }, depart)
  exploser(6)
  expect(marques()).toEqual([NOMBRE_BRULURES + NOMBRE_MARES])
  for (let i = 0; i < 9; i++) exploser(0.3)
  expect(marques()).toEqual([...Array.from({ length: NOMBRE_BRULURES }, (_, i) => i), NOMBRE_BRULURES + NOMBRE_MARES])
}, 60_000)

test('une explosion jette un seul éclair, là où elle est, éteint en 0,3 s ; de bidons en chaîne, le plus vif ; au-dessus de l’eau, une gerbe et pas de brûlure', async () => {
  const { scene, camera, monter } = await monde()
  const module = await monter()
  montrer(module, depart, 1)
  const { lueur, souffle } = reglages
  const { x, y, z } = camera.position
  const exploser = (loin: number) => module.evenement!({ type: 'explosion', bidon: null, point: [x + loin, y, z], rayon: 9, degats: 0 }, depart)
  exploser(12)
  const ou = () => +(lueur.value.x - x).toFixed(3)
  expect([ou(), souffle.value.w]).toEqual([12, 0])
  const force = lueur.value.w
  exploser(4)
  exploser(8)
  expect([ou(), lueur.value.w]).toEqual([4, force]) // la plus proche, sans s'ajouter aux autres
  montrer(module, depart, 6)
  expect(lueur.value.w).toBeGreaterThan(0)
  expect(lueur.value.w).toBeLessThan(force)
  montrer(module, depart, 14)
  expect([lueur.value.w, reglages.lampe.value]).toEqual([0, 0])
  exploser(12)
  expect(ou()).toBe(12)
  module.nouvellePartie!()
  expect(lueur.value.w).toBe(0)
  // Le canal, à un mètre sous la grenade.
  const eau = XIGUAN.dessin!.find((p) => p.type === 'eau')!
  const brulures = () => {
    const trace = (scene.getObjectByName('traces') as THREE.InstancedMesh).geometry.getAttribute('trace')
    return Array.from({ length: NOMBRE_BRULURES }, (_, i) => trace.getW(i)).filter((r) => r > 0).length
  }
  const gouttes = () => {
    const cours = (scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points).geometry.getAttribute('cours')
    return Array.from({ length: NOMBRE }, (_, i) => cours.getY(i)).filter((v) => v > 0).length
  }
  const [vides, haut] = [brulures(), eau.centre[1] + eau.taille[1] / 2]
  module.evenement!({ type: 'explosion', bidon: null, point: [eau.centre[0], haut + 1, eau.centre[2]], rayon: 9, degats: 0 }, depart)
  expect(brulures()).toBe(vides)
  expect(gouttes()).toBeGreaterThan(100)
}, 60_000)

test('le reflet du sol se fond dans le suivant sans qu’on dessine dans une image lue ; loin d’un coup, il change net ; l’image allégée n’a ni reflet refait ni gravure', async () => {
  const { camera, monter } = await monde()
  let cible: THREE.WebGLRenderTarget | null = null
  let [faces, fautes] = [0, 0]
  const viser = vi.spyOn(moteur, 'setRenderTarget').mockImplementation((c) => void (cible = c as typeof cible))
  const dessiner = vi.spyOn(moteur, 'render').mockImplementation(() => {
    if (!cible || !(cible.texture as THREE.CubeTexture).isCubeTexture) return
    faces++
    if ([reglages.reflet.value, reglages.refletAvant.value].includes(cible.texture as THREE.CubeTexture)) fautes++
  })
  const module = await monter()
  const aller = (x: number, images: number, ecoule = 1 / 60) => {
    camera.position.set(x, 1.65, 12)
    const fondus: number[] = []
    for (let i = 0; i < images; i++) {
      montrer(module, { ...depart, joueur: { ...depart.joueur, x, z: 12, pieds: 0 } }, 1, { ecoule })
      fondus.push(reglages.fonduReflet.value)
    }
    return fondus
  }
  aller(40, 200)
  faces = 0
  const pres = aller(56, 200)
  expect([faces, Math.min(...pres) < 0.1, pres.at(-1), reglages.refletAvant.value]).toEqual([6, true, 1, null])
  aller(72, 20) // en plein fondu, on repart
  expect(aller(88, 200)[0]).toBeLessThan(1) // il se finit d'abord
  expect(faces).toBe(18)
  expect([Math.min(...aller(40, 200)), faces]).toEqual([1, 24])
  aller(110, 200)
  qualite.reduite = true
  aller(94, 200)
  expect([faces, reglages.gravure.value]).toEqual([30, 0])
  qualite.reduite = false
  aller(94, 200)
  expect([faces, reglages.gravure.value, fautes]).toEqual([36, 1, 0])
  // Une pause en plein fondu, puis « Recommencer » ailleurs : rien ne reste du lieu quitté.
  aller(110, 10)
  expect(aller(110, 60, 0).at(-1)).toBeLessThan(1)
  module.nouvellePartie!()
  expect(Math.min(...aller(40, 200))).toBe(1)
  viser.mockRestore()
  dessiner.mockRestore()
}, 60_000)

test('les matériaux et les accès scellés suivent la partie : ramassé il part, reposé il revient, ouvert il change ; à la partie suivante, tout est refermé', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const lot = { nom: 'cour_1', sorte: 'bois' as const, x: 12.5, z: 84, pieds: 0 }
  const lots = () => (['bois', 'ferraille', 'poudre'] as const).map((sorte) => scene.getObjectsByProperty('name', `materiau-${sorte}`).map((o) => o.getWorldPosition(new THREE.Vector3()).toArray()))
  const visibles = () => ['egout-ferme', 'egout-ouvert', 'porte-fermee', 'porte-ouverte'].map((nom) => scene.getObjectsByProperty('name', nom).filter((o) => o.visible).length)
  const ouvert = depart.scelles.map((s) => ({ ...s, ouvert: s.nom === 'egoutDuQuai' || s.nom === 'porteDeLaCour' }))
  montrer(module, { ...depart, materiaux: [lot] }, 2)
  expect(lots()).toEqual([[[12.5, 0, 84]], [], []])
  expect(scene.getObjectByName('materiau-bois')!.renderOrder).toBeGreaterThan(scene.getObjectByName('traces')!.renderOrder) // le sang au sol ne le couvre pas
  expect(visibles()).toEqual([2, 0, 2, 0])
  montrer(module, { ...depart, materiaux: [], scelles: ouvert }, 1)
  expect(lots()).toEqual([[], [], []])
  expect(visibles()).toEqual([1, 1, 1, 1])
  montrer(module, { ...depart, materiaux: [{ ...lot, sorte: 'poudre' }] }, 1)
  expect(lots()).toEqual([[], [], [[12.5, 0, 84]]])
  module.nouvellePartie!()
  montrer(module, { ...depart, materiaux: [] }, 1)
  expect(lots()).toEqual([[], [], []])
  expect(visibles()).toEqual([2, 0, 2, 0])
}, 60_000)

test('les fermetures (#113) : close, fendue, puis elle bascule du côté déjà ouvert et ses restes demeurent ; un passage se refait travée après travée ; un pistolet pris disparaît', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  expect(module.remplace).toEqual(expect.arrayContaining(['zones', 'pistolets']))
  const { centre: [x, , z], taille } = XIGUAN.fermetures!.halleNord!.volume
  const avec = (etat: 'close' | 'fendue' | 'ouverte', force = 0, pistolets = depart.pistolets) => ({
    ...depart, pistolets,
    ouvertures: {
      ...depart.ouvertures,
      fermetures: depart.ouvertures.fermetures.map((f) => (f.nom === 'halleNord' ? { ...f, etat } : f)),
      passages: depart.ouvertures.passages.map((p) => ({ ...p, fait: false, force: p.nom === 'passerelle' ? force : 0 })),
    },
  })
  // Son état, le groupe qui bascule avec ses affiches, est dans son morceau.
  const porte = () => scene.getObjectsByProperty('visible', true).filter((o) => o.name.startsWith('porte-') && o.parent!.visible && o.parent!.parent!.position.z === z && Math.abs(o.parent!.parent!.position.x - x) < taille[0] / 2)
  montrer(module, avec('close'), 1)
  expect(porte().map((o) => o.name)).toEqual(['porte-close', 'porte-close'])
  montrer(module, avec('fendue'), 1)
  expect(porte().map((o) => o.name)).toEqual(['porte-fendue', 'porte-fendue'])
  // Sous les coups, elle saute.
  module.evenement!({ type: 'zone', etape: 'coups', de: 'vague', zones: ['halle'], fermetures: ['halleNord'] }, depart)
  montrer(module, avec('fendue'), 20)
  expect(porte()[0]!.parent!.position.z).not.toBe(0)
  module.evenement!({ type: 'zone', etape: 'ouverte', de: 'vague', zones: ['halle'], fermetures: ['halleNord'] }, depart)
  montrer(module, avec('ouverte'), 15)
  // Ses planches tombent là, et son panneau d'un bloc ; ses restes demeurent.
  expect(porte().map((o) => o.name)).toEqual(['porte-fendue', 'porte-fendue'])
  expect(pieces(scene).filter((p) => Math.abs(p.x - x) < taille[0] && Math.abs(p.z - z) < 4).length).toBeGreaterThan(20)
  montrer(module, avec('ouverte'), 60)
  expect(porte().map((o) => o.name)).toEqual(['porte-tombee', 'porte-tombee'])
  const travees = () => scene.getObjectsByProperty('name', 'travee').filter((o) => o.visible).length
  expect(travees()).toBe(0)
  // De près, sous les yeux : ce qu'il deviendrait, en transparence (#122).
  montrer(module, { ...avec('ouverte'), passageVu: 'passerelle' }, 1)
  expect(scene.getObjectsByProperty('name', 'travee').filter((o) => o.visible).every((o) => ((o as THREE.Mesh).material as THREE.Material).transparent)).toBe(true)
  expect(travees()).toBeGreaterThan(0)
  montrer(module, avec('ouverte', 0.5), 1)
  const moitie = travees()
  montrer(module, avec('ouverte', 1), 1)
  expect([moitie > 0, travees() > moitie]).toEqual([true, true])
  // depart, tout ouvert, n'a plus que le pistolet du restaurant.
  const chiffons = () => scene.getObjectsByProperty('name', 'etui').filter((o) => o.parent!.parent).length
  expect(chiffons()).toBe(1)
  montrer(module, avec('ouverte', 0, []), 1)
  expect(chiffons()).toBe(0)
}, 60_000)

test('un pistolet dans chaque main (#113) : ils tirent tour à tour, l’éclair passe d’une main à l’autre ; les mains vides ne montrent rien', async () => {
  const { camera, monter } = await monde()
  const module = await monter()
  const avec = (nom: 'pistolet' | 'paire' | null): Etat => ({ ...depart, arme: { ...depart.arme, enMain: 0, portees: nom ? [{ nom, balles: 8, reserve: 8 }] : [] } })
  montrer(module, avec(null), 60)
  expect(vus(camera)).toBe(0)
  montrer(module, avec('pistolet'), 60)
  const seul = vus(camera)
  montrer(module, avec('paire'), 60)
  expect(vus(camera)).toBeGreaterThan(seul)
  const cotes = [1, 2, 3, 4].map(() => {
    module.evenement!({ type: 'tir' }, avec('paire'))
    montrer(module, avec('paire'), 1)
    let x = 0
    camera.traverseVisible((o) => { if ((o as THREE.Sprite).isSprite) x = o.getWorldPosition(new THREE.Vector3()).x })
    return Math.sign(x)
  })
  expect(cotes).toEqual([-1, 1, -1, 1])
}, 60_000)

test('la paire (#113) : une seule culasse bouge à chaque tir, chaque pistolet se recharge à son tour et tout revient en place ; rien n’en reste avec une autre arme', async () => {
  const { camera, monter } = await monde()
  const module = await monter()
  const avec = (nom: 'pistolet' | 'paire' | 'chasse', recharge = 0): Etat => ({ ...depart, arme: { ...depart.arme, enMain: 0, recharge, portees: [{ nom, balles: 8, reserve: 8 }] } })
  montrer(module, avec('pistolet'), 60)
  montrer(module, avec('paire'), 90)
  const pieces = (nom: string) => camera.getObjectsByProperty('name', `pistolet-${nom}`).sort((a, b) => b.getWorldPosition(new THREE.Vector3()).x - a.getWorldPosition(new THREE.Vector3()).x)
  const poings = pieces('corps').map((o) => o.parent!)
  const repos = pieces('chargeur').map((o) => o.position.y)
  const ouvertes = () => poings.map((p) => p.getObjectByName('pistolet-culasse')!.position.z > 0.002)
  // À la cadence la plus vive, cinq images entre deux tirs : l'autre culasse est déjà revenue.
  for (const attendu of [[false, true], [true, false], [false, true]]) {
    module.evenement!({ type: 'tir' }, avec('paire'))
    montrer(module, avec('paire'), 3)
    expect(ouvertes().filter(Boolean)).toHaveLength(1)
    expect(ouvertes()).toEqual(attendu)
    montrer(module, avec('paire'), 2)
  }
  montrer(module, avec('paire'), 60)
  // « Mains sûres » raccourcit la recharge : le geste suit la durée de la partie, ici 72 pas au lieu de 120.
  let [bas, seule] = [0, 0]
  for (let pas = 72; pas > 0; pas--) {
    montrer(module, avec('paire', pas), 1)
    bas = Math.min(bas, ...poings.map((p) => p.position.y))
    if (ouvertes()[0] !== ouvertes()[1]) seule++
  }
  expect(bas).toBeLessThan(-0.6) // descendus hors de l'image
  expect(seule).toBeGreaterThan(5) // l'une claque après l'autre
  const fin = poings.map((p) => p.position.y)
  montrer(module, avec('paire'), 1)
  expect(ouvertes()).toEqual([false, false])
  expect(pieces('chargeur').map((o) => o.position.y)).toEqual(repos)
  for (const [i, p] of poings.entries()) expect(Math.abs(p.position.y - fin[i]!)).toBeLessThan(0.01) // sans saut
  montrer(module, avec('chasse'), 60)
  expect(poings.map((p) => p.visible)).toEqual([false, false])
  // Seul de nouveau, le pistolet retrouve sa place dans la main.
  montrer(module, avec('pistolet'), 60)
  expect([poings[0]!.position.length(), poings[0]!.rotation.x, poings[1]!.visible]).toEqual([0, 0, false])
}, 60_000)

test('une explosion jette des gravats et renvoie en l’air les planches qui traînent ; il en reste un nombre borné, et une autre partie les efface', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  montrer(module, depart, 1)
  const emplacements = depart.emplacements.map((e, i) => (i < 6 ? { ...e, solidite: 0, etat: 'vide' as const } : { ...e, solidite: 100, etat: 'intacte' as const }))
  const pleins = depart.emplacements.map((e) => ({ ...e, solidite: 100, etat: 'intacte' as const }))
  montrer(module, { ...depart, emplacements: pleins }, 1)
  montrer(module, { ...depart, emplacements }, 480)
  const [la] = pieces(scene)
  const autour = () => pieces(scene).filter((p) => p.distanceTo(la!) < 3)
  const [avant, n] = [Math.max(...autour().map((p) => p.y)), pieces(scene).length]
  module.evenement!({ type: 'explosion', point: [la!.x, la!.y + 0.1, la!.z], rayon: 5 } as Evenement, depart)
  montrer(module, { ...depart, emplacements }, 20)
  expect(Math.max(...pieces(scene).filter((p) => p.distanceTo(la!) < 8).map((p) => p.y))).toBeGreaterThan(avant + 0.8)
  expect(pieces(scene).length).toBeGreaterThan(n)
  for (let i = 0; i < 40; i++) (module.evenement!({ type: 'explosion', point: [la!.x, la!.y + 0.1, la!.z], rayon: 5 } as Evenement, depart), montrer(module, { ...depart, emplacements }, 5))
  expect(pieces(scene).length).toBeLessThanOrEqual(240)
  module.nouvellePartie!()
  expect(pieces(scene)).toEqual([])
}, 60_000)

test('le mobilier du marché : chacun est dessiné à la place où la partie le tient ; cassé, il s’efface et vole en pièces, et une autre partie le remet', async () => {
  const { posesDuMobilier } = await import('./mobilier.ts')
  const poses = posesDuMobilier(XIGUAN)
  expect([poses.size > 20, new Set(poses.values()).size]).toEqual([true, poses.size])
  const { scene, monter } = await monde()
  const module = await monter()
  const [[nom]] = [...poses]
  const casse = { ...depart, emplacements: depart.emplacements.map((e) => ({ ...e, ...(XIGUAN.cassables![e.nom] && e.nom !== nom && { solidite: 40, etat: 'intacte' as const }), ...(e.nom === nom && { solidite: 0, etat: 'vide' as const }) })) }
  const entier = { ...casse, emplacements: casse.emplacements.map((e) => (e.nom === nom ? { ...e, solidite: 40, etat: 'intacte' as const } : e)) }
  const volent = () => scene.getObjectsByProperty('name', 'debris').reduce((n, lot) => n + (lot as THREE.BatchedMesh).instanceCount, 0)
  montrer(module, entier, 1)
  expect(volent()).toBe(0)
  montrer(module, casse, 1)
  expect(volent()).toBeGreaterThan(0)
  module.nouvellePartie!()
  expect(volent()).toBe(0)
}, 60_000)
