// Les fichiers de l'échantillon (E3) relus sur le disque, sans navigateur : sons, modèles. Ici plutôt que dans `src/`,
// dont les tests n'ont pas les types de Node.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { BOUTIQUE, COIN, GALERIE, PORTES } from '../src/echantillon/coin.ts'
import { MOUVEMENTS } from '../src/echantillon/goule.ts'
import { TYPES } from '../src/partie/ennemis.ts'

const fichier = (chemin: string) => readFileSync(new URL(`../src/echantillon/${chemin}`, import.meta.url))
/** Un modèle du dépôt, lu par three comme le fait la page, sans navigateur. */
const modele = (nom: string) => {
  const octets = fichier(`modeles/${nom}.glb`)
  return new Promise<GLTF>((ok, echec) => new GLTFLoader().parse(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength) as ArrayBuffer, '', ok, echec))
}
const mailles = (racine: THREE.Object3D) => {
  const liste: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  racine.updateMatrixWorld(true)
  racine.traverse((objet) => {
    if ((objet as THREE.Mesh).isMesh) liste.push(objet as (typeof liste)[number])
  })
  return liste
}
/** Le premier point touché par un rayon, ou undefined. Les deux faces comptent : un mur vu de dos arrête aussi. */
function toucher(racine: THREE.Object3D, depuis: [number, number, number], vers: [number, number, number]) {
  for (const maille of mailles(racine)) maille.material.side = THREE.DoubleSide
  return new THREE.Raycaster(new THREE.Vector3(...depuis), new THREE.Vector3(...vers).normalize()).intersectObject(racine, true)[0]?.point
}

const FICHIERS = ['pistolet-a', 'pistolet-b', 'pistolet-c', 'pompe-a', 'pompe-b', 'pompe-c']
test.each(FICHIERS)('%s.wav : mono 48 kHz 16 bits, un tir qui part tout de suite, sans plafonner', (nom) => {
  const octets = fichier(`sons/${nom}.wav`)
  // En-tête WAV de 44 octets, écrit par outils/blender/sons.py.
  expect(octets.toString('latin1', 0, 4) + octets.toString('latin1', 8, 12)).toBe('RIFFWAVE')
  expect([octets.readUInt16LE(22), octets.readUInt32LE(24), octets.readUInt16LE(34)]).toEqual([1, 48000, 16])
  const signal = new Int16Array(octets.buffer, octets.byteOffset + 44, (octets.length - 44) / 2)
  const duree = signal.length / 48000
  expect(duree).toBeGreaterThanOrEqual(0.3)
  expect(duree).toBeLessThanOrEqual(2)
  const crete = signal.reduce((max, valeur) => Math.max(max, Math.abs(valeur)), 0)
  const decibels = 20 * Math.log10(crete / 32768)
  expect(decibels).toBeGreaterThanOrEqual(-3)
  expect(decibels).toBeLessThanOrEqual(-0.5)
  // L'attaque : le premier échantillon au-dessus du dixième de la crête arrive avant 10 ms.
  expect(signal.findIndex((valeur) => Math.abs(valeur) > crete / 10) / 48000).toBeLessThan(0.01)
})

// --- Le coin de rue (C8) ---------------------------------------------------------------------------------------------------

test('les deux modèles du coin de rue sont aux cotes des collisions', async () => {
  const decor = new THREE.Box3()
  for (const { type, centre, taille } of COIN.paves) if (type !== 'sol') decor.expandByObject(new THREE.Mesh(new THREE.BoxGeometry(...taille)).translateX(centre[0]).translateY(centre[1]).translateZ(centre[2]))
  for (const nom of ['coin-a', 'coin']) {
    const { scene } = await modele(nom)
    const boite = new THREE.Box3().setFromObject(scene)
    expect(boite.containsBox(decor.clone().expandByScalar(-0.05)), nom).toBe(true)
    expect(boite.min.y, nom).toBeCloseTo(0, 1)
    // Chaque pilier de la galerie a ses deux faces aux x des collisions, à 5 cm près, à mi-hauteur de son fût.
    for (let i = 0; i < 11; i++) {
      const x = GALERIE.x[0] + i * 4
      const z = GALERIE.z[1] - 0.3
      if (i > 0) expect(toucher(scene, [x - 2, 1.5, z], [1, 0, 0])!.x, `${nom}, pilier ${i}, face ouest`).toBeCloseTo(x - 0.3, 1)
      if (i < 10) expect(toucher(scene, [x + 2, 1.5, z], [-1, 0, 0])!.x, `${nom}, pilier ${i}, face est`).toBeCloseTo(x + 0.3, 1)
    }
    // Les trois portes sont ouvertes dans le modèle : rien entre la galerie et le mur du fond de la boutique.
    for (const [porte, [a, b]] of Object.entries(PORTES))
      for (const x of [a + 0.3, (a + b) / 2, b - 0.3])
        for (const y of [0.3, 1.5, 2.7]) expect(toucher(scene, [x, y, GALERIE.z[1] - 1], [0, 0, -1])!.z, `${nom}, porte ${porte}, x ${x}, y ${y}`).toBeLessThan(BOUTIQUE.z[0] + 0.1)
  }
})

test('coin-a.glb n’a ni UV ni normales ; coin.glb a deux jeux d’UV ; leurs couleurs de sommets ne sont pas toutes blanches', async () => {
  const [a, bc] = [mailles((await modele('coin-a')).scene), mailles((await modele('coin')).scene)]
  expect(a).toHaveLength(1)
  expect(Object.keys(a[0]!.geometry.attributes).sort()).toEqual(['color', 'position'])
  expect(bc.map((maille) => maille.material.name).sort()).toEqual(['beton.gris', 'bois.brut', 'bois.jade', 'brique.rouille', 'enduit.gris', 'enduit.ivoire', 'enduit.jade', 'flaque', 'pave.gris', 'pave.sombre', 'tole.charbon', 'tole.rouille'])
  for (const maille of bc) expect(Object.keys(maille.geometry.attributes).sort(), maille.name).toEqual(['color', 'normal', 'position', 'uv', 'uv1'])
  for (const liste of [a, bc]) {
    // Lues par l'attribut, qui rend des valeurs de 0 à 1 quel que soit le codage du fichier.
    const couleurs = liste.flatMap((maille) => Array.from({ length: maille.geometry.getAttribute('color').count }, (_, i) => maille.geometry.getAttribute('color').getX(i)))
    expect(couleurs.filter((valeur) => valeur < 0.9).length / couleurs.length).toBeGreaterThan(0.3)
  }
  // Le sol sec de A : les flaques n'y sont pas.
  const triangles = (liste: typeof a) => liste.reduce((somme, maille) => somme + maille.geometry.index!.count / 3, 0)
  expect(triangles(a)).toBe(triangles(bc.filter((maille) => maille.material.name !== 'flaque')))
})

// --- La barricade (C14) ----------------------------------------------------------------------------------------------------

test('barricade.glb : trois états nommés, dans le volume de E2, de moins en moins bouchés', async () => {
  const { scene } = await modele('barricade')
  expect(scene.children.map((objet) => objet.name).sort()).toEqual(['abimee', 'detruite', 'intacte'])
  const etat = (nom: string) => scene.getObjectByName(nom)!
  // Debout : dans 4 m de large, 3 m de haut, 0,4 m d'épaisseur.
  for (const nom of ['intacte', 'abimee']) {
    const { min, max } = new THREE.Box3().setFromObject(etat(nom))
    expect([min.x, min.y, min.z].every((v, i) => v >= [-2, 0, -0.2][i]!) && [max.x, max.y, max.z].every((v, i) => v <= [2, 3, 0.2][i]!), nom).toBe(true)
  }
  // Détruite : hors de ses montants (à plus de 0,5 m des bords de la porte), rien ne dépasse 0,3 m.
  const point = new THREE.Vector3()
  for (const maille of mailles(etat('detruite')))
    for (let i = 0; i < maille.geometry.getAttribute('position').count; i++) {
      point.fromBufferAttribute(maille.geometry.getAttribute('position'), i).applyMatrix4(maille.matrixWorld)
      if (Math.abs(point.x) < 1.5) expect(point.y).toBeLessThanOrEqual(0.3)
    }
  // Vue de face sur une trame de 5 cm : la part de la porte qu'un rayon ne traverse pas.
  const bouchee = (nom: string) => {
    let touches = 0
    for (let x = -1.975; x < 2; x += 0.05) for (let y = 0.025; y < 3; y += 0.05) if (toucher(etat(nom), [x, y, 2], [0, 0, -1])) touches++
    return touches / (80 * 60)
  }
  const [intacte, abimee, detruite] = [bouchee('intacte'), bouchee('abimee'), bouchee('detruite')]
  expect(intacte).toBeGreaterThanOrEqual(0.6)
  expect(abimee).toBeLessThan(intacte - 0.05)
  expect(detruite).toBeLessThan(abimee - 0.05)
  expect(detruite).toBeLessThanOrEqual(0.25)
})

// --- Les goules (C18) ------------------------------------------------------------------------------------------------------

test.each([['goule', 'boule'], ['goule-blindee', 'blindee']] as const)('%s.glb : un squelette, cinq mouvements, la vitesse de sa course, la taille de sa sphère', async (nom, type) => {
  const { scene, animations } = await modele(nom)
  const peaux = mailles(scene).filter((maille) => (maille as unknown as THREE.SkinnedMesh).isSkinnedMesh) as unknown as THREE.SkinnedMesh[]
  expect(peaux.length).toBeGreaterThan(0)
  expect(new Set(peaux.map((peau) => peau.skeleton.bones.map((os) => os.name).join())).size).toBe(1)
  expect(animations.map((clip) => clip.name).sort()).toEqual([...MOUVEMENTS].sort())
  for (const clip of animations) for (const piste of clip.tracks) expect(piste.times[0], `${clip.name} ${piste.name}`).toBe(0)
  // La vitesse à laquelle la course a été dessinée est dans le fichier : à cette vitesse, les appuis ne glissent pas.
  const { vitesse, rayon } = TYPES[type]
  expect(Math.abs(scene.getObjectByName('squelette')!.userData.vitesse_marche / vitesse - 1)).toBeLessThanOrEqual(0.2)
  // Au repos : haute comme sa sphère, pas plus large, plus longue que haute (l'avant vers +z).
  const taille = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3())
  expect(Math.abs(taille.y / (2 * rayon) - 1)).toBeLessThanOrEqual(0.1)
  expect(taille.x).toBeLessThanOrEqual(2 * rayon)
  expect(taille.z).toBeLessThanOrEqual(1.3 * 2 * rayon)
  expect(taille.z).toBeGreaterThan(taille.y)
  const [tete, bassin] = ['tete', 'bassin'].map((os) => scene.getObjectByName(os)!.getWorldPosition(new THREE.Vector3()).z)
  expect(tete!).toBeGreaterThan(0)
  expect(bassin!).toBeLessThan(0)
})
