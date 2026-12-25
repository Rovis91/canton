// Le quartier à l'écran : il charge ce que Blender a fabriqué et le pose. Chaque modèle n'est téléchargé qu'une fois ; tout le quartier part
// en un seul lot, où la carte graphique ne reçoit que ce qui est dans l'image. Sources : docs/recherche/objets-3d.md.
// three 0.188, https://threejs.org/docs/pages/BatchedMesh.html
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { avancer, DUREES, type Geste } from './armes.ts'
import type { Armes, Couche, Quartier, Trio } from './donnees.ts'
import tableCouches from './images/couches.json'
import urlCouches from './images/couches.webp'
import urlReliefs from './images/reliefs.webp'
import { BOITE_REFLET, creerAplat, creerCiel, creerEau, creerMatiere, creerPluie, dessinerZones, reglages } from './matiere.ts'
import urlArmes from './modeles/armes.glb?url'
import donneesArmes from './modeles/armes.json'
import urlOmbreArmes from './modeles/armes.webp'
import urlLumiere from './modeles/lumiere.webp'
import urlQuartier from './modeles/quartier.glb?url'
import donneesQuartier from './modeles/quartier.json'

export const QUARTIER = donneesQuartier as unknown as Quartier
export const ARMES = donneesArmes as unknown as Armes
const table = tableCouches.couches as Couche[]
/** La couche des trois masques vient après celles des matières. */
const MASQUES = table.length
const HORIZON = new THREE.Color(0.4, 0.44, 0.375)
/** Un objet n'est plus dessiné au-delà de ce nombre de fois son rayon : il ferait moins de dix points à l'écran. */
const PORTEE = 90
/** Où une arme est présentée : au-dessus du panier qui l'apporte. */
const PRESENTOIR = new THREE.Vector3(63.6, 1.45, 7.7)

const v = (p: readonly number[]) => new THREE.Vector3(...(p as Trio))

/** Les deux images (couleurs empilées ; reliefs et masques sur deux colonnes) réunies en une texture à étages, mipmaps compris. */
async function chargerCouches(anisotropie: number) {
  const N = tableCouches.taille
  const pixels = async (url: string, colonnes: number, rangees: number) => {
    const [large, haut] = [N * colonnes, N * rangees]
    // Pas de `Image.decode()` : il attend son tour quand la page n'est pas au premier plan (7 s relevées).
    const reponse = await fetch(url)
    if (!reponse.ok) throw new Error(`${url} : ${reponse.status}`)
    const image = await createImageBitmap(await reponse.blob())
    const toile = document.createElement('canvas')
    ;[toile.width, toile.height] = [large, haut]
    const dessin = toile.getContext('2d', { willReadFrequently: true })!
    // Case par case, chacune découpée d'abord : agrandir (les reliefs sont deux fois plus petits) mélange sinon le bord de deux cases
    // voisines, même avec un rectangle de départ, et le ciel en garde une rayure.
    const [l, h] = [image.width / colonnes, image.height / rangees]
    for (let y = 0; y < rangees; y++) for (let x = 0; x < colonnes; x++) dessin.drawImage(await createImageBitmap(image, x * l, y * h, l, h), x * N, y * N, N, N)
    return dessin.getImageData(0, 0, large, haut).data
  }
  const [couleurs, reliefs] = await Promise.all([pixels(urlCouches, 1, MASQUES), pixels(urlReliefs, 2, Math.ceil((MASQUES + 3) / 2))])
  const etage = N * N * 4
  const donnees = new Uint8Array(etage * (MASQUES + 1))
  donnees.set(couleurs)
  // La case (rang) des reliefs : deux colonnes, de haut en bas.
  const gris = (rang: number, x: number, y: number) => reliefs[((Math.floor(rang / 2) * N + y) * N * 2 + (rang % 2) * N + x) * 4]!
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i += 4) {
      for (let c = 0; c < MASQUES; c++) donnees[c * etage + i + 3] = gris(c, x, y)
      for (let k = 0; k < 3; k++) donnees[MASQUES * etage + i + k] = gris(MASQUES + k, x, y)
    }
  const texture = new THREE.DataArrayTexture(donnees, N, N, MASQUES + 1)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = anisotropie
  texture.needsUpdate = true
  return texture
}

type Pose = [number, number, number, number, number, number, number, number, number, number, number, number, number]

export async function creerAffichage(canvas: HTMLCanvasElement) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 420)
  const mains = new OrbitControls(camera, canvas)
  mains.enableDamping = true
  mains.minDistance = 0.3
  mains.maxDistance = 130
  mains.maxPolarAngle = Math.PI * 0.62
  mains.zoomToCursor = true

  const chargeur = new GLTFLoader()
  const images = new THREE.TextureLoader()
  const lumiereDe = async (url: string) => {
    const t = await images.loadAsync(url)
    t.colorSpace = THREE.SRGBColorSpace
    t.flipY = false
    t.anisotropy = 4
    // Pas d'image réduite : elle mélangerait les rectangles voisins, et l'image n'est presque jamais plus fine que l'écran.
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    return t
  }
  const [couches, decor, lumiere, gltfArmes, ombreArmes] = await Promise.all([
    chargerCouches(Math.min(8, moteur.capabilities.getMaxAnisotropy())), chargeur.loadAsync(urlQuartier), lumiereDe(urlLumiere), chargeur.loadAsync(urlArmes), lumiereDe(urlOmbreArmes),
  ])
  const pasUv = ({ scene: racine }: { scene: THREE.Object3D }) => (racine.userData as { pasUv: number }).pasUv

  // --- Le quartier : un seul lot ----------------------------------------------------------------------------------------------------
  const noms = Object.keys(QUARTIER.objets)
  const modeles = noms.map((nom) => {
    const m = decor.scene.getObjectByName(nom) as THREE.Mesh | undefined
    if (!m?.isMesh) throw new Error(`quartier.glb : objet « ${nom} » introuvable`)
    m.geometry.computeBoundingBox()
    return m
  })
  const somme = (f: (g: THREE.BufferGeometry) => number) => modeles.reduce((s, m) => s + f(m.geometry), 0)
  const large = 1024
  const tablePoses = new THREE.DataTexture(new Float32Array(large * Math.ceil(QUARTIER.poses.length / (large / 2)) * 4), large, Math.ceil(QUARTIER.poses.length / (large / 2)), THREE.RGBAFormat, THREE.FloatType)
  const lot = new THREE.BatchedMesh(QUARTIER.poses.length, somme((g) => g.getAttribute('position').count), somme((g) => g.index!.count))
  const rangs = modeles.map((m) => lot.addGeometry(m.geometry))
  const spheres: THREE.Sphere[] = []
  const toits: { x: [number, number]; z: [number, number]; y: number }[] = []
  const aretes: number[] = []
  const boite = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).getAttribute('position')
  const [m4, tour, point] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()]
  for (const [i, [objet, x, y, z, cap, ex, ey, ez, teinte, ...rect]] of (QUARTIER.poses as Pose[]).entries()) {
    const modele = modeles[objet]!
    m4.compose(new THREE.Vector3(x, y, z), tour.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.degToRad(cap)), new THREE.Vector3(ex, ey, ez))
    for (const { centre, taille } of QUARTIER.objets[noms[objet]!]!.volumes)
      for (let k = 0; k < boite.count; k++) aretes.push(...point.fromBufferAttribute(boite, k).multiply(v(taille)).add(v(centre)).applyMatrix4(m4).toArray())
    m4.scale(modele.scale) // les modèles sont en entiers : l'échelle du nœud les remet en mètres
    lot.setMatrixAt(lot.addInstance(rangs[objet]!), m4)
    ;(tablePoses.image.data as Float32Array).set([...rect, teinte, 0, 0, 0], i * 8)
    const b = modele.geometry.boundingBox!.clone().applyMatrix4(m4)
    spheres.push(b.getBoundingSphere(new THREE.Sphere()))
    if (/^(toit(-latte)?|plancher-.|terrasse|tour-pret)$/.test(noms[objet]!)) toits.push({ x: [b.min.x, b.max.x], z: [b.min.z, b.max.z], y: b.max.y })
  }
  tablePoses.needsUpdate = true
  const zones = dessinerZones(QUARTIER.zones, toits)
  lot.material = creerMatiere(couches, table, tableCouches.moyennes, { ...QUARTIER, lumiere, pasUv: pasUv(decor) }, { poses: tablePoses, zones })
  const volumes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(aretes, 3)), new THREE.LineBasicMaterial({ color: 0xe8833a }))
  volumes.visible = false
  scene.add(lot, volumes)

  // --- Autour du quartier : le ciel, le canal, l'autre rive, le reste de la ville ------------------------------------------------------
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), creerCiel(couches, MASQUES, HORIZON))
  ciel.frustumCulled = false
  ciel.renderOrder = 1 // après le décor : on ne peint le ciel que là où il se voit
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(420, 122).rotateX(-Math.PI / 2).translate(60, -0.8, -59), creerEau(couches, MASQUES, HORIZON))
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(420, 210).rotateX(-Math.PI / 2).translate(60, -0.45, 107), creerAplat(new THREE.Color(0.10, 0.115, 0.09), HORIZON, 85, 170))
  const masses = (n: number, debut: number, fin: number, poser: (i: number, h: (k: number) => number) => [Trio, Trio]) => {
    const aplat = creerAplat(new THREE.Color(0.09, 0.115, 0.1), HORIZON, debut, fin)
    aplat.vertexShader = aplat.vertexShader.replace('vec4(position', 'instanceMatrix * vec4(position')
    const lot = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), aplat, n)
    for (let i = 0; i < n; i++) {
      const [taille, place] = poser(i, (k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1)
      lot.setMatrixAt(i, m4.makeScale(...taille).setPosition(...place))
    }
    return lot
  }
  // L'autre rive, à peine devinée : des masses basses, aucun détail, et le pylône qui tient l'autre bout du câble (objets.py, cable).
  const rive = masses(37, 60, 175, (i, h) =>
    i === 0 ? [[1.8, 15.6, 6], [64, -0.8, -72.9]] : i < 4 ? [[150, 3.4, 6], [i * 110 - 160, -0.8, -80]] : [[5 + 9 * h(1), 5 + 7 * h(2) + (h(3) > 0.85 ? 7 : 0), 6], [-90 + (i - 4) * 9 + 4 * h(4), -0.8, -78 - 8 * h(5)]])
  // La ville derrière les maisons closes, sur les trois autres côtés, pour que le quartier ne flotte pas dans le vide.
  const ville = masses(66, 70, 150, (i, h) => {
    const [cote, k] = [i % 3, Math.floor(i / 3)]
    const [long, loin] = [(cote === 1 ? -14 : 0) + k * (cote === 1 ? 7 : 5.8) + 2 * h(3), 13 + 14 * h(4)]
    const place: Trio = cote === 0 ? [-loin, -0.3, long + 3] : cote === 1 ? [long, -0.3, 116 + loin] : [120 + loin, -0.3, long + 3]
    return [[5 + 5 * h(1), 7 + 6 * h(2), 5 + 5 * h(5)], place]
  })
  scene.add(ciel, eau, terre, rive, ville)

  // La pluie : chaque trait a deux bouts, semés dans une boîte qui suit l'œil.
  const TRAITS = 1500
  const gouttes: number[] = []
  let graine = 7
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < TRAITS; i++) {
    const p = [28 * hasard(), 14 * hasard(), 28 * hasard()]
    gouttes.push(...p, ...p)
  }
  const pluie = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gouttes, 3)).setAttribute('bout', new THREE.Float32BufferAttribute(gouttes.map((_, i) => i % 2).slice(0, TRAITS * 2), 1)),
    creerPluie(zones),
  )
  pluie.frustumCulled = false
  pluie.renderOrder = 2
  scene.add(pluie)

  // --- Les armes, montrées une par une au-dessus du panier ------------------------------------------------------------------------------
  const matiereArmes = creerMatiere(couches, table, tableCouches.moyennes, { ...ARMES, lumiere: ombreArmes, pasUv: pasUv(gltfArmes) })
  const eclair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0).scale(1, 1, 2.2), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }))
  const armes = new Map(Object.entries(ARMES.armes).map(([nom, arme]) => {
    const groupe = new THREE.Group()
    groupe.position.copy(PRESENTOIR)
    groupe.visible = false
    const pieces = new Map(Object.entries(arme.pieces).map(([cle, piece]) => {
      const objet = gltfArmes.scene.getObjectByName(cle) as THREE.Mesh | undefined
      if (!objet?.isMesh) throw new Error(`armes.glb : pièce « ${cle} » introuvable`)
      objet.material = matiereArmes
      objet.position.set(...piece.place)
      return [cle, { objet, piece }] as const
    }))
    groupe.add(...[...pieces.values()].map((p) => p.objet))
    scene.add(groupe)
    return [nom, { arme, groupe, pieces }] as const
  }))
  let montree: string | null = null
  let geste: { nom: Geste; t: number } | null = null
  function animerArme(dt: number) {
    eclair.removeFromParent()
    if (!montree || !geste) return
    const { arme, groupe, pieces } = armes.get(montree)!
    geste.t += dt
    const fini = geste.t >= DUREES[montree]![geste.nom]
    const { course, recul, cartouche } = avancer(montree, arme, geste.nom, fini ? 1e3 : geste.t)
    for (const [cle, { objet, piece }] of pieces) {
      const k = course[cle] ?? 0
      objet.position.set(...piece.place).addScaledVector(v(piece.glisse ?? [0, 0, 0]), k)
      objet.rotation.x = THREE.MathUtils.degToRad((piece.pivote?.[1] ?? 0) * k)
      if (cle.endsWith('-cartouche') && cartouche !== null) objet.position.y -= 0.16 * cartouche
    }
    groupe.position.copy(PRESENTOIR).add(new THREE.Vector3(0, 0.006 * recul, 0.03 * recul))
    groupe.rotation.x = 0.05 * recul
    if (geste.nom === 'tir' && geste.t < 0.05) {
      eclair.position.set(...arme.bouche).z -= 0.08
      groupe.add(eclair)
    }
    if (fini) geste = null
  }

  // --- La photographie que reflètent l'eau et les dalles : refaite quand un réglage change, ou quand on regarde ailleurs ----------------------
  const cible = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const photographe = new THREE.CubeCamera(0.1, 250, cible)
  let aPhotographier = true
  function photographier() {
    const { oeil, min, max } = BOITE_REFLET
    oeil.set(mains.target.x, Math.max(1.8, Math.min(camera.position.y, mains.target.y + 1.5)), mains.target.z).lerp(camera.position, 0.35)
    min.set(oeil.x - 18, -1.5, oeil.z - 18)
    max.set(oeil.x + 18, Math.max(13, oeil.y + 6), oeil.z + 18)
    photographe.position.copy(oeil)
    const caches = [pluie, volumes, ...[...armes.values()].map((a) => a.groupe)].filter((o) => o.visible)
    const [teinte, lampe] = [reglages.vert.value, reglages.lampe.value]
    reglages.lampe.value = 0
    reglages.reflet.value = null
    reglages.vert.value = 0 // la teinte s'applique une seule fois, à l'affichage
    for (const o of caches) o.visible = false
    photographe.update(moteur, scene)
    for (const o of caches) o.visible = true
    reglages.vert.value = teinte
    reglages.lampe.value = lampe
    reglages.reflet.value = cible.texture as THREE.CubeTexture
    aPhotographier = false
  }

  /** Ne garde que ce qui se verrait : relu quand l'œil a bougé de deux mètres. */
  const vuDe = new THREE.Vector3(1e6, 0, 0)
  function trier() {
    if (vuDe.distanceToSquared(camera.position) < 4) return
    vuDe.copy(camera.position)
    for (const [i, s] of spheres.entries()) lot.setVisibleAt(i, vuDe.distanceTo(s.center) < PORTEE * s.radius + 4)
  }

  // --- La caméra : un trajet court d'une vue à l'autre ---------------------------------------------------------------------------
  let trajet: { oeil: [THREE.Vector3, THREE.Vector3]; cible: [THREE.Vector3, THREE.Vector3]; part: number } | null = null
  mains.addEventListener('start', () => (trajet = null))

  let avant = 0
  function image(maintenant: number) {
    const ecoule = Math.max(0, maintenant - avant) / 1000
    const dt = Math.min(0.1, ecoule)
    avant = maintenant
    const [l, h] = [canvas.clientWidth, canvas.clientHeight]
    // 2,3 millions de points au plus : au-delà, une carte graphique de portable passe sous 60 images par seconde (mesures-objets.md).
    const finesse = Math.min(devicePixelRatio, 2, Math.sqrt(2.3e6 / (l * h)))
    if (canvas.width !== Math.floor(l * finesse) || canvas.height !== Math.floor(h * finesse)) {
      moteur.setPixelRatio(finesse)
      moteur.setSize(l, h, false)
      camera.aspect = l / h
      // Écran étroit : on garde la largeur du champ plutôt que sa hauteur.
      camera.fov = camera.aspect >= 1.2 ? 55 : Math.min(85, 2 * THREE.MathUtils.radToDeg(Math.atan((Math.tan(THREE.MathUtils.degToRad(27.5)) * 1.2) / camera.aspect)))
      camera.updateProjectionMatrix()
    }
    if (trajet) {
      trajet.part = Math.min(1, trajet.part + ecoule / 1.1)
      const s = THREE.MathUtils.smootherstep(trajet.part, 0, 1)
      camera.position.lerpVectors(...trajet.oeil, s)
      mains.target.lerpVectors(...trajet.cible, s)
      if (trajet.part === 1) trajet = null
    }
    mains.update()
    camera.position.y = Math.max(0.25, camera.position.y)
    reglages.temps.value += dt
    animerArme(dt)
    // Le plan proche recule avec la distance : de près on voit une arme entière, de loin les toits ne scintillent pas.
    const pres = THREE.MathUtils.clamp(camera.position.distanceTo(mains.target) * 0.02, 0.02, 0.4)
    if (Math.abs(pres / camera.near - 1) > 0.2) {
      camera.near = pres
      camera.updateProjectionMatrix()
    }
    trier()
    if (aPhotographier || (!trajet && camera.position.distanceTo(BOITE_REFLET.oeil) > 14)) photographier()
    moteur.render(scene, camera)
  }

  photographier()

  return {
    image,
    regler(nom: 'usure' | 'vert' | 'obscurite', valeur: number) {
      reglages[nom].value = valeur
      aPhotographier = true
    },
    eclairer(oui: boolean) {
      reglages.lampe.value = oui ? 1 : 0
    },
    voirVolumes(oui: boolean) {
      volumes.visible = oui
    },
    regarder({ oeil, cible: vers }: { oeil: Trio; cible: Trio }, tout_de_suite = false) {
      if (tout_de_suite || camera.position.distanceTo(v(oeil)) > 40) {
        trajet = null
        camera.position.set(...oeil)
        mains.target.set(...vers)
        return
      }
      trajet = { oeil: [camera.position.clone(), v(oeil)], cible: [mains.target.clone(), v(vers)], part: 0 }
    },
    /** Montre une arme et place l'œil devant ; null les range toutes. */
    montrerArme(nom: string | null) {
      montree = nom
      geste = null
      for (const [n, { groupe }] of armes) groupe.visible = n === nom
      if (!nom) return
      const { groupe } = armes.get(nom)!
      const b = new THREE.Box3().setFromObject(groupe)
      const [c, r] = [b.getCenter(new THREE.Vector3()), b.getSize(new THREE.Vector3()).length()]
      this.regarder({ oeil: [c.x + r * 1.05, c.y + r * 0.28, c.z + r * 0.35], cible: c.toArray() }, true)
    },
    animer(nom: Geste) {
      geste = { nom, t: 0 }
    },
    /** Ce que la carte graphique a dessiné à la dernière image. */
    get rendu() {
      const { calls, triangles } = moteur.info.render
      return { appels: calls, triangles }
    },
    moteur,
    camera,
    scene,
  }
}
