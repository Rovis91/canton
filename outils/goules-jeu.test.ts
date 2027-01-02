// Le module des goules du jeu (src/goules/brancher.ts) joué sans navigateur : ses vrais modèles, sans matière ni lumière. Ici plutôt
// que dans `src/`, dont les tests n'ont pas les types de Node.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { GARDES, creerMorts, preparerMorts } from '../src/goules/morts.ts'
import { lacher } from '../src/goules/plomb.ts'
import { APRES_LES_TACHES } from '../src/objets/sang.ts'
import { GABARITS } from '../src/partie/navigation.ts'
import { creerHasard, enPas } from '../src/partie/pas.ts'
import { LEVER } from '../src/partie/revenants.ts'
import { RAMPER } from '../src/partie/membres.ts'
import { COUCHE, MESURES, tailleCouche } from '../src/partie/zones.ts'
import style from '../src/style/style.json'

vi.mock('../src/objets/quartier.ts', () => ({ chargerCommun: async () => ({}) }))
vi.mock('../src/style/images.ts', () => ({ chargerLumiere: async () => null }))
vi.mock('../src/style/matiere.ts', () => ({ creerMatiere: () => new THREE.MeshBasicMaterial(), creerOmbre: () => new THREE.Mesh(new THREE.PlaneGeometry()) }))
vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(function (this: GLTFLoader, url) {
  const octets = readFileSync(new URL(`../src/goules/modeles/${url.split('/').pop()!.split('?')[0]}`, import.meta.url))
  return this.parseAsync(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength), '')
})

const IMAGE = 1 / 60
/** Le temps d'être relevé, et un peu plus (images). */
const RELEVE = enPas(LEVER) + 30
const camera = new THREE.PerspectiveCamera()
const scene = new THREE.Scene()
/** Ce que le test appelle du contrat de src/jeu/modules.ts, qui a besoin des types du navigateur : `outils/` ne les a pas, d'où le chemin caché à TypeScript. */
/**
 * Un grand sol, et loin des autres essais : un mur de 3 m en x = 100, une estrade d'un mètre de haut entre x = 119 et 121, un étage
 * à 4,5 m entre x = 138 et 142 sur un sol en dalles, deux volées d'escalier en x = 170 et 190, une barricade en x = -100.
 */
const paves = [
  { type: 'sol', centre: [-35, -0.5, 0], taille: [330, 1, 400] },
  { type: 'sol', centre: [175, -0.5, 0], taille: [50, 1, 400] },
  ...Array.from({ length: 10 }, (_, i) => ({ type: 'sol', centre: [131 + 2 * i, -0.5, 0], taille: [2, 1, 20] })),
  { type: 'dalle', centre: [140, 4.4, 0], taille: [4, 0.2, 4] },
  { type: 'rampe', centre: [170, 2, 0], taille: [8, 0.2, 4], pente: 0.46 },
  { type: 'rampe', centre: [190, 2, 0], taille: [4, 0.2, 8], penteNord: 0.46 },
  { type: 'mur', centre: [100, 1.5, 0], taille: [0.4, 3, 20] },
  { type: 'dalle', centre: [120, 0.5, 0], taille: [2, 1, 20] },
]
let module: { image(image: object): void; evenement(evenement: object, etat: object): void; nouvellePartie(): void; tetes(): Map<number, { ecart: [number, number, number]; rayon: number }> }
const brancher = async (scene: THREE.Scene): Promise<typeof module> => {
  const chemin = '../src/goules/brancher.ts'
  return (await import(chemin)).brancher({ scene, camera, moteur: { compileAsync: async () => {} }, decor: { paves } })
}
beforeAll(async () => { module = await brancher(scene) })
beforeEach(() => {
  arme = 'pistolet'
  // Les mêmes corps à chaque lancement, quels que soient les essais joués avant.
  const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(2))
  module.nouvellePartie()
  hasard.mockRestore()
})

/** Une goule qui avance de `vitesse` m/s vers +z, et ce que la partie en dit. */
const goule = (id: number, x: number, vitesse = 0) => ({ id, type: 'goule', x, z: 0, pieds: 0, signal: false, touche: false, vise: null, vitesse })
type Goule = ReturnType<typeof goule>
const joueur = { x: 0, z: 6, pieds: 0, yeux: 1.65 }
let arme = 'pistolet'
let solidite = 0
let filets: object[] = []
let grenades: object[] = []
let entrave = 0
let grappin: object | null = null
let finie = false
let volume: object = { centre: [-100, 0.7, 0], taille: [0.4, 1.4, 6] }
function image(ennemis: Goule[], evenements: object[] = [], part = 1) {
  const avant = { joueur, ennemis: structuredClone(ennemis) }
  for (const e of ennemis) e.z += e.vitesse * IMAGE
  const etat = { joueur, arme: { portees: [{ nom: arme }], enMain: 0 }, ennemis, evenements, emplacements: [{ nom: 'barricade', solidite, volume }], bidons: [], gisants: [], filets, grenades, equipiers: [], entrave, grappin, finie }
  for (const evenement of evenements) module.evenement(evenement, etat)
  module.image({ avant, etat, part, ecoule: IMAGE, mains: true })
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

/** Tout ce qui se plie ou qui bouge : aucun ne saute d'une image à l'autre. */
const ARTICULATIONS = ['bassin', 'poitrine', 'tete', ...['g', 'd'].flatMap((c) => [`avantbras_${c}`, `main_${c}`, `jambe_${c}`, `pied_${c}`])]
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

test('une goule tournée ailleurs réagit et meurt de même : c’est à elle que se rapporte le sens du coup', () => {
  // La même, une fois face aux z positifs, une fois face aux x négatifs, touchée puis tuée de face.
  const film = (x: number, z: number, direction: number[], point: number[]) =>
    rejouer(() => {
      const e = { ...goule(1, x), z }
      images(30, [e])
      image([e], [{ ...coup('touche', 'bras'), point, direction }])
      images(4, [e])
      const pendant = ['tete', 'bras_g'].map((nom) => os(nom, x, z))
      image([], [{ ...coup('mort', 'buste'), point: [x, 0, z], direction }])
      images(12, [])
      return [...pendant, os('tete', x, z), os('bassin', x, z)]
    })
  const [deFace, tournee] = [film(0, 0, [0, 0, -1], [0.3, 1, 0.4]), film(4, 6, [1, 0, 0], [3.6, 1, 6.3])]
  deFace.forEach((place, i) => expect(place.distanceTo(tournee[i]!), `relevé ${i}`).toBeLessThan(0.02))
})

test('touchée ailleurs qu’au buste, elle ne se plie pas en deux', () => {
  const film = (touche: boolean) =>
    rejouer(() => {
      const e = goule(1, 0)
      images(30, [e])
      e.touche = touche
      image([e], [coup('touche', 'tete')])
      images(8, [e])
      return os('tete', 0, 0)
    })
  expect(film(true).distanceTo(film(false))).toBeLessThan(1e-6)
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

/** Où finit le corps de l'ennemi 1, tué là où il est ; `course` : ce qu'il faisait avant. */
function finir(x: number, pieds: number, zone: string | null, direction: number[], cote = 0, vitesse = 0, n = 300) {
  return rejouer(() => {
    const e = { ...goule(1, x, vitesse), pieds }
    images(30, [e])
    const depart = new THREE.Vector3(x, pieds, e.z)
    image([], [...(zone ? [coup('touche', zone, x + cote)] : []), { ...coup('mort', zone), point: depart.toArray(), direction }])
    images(n, [])
    const corps = scene.children.find((c) => c.visible)!
    corps.updateMatrixWorld(true)
    return Object.fromEntries(['bassin', 'tete', 'bras_g', 'bras_d'].map((nom) => [nom, corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()).sub(depart)])) as Record<'bassin' | 'tete' | 'bras_g' | 'bras_d', THREE.Vector3>
  })
}

test('un corps soufflé s’arrête au mur, retombe d’une estrade, et ne va jamais au-delà du décor que sa chute connaît', () => {
  const [libre, mur] = [finir(50, 0, null, [-1, 0, 0]), finir(101.2, 0, null, [-1, 0, 0])]
  expect(libre.bassin.x).toBeLessThan(-2)
  expect(mur.bassin.x).toBeGreaterThan(-1)
  expect(mur.tete.x).toBeGreaterThan(-1.1)
  expect(finir(120, 1, null, [-1, 0, 0]).bassin.y).toBeLessThan(-0.7)
  // Soufflée dans le sens de sa course : le plus loin qu'elle puisse aller.
  const loin = finir(50, 0, null, [0, 0, 1], 0, 4)
  expect(loin.bassin.z).toBeLessThan(6)
  expect(loin.bassin.y).toBeGreaterThan(0)
  // Une sprinteuse pressée, abattue en pleine course.
  for (const tenue of ['pistolet', 'sulfateuse']) {
    arme = tenue
    for (const zone of ['tete', 'jambes', 'buste']) for (const sens of [1, -1]) expect(finir(50, 0, zone, [0, 0, sens], 0, 10.5).bassin.z, `${tenue} ${zone} ${sens}`).toBeLessThan(6)
  }
  arme = 'pistolet'
})

test('un corps qui tombe de haut va jusqu’au sol, même soufflé d’un étage : rien ne le freine en l’air', () => {
  expect(finir(50, 20, 'tete', [0, 0, -1], 0, 0, 900).bassin.y).toBeLessThan(-19.4)
  for (const x of [138.1, 138.4, 138.7, 139]) {
    const { bassin } = finir(x, 4.5, null, [-1, 0, 0], 0, 0, 900)
    expect(bassin.y).toBeLessThan(-4)
    expect(bassin.y).toBeGreaterThan(-4.5) // posé sur le sol, pas perdu dessous
    // Son maillage l'a suivi : il prend la lumière de la rue, pas celle de l'étage, et reste à l'écran.
    const maillage = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!.getObjectByProperty('isSkinnedMesh', true)!
    const [ici, os] = [maillage, maillage.parent!.getObjectByName('ventre')!].map((o) => o.getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3]
    expect(Math.hypot(ici.x - os.x, ici.z - os.z)).toBeLessThan(0.1)
    expect(Math.abs(ici.y + 1 - os.y)).toBeLessThan(0.1)
  }
  // Le corps repris ensuite a retrouvé son maillage à sa place.
  module.nouvellePartie()
  const vague = Array.from({ length: 30 }, (_, i) => goule(i, 3 * i))
  images(1, vague)
  for (const corps of scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))) corps.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) expect(o.position.length()).toBe(0) })
})

test('sur un escalier, un corps se couche le long de la pente', () => {
  const [haut, pente] = [0.1 / Math.cos(0.46), Math.tan(0.46)]
  // Une volée monte vers les x, l'autre descend vers les z.
  const versX = finir(171, 2 + haut + pente, 'buste', [1, 0, 0]).bassin
  expect(Math.abs(versX.y - versX.x * pente - 0.15)).toBeLessThan(0.2)
  const versZ = finir(190, 2 + haut, 'buste', [0, 0, -1]).bassin
  expect(versZ.z).toBeGreaterThan(0.3) // elle glisse vers le bas
  expect(Math.abs(versZ.y + versZ.z * pente - 0.15)).toBeLessThan(0.2)
})

test('une barricade debout arrête un corps soufflé, brisée elle le laisse passer', () => {
  const derriere = (points: number) => {
    solidite = points
    const { bassin } = finir(-99, 0, null, [-1, 0, 0])
    solidite = 0
    return bassin.x
  }
  expect(derriere(50)).toBeGreaterThan(-0.9)
  expect(derriere(0)).toBeLessThan(-2)
})

test('une barricade posée de biais arrête un corps soufflé là où elle se dresse, pas de l’autre côté', () => {
  const droite = volume
  solidite = 50
  // Son milieu est 2 m à côté du corps : tournée dans un sens elle passe à 90 cm devant lui, dans l'autre à 3 m.
  const [devant, loin] = [0.5, -0.5].map((lacet) => {
    volume = { ...droite, centre: [-100, 0.7, -2], lacet }
    return finir(-98, 0, null, [-1, 0, 0]).bassin.x
  })
  ;[solidite, volume] = [0, droite]
  expect(devant).toBeGreaterThan(-0.9)
  expect(loin).toBeLessThan(-1.8)
})

test('tuée au bras, elle tourne du côté touché ; un coup venu droit d’en haut ne casse rien', () => {
  const [gauche, droite] = [0.3, -0.3].map((cote) => finir(0, 0, 'bras', [0, 0, -1], cote, 0, 12))
  const torsion = ({ bras_g, bras_d }: NonNullable<typeof gauche>) => bras_g.z - bras_d.z
  expect(torsion(gauche!)).toBeLessThan(torsion(droite!) - 0.1)
  expect(finir(0, 0, 'tete', [0, -1, 0]).tete.y).toBeLessThan(0.7) // elle tombe
  module.nouvellePartie()
  const e = goule(1, 0)
  images(10, [e])
  image([e], [{ ...coup('touche', 'tete'), direction: [0, -1, 0] }])
  images(5, [e])
  expect(os('tete', 0, 0).y).toBeGreaterThan(1)
})

test('une brute pressée court à grands pas : ses jambes ne s’emballent pas', () => {
  rejouer(() => {
    const vague = Array.from({ length: 12 }, (_, i) => ({ ...goule(i, 3 * i, 3.75), type: 'brute' }) as Goule)
    images(60, vague)
    const devant = () => vague.map((e) => os('pied_g', e.x, e.z).z > os('pied_d', e.x, e.z).z)
    const appuis = vague.map(() => 0)
    for (let k = 0, avant = devant(); k < 120; k++) {
      images(1, vague)
      const la = devant()
      la.forEach((g, i) => (appuis[i]! += g === avant[i] ? 0 : 1))
      avant = la
    }
    for (const n of appuis) expect(n / 2).toBeLessThanOrEqual(3.5) // pas par seconde
  })
})

test('une brute pressée puis calmée retrouve sa course, sans hésiter entre les deux', () => {
  /** L'écart de ses pieds, au plus large, à la seconde vitesse, après avoir couru à la première. */
  const enjambee = (avant: number, apres: number) =>
    rejouer(() => {
      const e = { ...goule(1, 0, avant), type: 'brute' } as Goule
      images(90, [e])
      e.vitesse = apres
      images(90, [e])
      let large = 0
      for (let k = 0; k < 90; k++) (images(1, [e]), (large = Math.max(large, Math.abs(os('pied_g', 0, e.z).z - os('pied_d', 0, e.z).z))))
      return large
    })
  expect(enjambee(3.75, 2.5)).toBeCloseTo(enjambee(2.5, 2.5), 1)
  expect(Math.abs(enjambee(3.75, 3.15) - enjambee(2.5, 3.15))).toBeGreaterThan(0.1)
})

test.each([['goule', 4], ['brute', 2.5], ['sprinteuse', 8], ['echafaudeur', 6], ['pecheur', 3.5], ['boss', 7], ['chien', 9]])('%s : arrivée en courant, elle arme son coup sans piquer du nez', (type, vitesse) => {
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
    expect(courue[i]!.y).toBeGreaterThan(Math.min(courue[0]!.y, posee[i]!.y) - 0.03)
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

test('la sprinteuse court entre la marche et la course du joueur sans patiner ni s’emballer, penchée, bien plus basse qu’une brute', () => {
  for (const vitesse of [6, 7, 7.3, 10.5]) {
    const vague = Array.from({ length: 12 }, (_, i) => ({ ...goule(i, 2 * i, vitesse), type: 'sprinteuse' }) as Goule) // jusqu'à 28 m du regard
    rejouer(() => images(60, vague))
    const suivies = vague.map((e) => {
      const corps = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!
      const peau = corps.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
      const [ou, part] = [peau.geometry.getAttribute('skinIndex'), peau.geometry.getAttribute('skinWeight')]
      const tenus = (nom: string) => Array.from({ length: ou.count }, (_, i) => i).filter((i) => peau.skeleton.bones[ou.getX(i)]!.name === nom && part.getX(i) > 0.9)
      return { corps, peau, pieds: [...tenus('pied_g'), ...tenus('pied_d')].filter((_, i) => i % 6 === 0), crane: tenus('tete').filter((_, i) => i % 6 === 0), avant: [] as THREE.Vector3[], glisse: [] as number[], bas: Infinity, sommets: [] as number[], pas: 0, gauche: false }
    })
    for (let k = 0; k < 60; k++) {
      images(1, vague)
      for (const [i, s] of suivies.entries()) {
        s.corps.updateMatrixWorld(true)
        const place = (n: number) => s.peau.localToWorld(s.peau.getVertexPosition(n, new THREE.Vector3()))
        const ici = s.pieds.map(place)
        ici.forEach((q, n) => s.avant[n] && q.y < 0.02 && s.avant[n]!.y < 0.02 && s.glisse.push(Math.hypot(q.x - s.avant[n]!.x, q.z - s.avant[n]!.z) / IMAGE))
        s.bas = Math.min(s.bas, ...ici.map((q) => q.y))
        s.avant = ici
        s.sommets.push(Math.max(...s.crane.map((n) => place(n).y)))
        const gauche = os('pied_g', vague[i]!.x, vague[i]!.z).z > os('pied_d', vague[i]!.x, vague[i]!.z).z
        if (k && gauche !== s.gauche) s.pas++
        s.gauche = gauche
      }
    }
    for (const [i, s] of suivies.entries()) {
      const qui = `n° ${i} à ${vitesse} m/s`
      expect(s.glisse.reduce((a, b) => a + b, 0) / s.glisse.length, `${qui} : glisse`).toBeLessThan(0.1 * vitesse)
      expect(s.bas, `${qui} : sous le sol`).toBeGreaterThan(-0.05)
      expect(s.pas, `${qui} : pas par seconde`).toBeLessThanOrEqual(6)
      const haut = s.sommets.reduce((a, b) => a + b, 0) / s.sommets.length / s.corps.scale.x
      expect(haut, `${qui} : hauteur`).toBeGreaterThan(1.25)
      expect(haut, `${qui} : hauteur`).toBeLessThan(1.5)
      // Le gabarit et la tête que la partie lui donne (#73) sont ceux du corps dessiné.
      expect(haut, `${qui} : gabarit`).toBeLessThan(GABARITS.sprinteuse.hauteur)
      expect(haut, `${qui} : gabarit`).toBeGreaterThan(GABARITS.sprinteuse.hauteur - 0.4)
      expect(Math.abs(module.tetes().get(i)!.ecart[1] / s.corps.scale.x - MESURES.sprinteuse.tete.haut), `${qui} : tête`).toBeLessThan(0.2)
    }
  }
})

test('la sprinteuse garde ce qui la distingue de loin, son chiffon, et le mal ne lui prend jamais les jambes', () => {
  const vague = Array.from({ length: 7 }, (_, i) => ({ ...goule(i, 3 * i), type: 'sprinteuse' }) as Goule)
  images(1, vague)
  const [ORANGE, PEAU] = [Object.keys(style.palette).indexOf('orange'), Object.keys(style.textures.couches).indexOf('peau')]
  const formes = new Set<unknown>()
  for (const e of vague) {
    const peau = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    const [index, rangs, couleur, ou, part] = [peau.geometry.getIndex()!, ...['uv2', 'color', 'skinIndex', 'skinWeight'].map((nom) => peau.geometry.getAttribute(nom))] as [THREE.BufferAttribute, ...THREE.BufferAttribute[]]
    formes.add(peau.geometry)
    expect(Array.from(index.array).some((i) => rangs!.getY(i) === ORANGE), `n° ${e.id}`).toBe(true)
    const usure = (os: RegExp) => Array.from({ length: ou!.count }, (_, i) => i).filter((i) => rangs!.getX(i) === PEAU && part!.getX(i) > 0.9 && os.test(peau.skeleton.bones[ou!.getX(i)]!.name)).map((i) => couleur!.getX(i))
    const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    expect(Math.max(...usure(/^(cuisse|jambe|pied)/)), `n° ${e.id}`).toBeLessThan(0.05)
    expect(moyenne(usure(/^main/)), `n° ${e.id}`).toBeGreaterThan(0.25)
  }
  expect(formes.size).toBe(7)
})

test('la sprinteuse court des bras : chaque main passe derrière la poitrine, jamais tendue devant comme une goule', () => {
  const vague = Array.from({ length: 14 }, (_, i) => ({ ...goule(i, 3 * i, 7), type: 'sprinteuse' }) as Goule)
  images(60, vague)
  const recul = vague.map(() => [Infinity, Infinity])
  for (let k = 0; k < 40; k++) {
    images(1, vague)
    vague.forEach((e, i) => ['main_g', 'main_d'].forEach((main, m) => (recul[i]![m] = Math.min(recul[i]![m]!, os(main, e.x, e.z).z - os('poitrine', e.x, e.z).z))))
  }
  expect(Math.max(...recul.flat())).toBeLessThan(0)
})

/** Les sommets de la peau d'un ennemi que cet os tient presque seul, et leur place dans le monde. */
function sommets(e: Goule, noms: RegExp) {
  const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
  const peau = corps.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
  const [ou, part] = [peau.geometry.getAttribute('skinIndex'), peau.geometry.getAttribute('skinWeight')]
  const montres = new Set(peau.geometry.getIndex()!.array) // une apparence ne montre pas toutes ses pièces
  const tenus = [...montres].filter((i) => part.getX(i) > 0.9 && noms.test(peau.skeleton.bones[ou.getX(i)]!.name))
  return () => (corps.updateMatrixWorld(true), tenus.map((i) => peau.localToWorld(peau.getVertexPosition(i, new THREE.Vector3())).sub(new THREE.Vector3(e.x, e.pieds, e.z))))
}
const echafaudeur = (x: number, vitesse = 0) => ({ ...goule(1, x, vitesse), type: 'echafaudeur', passage: null as string | null })

test.each([0.9, 5, 6.5])('l’échafaudeur va à quatre pattes à %s m/s : mains et pieds au sol sans glisser, à hauteur de ceinture, la tête où la partie la dit', (vitesse) => {
  rejouer(() => {
    const e = echafaudeur(0, vitesse)
    images(60, [e])
    const [membres, tout] = [sommets(e, /^(main|pied)/), sommets(e, /./)]
    let avant: THREE.Vector3[] = []
    const [glisse, hauts, tetes]: number[][] = [[], [], []]
    let [bas, mains] = [Infinity, Infinity]
    for (let k = 0; k < 60; k++) {
      images(1, [e])
      const ici = membres()
      ici.forEach((q, n) => avant[n] && q.y < 0.02 && avant[n].y < 0.02 && glisse!.push(Math.hypot(q.x - avant[n].x, q.z - avant[n].z + vitesse * IMAGE) / IMAGE))
      avant = ici
      bas = Math.min(bas, ...ici.map((q) => q.y))
      mains = Math.min(mains, ...sommets(e, /^main/)().map((q) => q.y))
      hauts!.push(Math.max(...tout().map((q) => q.y)))
      tetes!.push(module.tetes().get(1)!.ecart[1])
    }
    const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
    expect(moyenne(glisse!), 'glisse').toBeLessThan(0.12 * vitesse)
    expect(bas, 'sous le sol').toBeGreaterThan(-0.05)
    expect(mains, 'ses mains touchent le sol').toBeLessThan(0.03)
    expect(moyenne(hauts!), 'hauteur').toBeLessThan(GABARITS.echafaudeur.hauteur + 0.1)
    expect(moyenne(hauts!), 'hauteur').toBeGreaterThan(GABARITS.echafaudeur.hauteur - 0.35)
    expect(Math.abs(moyenne(tetes!) - MESURES.echafaudeur.tete.haut), 'tête').toBeLessThan(0.2)
  })
})

test.each([2.25, 9])('le chien à %s m/s : ses pattes ne glissent pas ni n’entrent dans le sol, et ce qu’on voit de lui, tête et tronc, est ce qu’une balle touche', (vitesse) => {
  rejouer(() => {
    const e = { ...goule(1, 0, vitesse), type: 'chien' } as Goule
    images(60, [e])
    const [pattes, crane, tronc] = [sommets(e, /^(main|pied)/), sommets(e, /^tete/), sommets(e, /^(bassin|ventre|poitrine)/)]
    const { tete, corps } = MESURES.chien
    let avant: THREE.Vector3[] = []
    const glisse: number[] = []
    const [ecart, dehors] = [new THREE.Vector3(), [] as number[]]
    for (let k = 0; k < 60; k++) {
      images(1, [e])
      const ici = pattes()
      ici.forEach((q, n) => avant[n] && q.y < 0.015 && avant[n].y < 0.015 && glisse.push(Math.hypot(q.x - avant[n].x, q.z - avant[n].z + vitesse * IMAGE) / IMAGE))
      avant = ici
      expect(Math.min(...ici.map((q) => q.y)), 'sous le sol').toBeGreaterThan(-0.05)
      const vus = crane()
      ecart.add(vus.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(vus.length * 60))
      dehors.push(...tronc().map((q) => (Math.hypot(q.x, q.z) > corps ? 1 : 0)))
    }
    expect(glisse.length).toBeGreaterThan(20)
    expect(glisse.reduce((a, b) => a + b, 0) / glisse.length, 'glisse').toBeLessThan(0.15 * vitesse)
    expect(ecart.distanceTo(new THREE.Vector3(0, tete.haut, tete.avance)), `tête en ${ecart.toArray().map((v) => v.toFixed(2))}`).toBeLessThan(0.08)
    expect(dehors.reduce((a, b) => a + b, 0) / dehors.length, 'tronc hors de portée des balles').toBeLessThan(0.1)
  })
})

test('le chien annonce sa morsure : il tient la tête basse, puis elle jaillit', () => {
  rejouer(() => {
    const e = { ...goule(1, 0), type: 'chien' } as Goule
    images(20, [e])
    const tete = sommets(e, /^tete/)
    const haut = () => tete().reduce((s, q, _, { length }) => s + q.y / length, 0)
    images(24, [{ ...e, signal: true } as Goule])
    const arme = haut()
    image([e], [{ type: 'coup', ennemi: 1 }])
    let mord = 0
    for (let k = 0; k < 10; k++) (images(1, [e]), (mord = Math.max(mord, haut())))
    expect(arme, 'armé').toBeLessThan(0.6)
    expect(mord - arme, 'morsure').toBeGreaterThan(0.15)
  })
})

/** Il monte de 1,5 m contre le mur en x = 100, à `ecart` m de sa face, et rend l'ennemi, encore au mur. */
function grimpeur(ecart: number, perdus: string[] = []) {
  const e = { ...echafaudeur(99.8 - ecart), perdus }
  images(10, [e])
  e.passage = 'grimpe'
  for (let k = 0; k < 36; k++) bouger(e, 2.8)
  return e
}
/** Une image où il monte (ou descend) à cette vitesse. */
function bouger(e: ReturnType<typeof echafaudeur>, vitesse: number, evenements: object[] = []) {
  const avant = { joueur, ennemis: structuredClone([e]) }
  e.pieds += vitesse * IMAGE
  module.image({ avant, etat: { joueur, arme: { portees: [{ nom: arme }], enMain: 0 }, ennemis: [e], evenements, emplacements: [], bidons: [], gisants: [], filets: [], grenades: [], equipiers: [], entrave: 0 }, part: 1, ecoule: IMAGE, mains: true })
}

test.each([[0.37], [0.5], [0.67], [0.85], [0.5, 'jambe_g'], [0.5, 'bras_d']] as [number, string?][])('au mur, à %s m de lui, l’échafaudeur (perdu : %s) y pose les mains et les pieds s’il est à portée, sans y entrer ; ce qu’on voit de lui, tête et tronc, est ce qu’une balle touche', (ecart, perdu) => {
  rejouer(() => {
    const e = grimpeur(ecart, perdu ? [perdu] : [])
    const [membres, tout, tronc] = [sommets(e, /^(main|pied)/), sommets(e, /./), sommets(e, /^(bassin|ventre|poitrine)/)]
    let [touche, entre] = [-Infinity, -Infinity]
    for (let k = 0; k < 28; k++) {
      bouger(e, 2.8)
      touche = Math.max(touche, ...membres().map((q) => q.x))
      entre = Math.max(entre, ...tout().map((q) => q.x))
      const crane = sommets(e, /^tete/)()
      const milieu = crane.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(crane.length)
      expect(new THREE.Vector3(...module.tetes().get(1)!.ecart).distanceTo(milieu)).toBeLessThan(0.12)
      const places = tronc()
      expect(places.filter((q) => Math.hypot(q.x, q.z) > MESURES.echafaudeur.corps).length / places.length, 'tronc hors de portée des balles').toBeLessThan(0.1)
    }
    if (ecart <= 0.5 && !perdu) expect(touche).toBeGreaterThan(ecart - 0.06)
    expect(entre).toBeLessThan(ecart + 0.09)
  })
})

test('touché au mur, l’échafaudeur lâche prise, bras et jambes en l’air ; tué là, il en tombe jusqu’au sol sans traverser le mur ; un autre reprend son corps droit', () => {
  rejouer(() => {
    const e = grimpeur(0.6)
    e.touche = true
    for (let k = 1; k < 14; k++) bouger(e, -14 * k * IMAGE)
    const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
    corps.updateMatrixWorld(true)
    const place = (nom: string) => corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())
    expect(place('pied_g').y - place('bassin').y, 'les jambes en l’air').toBeGreaterThan(-0.15)
  })
  rejouer(() => {
    const e = grimpeur(0.6)
    const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
    const avant = corps.position.x
    image([], [coup('touche', 'buste', e.x), { ...coup('mort', 'buste'), point: [e.x, e.pieds, 0], direction: [1, 0, 0] }])
    expect(corps.position.x).toBeCloseTo(avant, 2)
    images(300, [])
    corps.updateMatrixWorld(true)
    const bassin = corps.getObjectByName('bassin')!.getWorldPosition(new THREE.Vector3())
    expect(bassin.y).toBeLessThan(0.5)
    expect(bassin.x).toBeLessThan(99.8)
  })
})

test('l’échafaudeur se reconnaît : son chiffon, ses lames de bambou, les plaques sur les mains', () => {
  const vague = Array.from({ length: 6 }, (_, i) => ({ ...echafaudeur(3 * i), id: i }))
  images(1, vague)
  const [ORANGE, BAMBOU, PEAU] = [Object.keys(style.palette).indexOf('orange'), Object.keys(style.palette).indexOf('bambou'), Object.keys(style.textures.couches).indexOf('peau')]
  const formes = new Set<unknown>()
  for (const e of vague) {
    const peau = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    const [rangs, couleur, ou, part] = ['uv2', 'color', 'skinIndex', 'skinWeight'].map((nom) => peau.geometry.getAttribute(nom)) as THREE.BufferAttribute[]
    formes.add(peau.geometry)
    const teintes = new Set(Array.from(peau.geometry.getIndex()!.array, (i) => rangs!.getY(i)))
    expect([teintes.has(ORANGE), teintes.has(BAMBOU)], `n° ${e.id}`).toEqual([true, true])
    const usure = Array.from({ length: ou!.count }, (_, i) => i).filter((i) => rangs!.getX(i) === PEAU && part!.getX(i) > 0.9 && /^main/.test(peau.skeleton.bones[ou!.getX(i)]!.name)).map((i) => couleur!.getX(i))
    expect(usure.reduce((a, b) => a + b, 0) / usure.length, `n° ${e.id}`).toBeGreaterThan(0.25)
  }
  expect(formes.size).toBe(6)
})

/** Le filet qu'il porte, à ses teintes et à ses os : sur l'épaule, à la main, ou aucun. */
function filetPorte(x: number) {
  const peau = scene.children.find((c) => c.visible && c.getObjectByName('bassin') && Math.abs(c.position.x - x) < 1e-6)!.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
  const [rangs, ou] = ['uv2', 'skinIndex'].map((nom) => peau.geometry.getAttribute(nom)) as THREE.BufferAttribute[]
  const CIMENT = Object.keys(style.palette).indexOf('ciment')
  const os = new Set(Array.from(peau.geometry.getIndex()!.array).filter((i) => rangs!.getY(i) === CIMENT).map((i) => peau.skeleton.bones[ou!.getX(i)]!.name))
  return os.size === 0 ? 'rien' : os.has('main_d') ? 'main' : 'epaule'
}
const enVue = () => scene.children.filter((c) => c instanceof THREE.Mesh && c.visible && (c.material as THREE.Material).depthTest)

test('le pêcheur : son filet va de l’épaule à la main, part, revient au sol jusqu’à lui, et remonte sur l’épaule ; touché, il continue ; mort, il le laisse là', () => {
  const e = { ...goule(1, 0), type: 'pecheur', geste: null as string | null } as Goule & { geste: string | null }
  images(20, [e])
  expect(filetPorte(0)).toBe('epaule')
  e.geste = 'balance'
  images(60, [e])
  expect(filetPorte(0)).toBe('main')
  images(12, [e])
  e.geste = 'reprise'
  filets = [{ id: 7, position: [0, 1.4, 2], sens: [0, 0, 1], rayon: 0.8 }]
  image([e], [{ type: 'filet', etape: 'lance', filet: 7, point: [0, 1.4, 0] }])
  expect(filetPorte(0)).toBe('rien')
  expect(enVue().map((o) => o.renderOrder)).toEqual([APRES_LES_TACHES, APRES_LES_TACHES]) // le filet et sa corde, que le sang au sol ne couvre pas
  filets = []
  image([e], [{ type: 'filet', etape: 'retombe', filet: 7, point: [0, 0.9, 5] }])
  const loin = enVue()[0]!.position.z
  e.touche = true
  images(60, [e])
  expect(enVue()[0]!.position.z).toBeLessThan(loin - 0.5)
  images(60, [e])
  expect([filetPorte(0), enVue().length]).toEqual(['main', 0])
  images(110, [e])
  expect(filetPorte(0)).toBe('epaule')
  e.geste = null
  image([e])
  e.geste = 'reprise'
  image([e])
  image([e], [{ type: 'filet', etape: 'lance', filet: 8, point: [0, 1.4, 0] }, { type: 'filet', etape: 'retombe', filet: 8, point: [0, 0.9, 5] }])
  image([], [{ type: 'mort', ennemi: 1, sorte: 'pecheur', cause: 'balle', zone: 'buste', point: [0, 0, 0], direction: [0, 0, -1] }])
  images(30, [])
  expect(enVue()).toHaveLength(1)
  expect(Math.abs(enVue()[0]!.position.z - 5)).toBeLessThan(1)
  expect(enVue()[0]!.position.y).toBeLessThan(0.3) // lâché à hauteur de taille, il finit par terre
  expect(enVue()[0]!.position.y).toBeGreaterThan(0)
  module.nouvellePartie()
  images(1, [])
  expect(enVue()).toHaveLength(0)
})

test('le pêcheur : son filet se pose sur ce qu’il trouve, estrade ou escalier ; tué pendant qu’il le ramène, il le laisse où il en est', () => {
  const lancer = (x: number, point: number[]) => {
    module.nouvellePartie()
    const e = { ...goule(1, x), type: 'pecheur', geste: 'reprise' } as Goule
    image([e])
    image([e], [{ type: 'filet', etape: 'lance', filet: 1, point: [x, 1.5, 0] }, { type: 'filet', etape: 'retombe', filet: 1, point }])
    return e
  }
  const tuer = (x: number) => image([], [{ type: 'mort', ennemi: 1, sorte: 'pecheur', cause: 'balle', zone: 'buste', point: [x, 0, 0], direction: [0, 0, -1] }])
  // L'estrade, à 1 m ; en l'air au-dessus d'elle, ou arrêté pile dessus.
  for (const haut of [1.9, 1]) {
    lancer(120, [120, haut, 2])
    tuer(120)
    images(40, [])
    expect(Math.abs(enVue()[0]!.position.y - 1.12)).toBeLessThan(0.12)
  }
  // L'escalier : le dessus de la volée, qui monte vers +x, aux trois quarts de sa longueur.
  const volee = (x: number) => 2 + (x - 170) * Math.tan(0.46) + 0.1 / Math.cos(0.46)
  lancer(172, [172, volee(172) + 0.9, 0.5])
  tuer(172)
  images(60, [])
  // Il épouse la volée : aucun nœud dessous, aucun en l'air.
  const pose = enVue()[0] as THREE.Mesh
  const hauts = Array.from({ length: pose.geometry.getAttribute('position').count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pose.geometry.getAttribute('position') as THREE.BufferAttribute, i).add(pose.position)).map((p) => p.y - volee(p.x))
  expect(Math.min(...hauts)).toBeGreaterThan(-0.05)
  expect(Math.max(...hauts)).toBeLessThan(0.5)
  const e = lancer(0, [0, 0.9, 5])
  images(90, [e])
  const avant = { z: enVue()[0]!.position.z }
  expect(avant.z).toBeLessThan(3)
  tuer(0)
  images(60, [])
  expect(enVue()).toHaveLength(1)
  expect(Math.abs(enVue()[0]!.position.z - avant.z)).toBeLessThan(1) // il glisse encore un peu
})

test('le pêcheur : pris, le joueur a le filet sur lui, celui d’un autre reste au sol ; libre, il le voit repartir, et le coup donné entre-temps se voit', () => {
  const [lui, autre] = [0, 10].map((x, i) => ({ ...goule(i + 1, x), type: 'pecheur', geste: 'balance' as string | null }) as Goule & { geste: string | null })
  images(72, [lui!, autre!])
  lui!.geste = autre!.geste = 'reprise'
  image([lui!, autre!], [{ type: 'filet', etape: 'lance', filet: 1, point: [0, 1.5, 0] }, { type: 'filet', etape: 'lance', filet: 2, point: [10, 1.5, 0] }])
  image([lui!], [{ type: 'mort', ennemi: 2, sorte: 'pecheur', cause: 'balle', zone: 'buste', point: [10, 0, 0], direction: [0, 0, -1] }, { type: 'filet', etape: 'retombe', filet: 2, point: [10, 0.9, 5] }])
  images(40, [lui!])
  filets = [{ id: 1, position: [0, 1.2, 4], sens: [0, 0, 1], rayon: 1.4 }]
  images(5, [lui!])
  expect(enVue()).toHaveLength(3) // en l'air, avec sa corde
  filets = []
  entrave = 150
  image([lui!], [{ type: 'filet', etape: 'prise', filet: 1, point: [0, 0.9, 6] }])
  // Deux secondes et demie, au contact une partie de ce temps.
  for (let i = 0; i < 149; i++) {
    lui!.signal = i > 40 && i < 64
    image([lui!], i === 64 ? [{ type: 'coup', ennemi: 1 }] : [])
    expect(enVue().map((c) => Math.abs(c.position.x - 10) < 1), `image ${i}`).toEqual([true])
    expect(filetPorte(0), `image ${i}`).toBe('rien')
    if (i === 70) expect(os('main_d', 0, 0).x, 'son bras traverse').toBeGreaterThan(0.25)
  }
  entrave = 0
  image([lui!])
  expect(enVue()).toHaveLength(3) // celui du mort, le sien et sa corde
  images(40, [lui!])
  expect([filetPorte(0), enVue().length]).toEqual(['main', 1])
})

test('le filet en l’air reste où il est quand son pêcheur meurt sous le joueur, vole sans lui, et retombe quand ce qui le portait casse', () => {
  const haut = () => {
    const [filet] = enVue() as THREE.Mesh[]
    const { min, max } = new THREE.Box3().setFromBufferAttribute(filet!.geometry.getAttribute('position') as THREE.BufferAttribute)
    return [min.y, max.y].map((y) => y + filet!.position.y)
  }
  const e = { ...goule(1, 0), type: 'pecheur', geste: 'reprise' } as Goule
  joueur.pieds = 2.4
  filets = [{ id: 1, position: [0, 1.4, 2], sens: [0, 0.2, 0.98], rayon: 0.9 }]
  image([e], [{ type: 'filet', etape: 'lance', filet: 1, point: [0, 1.5, 0] }])
  const avant = haut()
  image([], [{ type: 'mort', ennemi: 1, sorte: 'pecheur', cause: 'balle', zone: 'buste', point: [0, 0, 0], direction: [0, 0, -1] }])
  haut().forEach((y, i) => expect(Math.abs(y - avant[i]!)).toBeLessThan(0.15))
  joueur.pieds = 0
  solidite = 0
  // Le pêcheur est mort du même pas : personne au bout.
  module.nouvellePartie()
  image([], [{ type: 'filet', etape: 'lance', filet: 1, point: [0, 1.5, 0] }])
  expect(enVue()).toHaveLength(1)
  // Sur le dessus de ce qui est posé, puis par terre.
  filets = []
  solidite = 50
  const { centre, taille } = volume as { centre: number[]; taille: number[] }
  const dessus = centre[1]! + taille[1]! / 2
  image([], [{ type: 'filet', etape: 'retombe', filet: 1, point: [centre[0]!, dessus + 0.3, centre[2]!] }])
  images(300, [])
  expect(haut()[1]).toBeGreaterThan(dessus - 0.05)
  solidite = 0
  images(200, [])
  expect(haut()[1]).toBeLessThan(0.6)
  module.nouvellePartie()
})

test('le pêcheur : sa tête et son bassin sont, en marche, où la partie les dit à un tir', () => {
  // Douze, car chacun a sa taille.
  const eux = Array.from({ length: 12 }, (_, i) => ({ ...goule(i, 3 * i, 3.5), type: 'pecheur', geste: null }) as Goule)
  images(40, eux)
  const hauts = Array.from({ length: 30 }, () => (image(eux), eux.map((e) => [module.tetes().get(e.id)!.ecart[1], os('bassin', e.x, e.z).y] as const))).flat()
  const moyenne = (k: 0 | 1) => hauts.reduce((s, h) => s + h[k], 0) / hauts.length
  expect(Math.abs(moyenne(0) - MESURES.pecheur.tete.haut)).toBeLessThan(0.12)
  expect(Math.abs(moyenne(1) - MESURES.pecheur.bassin)).toBeLessThan(0.15)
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

test.each([['droit devant', 7.5, 60], ['à sa gauche', 40, 4], ['à sa droite', -25, 4]])('la tête à toucher est celle qui est dessinée : dans la boule, le crâne ; au-dessus d’elle, plus rien ; le joueur %s', (_, x, z) => {
  const vague = [0, 1, 2, 3, 4, 5].map((i) => ({ ...goule(i, 3 * i, 4), type: i < 4 ? 'goule' : 'brute' }) as Goule)
  Object.assign(joueur, { x, z })
  images(50, vague)
  Object.assign(joueur, { x: 0, z: 6 })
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
    const mains = vague.map(() => [Infinity, -Infinity] as [number, number])
    for (let k = 0; k < 90; k++) {
      images(1, vague)
      vague.forEach((e, i) => (recul[i] = Math.min(recul[i]!, os('pied_g', e.x, e.z).z, os('pied_d', e.x, e.z).z)))
      vague.forEach((e, i) => { const { z } = os('main_g', e.x, e.z); mains[i] = [Math.min(mains[i]![0], z), Math.max(mains[i]![1], z)] })
    }
    // Jusqu'où un pied part en arrière, à sa taille : le même pour une même course, de quelque pied qu'elle parte.
    const parCorps = new Map<unknown, Set<number>>()
    const bras = new Map<string, Set<string>>()
    const tailles = new Set<number>()
    vague.forEach((e, i) => {
      const corps = scene.children.find((c) => c.visible && Math.abs(c.position.x - e.x) < 1e-6)!
      const forme = (corps.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).geometry.getAttribute('normal')
      parCorps.set(forme, (parCorps.get(forme) ?? new Set()).add(Math.round(recul[i]! * 10)))
      const jambes = `${(forme as THREE.BufferAttribute).count} ${Math.round(recul[i]! * 10)}`
      bras.set(jambes, (bras.get(jambes) ?? new Set()).add(mains[i]!.map((z) => Math.round(z * 5)).join()))
      tailles.add(corps.scale.x)
      expect(module.tetes().get(e.id)!.rayon / corps.scale.x).toBeCloseTo(type === 'goule' ? 0.17 : 0.2)
    })
    expect(parCorps.size).toBeGreaterThan(1)
    for (const courses of parCorps.values()) expect(courses.size).toBeGreaterThan(1)
    expect(Math.max(...[...bras.values()].map((b) => b.size))).toBeGreaterThan(2) // sur les mêmes jambes, les bras diffèrent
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

test('le fusil de chasse arrache un bras de près, pas de loin ; une grenade, plusieurs membres ; le corps réemployé est entier', () => {
  /** Écart au pire (m) entre chaque membre et ce qui le portait, une fois le corps au sol. */
  const ecarts = (zone: string | null, avec: string, z = 0) =>
    rejouer(() => {
      arme = avec
      const e = { ...goule(1, 0), z }
      images(20, [e])
      image([], [...(zone ? [coup('touche', zone, 0.3)] : []), { ...coup('mort', zone), point: [0, 0, z] }])
      images(200, [])
      arme = 'pistolet'
      const corps = scene.children.find((c) => c.visible)!
      corps.updateMatrixWorld(true)
      const [pres, loin, plaies] = corps.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]
      const place = (nom: string) => corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())
      const longueur = (os: string, parent: string) => place(os).distanceTo(place(parent))
      // Aucun triangle étiré entre le corps et le membre parti : c'est ce que la fente évite.
      let etire = 0
      for (const peau of [pres!, loin!]) {
        peau.skeleton.update()
        const index = peau.geometry.getIndex()!
        const v = [0, 1, 2].map(() => new THREE.Vector3())
        for (let i = 0; i < index.count; i += 3) {
          for (const k of [0, 1, 2]) peau.getVertexPosition(index.getX(i + k), v[k]!)
          etire = Math.max(etire, v[0]!.distanceTo(v[1]!), v[1]!.distanceTo(v[2]!), v[2]!.distanceTo(v[0]!))
        }
      }
      return { bras: longueur('bras_g', 'epaule_g'), jambe: longueur('jambe_g', 'cuisse_g'), tete: longueur('cou', 'poitrine'), etire, plaies: plaies!.visible }
    })
  const entier = ecarts('bras', 'pistolet')
  const [pres, loin, souffle] = [ecarts('bras', 'chasse', 3), ecarts('bras', 'chasse', -20), ecarts(null, 'pistolet')]
  expect([entier.plaies, loin.plaies, pres.plaies, souffle.plaies]).toEqual([false, false, true, true])
  expect(pres.bras).toBeGreaterThan(entier.bras + 0.3)
  expect(loin.bras).toBeLessThan(entier.bras + 0.05)
  expect(pres.jambe).toBeLessThan(entier.jambe + 0.05)
  expect(souffle.jambe).toBeGreaterThan(entier.jambe + 0.3)
  expect(souffle.tete).toBeGreaterThan(entier.tete + 0.3)
  for (const e of [pres, souffle]) expect(e.etire).toBeLessThan(entier.etire + 0.08)
  // La partie suivante reprend les mêmes corps : plus de plaie, et le bras tient.
  expect(ecarts('bras', 'pistolet')).toEqual(entier)
})

/** Le boss, avec ces plaques. */
const PLAQUES = ['tete', 'torse', 'dos', 'epauleGauche', 'epauleDroite', 'jambes']
const boss = (x: number, vitesse = 0, plaques = PLAQUES) => ({ ...goule(1, x, vitesse), type: 'boss', plaques, cap: 0 }) as Goule & { plaques: string[]; cap: number }
/** Les feuilles de plomb tombées ou qui tombent : elles seules sont dans la scène sans squelette ni os. */
const feuilles = () => scene.children.filter((c) => (c as THREE.Mesh).isMesh && !c.name && (c as THREE.Mesh).geometry.boundingBox) as THREE.Mesh[]
const peauDuBoss = () => scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!.getObjectsByProperty('isSkinnedMesh', true).filter((p) => p.visible) as THREE.SkinnedMesh[]
const triangles = () => peauDuBoss()[0]!.geometry.getIndex()!.count / 3

test('Le boss montre les plaques qu’il a encore ; celle qu’il perd tombe à ses pieds, à plat sur le sol, et y reste après lui', () => {
  const e = boss(0)
  images(5, [e])
  const entier = triangles()
  const perdre = (plaque: string) => {
    e.plaques = e.plaques.filter((p) => p !== plaque)
    image([e], [{ type: 'plomb', ennemi: 1, plaque, tombe: true, point: [0, 1.5, 0.4], direction: [0, 0, -1] }])
  }
  // Une balle que le plomb arrête ne détache rien.
  image([e], [{ type: 'plomb', ennemi: 1, plaque: 'torse', tombe: false, point: [0, 1.5, 0.4], direction: [0, 0, -1] }])
  expect([triangles(), feuilles().length]).toEqual([entier, 0])
  perdre('torse')
  expect(triangles()).toBeLessThan(entier)
  expect(feuilles()).toHaveLength(2)
  for (const { position } of feuilles()) expect(position.y).toBeGreaterThan(1) // elle part d'où il la portait
  for (const { renderOrder } of feuilles()) expect(renderOrder).toBe(APRES_LES_TACHES)
  images(90, [e])
  const poses = () => feuilles().map((f) => {
    f.updateMatrixWorld(true)
    return new THREE.Box3().setFromObject(f, true)
  })
  for (const { min, max } of poses()) {
    expect(min.y).toBeCloseTo(0, 2)
    expect(max.y).toBeLessThan(0.35)
    expect(Math.hypot((min.x + max.x) / 2, (min.z + max.z) / 2)).toBeLessThan(1.5)
  }
  const avant = poses()
  for (const plaque of ['tete', 'dos', 'epauleGauche', 'epauleDroite', 'jambes']) perdre(plaque)
  expect(feuilles()).toHaveLength(2 + 1 + 2 + 1 + 1 + 4) // une par os qui les tient
  image([], [{ type: 'mort', ennemi: 1, sorte: 'boss', cause: 'balle', zone: 'buste', point: [0, 0, 0], direction: [0, 0, -1] }])
  images(120, [])
  expect(poses().slice(0, 2)).toEqual(avant)
  for (const { min } of poses()) expect(min.y).toBeCloseTo(0, 2)
  module.nouvellePartie()
  expect(feuilles()).toHaveLength(0)
})

test('Le boss tué du coup qui fait sauter sa plaque ne la porte plus', () => {
  const e = boss(0)
  images(5, [e])
  const [peau, entier] = [peauDuBoss()[0]!, triangles()]
  image([], [
    { type: 'plomb', ennemi: 1, plaque: 'torse', tombe: true, point: [0, 1.5, 0.4], direction: [0, 0, -1] },
    { type: 'mort', ennemi: 1, sorte: 'boss', cause: 'balle', zone: 'buste', point: [0, 0, 0], direction: [0, 0, -1] },
  ])
  expect(feuilles()).toHaveLength(2)
  expect(peau.geometry.getIndex()!.count / 3).toBeLessThan(entier)
})

test('Le plomb qui arrête un tir n’en fait pas la cause de sa mort : sa tête tient', () => {
  const cou = (evenements: object[]) => {
    module.nouvellePartie()
    arme = 'chasse'
    const e = { ...boss(0), z: 3 }
    images(5, [e])
    const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
    image([], [...evenements, { ...coup('mort', 'buste'), sorte: 'boss', point: [0, 0, 3] }])
    images(100, [])
    arme = 'pistolet'
    corps.updateMatrixWorld(true)
    const [tete, buste] = ['cou', 'poitrine'].map((nom) => corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
    return tete!.distanceTo(buste!)
  }
  const arrete = { type: 'plomb', ennemi: 1, plaque: 'tete', tombe: false, point: [0, 1.9, 3.3], direction: [0, 0, -1] }
  expect(cou([coup('touche', 'buste', 0.3), arrete])).toBeLessThan(0.5)
  expect(cou([coup('touche', 'tete', 0.3)])).toBeGreaterThan(0.5) // là, elle part
})

test('Une feuille de plomb se couche sur une pente comme sur le plat', () => {
  const pente = 0.46
  const dessous = new THREE.Vector3(-Math.sin(pente), -Math.cos(pente), 0) // le bas de la pente est vers -x
  const feuille = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.02))
  feuille.position.set(0, 1.4, 0)
  const avancer = lacher({ feuille, face: new THREE.Vector3(0, 0, 1) }, ([x]) => ({ sol: x * Math.tan(pente), dessous }))
  while (avancer(1 / 60));
  feuille.updateMatrixWorld(true)
  const coins = feuille.geometry.getAttribute('position')
  const hauteurs = Array.from({ length: coins.count }, (_, i) => -feuille.localToWorld(new THREE.Vector3().fromBufferAttribute(coins, i)).dot(dessous))
  expect(Math.min(...hauteurs)).toBeCloseTo(0, 4)
  expect(Math.max(...hauteurs)).toBeCloseTo(0.02, 4)
})

test('Le boss arme son coup deux fois plus longtemps qu’une goule, et se tourne où la partie le dit, pas vers le joueur', () => {
  const e = boss(0)
  e.cap = Math.PI / 2
  images(40, [e])
  const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
  expect(corps.rotation.y).toBeCloseTo(Math.PI / 2, 2)
  e.signal = true
  images(24, [e]) // le signal d'une goule serait fini
  const main = () => os('main_d', 0, 0).toArray()
  const milieu = main()
  images(20, [e])
  expect(Math.hypot(...main().map((v, i) => v - milieu[i]!))).toBeGreaterThan(0.05)
})

test('Le boss fait tourner son crochet, le lance, tire dessus, et la chaîne rompue lui revient ; mort, plus de chaîne', () => {
  const e = { ...boss(0), geste: null as string | null }
  images(20, [e])
  expect(enVue()).toHaveLength(0)
  const main = () => scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!.getObjectByName('main_d')!.getWorldPosition(new THREE.Vector3())
  /** Le bout de la chaîne : son point le plus loin de la main. */
  const loin = () => {
    const [chaine] = enVue() as THREE.Mesh[]
    const place = chaine!.geometry.getAttribute('position') as THREE.BufferAttribute
    expect(chaine!.position.distanceTo(main())).toBeLessThan(1e-3)
    return Math.max(...Array.from({ length: place.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(place, i).length()))
  }
  e.geste = 'grappin'
  const attente = main()
  images(30, [e])
  expect(main().distanceTo(attente)).toBeGreaterThan(0.1)
  expect(loin()).toBeLessThan(1)
  images(30, [e])
  e.geste = null
  // Il file sans jamais reculer, même au départ, quand la partie le compte encore derrière la main, et entre deux pas.
  for (let i = 0, avant = 0; i < 24; i++) {
    const [pas, part] = [Math.floor(i / 2), i % 2 ? 0.9 : 0.4]
    grappin = { etape: 'vol', de: [0, 1.4, 0], bout: [0, 1.4, (22 / 60) * pas], reste: 1 }
    image([e], [], part)
    expect(loin(), `${i}`).toBeGreaterThan(avant - 0.02)
    avant = loin()
    if (i === 23) expect(avant).toBeGreaterThan(2.5)
  }
  grappin = { etape: 'tient', de: [0, 1.4, 0], bout: [0, 1, 6], reste: 1 }
  images(30, [e])
  expect(Math.abs(loin() - main().distanceTo(new THREE.Vector3(0, 1, 6)))).toBeLessThan(0.15)
  grappin = null
  for (let i = 0, avant = loin(); enVue().length; i++) {
    image([e])
    if (!enVue().length) break
    expect(loin()).toBeLessThan(avant + 0.3)
    avant = loin()
    expect(i).toBeLessThan(40)
  }
  // Ses bras reviennent à l'attente, comme ceux de celui qui n'a rien lancé. Moins de 4 s en tout : au-delà il crie, les bras levés (CRI, src/goules/jeu.ts).
  images(60, [e])
  expect(Math.abs(main().y - attente.y)).toBeLessThan(0.15)
  grappin = { etape: 'tient', de: [0, 1.4, 0], bout: [0, 1, 6], reste: 1 }
  image([e])
  // Le joueur mort, la partie se fige sans rien dire : il lâche quand même.
  finie = true
  images(40, [e])
  expect(enVue()).toHaveLength(0)
  finie = false
  image([e])
  image([], [{ type: 'mort', ennemi: 1, sorte: 'boss', cause: 'balle', zone: 'buste', point: [0, 0, 0], direction: [0, 0, -1] }])
  grappin = null
  expect(enVue()).toHaveLength(0)
})

test('Le boss est là où une balle le cherche : la tête et le bassin de src/partie/zones.ts', () => {
  for (const vitesse of [2.5, 7]) {
    module.nouvellePartie()
    const e = boss(0, vitesse)
    images(60, [e])
    const mesures = Array.from({ length: 60 }, () => {
      image([e])
      const { ecart } = module.tetes().get(1)!
      return [ecart[1], ecart[2], os('bassin', 0, e.z).y]
    })
    const moyenne = (i: number) => mesures.reduce((s, m) => s + m[i]!, 0) / mesures.length
    expect(Math.abs(moyenne(0) - MESURES.boss.tete.haut)).toBeLessThan(0.18)
    expect(Math.abs(moyenne(2) - MESURES.boss.bassin)).toBeLessThan(0.15)
  }
})

test('la sprinteuse se baisse dans un petit trou d’un mètre de haut, et se relève de l’autre côté', () => {
  const e = { ...goule(1, 0, 8), type: 'sprinteuse', passage: null } as unknown as Goule & { passage: string | null }
  /** Le plus haut de sa peau. */
  const haut = () => {
    const corps = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
    corps.updateMatrixWorld(true)
    const peau = corps.getObjectsByProperty('isSkinnedMesh', true).find((p) => p.visible) as THREE.SkinnedMesh
    const [n, ou] = [peau.geometry.getAttribute('position').count, new THREE.Vector3()]
    return Array.from({ length: n }, (_, i) => peau.localToWorld(peau.getVertexPosition(i, ou)).y).reduce((m, y) => Math.max(m, y))
  }
  images(40, [e])
  expect(haut()).toBeGreaterThan(1.15)
  Object.assign(e, { passage: 'trou', vitesse: 4.8 })
  images(10, [e])
  for (let i = 0; i < 25; i++) (image([e]), expect(haut(), `image ${i}`).toBeLessThan(1.07)) // les plus grandes frôlent la brique
  // Son signal commencé en bas ne se perd pas quand elle se relève.
  Object.assign(e, { signal: true })
  image([e])
  Object.assign(e, { passage: null, vitesse: 0 })
  image([e])
  Object.assign(e, { signal: false, vitesse: 8 })
  images(20, [e])
  expect(haut()).toBeGreaterThan(1.15)
})

/** Un ennemi de ce type, à qui il manque ces membres. */
const mutile = (type: string, vitesse = 0, perdus: string[] = []) => ({ ...goule(1, 0, vitesse), type, perdus })
const vu = (ou = scene) => ou.children.find((c) => c.visible && c.getObjectByName('bassin'))!
/** Les membres tombés d'un vivant : des maillages sans squelette. */
const membresAuSol = () => scene.children.filter((c) => (c as THREE.Mesh).isMesh && c.visible && !(c as THREE.SkinnedMesh).isSkinnedMesh && (c as THREE.Mesh).geometry.boundingBox) as THREE.Mesh[]

test.each(['goule', 'brute', 'sprinteuse', 'echafaudeur', 'pecheur'])('%s, une jambe en moins : à plat ventre, sur ses mains, et ce qu’on en voit est ce qu’une balle touche', (type) => {
  rejouer(() => {
    const e = mutile(type, 1.4)
    images(30, [e])
    e.perdus = ['jambe_g']
    images(60, [e])
    const [tout, tronc, membres] = [sommets(e, /./), sommets(e, /^(bassin|ventre|poitrine|cuisse|jambe_d)/), sommets(e, /^main/)]
    const taille = tailleCouche(type as 'goule')
    const [a, b, [large, plusLarge]] = [COUCHE.epaules, COUCHE.pied, COUCHE.rayon]
    let [dehors, total, avant] = [0, 0, [] as THREE.Vector3[]]
    const glisse: number[] = []
    for (let k = 0; k < 64; k++) {
      images(1, [e])
      expect(Math.max(...tout().map((q) => q.y)), 'hauteur').toBeLessThan((RAMPER.hauteur + 0.05) * taille)
      const mains = membres()
      expect(Math.min(...mains.map((q) => q.y)), 'une main porte').toBeLessThan(0.05)
      expect(Math.min(...mains.map((q) => q.y)), 'mains sous le sol').toBeGreaterThan(-0.08)
      mains.forEach((q, n) => avant[n] && q.y < 0.03 && avant[n].y < 0.03 && glisse.push(Math.abs(q.z - avant[n].z + e.vitesse * IMAGE) / IMAGE))
      avant = mains
      for (const q of tronc().filter((q) => q.y > 0)) {
        const part = Math.min(1, Math.max(0, (q.z / taille - a[0]) / (b[0] - a[0])))
        dehors += Math.hypot(q.x, q.y - (a[1] + (b[1] - a[1]) * part) * taille, q.z - (a[0] + (b[0] - a[0]) * part) * taille) > (large + (plusLarge - large) * part) * taille ? 1 : 0
        total++
      }
      const { ecart } = module.tetes().get(1)!
      expect(Math.hypot(ecart[0], ecart[1] - COUCHE.tete[1] * taille, ecart[2] - COUCHE.tete[0] * taille), 'tête').toBeLessThan(0.15)
    }
    expect(dehors / total, 'tronc et jambes hors de portée des balles').toBeLessThan(0.1)
    expect(glisse.reduce((s, v) => s + v, 0) / glisse.length, 'glisse').toBeLessThan(0.35 * e.vitesse)
  })
})

test('le membre perdu tombe au sol près d’elle, la chair à vif reste, et la mort ne le lui rend pas ; le corps repris est entier', () => {
  rejouer(() => {
    const e = mutile('goule')
    images(20, [e])
    expect(membresAuSol()).toHaveLength(0)
    const bras = () => { const corps = vu(); corps.updateMatrixWorld(true); return sommets(e, /^(avantbras|main)_g/)() }
    const etendue = (l: THREE.Vector3[]) => Math.max(...l.map((q) => q.distanceTo(l[0]!)))
    expect(etendue(bras())).toBeGreaterThan(0.2)
    e.perdus = ['bras_g']
    image([e], [coup('touche', 'bras', 0.3)])
    images(90, [e])
    const [membre] = membresAuSol()
    expect(membresAuSol().map((m) => m.renderOrder)).toEqual([APRES_LES_TACHES])
    const boite = new THREE.Box3().setFromObject(membre!, true)
    expect(boite.min.y).toBeCloseTo(0, 1)
    expect(boite.max.y).toBeLessThan(0.35) // couché
    expect(Math.max(...boite.getSize(new THREE.Vector3()).toArray())).toBeGreaterThan(0.35) // un bras entier
    expect(membre!.position.distanceTo(new THREE.Vector3(0, 0, 0))).toBeLessThan(1.5)
    expect(etendue(bras())).toBeLessThan(0.05)
    expect(os('tete', 0, 0).y).toBeGreaterThan(1) // debout
    expect((vu().getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh).visible).toBe(true)
    image([], [coup('mort', null)])
    images(60, [])
    expect(etendue(bras())).toBeLessThan(0.05)
    expect(bras().every((q) => Number.isFinite(q.x + q.y + q.z))).toBe(true)
  })
  rejouer(() => {
    // Une mort qui arrache un autre membre ne rend pas le premier.
    const e = { ...mutile('goule', 0, ['bras_g']), z: 3 }
    images(20, [e])
    const chair = () => (vu().getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh).geometry.getAttribute('position').count
    const avant = chair()
    arme = 'chasse'
    image([], [coup('touche', 'jambes', 0.3), { ...coup('mort', 'jambes'), point: [0, 0, 3] }])
    arme = 'pistolet'
    images(120, [])
    const etendue = (l: THREE.Vector3[]) => Math.max(...l.map((q) => q.distanceTo(l[0]!)))
    expect(etendue(sommets(e, /^(avantbras|main)_g/)())).toBeLessThan(0.05)
    const place = (nom: string) => vu().getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())
    expect(place('jambe_g').distanceTo(place('cuisse_g'))).toBeGreaterThan(0.5)
    expect(chair(), 'les deux plaies').toBe(2 * avant)
  })
  rejouer(() => {
    // Touché au bras qu'il n'a plus : pas de seconde plaie.
    const e = { ...mutile('goule', 0, ['bras_g']), z: 3 }
    images(20, [e])
    const chair = () => (vu().getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh).geometry.getAttribute('position').count
    const avant = chair()
    arme = 'chasse'
    image([], [coup('touche', 'bras', 0.3), { ...coup('mort', 'bras'), point: [0, 0, 3] }])
    arme = 'pistolet'
    expect(chair()).toBe(avant)
  })
  // Le même bras arraché, ventre fermé puis ouvert : la chair n'est pas la même.
  const chairDe = (zone: string) =>
    rejouer(() => {
      images(20, [{ ...goule(1, 0), z: 3 }])
      arme = 'chasse'
      image([], [coup('touche', zone, 0.3), { ...coup('mort', zone), point: [0, 0, 3] }])
      arme = 'pistolet'
      expect(membresAuSol()).toHaveLength(zone === 'buste' ? 1 : 0)
      return (vu().getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh).geometry.getAttribute('position').count
    })
  expect(chairDe('buste')).toBeGreaterThan(chairDe('bras') + 100)
  module.nouvellePartie()
  expect(membresAuSol()).toHaveLength(0)
  const neuve = goule(1, 0)
  images(5, [neuve])
  for (const nom of ['bras_g', 'jambe_g']) expect(vu().getObjectByName(nom)!.scale.x).toBe(1)
})

test('un bras en moins, elle frappe de l’autre ; à terre, elle lève le bras avant de frapper', () => {
  for (const [perdus, main] of [[['bras_g'], 'main_d'], [['bras_d'], 'main_g'], [['jambe_g', 'bras_g'], 'main_d'], [['jambe_d', 'bras_d'], 'main_g']] as const)
    for (let essai = 0; essai < 6; essai++) {
      module.nouvellePartie()
      const e = mutile('goule', 0, [...perdus])
      images(60, [e])
      const [autre, avant] = [main === 'main_d' ? 'bras_g' : 'bras_d', os(main, 0, 0)]
      e.signal = true
      let [leve, dos] = [0, 0]
      for (let k = 0; k < 24; k++) (images(1, [e]), (leve = Math.max(leve, os(main, 0, 0).distanceTo(avant))), (dos = Math.max(dos, os('poitrine', 0, 0).y)))
      if (perdus.length > 1) expect(dos, 'il ne se relève pas').toBeLessThan(0.5)
      expect(leve, `${perdus.join()} : ${main}`).toBeGreaterThan(perdus.length > 1 ? 0.6 : 0.25)
      expect(vu().getObjectByName(autre)!.scale.x).toBeLessThan(0.01)
    }
})

test('chaque arme a sa mort : la sulfateuse hache et éventre de loin, le fusil de chasse n’éventre que de près au buste, la balle, la mailloche et le feu laissent le corps entier', () => {
  /** Ce qui reste d'une goule tuée ainsi : les os qui ne tiennent plus, les boyaux au sol, et la hauteur du bassin au plus haut. */
  const mourir = (avec: string, zone: string | null, cause: string, z = 0, type = 'goule') =>
    rejouer(() => {
      arme = avec
      const e = { ...goule(1, 0), z, type }
      images(20, [e])
      const place = (nom: string) => (vu().updateMatrixWorld(true), vu().getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
      const loin = ([os_, parent]: readonly [string, string]) => place(os_).distanceTo(place(parent))
      const ATTACHES = [['cou', 'poitrine'], ['bras_g', 'epaule_g'], ['bras_d', 'epaule_d'], ['jambe_g', 'cuisse_g'], ['jambe_d', 'cuisse_d']] as const
      const entier = ATTACHES.map(loin)
      image([], [...(zone ? [coup('touche', zone, 0.3)] : []), { ...coup('mort', zone), sorte: type, cause, point: [0, 0, z] }])
      let haut = 0
      for (let k = 0; k < 200; k++) (images(1, []), (haut = Math.max(haut, os('bassin', 0, z).y)))
      arme = 'pistolet'
      return { morceaux: ATTACHES.filter((c, i) => loin(c) > entier[i]! + 0.1).map(([c]) => c as string), boyaux: membresAuSol(), haut }
    })
  const LOIN = -20
  const [balle, mailloche, feu, chasse, chasseLoin, sulfateuse, tete, jambes, souffle] = [
    mourir('pistolet', 'buste', 'balle', LOIN), mourir('chasse', 'buste', 'coup', 3), mourir('sulfateuse', null, 'feu', LOIN), mourir('chasse', 'buste', 'balle', 3), mourir('chasse', 'buste', 'balle', LOIN),
    mourir('sulfateuse', 'buste', 'balle', LOIN), mourir('sulfateuse', 'tete', 'balle', LOIN), mourir('sulfateuse', 'jambes', 'balle', LOIN), mourir('pistolet', null, 'explosion', LOIN),
  ]
  for (const entier of [balle, mailloche, feu, chasseLoin]) expect([entier.morceaux, entier.boyaux.length]).toEqual([[], 0])
  expect([chasse.morceaux, chasse.boyaux.length]).toEqual([['bras_g'], 1])
  expect([sulfateuse.morceaux, sulfateuse.boyaux.length]).toEqual([['bras_g', 'jambe_d'], 1])
  expect([tete.morceaux, tete.boyaux.length]).toEqual([['cou', 'bras_g'], 0])
  expect([jambes.morceaux, jambes.boyaux.length]).toEqual([['jambe_g', 'jambe_d'], 1])
  expect(souffle.boyaux).toHaveLength(1)
  // Le feu ne soulève personne : il s'écroule.
  expect(feu.haut).toBeLessThan(balle.haut + 0.05)
  expect(souffle.haut).toBeGreaterThan(balle.haut + 0.1)
  // Une tourelle n'est pas la sulfateuse que le joueur tient ; le boss a du plomb sur le ventre.
  expect(mourir('sulfateuse', 'buste', 'tourelle', LOIN).morceaux).toEqual([])
  expect(mourir('sulfateuse', 'buste', 'balle', LOIN, 'boss').boyaux).toHaveLength(0)
  // Le chien ne perd jamais de membre.
  for (const [avec, zone, cause, z] of [['sulfateuse', 'buste', 'balle', LOIN], ['sulfateuse', 'tete', 'balle', LOIN], ['sulfateuse', 'jambes', 'balle', LOIN], ['chasse', 'buste', 'balle', 3], ['pistolet', null, 'explosion', LOIN]] as const) expect(mourir(avec, zone, cause, z, 'chien').morceaux, `${avec} ${zone} ${cause}`).toEqual([])
})

test('les boyaux tombent à plat au sol et y restent ; sur le corps, ils sortent du ventre et le suivent', () => {
  rejouer(() => {
    arme = 'sulfateuse'
    const e = goule(1, 0)
    images(20, [e])
    const ventre = vu().getObjectByName('ventre')!.getWorldPosition(new THREE.Vector3()).z
    image([], [coup('touche', 'buste', 0.3), coup('mort', 'buste')])
    arme = 'pistolet'
    const plaies = vu().getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh
    const pendants = () => {
      vu().updateMatrixWorld(true)
      plaies.skeleton.update()
      const rangs = ['ventre', 'bassin'].map((nom) => plaies.skeleton.bones.findIndex((o) => o.name === nom))
      const os_ = plaies.geometry.getAttribute('skinIndex')
      return Array.from({ length: os_.count }, (_, i) => i).filter((i) => rangs.includes(os_.getX(i))).map((i) => plaies.localToWorld(plaies.getVertexPosition(i, new THREE.Vector3())))
    }
    const bassin = () => vu().getObjectByName('bassin')!.getWorldPosition(new THREE.Vector3())
    const auPlusLoin = () => Math.max(...pendants().map((q) => q.distanceTo(bassin())))
    expect(pendants().length).toBeGreaterThan(100)
    expect(auPlusLoin()).toBeLessThan(0.6)
    images(200, [])
    expect(auPlusLoin()).toBeLessThan(0.6)
    expect([...vu().getObjectsByProperty('isSkinnedMesh', true), membresAuSol()[0]!].map((m) => m.renderOrder)).toEqual(Array(4).fill(APRES_LES_TACHES))
    const boite = new THREE.Box3().setFromObject(membresAuSol()[0]!, true)
    expect([boite.min.y, boite.max.y]).toEqual([expect.closeTo(0, 1), expect.closeTo(0.05, 1)])
    expect(boite.getSize(new THREE.Vector3()).x).toBeGreaterThan(0.25)
    expect(membresAuSol()[0]!.position.z, 'du côté où allait le coup').toBeLessThan(ventre - 0.15)
  })
})

// Il en reste un sur 120 : les butées de l'épaule, au-dessus de la tête, relancent parfois un bras que rien ne retient.
test('deux secondes après le coup, un mort n’agite plus un membre', { tags: ['long'] }, () => {
  const agites: number[] = []
  for (let graine = 1; graine <= 120; graine++) {
    const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(graine))
    module.nouvellePartie()
    const joue = (ennemis: object[], evenements: object[] = []) => {
      const etat = { joueur, arme: { portees: [{ nom: 'sulfateuse' }], enMain: 0 }, ennemis, gisants: [], evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
      module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
      for (const e of evenements) module.evenement(e, etat)
    }
    for (let k = 0; k < 30; k++) joue([goule(1, 0)])
    const lui = vu()
    joue([], [coup('touche', 'buste'), coup('mort', 'buste')])
    const places = () => (lui.updateMatrixWorld(true), ['main_g', 'main_d', 'pied_g', 'pied_d'].map((nom) => lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())))
    for (let k = 0; k < 120; k++) joue([])
    let [vus, pire] = [places(), 0]
    for (let k = 1; k <= 90; k++) {
      joue([])
      if (k % 10) continue
      const ici = places()
      pire = Math.max(pire, ...ici.map((v, i) => v.distanceTo(vus[i]!)))
      vus = ici
    }
    if (pire > 0.15) agites.push(graine)
    hasard.mockRestore()
  }
  expect(agites.length, agites.join()).toBeLessThanOrEqual(1)
})

test('le revenant : son corps reste là quoi qu’il en meure d’autres, remue de plus en plus, puis se relève d’où il gît, sans saut, jusqu’à être debout ; entier sauf ce qu’il avait perdu', { tags: ['long'] }, () => {
  for (const perdus of [[], ['bras_g'], ['jambe_d']]) {
    const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(7))
    module.nouvellePartie()
    hasard.mockRestore()
    const joue = (ennemis: object[], gisants: object[], evenements: object[] = []) => {
      module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat: { joueur, arme: { portees: [{ nom: 'sulfateuse' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }, part: 1, ecoule: IMAGE, mains: true })
      for (const e of evenements) module.evenement(e, { joueur, arme: { portees: [{ nom: 'sulfateuse' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 })
    }
    const avant = perdus.length ? { perdus } : {}
    for (let k = 0; k < 30; k++) joue([{ ...goule(1, 0), ...avant }], [])
    const lui = vu()
    const place = (nom: string) => (lui.updateMatrixWorld(true), lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
    const tombes = membresAuSol().length
    const debout = place('tete').y
    const attaches = () => ['cou', 'bras_g', 'bras_d', 'jambe_g', 'jambe_d'].map((nom) => lui.getObjectByName(nom)!.position.clone())
    const attachesAvant = attaches()
    const gisant = (eveil: number) => [{ ennemi: 1, eveil }]
    joue([], gisant(0), [coup('touche', 'buste'), { ...coup('mort', 'buste'), revient: true }])
    for (let k = 0; k < 200; k++) joue([], gisant(0))
    expect(membresAuSol(), 'ni membre ni boyaux de plus').toHaveLength(tombes)
    expect(place('tete').y).toBeLessThan(0.6)
    expect((lui.getObjectsByProperty('isSkinnedMesh', true)[2] as THREE.SkinnedMesh).visible, 'il tombe entier').toBe(perdus.length > 0)
    // Cinquante autres meurent entre-temps : le sien n'est pas repris.
    for (let k = 0; k < 50; k++) {
      joue([goule(100 + k, 5)], gisant(0))
      joue([], gisant(0), [{ ...coup('mort', 'buste'), ennemi: 100 + k, cause: 'coup', point: [5, 0, 0] }])
    }
    const [couche, mains] = [place('tete'), ['main_g', 'main_d', 'pied_g', 'pied_d']]
    const immobile = mains.map(place)
    const ecart = () => Math.max(...mains.map((m, i) => place(m).distanceTo(immobile[i]!)))
    joue([], gisant(0))
    expect(ecart()).toBeLessThan(1e-3)
    let [tot, tard] = [0, 0]
    for (let eveil = 1; eveil <= 150; eveil++) {
      joue([], gisant(eveil))
      if (eveil < 50) tot = Math.max(tot, ecart())
      else if (eveil > 100) tard = Math.max(tard, ecart())
    }
    expect(tot, 'il remue').toBeGreaterThan(0.03)
    expect(tard, 'plus fort').toBeGreaterThan(1.3 * tot)
    expect(place('tete').distanceTo(couche)).toBeLessThan(0.5)
    // Il se relève : le même corps, sans saut d'une image à l'autre.
    const auSolAvant = membresAuSol().length
    const e = { ...goule(200, 0), revenu: 1, ...avant }
    // Sauf ce qui pend à un membre perdu, réduit à un point.
    const siens = ARTICULATIONS.filter((nom) => !perdus.some((p) => nom.endsWith(p.slice(-2)) && (p.startsWith('bras') ? /bras|main/ : /jambe|pied/).test(nom)))
    let [dernieres, saut] = [siens.map(place), 0]
    for (let k = 0; k < RELEVE; k++) {
      joue([e], [])
      const ici = siens.map(place)
      saut = Math.max(saut, ...ici.map((p, i) => p.distanceTo(dernieres[i]!)))
      dernieres = ici
    }
    const derniere = place('tete')
    expect(scene.children.filter((c) => c.visible && c.getObjectByName('bassin') && Math.abs(c.position.x) < 1)).toEqual([lui])
    expect(saut).toBeLessThan(0.14)
    expect(Math.abs(derniere.y - debout), 'à la hauteur qu’il avait').toBeLessThan(0.25)
    for (const os_ of ['bras_g', 'bras_d', 'jambe_g', 'jambe_d']) expect(lui.getObjectByName(os_)!.scale.x).toBeCloseTo(perdus.includes(os_) ? 0 : 1, 3)
    expect(membresAuSol(), 'ce qu’il a perdu ne retombe pas').toHaveLength(auSolAvant)
    attaches().forEach((la, i) => expect(la.distanceTo(attachesAvant[i]!), 'ses os à leur place').toBeLessThan(1e-5))
    // Debout, il est comme n'importe quel autre : la même pose qu'un corps qui n'est jamais mort.
    const [bassin, tete] = [place('bassin'), place('tete')]
    for (let k = 0; k < 5; k++) joue([e], [])
    expect(place('bassin').distanceTo(bassin) + place('tete').distanceTo(tete)).toBeLessThan(0.1)
  }
})

test('le gisant qui renonce redevient un mort comme les autres ; une autre partie l’oublie', () => {
  const joue = (ennemis: object[], gisants: object[], evenements: object[] = []) => {
    const etat = { joueur, arme: { portees: [{ nom: 'pistolet' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
    for (const e of evenements) module.evenement(e, etat)
  }
  const corps = () => scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))
  joue([goule(1, 0)], [])
  joue([], [{ ennemi: 1, eveil: 0 }], [{ ...coup('mort', 'buste'), revient: true }])
  joue([], [])
  // Douze morts plus tard, il est figé là comme eux, et rend son corps.
  const [lui] = corps()
  for (let k = 0; k < 400; k++) joue([], [])
  camera.position.set(0, 1.6, 30)
  for (let k = 0; k < 12; k++) (joue([goule(10 + k, 8)], []), joue([], [], [{ ...coup('mort', 'buste'), ennemi: 10 + k, point: [8, 0, 0] }]))
  camera.position.set(0, 0, 0)
  expect(lui!.visible && lui!.position.x === 0).toBe(false)
  expect(figes().filter(({ lieu }) => Math.hypot(lieu.x, lieu.z) < 2)).toHaveLength(1)
  module.nouvellePartie()
  joue([], [])
  expect(corps()).toHaveLength(0)
})

test('tué en grimpant, son corps tombe, puis se relève de là où il gît sans passer sous le sol ; une autre partie oublie celui qui attend', () => {
  const joue = (ennemis: object[], gisants: object[], evenements: object[] = []) => {
    const etat = { joueur, arme: { portees: [{ nom: 'pistolet' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
    for (const e of evenements) module.evenement(e, etat)
  }
  for (let k = 0; k < 20; k++) joue([{ ...goule(1, 0), pieds: 3 }], [])
  const lui = vu()
  const place = (nom: string) => (lui.updateMatrixWorld(true), lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
  joue([], [{ ennemi: 1, eveil: 0 }], [{ ...coup('mort', 'buste'), point: [0, 3, 0], revient: true }])
  for (let k = 0; k < 400; k++) joue([], [{ ennemi: 1, eveil: 0 }])
  expect(place('bassin').y).toBeLessThan(0.6)
  let [avant, saut, bas] = [place('bassin'), 0, Infinity]
  for (let k = 0; k < RELEVE; k++) {
    joue([{ ...goule(2, 0), revenu: 1 }], [])
    const ici = place('bassin')
    ;[saut, bas, avant] = [Math.max(saut, ici.distanceTo(avant)), Math.min(bas, ici.y), ici]
  }
  expect(vu()).toBe(lui)
  expect(saut).toBeLessThan(0.1)
  expect(bas).toBeGreaterThan(0)
  expect(avant.y).toBeGreaterThan(0.6)
  // Le même numéro, dans la partie suivante, est un autre : il n'a pas de corps qui l'attend.
  joue([], [{ ennemi: 2, eveil: 0 }], [{ ...coup('mort', 'buste'), ennemi: 2, revient: true }])
  module.nouvellePartie()
  joue([], [{ ennemi: 2, eveil: 60 }])
  expect(scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))).toHaveLength(0)
  joue([goule(5, 4)], [{ ennemi: 2, eveil: 61 }])
  const autre = scene.children.find((c) => c.visible && c.getObjectByName('bassin'))!
  const [main] = [autre.getObjectByName('main_g')!.getWorldPosition(new THREE.Vector3())]
  joue([goule(5, 4), { ...goule(6, 0), revenu: 2 }], [])
  expect(scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))).toHaveLength(2)
  autre.updateMatrixWorld(true)
  expect(autre.getObjectByName('main_g')!.getWorldPosition(new THREE.Vector3()).distanceTo(main)).toBeLessThan(0.2)
})

// Des graines où le corps, tourné presque à l'opposé de sa pose d'arrivée, changeait de côté d'un coup, jusqu'à 1,3 m.
test.each([
  ['le joueur derrière', { x: 0, z: -6 }, 0, 113],
  ['le joueur à droite', { x: 6, z: 0 }, 0, 789],
  ['vu de plus de 18 m, une image sur deux', { x: 0, z: -30 }, 0, 1350],
  ['vu de plus de 18 m, l’autre image sur deux', { x: 0, z: -30 }, 1, 113],
])('tué en pleine course, il se relève là où il gît, sans saut : %s', (_, place, decalage, graine) => {
  const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(graine))
  module.nouvellePartie()
  const eux = { ...place, pieds: 0, yeux: 1.65 }
  const joue = (ennemis: ReturnType<typeof goule>[], gisants: object[], evenements: object[] = [], vers: object = joueur) => {
    const etat = { joueur: vers, arme: { portees: [{ nom: 'pistolet' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    module.image({ avant: { joueur: vers, ennemis: ennemis.map((e) => ({ ...e, z: e.z - e.vitesse * IMAGE })) }, etat, part: 1, ecoule: IMAGE, mains: true })
    for (const e of evenements) module.evenement(e, etat)
  }
  const course = goule(1, 0, 7)
  for (let k = 0; k < 60; k++) (course.z = (k - 59) * 7 * IMAGE), joue([{ ...course }], [], [], { x: 0, z: 6, pieds: 0, yeux: 1.65 })
  const lui = vu()
  const os = () => (lui.updateMatrixWorld(true), ['bassin', 'tete', 'main_g', 'main_d', 'pied_g', 'pied_d'].map((nom) => lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())))
  joue([], [{ ennemi: 1, eveil: 0 }], [{ ...coup('mort', 'buste'), revient: true }])
  for (let k = 0; k < 400 + decalage; k++) joue([], [{ ennemi: 1, eveil: 0 }])
  const loin = camera.position.clone()
  if (place.z === -30) camera.position.set(0, 1.6, -30)
  try {
    let avant = os()
    expect(Math.hypot(avant[0]!.x, avant[0]!.z)).toBeLessThan(1.5)
    let saut = 0
    for (let k = 0; k < RELEVE; k++) {
      joue([Object.assign(goule(2, 0), { revenu: 1 })], [], [], eux)
      const ici = os()
      saut = Math.max(saut, ...ici.map((p, i) => p.distanceTo(avant[i]!)))
      avant = ici
    }
    expect(vu()).toBe(lui)
    expect(saut).toBeLessThan(0.2)
    expect(avant[1]!.y).toBeGreaterThan(0.8)
  } finally {
    camera.position.copy(loin)
    hasard.mockRestore()
  }
})

// Le genou ou le coude d'un corps couché changeait de côté d'un coup, de 14 à 59 cm, dans la plupart de ces douze morts (#125).
test('d’où qu’il soit tombé, il se relève sans qu’une articulation saute, genoux et coudes compris', { tags: ['long'] }, () => {
  const joue = (ennemis: object[], gisants: object[], evenements: object[] = []) => {
    const etat = { joueur, arme: { portees: [{ nom: 'pistolet' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    for (const e of evenements) module.evenement(e, etat)
    module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
  }
  for (let graine = 1; graine <= 12; graine++) {
    const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(graine))
    module.nouvellePartie()
    hasard.mockRestore()
    const angle = (graine * Math.PI) / 6
    const direction = [Math.sin(angle), 0, Math.cos(angle)]
    for (let k = 0; k < 40; k++) joue([goule(1, 0)], [])
    const lui = vu()
    joue([], [{ ennemi: 1, eveil: 0 }], [{ ...coup('touche', 'buste'), point: [0, 1.2, 0], direction }, { ...coup('mort', 'buste'), direction, revient: true }])
    for (let k = 0; k < 330; k++) joue([], [{ ennemi: 1, eveil: 0 }])
    for (let eveil = 1; eveil <= 150; eveil++) joue([], [{ ennemi: 1, eveil }])
    const places = () => (lui.updateMatrixWorld(true), ARTICULATIONS.map((nom) => lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())))
    let avant = places()
    for (let k = 1; k <= RELEVE; k++) {
      joue([{ ...goule(2, 0), revenu: 1 }], [])
      const ici = places()
      ici.forEach((p, i) => expect(p.distanceTo(avant[i]!), `graine ${graine}, image ${k}, ${ARTICULATIONS[i]}`).toBeLessThan(0.14))
      avant = ici
    }
  }
})

test('un ennemi qui quitte la partie sans mourir, replongé ou sa mort jamais dite, ne laisse pas son corps debout ; un mort reste', () => {
  images(5, [goule(1, 0), goule(2, 4)])
  image([], [coup('mort', 'buste')])
  images(15, [])
  expect(scene.children.filter((c) => c.visible && c.getObjectByName('bassin')).map((c) => c.position.x)).toEqual([0])
})

/** Vers où pointe l'axe en travers de cet os, dans les axes de son corps. */
const versOu = (nom: string, x: number, z: number) => {
  const corps = scene.children.find((c) => c.visible && Math.hypot(c.position.x - x, c.position.z - z) < 1e-6)!
  corps.updateMatrixWorld(true)
  return new THREE.Vector3(1, 0, 0).applyQuaternion(corps.getObjectByName(nom)!.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(corps.quaternion.clone().invert())
}

test('le bras touché part en arrière ; pendant un signal, ni lui ni le bassin ne bougent', () => {
  /** De combien la main gauche recule au plus par rapport à l'épaule, et le bassin tourne, d'une goule qui n'est pas touchée à une qui l'est. */
  const film = (touche: boolean, signal: boolean) =>
    rejouer(() => {
      const e = goule(1, 0)
      images(60, [e])
      e.signal = signal
      images(7, [e])
      image([e], touche ? [coup('touche', 'bras', 0.3)] : [])
      return Array.from({ length: 12 }, () => (image([e]), { bras: os('main_g', 0, 0).sub(os('bras_g', 0, 0)), bassin: versOu('bassin', 0, 0) }))
    })
  const ecarts = (signal: boolean) => {
    const [avec, sans] = [film(true, signal), film(false, signal)]
    return { bras: Math.min(...avec.map((a, i) => a.bras.z - sans[i]!.bras.z)), bassin: Math.max(...avec.map((a, i) => a.bassin.angleTo(sans[i]!.bassin))) }
  }
  expect(ecarts(false).bras).toBeLessThan(-0.2)
  expect(ecarts(false).bassin).toBeGreaterThan(0.2)
  expect(ecarts(true).bassin).toBeLessThan(1e-6)
})

test('repoussée, elle recule face à qui la frappe et bascule en arrière ; poussée sans être sonnée, elle se retournerait', () => {
  const reculer = (sonne: object) =>
    rejouer(() => {
      const e = { ...goule(1, 0, 3), ...sonne }
      images(40, [e])
      const corps = vu()
      /** De combien son bassin est en arrière de ses pieds : c'est tout le corps qui penche, pas son buste seul. */
      const enArriere = () => (images(1, [e]), os('bassin', 0, e.z).z)
      const avant = Math.min(...Array.from({ length: 20 }, enArriere))
      e.vitesse = -9
      const pendant = Math.min(...Array.from({ length: 18 }, enArriere))
      return { cap: Math.abs(Math.atan2(Math.sin(corps.rotation.y), Math.cos(corps.rotation.y))), bascule: avant - pendant }
    })
  const [sonnee, seule] = [reculer({ sonne: true }), reculer({})]
  expect(sonnee.cap).toBeLessThan(0.01)
  expect(seule.cap).toBeGreaterThan(1)
  expect(sonnee.bascule).toBeGreaterThan(0.1)
})

test.each(['fauche', 'souffle'] as const)('renversée sans mourir (%s) : elle s’étale au sol près de là où la partie la met, sans sauter, puis se relève debout ; tuée à terre, elle y reste', (renverse) => {
  for (const tuee of [false, true])
    rejouer(() => {
      // La même, qui n'est pas tombée : debout, elles se tiennent pareil.
      const temoin = tuee ? 0 : rejouer(() => (images(300, [goule(1, 0)]), os('tete', 0, 0).y))
      rejouer(() => {})
      const e = { ...goule(1, 0, 6) } as Goule & { renverse?: string; sonne?: boolean }
      images(40, [e])
      const corps = vu()
      const ici = (nom: string) => corps.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())
      let [avant, saut] = [new Map(ARTICULATIONS.map((nom) => [nom, ici(nom)])), 0]
      /** Au plus loin, ce qu'un os a fait d'une image à l'autre. */
      const passer = (n: number, evenements: object[] = []) => {
        for (let i = 0; i < n; i++) {
          image([e], i ? [] : evenements)
          for (const [nom, la] of avant) saut = Math.max(saut, ici(nom).distanceTo(la))
          avant = new Map(ARTICULATIONS.map((nom) => [nom, ici(nom)]))
        }
      }
      Object.assign(e, { renverse, sonne: true })
      for (let v = 6; v > 0; v -= 0.4) (e.vitesse = v), passer(1, v === 6 && renverse === 'fauche' ? [{ ...coup('touche', 'jambes'), point: [0, 0.4, e.z] }] : [])
      e.vitesse = 0
      passer(66 - 15)
      expect(Math.max(ici('tete').y, ici('bassin').y), 'à plat').toBeLessThan(0.5)
      expect(Math.hypot(ici('ventre').x, ici('ventre').z - e.z), 'près de sa place').toBeLessThan(0.8)
      expect(module.tetes!().get(1)!.ecart[1]).toBeLessThan(0.5)
      expect(saut, 'pendant la chute').toBeLessThan(0.35) // à l'image où elle tombe, sa course (10 cm) compte deux fois
      if (tuee) {
        const la = ici('bassin')
        image([], [{ ...coup('mort', 'buste'), point: [0, 0, e.z] }])
        images(120, [])
        expect(ici('bassin').distanceTo(la)).toBeLessThan(1.5)
        expect(ici('tete').y).toBeLessThan(0.6)
        return
      }
      saut = 0
      e.renverse = 'leve'
      passer(84)
      expect(saut, 'en se relevant').toBeLessThan(0.2)
      delete e.renverse
      delete e.sonne
      passer(20)
      expect(Math.abs(os('tete', 0, e.z).y - temoin), 'debout').toBeLessThan(0.15)
      expect(Math.hypot(ici('bassin').x, ici('bassin').z - e.z)).toBeLessThan(0.3)
    })
})

test('la tête se tourne vers celui qui passe de côté et vers une grenade à ses pieds, et le corps ne bouge pas ; armant son coup, elle regarde droit devant', () => {
  /** De combien sa tête a tourné vers sa gauche, par rapport au même instant sans rien à regarder de ce côté. */
  const film = (cote: number, plus: object = {}, la: object[] = []) =>
    rejouer(() => {
      const e = { ...goule(1, 0, 3), ...plus }
      Object.assign(joueur, { x: cote, z: 40 * 3 * IMAGE + 2 })
      images(30, [e])
      grenades = la
      images(10, [e])
      const lu = { tete: versOu('tete', 0, e.z), poitrine: os('poitrine', 0, e.z) }
      grenades = []
      Object.assign(joueur, { x: 0, z: 6 })
      return lu
    })
  const droit = film(0)
  const tourne = ({ tete }: typeof droit) => droit.tete.clone().cross(tete).y
  expect(tourne(film(3))).toBeGreaterThan(0.4)
  expect(tourne(film(-3))).toBeLessThan(-0.4)
  expect(film(3).poitrine.distanceTo(droit.poitrine)).toBeLessThan(1e-6)
  expect(tourne(film(0, {}, [{ id: 0, position: [3, 0.05, 2.5], rotation: [0, 0, 0, 1] }]))).toBeGreaterThan(0.3)
  expect(film(3, { signal: true }).tete.distanceTo(film(0, { signal: true }).tete)).toBeLessThan(1e-6)
})

/** Les morts figés dans leurs lots : d'où chacun prend sa lumière, et les sommets qu'on en dessine, dans le monde. */
function figes(objet: THREE.Object3D = scene) {
  const lots = objet.getObjectsByProperty('isBatchedMesh', true) as THREE.BatchedMesh[]
  return lots.flatMap((lot) =>
    (lot as unknown as { _instanceInfo: { active: boolean; geometryIndex: number }[] })._instanceInfo.flatMap(({ active, geometryIndex }, rang) => {
      if (!active) return []
      const lieu = new THREE.Vector3().setFromMatrixPosition(lot.getMatrixAt(rang, new THREE.Matrix4()) as unknown as THREE.Matrix4)
      const dessine = lot.getGeometryRangeAt(geometryIndex)! as { start: number; count: number }
      const [liste, oeil] = [[{ start: dessine.start, count: dessine.count, z: lieu.distanceTo(camera.position) }], camera]
      lot.customSort!.call(lot, liste, oeil)
      const [{ start, count }] = liste as [(typeof liste)[number]]
      const [index, position] = [lot.geometry.getIndex()!, lot.geometry.getAttribute('position') as THREE.BufferAttribute]
      return [{ lieu, triangles: count / 3, sommets: () => Array.from({ length: count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, index.getX(start + i)).add(lieu)) }]
    }),
  )
}

test('tout mort reste où il est tombé, figé sans bouger d’un cheveu, chair à vif comprise, un seul par image ; une autre partie les efface', () => {
  camera.position.set(0, 1.6, 10)
  try {
    const vague = Array.from({ length: 14 }, (_, i) => ({ ...goule(i, 0.4 * i - 3), type: ['goule', 'brute', 'sprinteuse'][i % 3] }) as Goule)
    images(10, vague)
    arme = 'sulfateuse'
    image([], vague.map(({ id, x }) => ({ ...coup('mort', 'buste'), ennemi: id, point: [x, 0, 0] })))
    arme = 'pistolet'
    const corps = () => scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))
    /** La boîte de ce que chaque corps dessine, et d'où il prend sa lumière. */
    const relever = () => corps().map((c) => {
      c.updateMatrixWorld(true)
      const boite = new THREE.Box3()
      const [, ...peaux] = c.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]
      for (const peau of peaux) {
        peau.skeleton.update()
        for (const i of peau.geometry.getIndex()!.array) boite.expandByPoint(peau.localToWorld(peau.getVertexPosition(i, new THREE.Vector3())))
      }
      return { boite, lieu: peaux[0]!.getWorldPosition(new THREE.Vector3()) }
    })
    let [avant, compares] = [relever(), 0]
    for (let k = 0; k < 900 && corps().length > 10; k++) {
      const n = figes().length
      image([])
      const neufs = figes().slice() // l'ordre des lots n'est pas celui des morts : on cherche par la place
      expect(neufs.length - n).toBeLessThanOrEqual(1)
      if (neufs.length > n && corps().length < avant.length) {
        // D'autres tombent encore : le sien est celui dont un figé a pris la place, au millimètre près.
        const lui = avant.find(({ lieu }) => neufs.some((f) => f.lieu.distanceTo(lieu) < 1e-3))!
        const sien = neufs.find((f) => f.lieu.distanceTo(lui.lieu) < 1e-3)!
        const boite = new THREE.Box3().setFromPoints(sien.sommets())
        expect(boite.min.distanceTo(lui.boite.min) + boite.max.distanceTo(lui.boite.max)).toBeLessThan(0.03) // il s'allège d'un rien
        compares++
      }
      if (k > 60) avant = relever()
    }
    expect(compares).toBe(4)
    expect(corps(), 'les derniers gardent leur corps').toHaveLength(10)
    module.nouvellePartie()
    images(1, [])
    expect([figes().length, corps().length]).toEqual([0, 0])
  } finally {
    camera.position.set(0, 0, 0)
  }
})

test('loin, un mort figé s’allège ; passé la limite, les plus vieux loin du joueur s’effacent, pas ceux qu’il a sous les yeux', async () => {
  await preparerMorts()
  const [morts, matiere, ombre, joueur] = [creerMorts(new THREE.Mesh(new THREE.PlaneGeometry())), new THREE.MeshBasicMaterial(), new THREE.Object3D(), new THREE.Vector3()]
  const boule = new THREE.SphereGeometry(0.3, 24, 16)
  for (const [nom, taille] of [['uv1', 2], ['uv2', 2], ['color', 4]] as const) boule.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(boule.getAttribute('position').count * taille), taille))
  // Le plus vieux aux pieds du joueur, les autres de plus en plus loin.
  for (const x of [1, ...Array.from({ length: GARDES + 4 }, (_, k) => 30 + k)]) {
    const peau = new THREE.Mesh(boule)
    peau.position.x = x
    peau.updateMatrixWorld(true)
    morts.garder([{ maillage: peau }], matiere, peau.position, ombre, joueur)
  }
  const restent = figes(morts.objet).sort((a, b) => a.lieu.x - b.lieu.x)
  expect(restent).toHaveLength(GARDES)
  expect(restent.slice(0, 2).map(({ lieu }) => lieu.x)).toEqual([1, 35])
  expect(restent[0]!.triangles).toBeGreaterThan(250)
  expect(Math.max(...restent.slice(1).map(({ triangles }) => triangles))).toBeLessThan(0.4 * restent[0]!.triangles)
  morts.vider()
  expect(morts.objet.getObjectsByProperty('isBatchedMesh', true)).toHaveLength(0)
})

test('les membres perdus restent aussi : vingt à part, les autres figés', () => {
  const vague = Array.from({ length: 30 }, (_, i) => ({ ...goule(i, 2 * i), perdus: ['bras_d', 'jambe_g'] }))
  images(150, vague)
  expect(membresAuSol()).toHaveLength(20)
  expect(figes()).toHaveLength(40)
  module.nouvellePartie()
  expect([membresAuSol().length, figes().length]).toEqual([0, 0])
})

test('le pêcheur estropié lâche son filet : il tombe à ses pieds, et il ne le ramène pas', () => {
  rejouer(() => {
    const e = { ...mutile('pecheur'), geste: null as string | null }
    images(20, [e])
    const avant = enVue().length
    e.perdus = ['bras_d']
    images(120, [e])
    // Le bras tombé, et le filet, sans corde : personne ne le tient plus.
    expect(enVue().length).toBe(avant + 2)
    const etendues = enVue().map((m) => Math.max(...new THREE.Box3().setFromObject(m, true).getSize(new THREE.Vector3()).toArray()))
    expect(Math.max(...etendues), 'le filet étalé').toBeGreaterThan(0.8)
  })
})

test('les morts couchés dès le début (#113) gisent à la première image, puis se relèvent où ils sont', () => {
  module.nouvellePartie()
  const joue = (ennemis: object[], gisants: object[]) => {
    const etat = { joueur, arme: { portees: [], enMain: 0 }, ennemis, gisants, evenements: [], emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
  }
  joue([], [{ ennemi: -1, type: 'goule', x: 2, z: 1, pieds: 0, eveil: 0 }])
  const [lui, ...autres] = scene.children.filter((c) => c.visible && c.getObjectByName('bassin'))
  expect(autres).toEqual([])
  const la = (nom: string) => (lui!.updateMatrixWorld(true), lui!.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
  for (const nom of ['bassin', 'tete']) {
    expect(la(nom).y, nom).toBeLessThan(0.75) // parfois replié sur ses genoux
    expect(Math.hypot(la(nom).x - 2, la(nom).z - 1), nom).toBeLessThan(2.2)
  }
  for (let k = 0; k < RELEVE; k++) joue([{ ...goule(0, 2), z: 1, revenu: -1 }], [])
  expect(la('tete').y).toBeGreaterThan(1)
})

/** Frappé de face ou dans le dos, la chute décide du côté où il tombe : c'est lui qui choisit le geste. */
test.each([1, 2, 3, 4, 5, 6, 7, 8].map((graine) => [graine, [0, 0, graine % 2 ? 1 : -1]] as const))('le relevé, tirage %i : couché sur le dos il s’assied d’abord, sur le ventre il pousse sur ses mains ; puis un genou à terre, et debout ; ses pieds posés ne glissent pas, rien ne passe sous le sol', async (graine, direction) => {
  // Un module neuf : ce que le moteur physique garde des essais d'avant suffit à faire tomber le mort de l'autre côté.
  const hasard = vi.spyOn(Math, 'random').mockImplementation(creerHasard(graine))
  const scene = new THREE.Scene()
  const module = await brancher(scene)
  hasard.mockRestore()
  const joue = (ennemis: object[], gisants: object[], evenements: object[] = []) => {
    const etat = { joueur, arme: { portees: [{ nom: 'pistolet' }], enMain: 0 }, ennemis, gisants, evenements, emplacements: [], bidons: [], filets: [], grenades: [], equipiers: [], entrave: 0 }
    module.image({ avant: { joueur, ennemis: structuredClone(ennemis) }, etat, part: 1, ecoule: IMAGE, mains: true })
    for (const e of evenements) module.evenement(e, etat)
  }
  for (let k = 0; k < 40; k++) joue([goule(1, 0)], [])
  const lui = vu(scene)
  joue([], [{ ennemi: 1, eveil: 0 }], [{ ...coup('touche', 'buste'), direction }, { ...coup('mort', 'buste'), direction, revient: true }])
  for (let k = 0; k < 330; k++) joue([], [{ ennemi: 1, eveil: 0 }])
  for (let eveil = 1; eveil <= 150; eveil++) joue([], [{ ennemi: 1, eveil }])
  const NOMS = ['main_g', 'main_d', 'pied_g', 'pied_d', 'jambe_g', 'jambe_d', 'poitrine', 'bassin'] as const
  type Releve = Record<(typeof NOMS)[number], THREE.Vector3>
  const releve = () => (lui.updateMatrixWorld(true), Object.fromEntries(NOMS.map((nom) => [nom, lui.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())])) as Releve)
  const auDos = new THREE.Vector3(0, 0, 1).applyQuaternion(lui.getObjectByName('poitrine')!.getWorldQuaternion(new THREE.Quaternion())).y > 0
  const film: Releve[] = [releve()]
  for (let k = 0; k < enPas(LEVER); k++) (joue([{ ...goule(2, 0), revenu: 1 }], []), film.push(releve()))
  const a = (part: number) => film[Math.round(part * (film.length - 1))]!
  const penche = ({ poitrine, bassin }: Releve) => poitrine.y - bassin.y
  if (auDos) expect([a(0.24).bassin.y < 0.3, penche(a(0.24)) > 0.12], 'assis').toEqual([true, true])
  else expect([a(0.42).bassin.y > 0.3, Math.max(a(0.42).main_g.y, a(0.42).main_d.y) < 0.2, penche(a(0.42)) < 0.1], 'à quatre pattes').toEqual([true, true, true])
  const [pose, appui] = [a(0.7), a(0.75)]
  expect([Math.min(pose.jambe_g.y, pose.jambe_d.y) < 0.15, Math.max(appui.jambe_g.y, appui.jambe_d.y) > 0.22], 'un seul genou à terre').toEqual([true, true])
  expect(film.at(-1)!.bassin.y).toBeGreaterThan(0.65)
  for (const [k, ici] of film.entries()) {
    for (const nom of NOMS) expect(ici[nom].y, `${nom}, image ${k}`).toBeGreaterThan(-0.05)
    // Le pied de devant est posé pour de bon avant le genou à terre ; l'autre le reste jusqu'à ce qu'il pousse.
    const avant = film[k - 1]
    if (avant && k > 0.73 * film.length) expect(Math.min(ici.pied_g.distanceTo(avant.pied_g), ici.pied_d.distanceTo(avant.pied_d)), `image ${k}`).toBeLessThan(0.006)
  }
})
