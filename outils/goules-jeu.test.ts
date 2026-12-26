// Le module des goules du jeu (src/goules/brancher.ts) joué sans navigateur : ses vrais modèles, sans matière ni lumière. Ici plutôt
// que dans `src/`, dont les tests n'ont pas les types de Node.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

vi.mock('../src/objets/quartier.ts', () => ({ chargerCommun: async () => ({}) }))
vi.mock('../src/style/images.ts', () => ({ chargerLumiere: async () => null }))
vi.mock('../src/style/matiere.ts', () => ({ creerMatiere: () => new THREE.MeshBasicMaterial(), creerOmbre: () => new THREE.Object3D() }))
vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) => {
  const octets = readFileSync(new URL(`../src/goules/modeles/${url.split('/').pop()!.split('?')[0]}`, import.meta.url))
  return new GLTFLoader().parseAsync(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength), '')
})

const IMAGE = 1 / 60
const camera = new THREE.PerspectiveCamera()
const scene = new THREE.Scene()
/** Ce que le test appelle du contrat de src/jeu/modules.ts, qui a besoin des types du navigateur : `outils/` ne les a pas, d'où le chemin caché à TypeScript. */
let module: { image(image: object): void; evenement(evenement: object, etat: object): void; nouvellePartie(): void }
beforeAll(async () => {
  const chemin = '../src/goules/brancher.ts'
  module = await (await import(chemin)).brancher({ scene, camera, moteur: { compileAsync: async () => {} }, decor: {} })
})
beforeEach(() => module.nouvellePartie())

/** Une goule qui avance de `vitesse` m/s vers +z, et ce que la partie en dit. */
const goule = (id: number, x: number, vitesse = 0) => ({ id, type: 'goule', x, z: 0, pieds: 0, signal: false, touche: false, vise: null, vitesse })
type Goule = ReturnType<typeof goule>
const joueur = { x: 0, z: 6, pieds: 0 }
function image(ennemis: Goule[], evenements: object[] = []) {
  const avant = { joueur, ennemis: structuredClone(ennemis) }
  for (const e of ennemis) e.z += e.vitesse * IMAGE
  const etat = { joueur, ennemis, evenements }
  for (const evenement of evenements) module.evenement(evenement, etat)
  module.image({ avant, etat, part: 1, ecoule: IMAGE, mains: true })
}
const images = (n: number, ennemis: Goule[]) => Array.from({ length: n }, () => image(ennemis))
/** La place d'un os du corps visible en (x, z), dans les axes de ce corps. */
function os(nom: string, x: number, z: number) {
  const corps = scene.children.find((c) => c.visible && Math.hypot(c.position.x - x, c.position.z - z) < 1e-6)!
  corps.updateMatrixWorld(true)
  return corps.worldToLocal(corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
}

test('touchée en pleine course, elle garde la foulée d’une goule que rien ne touche, et la reprend en phase', () => {
  const [touchee, temoin, autre] = [goule(1, 0, 4), goule(9, 3, 4), goule(2, 6, 4)] // 1 et 9 partent du même pied
  images(40, [touchee, temoin, autre])
  expect(os('pied_g', 0, touchee.z).distanceTo(os('pied_g', 6, autre.z))).toBeGreaterThan(0.1) // deux goules voisines ne courent pas au pas
  const ecarts = (nom: string) => os(nom, touchee.x, touchee.z).distanceTo(os(nom, temoin.x, temoin.z))
  touchee.touche = true
  images(10, [touchee, temoin])
  expect(ecarts('pied_g')).toBeLessThan(0.01)
  expect(ecarts('pied_d')).toBeLessThan(0.01)
  expect(ecarts('tete')).toBeGreaterThan(0.03)
  touchee.touche = false
  images(40, [touchee, temoin])
  expect(ecarts('main_g')).toBeLessThan(0.01)
})

test('le coup part à l’instant dit, sans fondu : dès l’image suivante le bras est loin de son armé', () => {
  const e = goule(1, 0)
  images(30, [e])
  e.signal = true
  images(24, [e])
  const arme = os('main_d', 0, 0)
  e.signal = false
  image([e], [{ type: 'coup', ennemi: 1 }])
  images(2, [e])
  expect(os('main_d', 0, 0).distanceTo(arme)).toBeGreaterThan(0.9)
})

test('touchée en rafale, elle ne reste pas figée', () => {
  const e = goule(1, 0)
  images(30, [e])
  e.touche = true
  images(60, [e])
  const tetes = Array.from({ length: 16 }, () => (image([e]), os('tete', 0, 0)))
  expect(Math.max(...tetes.map((t) => t.distanceTo(tetes[0]!)))).toBeGreaterThan(0.02)
})

test('tuée par un bidon, elle part loin du bidon et non du joueur', () => {
  const chuteVers = (cause: string) => {
    module.nouvellePartie()
    const e = goule(1, 0)
    images(20, [e])
    image([], [{ type: 'mort', ennemi: 1, sorte: 'goule', point: [0, 0, 0], cause }, { type: 'explosion', bidon: 'b', point: [0, 0, -2], rayon: 4, degats: 0 }])
    images(60, [])
    const corps = scene.children.find((c) => c.visible)!
    corps.updateMatrixWorld(true)
    return corps.getObjectByName('poitrine')!.getWorldPosition(new THREE.Vector3()).z
  }
  // Le joueur est en z = 6 et le bidon en z = -2 : la balle la pousse vers les z négatifs, le bidon vers les z positifs.
  expect(chuteVers('explosion')).toBeGreaterThan(chuteVers('balle') + 0.5)
})

test.each([['goule', 4], ['brute', 2.5]])('%s : arrivée en courant, elle arme son coup sans piquer du nez', (type, vitesse) => {
  const [courue, posee] = [goule(1, 0, vitesse), goule(9, 5)].map((e) => ({ ...e, type })) as [Goule, Goule]
  images(40, [courue, posee])
  courue.vitesse = 0
  courue.signal = posee.signal = true
  const depart = os('tete', 0, courue.z)
  for (let i = 1; i <= 24; i++) {
    image([courue, posee])
    const [tete, voulue] = [os('tete', 0, courue.z), os('tete', 5, 0)]
    // Jamais plus bas que la course ou le geste lui-même ; au tiers du signal, elle est dans la pose du geste.
    expect(tete.y).toBeGreaterThan(Math.min(depart.y, voulue.y) - 0.02)
    if (i >= 10) expect(tete.distanceTo(voulue)).toBeLessThan(0.02)
  }
})

test('armant son coup sans s’arrêter, son buste prend la pente du geste, pas celle du geste et de la course ensemble', () => {
  const [court, posee] = [goule(1, 0, 4), goule(9, 5)]
  images(40, [court, posee])
  court.signal = posee.signal = true
  const pente = (x: number, z: number) => os('cou', x, z).sub(os('ventre', x, z))
  images(12, [court, posee])
  expect(THREE.MathUtils.radToDeg(pente(0, court.z).angleTo(pente(5, 0)))).toBeLessThan(2)
})
