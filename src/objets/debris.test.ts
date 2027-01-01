// Les débris (debris.ts) dans le monde des morts : ce qui les porte, ce qui les relance, et ce qu'on en garde quand tout cède.
import * as THREE from 'three'
import { expect, test } from 'vitest'
import { mondeDe } from '../goules/commun.ts'
import { preparerChute } from '../goules/monde.ts'
import type { Decor } from '../partie/decor.ts'
import { EN_VOL, creerDebris } from './debris.ts'
import { ChargeurDeModeles } from './glb.ts'

const MOBILES = import.meta.glob<string>('./modeles/mobiles.glb', { query: '?url&inline', import: 'default', eager: true })

/** Une palissade de trente planches, un sol, et un socle qu'on peut ôter. */
async function preparer(modele?: THREE.Mesh) {
  await preparerChute()
  const monde = mondeDe({ paves: [{ centre: [0, -0.5, 0], taille: [60, 1, 60] }] } as unknown as Decor)
  const index: number[] = []
  const sommets: number[] = []
  for (let i = 0; i < 30; i++) {
    const planche = new THREE.BoxGeometry(0.2, 0.9 + 0.005 * i, 0.04).translate(0.25 * (i % 10) - 1.1, 0.6 + 0.95 * Math.floor(i / 10), 0)
    index.push(...[...planche.index!.array].map((k) => k + sommets.length / 3))
    sommets.push(...planche.getAttribute('position').array)
  }
  const geometrie = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3)).setIndex(index)
  geometrie.computeVertexNormals()
  const objet = modele ?? new THREE.Mesh(geometrie, new THREE.MeshBasicMaterial())
  objet.name ||= 'palissade'
  const scene = new THREE.Scene()
  const debris = creerDebris(scene, objet.material as THREE.Material, [objet], objet.name, monde)
  const lot = scene.getObjectByName('debris') as THREE.BatchedMesh
  const etat = (socle: boolean) => ({ emplacements: [{ nom: 'socle', solidite: socle ? 1 : 0, volume: { centre: [0, 0.75, 0], taille: [8, 1.5, 8] } }], bidons: [] }) as unknown as Parameters<typeof monde.accorder>[0]
  const vivre = (secondes: number) => {
    for (let t = 0; t < secondes; t += 1 / 60) (monde.avancer(1 / 60, 'debris'), debris.image(1 / 60))
  }
  /** Où est chaque pièce encore là, et comment. */
  const gardees = () => Array.from({ length: 240 }, (_, i) => i).filter((i) => { try { return lot.getVisibleAt(i) } catch { return false } }).map((i) => lot.getMatrixAt(i, new THREE.Matrix4()))
  const places = () => gardees().map((m) => new THREE.Vector3().setFromMatrixPosition(m))
  /** Positif : la forme est à l'endroit, pas en miroir. */
  const tournees = () => gardees().map((m) => m.determinant())
  const hauteurs = () => places().map(({ y }) => y)
  return { monde, debris, objet, etat, vivre, places, hauteurs, tournees }
}

test('arrêtées, les pièces retombent quand leur appui s’en va', async () => {
  const { monde, debris, objet, etat, vivre, hauteurs } = await preparer()
  objet.position.y = 1.5
  debris.briser(objet, etat(true))
  vivre(8)
  expect(debris.compte().enVol).toBe(0)
  expect(Math.min(...hauteurs())).toBeGreaterThan(1.4)
  monde.accorder(etat(false))
  vivre(8)
  expect(Math.max(...hauteurs())).toBeLessThan(0.6)
})

// Les panneaux sans épaisseur d'un tas de caisses restaient en l'air ; le corps d'un mur de rue restait debout, et l'on passait à travers (porteur, 2027-01-02).
test('ce que jettent les vrais modèles : rien ne reste en l’air, ni debout comme un mur', async () => {
  const o = Uint8Array.from(atob(Object.values(MOBILES)[0]!.split(',')[1]!), (c) => c.charCodeAt(0))
  const { scene } = await new Promise<{ scene: THREE.Group }>((ok, echec) => new ChargeurDeModeles().parse(o.buffer, '', ok as never, echec))
  for (const nom of ['barricade-abimee', 'tas-caisses-abime', 'palissade-abimee', 'porte-fendue', 'briques-fendue', 'bambous-fendue', 'rue-fendue', 'ligne-fendue', 'bouchon-fendue']) {
    const modele = scene.getObjectByName(nom) as THREE.Mesh
    expect(modele, nom).toBeDefined()
    const { debris, objet, etat, vivre, hauteurs } = await preparer(modele)
    debris.briser(objet, etat(false))
    vivre(25)
    expect(debris.compte().enVol, nom).toBe(0)
    expect(Math.max(0, ...hauteurs()), nom).toBeLessThan(0.75)
  }
})

test('soufflée au moment de s’arrêter, une pièce ne reste pas en l’air', async () => {
  const { debris, objet, etat, vivre, hauteurs } = await preparer()
  debris.briser(objet, etat(false))
  // La première les envoie six à huit mètres plus loin ; la seconde les y reprend, à l'âge où la plupart roulent leurs derniers instants.
  for (const [instant, z] of [[1, 0.3], [5.9, -6]] as const) {
    vivre(instant)
    debris.exploser([0, 0.2, z], 5)
  }
  vivre(0.4)
  expect(debris.compte().enVol, 'elles repartent').toBeGreaterThan(0)
  vivre(8)
  expect(Math.max(...hauteurs())).toBeLessThan(0.6)
})

test('douze objets cèdent à la même image : chacun laisse des pièces', async () => {
  const { debris, objet, etat, places } = await preparer()
  const ou = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(6 * (i % 4) - 9, 0, 4 * Math.floor(i / 4) - 4))
  for (const la of ou) {
    objet.position.copy(la)
    debris.briser(objet, etat(false))
  }
  expect(debris.compte().enVol).toBeLessThanOrEqual(EN_VOL)
  for (const la of ou) expect(places().filter((p) => Math.hypot(p.x - la.x, p.z - la.z) < 1.9).length).toBeGreaterThanOrEqual(4)
})

test('un morceau retourné donne des pièces à l’endroit', async () => {
  const { debris, objet, etat, tournees, monde } = await preparer()
  const groupe = new THREE.Group().add(objet)
  groupe.scale.x = -1
  debris.briser(groupe, etat(false))
  monde.avancer(0, 'debris')
  expect(tournees().length).toBeGreaterThan(15)
  expect(tournees().every((d) => d > 0)).toBe(true)
})

test('avant la première image, on peut faire tomber d’avance, même si les débris mènent le monde', async () => {
  const { monde } = await preparer()
  monde.avancer(1 / 60, 'debris')
  const caillou = monde.jeter({ points: new Float32Array([0, 0, 0, 0.2, 0, 0, 0, 0.2, 0, 0, 0, 0.2]), position: [0, 3, 0], rotation: [0, 0, 0, 1], vitesse: [0, 0, 0], tour: [0, 0, 0] })!
  for (let t = 0; t < 2; t += 1 / 30) monde.avancer(1 / 30, 'goules')
  expect(caillou.corps.translation().y).toBeCloseTo(3)
  for (let t = 0; t < 2; t += 1 / 30) monde.avancer(1 / 30, 'avance')
  expect(caillou.corps.translation().y).toBeLessThan(0.3)
  expect(caillou.age).toBeGreaterThan(1)
  caillou.relancer([0, 3, 0])
  expect(caillou.age, 'il repart pour tout son temps').toBe(0)
})
