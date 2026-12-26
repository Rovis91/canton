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

/** Un coup venu du joueur (vers les z négatifs) à cet endroit de l'ennemi 1, posé en (0, 0). */
const coup = (type: 'touche' | 'mort', zone: string | null, x = 0) => ({ type, ennemi: 1, sorte: 'goule', zone, point: type === 'mort' ? [0, 0, 0] : [x, 1, 0.4], direction: [0, 0, -1], cause: zone ? 'balle' : 'explosion' })

test('touchée, elle réagit selon l’endroit : la tête part en arrière, l’épaule touchée recule, une jambe fauchée la plie en avant', () => {
  /** De combien la tête s'écarte, au pire, de là où elle serait sans la secousse : vers l'arrière, et l'épaule droite. */
  const film = (zone: string | null, x = 0) =>
    rejouer(() => {
      const e = goule(1, 0)
      images(30, [e])
      if (zone) image([e], [coup('touche', zone, x)])
      else image([e])
      return Array.from({ length: 8 }, () => (image([e]), [os('tete', 0, 0), os('bras_g', 0, 0)] as const))
    })
  const temoin = film(null)
  const pire = (zone: string, k: number, x = 0) => film(zone, x).reduce((p, places, i) => { const d = places[k]!.z - temoin[i]![k]!.z; return Math.abs(d) > Math.abs(p) ? d : p }, 0)
  expect(pire('buste', 0)).toBeLessThan(-0.08)
  expect(pire('jambes', 0)).toBeGreaterThan(0.12)
  expect(pire('bras', 1, 0.3)).toBeLessThan(-0.05)
  expect(pire('bras', 1, 0.3)).toBeLessThan(pire('bras', 1, -0.3) - 0.05) // touchée de l’autre côté, cette épaule-ci recule bien moins
})

test('un tir de chasse compte à la tête dès qu’un plomb y est, et une rafale la laisse debout, entière', () => {
  const e = goule(1, 0)
  images(30, [e])
  const depart = os('tete', 0, 0)
  for (let i = 0; i < 40; i++) image([e], [coup('touche', 'jambes'), coup('touche', 'tete'), coup('touche', 'buste')])
  expect(os('tete', 0, 0).y).toBeGreaterThan(depart.y - 0.45)
  images(60, [e])
  expect(os('tete', 0, 0).distanceTo(depart)).toBeLessThan(0.12)
})

test('elle tombe selon ce qui la tue : balle à la tête, au buste, au bras, dans les jambes, explosion', () => {
  const chute = (zone: string | null) =>
    rejouer(() => {
      const e = goule(1, 0)
      images(20, [e])
      image([], [...(zone ? [coup('touche', zone, zone === 'bras' ? 0.3 : 0)] : []), coup('mort', zone)])
      const corps = scene.children.find((c) => c.visible)!
      const os_ = (nom: string) => (corps.updateMatrixWorld(true), corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
      images(12, [])
      const tot = os_('tete')
      let haut = 0
      for (let i = 0; i < 100; i++) (images(1, []), (haut = Math.max(haut, os_('bassin').y)))
      return { tot, fin: os_('tete'), bassin: os_('bassin'), haut }
    })
  const [tete, buste, bras, jambes, souffle] = [chute('tete'), chute('buste'), chute('bras'), chute('jambes'), chute(null)]
  // La tête touchée part la première vers l'arrière ; fauchée, elle tombe vers le tireur.
  expect(tete.tot.z).toBeLessThan(buste.tot.z - 0.05)
  expect(jambes.fin.z).toBeGreaterThan(buste.fin.z + 0.3)
  // Une explosion la soulève et la jette au loin.
  expect(souffle.haut).toBeGreaterThan(buste.haut + 0.1)
  expect(souffle.bassin.z).toBeLessThan(buste.bassin.z - 0.5)
  const fins = [tete, buste, bras, jambes, souffle].map((c) => c.fin)
  for (const [i, a] of fins.entries()) for (const b of fins.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(0.1)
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

test.each([['goule', 4], ['brute', 2.5]])('%s : dans un même corps, elles ne courent pas toutes pareil, et chacune a sa taille', (type, vitesse) => {
  // D'une partie à l'autre, les tirages changent : on fixe la partie pour que ce test dise toujours la même chose.
  rejouer(() => {
    const vague = Array.from({ length: 24 }, (_, i) => ({ ...goule(i, 3 * i, vitesse), type }) as Goule)
    images(30, vague)
    const recul = vague.map(() => 0)
    for (let k = 0; k < 90; k++) {
      images(1, vague)
      vague.forEach((e, i) => (recul[i] = Math.min(recul[i]!, os('pied_g', e.x, e.z).z, os('pied_d', e.x, e.z).z)))
    }
    // Jusqu'où un pied part en arrière, à sa taille : le même pour une même course, de quelque pied qu'elle parte.
    const parCorps = new Map<unknown, Set<number>>()
    const tailles = new Set<number>()
    vague.forEach((e, i) => {
      const corps = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!
      const forme = (corps.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).geometry.getAttribute('normal')
      parCorps.set(forme, (parCorps.get(forme) ?? new Set()).add(Math.round(recul[i]! * 10)))
      tailles.add(corps.scale.x)
      expect(module.tetes().get(e.id)!.rayon / corps.scale.x).toBeCloseTo(type === 'goule' ? 0.17 : 0.2)
    })
    expect(parCorps.size).toBeGreaterThan(1)
    for (const courses of parCorps.values()) expect(courses.size).toBeGreaterThan(1)
    expect(tailles.size).toBe(24)
  })
})

test('un corps réemployé ne garde rien du précédent : ni os, ni cap', () => {
  const film = (avant: string) => {
    module.nouvellePartie()
    const autre = { ...goule(1, 0, 3), type: avant, z: 40 } as Goule
    images(30, [autre])
    image([], [coup('mort', null)])
    images(20, [])
    return rejouer(() => {
      const e = goule(1, 0, 4)
      images(12, [e])
      return ['pied_g', 'main_d', 'tete', 'bassin'].map((nom) => os(nom, 0, e.z))
    })
  }
  const [apresGoule, apresBrute] = [film('goule'), film('brute')]
  apresGoule.forEach((place, i) => expect(place.distanceTo(apresBrute[i]!)).toBeLessThan(1e-4))
})

test('un coup dont le signal n’a pas été dessiné se joue quand même', () => {
  const e = goule(1, 0)
  images(5, [e])
  const repos = os('main_d', 0, 0).distanceTo(os('main_g', 0, 0))
  image([e], [{ type: 'coup', ennemi: 1 }])
  images(3, [e])
  expect(os('main_d', 0, 0).distanceTo(os('main_g', 0, 0))).not.toBeCloseTo(repos, 2)
})
