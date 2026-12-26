// L'entrée du décor dans le jeu, avec les vrais modèles et une carte graphique factice : ce que la partie dit se retrouve-t-il dans la scène ?
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { beforeAll, expect, test, vi } from 'vitest'
import type { ImageDuJeu, Module, Socle } from '../jeu/modules.ts'
import { creerPartie, type Etat } from '../partie/partie.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { reglages } from '../style/matiere.ts'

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
  render() {}, getRenderTarget: () => null, setRenderTarget() {}, getDrawingBufferSize: (v: THREE.Vector2) => v.set(1000, 800),
} as unknown as THREE.WebGLRenderer

let depart: Etat
beforeAll(async () => {
  const partie = await creerPartie({ decor: XIGUAN })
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
const vus = (racine: THREE.Object3D) => {
  let n = 0
  racine.traverseVisible((o) => void ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite ? n++ : 0))
  return n
}

test('un fichier refusé : rien n’entre dans la scène', async () => {
  for (refuse of ['quartier', 'mobiles', 'armes', 'mains']) {
    const { scene, camera, monter } = await monde()
    await expect(monter()).rejects.toThrow(refuse)
    await new Promise((r) => setTimeout(r, 300)) // les autres fichiers finissent d'arriver
    expect(scene.children, refuse).toEqual([camera])
  }
  refuse = ''
}, 60_000)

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

test('les trous de balle partent avec le cassable qui les portait, les autres restent', async () => {
  const { scene, monter } = await monde()
  const module = await monter()
  const nom = Object.keys(XIGUAN.cassables!)[0]!
  const { centre } = XIGUAN.emplacements![nom]!
  module.evenement!({ type: 'impact', point: centre }, depart)
  module.evenement!({ type: 'impact', point: [centre[0] + 9, 1, centre[2]] }, depart)
  const points = scene.getObjectsByProperty('isPoints', true)[0] as THREE.Points
  const trous = () => Array.from({ length: 512 }, (_, i) => points.geometry.getAttribute('cours').getY(i)).filter((vie) => vie === 20).length
  expect(trous()).toBe(2)
  module.evenement!({ type: 'chute', emplacement: nom }, depart)
  expect(trous()).toBe(1)
}, 60_000)
