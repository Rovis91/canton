// La maquette à l'écran : elle charge ce que Blender a fabriqué et le pose. Chaque objet n'est téléchargé qu'une fois et dessiné en
// un appel, quel que soit le nombre de ses exemplaires. Sources : docs/recherche/objets-3d.md.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Couche, Etat, Maquette } from './donnees.ts'
import tableCouches from './images/couches.json'
import urlCouches from './images/couches.webp'
import urlReliefs from './images/reliefs.webp'
import { BOITE_REFLET, creerAplat, creerCiel, creerEau, creerMatiere, reglages } from './matiere.ts'
import urlLumiereBeaucoup from './modeles/lumiere-beaucoup.webp'
import urlLumiereMoyen from './modeles/lumiere-moyen.webp'
import urlLumierePeu from './modeles/lumiere-peu.webp'
import urlBeaucoup from './modeles/objets-beaucoup.glb?url'
import urlMoyen from './modeles/objets-moyen.glb?url'
import urlPeu from './modeles/objets-peu.glb?url'
import poseBeaucoup from './modeles/pose-beaucoup.json'
import poseMoyen from './modeles/pose-moyen.json'
import posePeu from './modeles/pose-peu.json'

const FICHIERS: Record<Etat, { modeles: string; lumiere: string; maquette: Maquette }> = {
  peu: { modeles: urlPeu, lumiere: urlLumierePeu, maquette: posePeu as unknown as Maquette },
  moyen: { modeles: urlMoyen, lumiere: urlLumiereMoyen, maquette: poseMoyen as unknown as Maquette },
  beaucoup: { modeles: urlBeaucoup, lumiere: urlLumiereBeaucoup, maquette: poseBeaucoup as unknown as Maquette },
}
const table = tableCouches.couches as Couche[]
/** La couche des trois masques vient après celles des matières. */
const MASQUES = table.length
const HORIZON = new THREE.Color(0.4, 0.44, 0.375)
const PLUIE = { traits: 1500, hauteur: 12, vitesse: 9 }

const point = new THREE.Vector3()

/** Les deux images (couleurs empilées ; reliefs et masques sur deux colonnes) réunies en une texture à étages, mipmaps compris. */
async function chargerCouches(anisotropie: number) {
  const N = tableCouches.taille
  const pixels = async (url: string, large: number, haut: number) => {
    // Pas de `Image.decode()` : il attend son tour quand la page n'est pas au premier plan (7 s relevées).
    const reponse = await fetch(url)
    if (!reponse.ok) throw new Error(`${url} : ${reponse.status}`)
    const image = await createImageBitmap(await reponse.blob())
    const toile = document.createElement('canvas')
    ;[toile.width, toile.height] = [large, haut]
    const dessin = toile.getContext('2d', { willReadFrequently: true })!
    dessin.drawImage(image, 0, 0, large, haut) // les reliefs sont rangés deux fois plus petits
    return dessin.getImageData(0, 0, large, haut).data
  }
  const [couleurs, reliefs] = await Promise.all([pixels(urlCouches, N, N * MASQUES), pixels(urlReliefs, 2 * N, N * Math.ceil((MASQUES + 3) / 2))])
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

export async function creerAffichage(canvas: HTMLCanvasElement) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 300)
  const mains = new OrbitControls(camera, canvas)
  mains.enableDamping = true
  mains.minDistance = 0.7
  mains.maxDistance = 32
  mains.maxPolarAngle = Math.PI * 0.62

  const couches = await chargerCouches(Math.min(8, moteur.capabilities.getMaxAnisotropy()))
  const matiere = creerMatiere(couches, table, FICHIERS.moyen.maquette.teintes, tableCouches.moyennes, FICHIERS.moyen.maquette.exposition)

  // --- Autour de la maquette : le ciel, le canal, l'autre rive, le sol qui se perd ---------------------------------------------
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), creerCiel(couches, MASQUES, HORIZON))
  ciel.frustumCulled = false
  ciel.renderOrder = 1 // après le décor : on ne peint le ciel que là où il se voit
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(320, 120).rotateX(-Math.PI / 2).translate(0, -0.8, -68), creerEau(couches, MASQUES, HORIZON))
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(320, 160).rotateX(-Math.PI / 2).translate(0, -0.16, 72), creerAplat(new THREE.Color(0.10, 0.115, 0.09), HORIZON, 20, 75))
  scene.add(ciel, eau, terre)
  // L'autre rive, plus haute, à peine devinée : des masses basses, aucun détail.
  const rive = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), creerAplatInstancie(40, 112), 27)
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < 26; i++) {
    const h = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1
    const [large, haut] = i < 2 ? [150, 3.4] : [5 + 9 * h(1), 5 + 7 * h(2) + (h(3) > 0.85 ? 7 : 0)]
    m4.makeScale(large, haut, 6).setPosition(i < 2 ? i * 60 - 30 : -95 + i * 7.6 + 4 * h(4), -0.8, -88 - 8 * h(5))
    rive.setMatrixAt(i, m4)
  }
  // Le pylône d'en face : il tient l'autre bout du câble (objets.py, cable : 14 m de haut, à 74,8 m de la grue).
  rive.setMatrixAt(26, m4.makeScale(1.8, 15.6, 6).setPosition(-7, -0.8, -83.3))
  scene.add(rive)
  // Le reste du quartier derrière la façade : des masses sombres, pour que la maquette ne flotte pas dans le vide.
  const quartier = new THREE.InstancedMesh(rive.geometry, creerAplatInstancie(18, 62), 22)
  for (let i = 0; i < 22; i++) {
    const h = (k: number) => Math.abs(Math.sin(i * 7.31 + k * 41.7) * 24634.6345) % 1
    m4.makeScale(5 + 6 * h(1), 6 + 5 * h(2), 7).setPosition(-52 + i * 5 + 2 * h(3), -0.2, 22 + 9 * h(4) + 0.10 * Math.abs(i - 10.5) * h(5))
    quartier.setMatrixAt(i, m4)
  }
  scene.add(quartier)
  function creerAplatInstancie(debut: number, fin: number) {
    const aplat = creerAplat(new THREE.Color(0.09, 0.115, 0.1), HORIZON, debut, fin)
    aplat.vertexShader = aplat.vertexShader.replace('vec4(position', 'instanceMatrix * vec4(position')
    return aplat
  }

  // La pluie, à ciel ouvert seulement (pas sous l'arcade) : chaque trait est dessiné deux fois, à une hauteur d'écart, pour boucler.
  const gouttes: number[] = []
  let graine = 7
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < PLUIE.traits / 2; i++) {
    const [x, y, z] = [-14 + 28 * hasard(), hasard() * PLUIE.hauteur, -20 + 24.4 * hasard()]
    for (const h of [0, PLUIE.hauteur]) gouttes.push(x, y + h, z, x + 0.03, y + h + 0.42, z)
  }
  const pluie = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gouttes, 3)),
    new THREE.LineBasicMaterial({ color: 0xc4cfc4, transparent: true, opacity: 0.16, depthWrite: false }),
  )
  pluie.frustumCulled = false
  pluie.renderOrder = 2
  scene.add(pluie)

  // --- La photographie que reflètent l'eau et les dalles : prise une fois, refaite quand un réglage change -----------------------
  const cible = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const photographe = new THREE.CubeCamera(0.1, 250, cible)
  photographe.position.copy(BOITE_REFLET.oeil)
  let aPhotographier = true
  function photographier() {
    reglages.reflet.value = null
    const teinte = reglages.vert.value
    reglages.vert.value = 0 // la teinte s'applique une seule fois, à l'affichage
    pluie.visible = false
    photographe.update(moteur, scene)
    pluie.visible = true
    reglages.vert.value = teinte
    reglages.reflet.value = cible.texture as THREE.CubeTexture
    aPhotographier = false
  }

  // --- Les objets ------------------------------------------------------------------------------------------------------------------
  const chargeur = new GLTFLoader()
  const images = new THREE.TextureLoader()
  const groupes = new Map<Etat, { groupe: THREE.Group; volumes: THREE.LineSegments; lumiere: THREE.Texture }>()
  const enCours = new Map<Etat, Promise<void>>()
  let montre: Etat | null = null
  let demande: Etat | null = null
  let volumesVisibles = false

  async function preparer(etat: Etat) {
    const { modeles, lumiere: urlLumiere, maquette } = FICHIERS[etat]
    const [{ scene: racine }, lumiere] = await Promise.all([chargeur.loadAsync(modeles), images.loadAsync(urlLumiere)])
    lumiere.colorSpace = THREE.SRGBColorSpace
    lumiere.flipY = false
    lumiere.anisotropy = 4
    const groupe = new THREE.Group()
    const aretes: number[] = []
    const boite = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).getAttribute('position')
    for (const [nom, { volumes }] of Object.entries(maquette.objets)) {
      const modele = racine.getObjectByName(nom) as THREE.Mesh | undefined
      if (!modele?.isMesh) throw new Error(`objets-${etat}.glb : objet « ${nom} » introuvable`)
      const poses = maquette.poses.filter((p) => p.objet === nom)
      const lot = new THREE.InstancedMesh(modele.geometry, matiere, poses.length)
      lot.name = nom
      const rects = new Float32Array(poses.length * 4)
      for (const [i, p] of poses.entries()) {
        m4.makeRotationY(THREE.MathUtils.degToRad(p.cap)).scale(point.setScalar(p.echelle)).setPosition(p.x, 0, p.z)
        lot.setMatrixAt(i, m4)
        rects.set(p.rect, i * 4)
        for (const { centre, taille } of volumes)
          for (let k = 0; k < boite.count; k++) aretes.push(...point.fromBufferAttribute(boite, k).multiply(new THREE.Vector3(...taille)).add(new THREE.Vector3(...centre)).applyMatrix4(m4).toArray())
      }
      modele.geometry.setAttribute('rect', new THREE.InstancedBufferAttribute(rects, 4))
      groupe.add(lot)
    }
    const volumes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(aretes, 3)), new THREE.LineBasicMaterial({ color: 0xe8833a }))
    groupe.visible = volumes.visible = false
    scene.add(groupe, volumes)
    groupes.set(etat, { groupe, volumes, lumiere })
  }

  function montrer() {
    for (const [etat, { groupe, volumes, lumiere }] of groupes) {
      groupe.visible = etat === montre
      volumes.visible = etat === montre && volumesVisibles
      if (etat === montre) matiere.uniforms.lumiere!.value = lumiere
    }
    aPhotographier = true
  }

  // --- La caméra : un trajet court d'une vue à l'autre ---------------------------------------------------------------------------
  let trajet: { oeil: [THREE.Vector3, THREE.Vector3]; cible: [THREE.Vector3, THREE.Vector3]; part: number } | null = null
  const v = (p: readonly [number, number, number]) => new THREE.Vector3(...p)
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
    pluie.position.y = -((reglages.temps.value * PLUIE.vitesse) % PLUIE.hauteur)
    if (aPhotographier && montre) photographier()
    moteur.render(scene, camera)
  }

  return {
    image,
    /** Montre un état de destruction ; le télécharge la première fois. Rejette si un fichier manque. */
    async montrer(etat: Etat) {
      demande = etat
      if (!enCours.has(etat)) enCours.set(etat, preparer(etat).catch((erreur: unknown) => {
        enCours.delete(etat)
        throw erreur
      }))
      await enCours.get(etat)
      if (demande !== etat) return // le curseur a bougé pendant le téléchargement
      montre = etat
      montrer()
    },
    regler(nom: 'usure' | 'vert' | 'obscurite', valeur: number) {
      reglages[nom].value = valeur
      aPhotographier = true
    },
    voirVolumes(oui: boolean) {
      volumesVisibles = oui
      montrer()
    },
    regarder({ oeil, cible: vers }: { oeil: readonly [number, number, number]; cible: readonly [number, number, number] }, tout_de_suite = false) {
      if (tout_de_suite) {
        trajet = null
        camera.position.set(...oeil)
        mains.target.set(...vers)
        return
      }
      trajet = { oeil: [camera.position.clone(), v(oeil)], cible: [mains.target.clone(), v(vers)], part: 0 }
    },
    /** Ce que la carte graphique a dessiné à la dernière image. */
    get rendu() {
      const { calls, triangles } = moteur.info.render
      return { appels: calls, triangles, etat: montre }
    },
    moteur,
    camera,
    scene,
  }
}
