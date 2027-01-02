// Les goules (`src/goules/modeles/goule-*.glb`, écrites par outils/blender/goules.py) relues sur le disque, sans navigateur :
// le contrat que la page des goules et le jeu attendent de chaque fichier. Ici plutôt que dans `src/`, dont les tests n'ont pas
// les types de Node.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { decrireChute, formeBasse, osAuRepos, plusBas } from '../src/goules/chute.ts'
import { EN_TAS, creerChute, preparerChute } from '../src/goules/monde.ts'
import type { Zone } from '../src/partie/zones.ts'
import { lireRepos, preter } from '../src/goules/clips.ts'
import { pousser } from '../src/goules/coups.ts'
import { etendre } from './goules-etendre.ts'
import { controler } from './style.ts'

const DOSSIER = new URL('../src/goules/modeles/', import.meta.url)
const TOUS = readdirSync(DOSSIER).filter((nom) => /^goule-.+\.glb$/.test(nom))
const FICHIERS = TOUS.filter((nom) => !nom.endsWith('-loin.glb'))
const OS = ['bassin', 'ventre', 'poitrine', 'cou', 'tete', 'machoire', ...['_g', '_d'].flatMap((cote) => ['epaule', 'bras', 'avantbras', 'main', 'cuisse', 'jambe', 'pied'].map((nom) => nom + cote))]
/** Les mouvements de toutes les goules, et leur durée en secondes quand elle est la même pour toutes (marche et course : son allure). */
const CLIPS: Record<string, number | null> = { attente: 3, marche: null, course: null, alerte: 0.8, signal: 0.4, frappe: 0.3, touche: 8 / 30 }
/** Ceux qu'une goule peut avoir en plus : la brute casse, et la goule de base a de quoi varier ses allures et ses coups, l'échafaudeur grimpe et tombe, le pêcheur balance son filet et le reprend. */
const EN_PLUS = ['casse', 'grimpe', 'tombe', 'balance', 'reprise', 'course-b', 'course-c', 'marche-b', 'marche-c', 'signal-b', 'frappe-b', 'touche-b']
/** Les corps qui n'ont que leur pose d'attente : le jeu leur prête les mouvements des autres (src/goules/clips.ts). */
const EMPRUNTEURS = ['goule-aquatique.glb', 'goule-compagnon.glb', 'goule-vivante.glb', 'goule-ancien.glb', 'goule-batteur.glb', 'goule-femme.glb', 'goule-moine.glb', 'goule-gros.glb']
const MENEURS = FICHIERS.filter((nom) => !EMPRUNTEURS.includes(nom))

/**
 * Un fichier lu par three comme le fait la page. Sans navigateur, three ne sait pas décoder une image : on retire celle du
 * fichier avant de le lui donner, et on rend à part ce que le fichier en disait.
 */
async function lire(nom: string) {
  const octets = await etendre(readFileSync(new URL(nom, DOSSIER)))
  // Un GLB : 12 octets d'en-tête, puis un bloc JSON (longueur, type, texte) et un bloc binaire.
  const longueur = octets.readUInt32LE(12)
  const table = JSON.parse(octets.toString('utf8', 20, 20 + longueur))
  const { images, materials } = structuredClone(table) as { images?: { mimeType: string; bufferView: number }[]; materials?: { doubleSided?: boolean; pbrMetallicRoughness: { baseColorTexture?: unknown } }[] }
  for (const cle of ['images', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired']) delete table[cle]
  for (const matiere of table.materials ?? []) delete matiere.pbrMetallicRoughness.baseColorTexture
  const texte = Buffer.from(JSON.stringify(table))
  const json = Buffer.concat([texte, Buffer.alloc((4 - (texte.length % 4)) % 4, 0x20)])
  const binaire = octets.subarray(20 + longueur)
  const tete = Buffer.alloc(20)
  for (const [rang, valeur] of [0x46546c67, 2, 20 + json.length + binaire.length, json.length, 0x4e4f534a].entries()) tete.writeUInt32LE(valeur, 4 * rang)
  const glb = Buffer.concat([tete, json, binaire])
  const { scene, animations } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer, '')
  scene.updateMatrixWorld(true)
  const peaux: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  scene.traverse((objet) => {
    if ((objet as THREE.Mesh).isMesh) peaux.push(objet as (typeof peaux)[number])
  })
  return { scene, animations, peaux, images: images ?? [], matieres: materials ?? [], donnees: scene.getObjectByName('squelette')?.userData ?? {} }
}

/** Le contrôle de style, sur le fichier rendu à ses octets nus. */
async function juger(genre: string, nom: string) {
  const nu = join(tmpdir(), `canton-${process.pid}-${nom}`)
  writeFileSync(nu, await etendre(readFileSync(new URL(nom, DOSSIER))))
  try {
    return controler(genre, nu)
  } finally {
    rmSync(nu)
  }
}

test('le dossier des modèles contient au moins la goule de base', () => {
  expect(FICHIERS).toContain('goule-base.glb')
})

test.each(FICHIERS)('%s : un seul maillage à squelette, au style commun ou avec sa matière à image, debout sur le sol, tournée vers +z', async (nom) => {
  const { peaux, images, matieres } = await lire(nom)
  expect(peaux).toHaveLength(1)
  const [peau] = peaux
  expect(peau!.isSkinnedMesh).toBe(true)
  if (!matieres.length) {
    // Au style commun (docs/STYLE.md) : ni matériau ni image dans le fichier ; formes, matières et poids, c'est son contrôle qui les juge.
    expect((await juger('personnage', nom)).fautes).toEqual([])
  } else {
    // Les goules du premier lot, refusées, en attendant d'être refaites sur le corps de la base.
    expect(Object.keys(peau!.geometry.attributes).sort()).toEqual(['color', 'normal', 'position', 'skinIndex', 'skinWeight', 'uv'])
    expect(matieres).toHaveLength(1)
    expect(matieres[0]!.doubleSided).toBe(true)
    expect(matieres[0]!.pbrMetallicRoughness.baseColorTexture).toBeDefined()
    expect(images).toHaveLength(1)
    // Les couleurs de sommets assombrissent les creux : elles ne sont pas toutes blanches.
    const couleurs = peau!.geometry.getAttribute('color')
    expect(Array.from({ length: couleurs.count }, (_, i) => couleurs.getX(i)).some((valeur) => valeur < 0.9)).toBe(true)
  }
  // Au repos : les pieds à y = 0, une taille d'humain (1,66 m pour la goule de base ; le chien, lui, arrive à la hanche), centrée.
  const { min, max } = new THREE.Box3().setFromBufferAttribute(peau!.geometry.getAttribute('position') as THREE.BufferAttribute)
  expect(Math.abs(min.y)).toBeLessThan(0.01)
  expect(max.y).toBeGreaterThan(nom === 'goule-chien.glb' ? 0.7 : 1.2)
  expect(max.y).toBeLessThan(2.4)
  if (nom === 'goule-base.glb') expect(max.y).toBeCloseTo(1.66, 1)
  expect(Math.abs(min.x + max.x)).toBeLessThan(nom === 'goule-pecheur.glb' ? 0.25 : 0.05) // lui a son filet pendu à la main droite
  // L'avant vers +z : les pieds pointent vers +z ; sa gauche vers +x.
  const os = Object.fromEntries(osAuRepos(peau!.skeleton).map((o) => [o.nom, o]))
  expect(os.pied_g!.direction[2]).toBeGreaterThan(0.5)
  expect(os.pied_d!.direction[2]).toBeGreaterThan(0.5)
  expect(os.bras_g!.tete[0]).toBeGreaterThan(0.05)
  expect(os.bras_d!.tete[0]).toBeLessThan(-0.05)
})

test.each(TOUS.filter((nom) => !FICHIERS.includes(nom)))('%s : la version de loin, au style commun, sur le squelette de la goule de près', async (nom) => {
  expect((await juger('personnage-loin', nom)).fautes).toEqual([])
  const [loin, pres] = await Promise.all([nom, nom.replace('-loin', '')].map(async (n) => osAuRepos((await lire(n)).peaux[0]!.skeleton)))
  // Le jeu dessine les deux sur les mêmes os : mêmes noms, même rang, même place au millimètre.
  const table = (os: typeof loin) => os!.map((o) => [o.nom, o.parent, ...o.tete.map((v) => Math.round(v * 1000))])
  expect(table(loin)).toEqual(table(pres))
})

test.each(FICHIERS)('%s : vingt os aux noms du contrat, le bassin à la racine, des vitesses et un rayon par os', async (nom) => {
  const { peaux, donnees } = await lire(nom)
  const os = osAuRepos(peaux[0]!.skeleton)
  expect(os.map((o) => o.nom).sort()).toEqual([...OS].sort())
  expect(os.filter((o) => o.parent === null).map((o) => o.nom)).toEqual(['bassin'])
  if (!EMPRUNTEURS.includes(nom)) {
    expect(donnees.vitesse_marche).toBeGreaterThan(0)
    expect(donnees.vitesse_course).toBeGreaterThan(donnees.vitesse_marche)
  }
  const rayons = JSON.parse(donnees.rayons) as Record<string, number>
  expect(Object.keys(rayons).sort()).toEqual([...OS].sort())
  for (const [nomOs, rayon] of Object.entries(rayons)) {
    expect(rayon, nomOs).toBeGreaterThan(0.01)
    expect(rayon, nomOs).toBeLessThan(0.5)
  }
})

test.each(MENEURS)('%s : ses mouvements, leurs durées, des boucles qui se referment, une frappe qui part de la pose du signal', async (nom) => {
  const { animations } = await lire(nom)
  const clips = Object.fromEntries(animations.map((clip) => [clip.name, clip]))
  expect(Object.keys(clips).filter((clip) => !EN_PLUS.includes(clip)).sort()).toEqual(Object.keys(CLIPS).sort())
  for (const clip of animations) {
    for (const piste of clip.tracks) expect(piste.times[0], `${clip.name} ${piste.name}`).toBe(0)
    const duree = CLIPS[clip.name]
    if (duree) expect(clip.duration, clip.name).toBeCloseTo(duree, 2)
    else expect(clip.duration, clip.name).toBeGreaterThan(0.2)
  }
  expect(clips.course!.duration).toBeLessThan(clips.marche!.duration)
  /** La pose d'un clip à sa première ou à sa dernière clé : la rotation de chaque os. */
  const pose = (clip: THREE.AnimationClip, fin: boolean) =>
    Object.fromEntries(clip.tracks.filter((piste) => piste.name.endsWith('.quaternion')).map((piste) => [piste.name, new THREE.Quaternion().fromArray(piste.values, fin ? piste.values.length - 4 : 0).normalize()]))
  const memePose = (a: Record<string, THREE.Quaternion>, b: Record<string, THREE.Quaternion>, quoi: string) => {
    expect(Object.keys(a)).toHaveLength(OS.length)
    // Moins d'un degré d'écart sur chaque os.
    for (const [piste, tour] of Object.entries(a)) expect(THREE.MathUtils.radToDeg(tour.angleTo(b[piste]!)), `${quoi} ${piste}`).toBeLessThan(1)
  }
  for (const boucle of ['attente', 'marche', 'course']) memePose(pose(clips[boucle]!, false), pose(clips[boucle]!, true), boucle)
  memePose(pose(clips.signal!, true), pose(clips.frappe!, false), 'signal puis frappe')
  for (const boucle of ['grimpe', 'tombe', 'course-b', 'course-c', 'marche-b', 'marche-c']) if (clips[boucle]) memePose(pose(clips[boucle], false), pose(clips[boucle], true), boucle)
  if (clips['signal-b']) memePose(pose(clips['signal-b'], true), pose(clips['frappe-b']!, false), 'signal puis frappe, le second')
})

test('un mouvement mis à l’envers est bien son reflet : le pied gauche fait ce que faisait le droit', async () => {
  const { scene, peaux, animations } = await lire('goule-base.glb')
  const repos = lireRepos(peaux[0]!.skeleton)
  const course = animations.find((clip) => clip.name === 'course')!
  const pieds = (miroir: boolean) => {
    const mixer = new THREE.AnimationMixer(scene)
    mixer.clipAction(preter(course, repos, repos, miroir).bas).play()
    const places = [0.1, 0.3, 0.5].map((t) => {
      mixer.setTime(t)
      scene.updateMatrixWorld(true)
      return ['pied_g', 'pied_d'].map((nom) => scene.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3()))
    })
    mixer.stopAllAction()
    return places
  }
  const [endroit, envers] = [pieds(false), pieds(true)]
  endroit.forEach(([g, d], i) => {
    const reflet = (p: THREE.Vector3) => p.clone().setX(-p.x)
    // À deux centimètres : le modèle n'est pas tout à fait symétrique.
    expect(envers[i]![0]!.distanceTo(reflet(d!)), `gauche ${i}`).toBeLessThan(0.02)
    expect(envers[i]![1]!.distanceTo(reflet(g!)), `droit ${i}`).toBeLessThan(0.02)
  })
})

test.each(FICHIERS)('%s : sa chute se décrit (douze corps, onze articulations) et un tir de face la couche au sol', async (nom) => {
  const { peaux, donnees } = await lire(nom)
  const os = osAuRepos(peaux[0]!.skeleton)
  const description = decrireChute(os, JSON.parse(donnees.rayons))
  expect(description.corps).toHaveLength(12)
  expect(description.articulations).toHaveLength(11)
  await preparerChute()
  const chute = creerChute(description, Object.fromEntries(description.corps.map((corps) => [corps.os, { position: os.find((o) => o.nom === corps.os)!.tete, rotation: [0, 0, 0, 1] as [number, number, number, number] }])), [0, 0, 0], pousser('buste', [0, 0, -1], 0))
  while (!chute.figee) chute.avancer(1 / 60)
  const formes = chute.formes()
  for (const forme of formes) expect(plusBas(forme), forme.os).toBeGreaterThan(-0.05)
  expect(formeBasse(formes).taille[1]).toBeLessThan(0.75)
  chute.liberer()
})

test.each(MENEURS)('%s : tuée en pleine marche ou en pleine course, de face, de dos ou de côté, touchée n’importe où ou soufflée, elle s’immobilise avant le délai', async (nom) => {
  const { scene, animations, peaux, donnees } = await lire(nom)
  const description = decrireChute(osAuRepos(peaux[0]!.skeleton), JSON.parse(donnees.rayons))
  const os = new Map(peaux[0]!.skeleton.bones.map((b) => [b.name, b]))
  const repos = new Map([...os].map(([cle, b]) => [cle, b.getWorldQuaternion(new THREE.Quaternion()).invert()]))
  await preparerChute()
  const temps: string[] = []
  for (const mouvement of ['marche', 'course'])
    for (const part of [0, 0.3, 0.6])
      for (const [zone, tir] of [...[[0, 0, -1], [0, 0, 1], [-1, 0, 0]].map((tir) => ['buste', tir]), ...['tete', 'bras', 'jambes', null].map((zone) => [zone, [0, 0, -1]])] as [Zone | null, [number, number, number]][]) {
        const mixer = new THREE.AnimationMixer(scene)
        const clip = animations.find((a) => a.name === mouvement)!
        mixer.clipAction(clip).play()
        mixer.setTime(part * clip.duration)
        scene.updateMatrixWorld(true)
        const poses = Object.fromEntries(
          description.corps.map(({ os: cle }) => [
            cle,
            { position: os.get(cle)!.getWorldPosition(new THREE.Vector3()).toArray(), rotation: os.get(cle)!.getWorldQuaternion(new THREE.Quaternion()).multiply(repos.get(cle)!).toArray() as [number, number, number, number] },
          ]),
        )
        const chute = creerChute(description, poses, [0, 0, donnees[`vitesse_${mouvement}`]], pousser(zone, tir, 1))
        while (!chute.figee) chute.avancer(1 / 60)
        if (chute.temps >= EN_TAS.delai) temps.push(`${mouvement} ${part} ${zone} ${tir}`)
        chute.liberer()
      }
  expect(temps).toEqual([])
})
