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
let module: { image(image: object): void; evenement(evenement: object, etat: object): void; nouvellePartie(): void; tetes(): Map<number, { ecart: [number, number, number]; rayon: number }> }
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

/** Rejoue une partie avec les mêmes tirages : le même ennemi y a le même corps, les mêmes mouvements, le même pied d'appel. */
function rejouer<T>(partie: () => T): T {
  const hasard = vi.spyOn(Math, 'random').mockReturnValue(0.4)
  module.nouvellePartie()
  hasard.mockRestore()
  return partie()
}

test('touchée en pleine course, elle garde la foulée qu’elle aurait eue sans cela, et la reprend en phase', () => {
  const film = (touchee: boolean) =>
    rejouer(() => {
      const [e, autre] = [goule(1, 0, 4), goule(2, 6, 4)]
      images(40, [e, autre])
      expect(os('pied_g', 0, e.z).distanceTo(os('pied_g', 6, autre.z))).toBeGreaterThan(0.1) // deux goules voisines ne courent pas au pas
      e.touche = touchee
      images(10, [e, autre])
      const pendant = ['pied_g', 'pied_d', 'tete'].map((nom) => os(nom, 0, e.z))
      e.touche = false
      images(40, [e, autre])
      return [...pendant, os('main_g', 0, e.z)]
    })
  const temoin = film(false)
  const [piedG, piedD, tete, apres] = film(true).map((place, i) => place.distanceTo(temoin[i]!)) as [number, number, number, number]
  expect(piedG).toBeLessThan(0.01)
  expect(piedD).toBeLessThan(0.01)
  expect(tete).toBeGreaterThan(0.03)
  expect(apres).toBeLessThan(0.01)
})

test('le coup part à l’instant dit, sans fondu : dès l’image suivante la main qui frappe est loin de son armé', () => {
  // Assez de goules pour voir tous les coups, des deux mains.
  const vague = Array.from({ length: 16 }, (_, i) => goule(i, 3 * i))
  images(30, vague)
  for (const e of vague) e.signal = true
  images(24, vague)
  const mains = () => vague.map((e) => ['main_d', 'main_g'].map((nom) => os(nom, e.x, 0)))
  const armees = mains()
  for (const e of vague) e.signal = false
  image(vague, vague.map((e) => ({ type: 'coup', ennemi: e.id })))
  images(2, vague)
  for (const [i, apres] of mains().entries()) expect(Math.max(...apres.map((main, k) => main.distanceTo(armees[i]![k]!))), `goule ${i}`).toBeGreaterThan(0.2)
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
  /** Sa tête juste avant le signal, puis à chaque image du signal. */
  const film = (arrive: number) =>
    rejouer(() => {
      const e = { ...goule(1, 0, arrive), type } as Goule
      images(40, [e])
      const depart = os('tete', 0, e.z)
      e.vitesse = 0
      e.signal = true
      return [depart, ...Array.from({ length: 24 }, () => (image([e]), os('tete', 0, e.z)))]
    })
  const [courue, posee] = [film(vitesse), film(0)]
  for (let i = 1; i <= 24; i++) {
    // Jamais plus bas que la course ou le geste lui-même ; au tiers du signal, elle est dans la pose du geste.
    expect(courue[i]!.y).toBeGreaterThan(Math.min(courue[0]!.y, posee[i]!.y) - 0.02)
    if (i >= 10) expect(courue[i]!.distanceTo(posee[i]!)).toBeLessThan(0.02)
  }
})

test('armant son coup sans s’arrêter, son buste prend la pente du geste, pas celle du geste et de la course ensemble', () => {
  const pente = (vitesse: number) =>
    rejouer(() => {
      const e = goule(1, 0, vitesse)
      images(40, [e])
      e.signal = true
      images(12, [e])
      return os('cou', 0, e.z).sub(os('ventre', 0, e.z))
    })
  expect(THREE.MathUtils.radToDeg(pente(4).angleTo(pente(0)))).toBeLessThan(2)
})

test('une vague se lit comme une foule : deux goules qui se suivent n’ont ni la même silhouette ni les mêmes habits, et vingt-quatre passent avant qu’une apparence ne revienne', () => {
  const vague = Array.from({ length: 30 }, (_, i) => goule(i, 3 * i))
  images(1, vague)
  const formes = vague.map((e) => (scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).geometry)
  expect(new Set(formes.slice(0, 24)).size).toBe(24)
  for (let i = 1; i < 30; i++) {
    expect(formes[i]!.getAttribute('normal'), `corps ${i}`).not.toBe(formes[i - 1]!.getAttribute('normal'))
    expect(formes[i]!.getAttribute('uv2').array, `habits ${i}`).not.toEqual(formes[i - 1]!.getAttribute('uv2').array)
  }
})

test('la tête à toucher est celle qui est dessinée : dans la boule, le crâne ; au-dessus d’elle, plus rien', () => {
  const vague = [0, 1, 2, 3, 4, 5].map((i) => ({ ...goule(i, 3 * i, 4), type: i < 4 ? 'goule' : 'brute' }) as Goule)
  images(50, vague)
  const tetes = module.tetes()
  expect([...tetes.keys()]).toEqual([0, 1, 2, 3, 4, 5])
  for (const e of vague) {
    const corps = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!
    corps.updateMatrixWorld(true)
    const peau = corps.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    const { ecart, rayon } = tetes.get(e.id)!
    const centre = new THREE.Vector3(e.x, e.pieds, e.z).add(new THREE.Vector3(...ecart))
    const crane = peau.skeleton.bones.findIndex((b) => b.name === 'tete')
    const [ou, part] = [peau.geometry.getAttribute('skinIndex'), peau.geometry.getAttribute('skinWeight')]
    // Les sommets tenus par la tête seule : le crâne et le visage, sans le cou.
    const loin: number[] = []
    for (let i = 0; i < ou.count; i++) if (ou.getX(i) === crane && part.getX(i) > 0.99) loin.push(peau.localToWorld(peau.getVertexPosition(i, new THREE.Vector3())).distanceTo(centre))
    loin.sort((a, b) => a - b)
    expect(loin.length).toBeGreaterThan(100)
    expect(loin[Math.floor(loin.length * 0.9)]! / rayon, `ennemi ${e.id}`).toBeLessThan(1.1)
    expect(loin.at(-1)! / rayon, `ennemi ${e.id}`).toBeGreaterThan(0.7)
  }
})
