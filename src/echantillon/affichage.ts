// L'affichage de l'échantillon : le coin de rue dans ses trois traitements, les trois barricades, les goules. Il lit, il ne décide de rien.
// Moyens et pièges : docs/recherche/rendu-echantillon.md (traitements) et docs/recherche/animation-creature.md (goules). three 0.188.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import { nomCarte } from '../jeu/mesure.ts'
import type { Vue } from '../jeu/touches.ts'
import type { EtatArme, NomArme } from '../partie/arme.ts'
import { TYPES, type TypeEnnemi } from '../partie/ennemis.ts'
import { COIN, RUE, RUELLE } from './coin.ts'
import { MOUVEMENTS, type Goule, type Mouvement } from './goule.ts'
import { CHAMP } from './mesure.ts'
import urlBarricade from './modeles/barricade.glb?url'
import urlCoinA from './modeles/coin-a.glb?url'
import urlLumiere from './modeles/coin-lumiere.webp'
import urlCoin from './modeles/coin.glb?url'
import urlBlindee from './modeles/goule-blindee.glb?url'
import urlGoule from './modeles/goule.glb?url'
import beton from './textures/beton.jpg'
import bois from './textures/bois.jpg'
import brique from './textures/brique.jpg'
import enduit from './textures/enduit.jpg'
import pave from './textures/pave.jpg'
import tole from './textures/tole.jpg'

/** Les trois traitements entre lesquels le porteur choisit, et le nom que l'écran leur donne. */
export const TRAITEMENTS = { A: 'aplats cuits', B: 'matières répétées', C: 'pluie et sol mouillé' } as const
export type Traitement = keyof typeof TRAITEMENTS

// Valeurs de goût (spec E3, « Trois traitements ») : la brume, la même teinte partout, plus dense sous la pluie ; les lumières.
const TEINTE_BRUME = 0x94a09a
const DENSITES: Record<Traitement, number> = { A: 0.022, B: 0.022, C: 0.035 }
const CIEL: [number, number, number] = [0xdfe3d2, 0x4a524c, 1.7]
const SOLEIL: [number, number] = [0xfff3dc, 1.6]
/** La lightmap est cuite à 0,7 de la lumière (outils/blender/coin.py, ECHELLE_LIGHTMAP) : π la rend telle quelle, π / 0,7 la remonte. */
const INTENSITE_LUMIERE_CUITE = Math.PI / 0.7
const CHAMP_VISEE = 55
const TEINTE_INTERACTION = 0xe8833a // l'orange des interactions, celui du jeu
const TEINTE_SIGNAL = 0xffc83a
// La pluie : des traits qui tombent sur la rue et la ruelle, à ciel ouvert (pas sous la galerie).
const TRAITS = 3000
const HAUTEUR_PLUIE = 12
const VITESSE_PLUIE = 9

const IMAGES = { beton, bois, brique, enduit, pave, tole }
const ETIQUETTES = { neuve: ['intacte', 'Neuve'], abimee: ['abimee', 'Abîmée'], cassee: ['detruite', 'Cassée'] } as const

// Étalonnage du traitement C : noirs un peu verts, hautes lumières peu saturées. Chaque matériau l'applique lui-même, en
// linéaire, juste avant sa sortie, et un seul interrupteur partagé l'allume. Une passe d'écran en plus (`EffectComposer`) faisait
// tomber C à 38 images par seconde en 1920 × 1080 sur la carte intégrée de la machine du projet (docs/recherche/mesures-e3.md).
// https://threejs.org/docs/#api/en/materials/Material.onBeforeCompile
const etalonnage = { value: 0 }
THREE.Material.prototype.onBeforeCompile = (programme) => {
  programme.uniforms.etalonnage = etalonnage
  // La déclaration en tête, avant tout le reste : elle ne dépend pas de la façon dont le matériau écrit son `main`.
  programme.fragmentShader = `uniform float etalonnage;\n${programme.fragmentShader}`.replace(
    '#include <tonemapping_fragment>',
    `{
      float l = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 e = mix(vec3(l), gl_FragColor.rgb, mix(1.0, 0.65, smoothstep(0.25, 0.8, l)));
      e += vec3(0.0, 0.010, 0.005) * (1.0 - smoothstep(0.0, 0.2, l));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, e, etalonnage);
    }
    #include <tonemapping_fragment>`,
  )
}

export interface Image {
  /** Où sont les yeux, et vers où ils regardent. */
  oeil: { x: number; y: number; z: number }
  vue: Vue
  goules: Goule[]
  /** Part du pas en cours déjà écoulée, de 0 à 1 : chaque goule est placée entre ses deux derniers pas. */
  part: number
  /** Secondes de jeu écoulées depuis la dernière image : 0 en pause, les goules se figent. */
  dt: number
  /** L'arme en main ; null : aucune (la mesure). */
  arme: EtatArme | null
}

interface Copie {
  type: TypeEnnemi
  racine: THREE.Object3D
  peaux: THREE.SkinnedMesh[]
  ombre: THREE.Mesh
  mixer: THREE.AnimationMixer
  actions: Record<Mouvement, THREE.AnimationAction>
  mouvement: Mouvement | null
}

/** La teinte moyenne d'une image, en linéaire : pour qu'une matière teintée garde en moyenne la teinte de la palette. */
function moyenne(image: CanvasImageSource): THREE.Color {
  const toile = document.createElement('canvas')
  toile.width = toile.height = 16
  const dessin = toile.getContext('2d', { willReadFrequently: true })!
  dessin.drawImage(image, 0, 0, 16, 16)
  const somme = new THREE.Color(0, 0, 0)
  const point = new THREE.Color()
  const { data } = dessin.getImageData(0, 0, 16, 16)
  for (let i = 0; i < data.length; i += 4) somme.add(point.setRGB(data[i]! / 255, data[i + 1]! / 255, data[i + 2]! / 255, THREE.SRGBColorSpace))
  return somme.multiplyScalar(4 / data.length)
}

// Asynchrone : tout est chargé ici, à l'ouverture. Changer de traitement ne télécharge plus rien ; un refus de WebGL ou un
// fichier manquant arrive à qui appelle comme un échec de démarrage.
export async function creerAffichage(canvas: HTMLCanvasElement) {
  const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  const brume = new THREE.FogExp2(TEINTE_BRUME, DENSITES.A)
  scene.fog = brume
  scene.background = brume.color
  const camera = new THREE.PerspectiveCamera(CHAMP, 1, 0.05, 200)
  camera.rotation.order = 'YXZ'
  scene.add(camera)
  // Les mêmes lumières dans les trois traitements. Elles éclairent les goules, les barricades, le décor de B et les flaques de C ;
  // le décor de A et de C, sans matériau éclairé, les ignore.
  const ciel = new THREE.HemisphereLight(...CIEL)
  const soleil = new THREE.DirectionalLight(...SOLEIL)
  soleil.position.set(-5, 8, 5) // du sud-ouest, comme le soleil de la cuisson
  scene.add(ciel, soleil)

  // --- Fichiers : tout est chargé ici -----------------------------------------------------------------------------------
  const fichiers = new GLTFLoader()
  const images = new THREE.TextureLoader()
  const modele = (url: string) => fichiers.loadAsync(url)
  const noms = Object.keys(IMAGES) as (keyof typeof IMAGES)[]
  const [coinA, coin, barricade, goule, blindee, lumiere, ...chargees] = await Promise.all([
    modele(urlCoinA),
    modele(urlCoin),
    modele(urlBarricade),
    modele(urlGoule),
    modele(urlBlindee),
    images.loadAsync(urlLumiere),
    ...noms.map((nom) => images.loadAsync(IMAGES[nom])),
  ])
  // Les UV viennent des GLB : origine en haut à gauche, donc pas de retournement des images (comme le fait GLTFLoader).
  for (const image of [lumiere, ...chargees]) {
    image.colorSpace = THREE.SRGBColorSpace
    image.flipY = false
  }
  lumiere.channel = 1 // le second jeu d'UV du modèle
  const matieres = {} as Record<keyof typeof IMAGES, { image: THREE.Texture; moyenne: THREE.Color }>
  for (const [rang, nom] of noms.entries()) {
    const image = chargees[rang]!
    image.wrapS = image.wrapT = THREE.RepeatWrapping
    image.anisotropy = 4
    matieres[nom] = { image, moyenne: moyenne(image.image as CanvasImageSource) }
  }

  // --- Matériaux : un par matière et par traitement, partagés ------------------------------------------------------------
  // Une matière s'appelle « image.teinte » (enduit.ivoire, tole.rouille…) : son image, et sa teinte de la palette lue dans le GLB.
  const cache = new Map<string, THREE.Material>()
  const unique = <M extends THREE.Material>(cle: string, creer: () => M) => (cache.get(cle) ?? cache.set(cle, creer()).get(cle)!) as M
  const matiereDe = (nom: string) => matieres[nom.split('.')[0] as keyof typeof IMAGES]
  // L'image donne le grain, la palette la teinte : on divise par la teinte moyenne de l'image pour retrouver celle de la palette.
  const teinter = (nom: string, teinte: THREE.Color) => {
    const { moyenne: m } = matiereDe(nom)
    return new THREE.Color(Math.min(4, teinte.r / Math.max(m.r, 0.02)), Math.min(4, teinte.g / Math.max(m.g, 0.02)), Math.min(4, teinte.b / Math.max(m.b, 0.02)))
  }
  const aplat = new THREE.MeshBasicMaterial({ vertexColors: true })
  // Les flaques : sombres et lisses, elles reflètent un ciel fabriqué ici. Ce ciel n'est posé que sur leur matériau, pas sur la
  // scène : il n'éclaire ni les goules ni le décor.
  const voute = new THREE.SphereGeometry(10, 24, 12)
  const hauteurs = voute.getAttribute('position')
  const [bas, haut, point] = [new THREE.Color(0x2e3833), new THREE.Color(0xe6ebdc), new THREE.Color()]
  voute.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: hauteurs.count }, (_, i) => point.lerpColors(bas, haut, THREE.MathUtils.smoothstep(hauteurs.getY(i), -1, 7)).toArray()).flat(), 3))
  const pmrem = new THREE.PMREMGenerator(moteur)
  const reflet = pmrem.fromScene(new THREE.Scene().add(new THREE.Mesh(voute, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))), 0.02).texture
  pmrem.dispose()
  const eau = new THREE.MeshStandardMaterial({ color: 0x10171a, roughness: 0.08, metalness: 0.35, envMap: reflet, envMapIntensity: 1.2 })

  /** Ce que chaque maillage porte dans chaque traitement ; null : il n'y est pas montré. */
  const habits: { maille: THREE.Mesh; par: Record<Traitement, THREE.Material | null> }[] = []
  const mailles = (racine: THREE.Object3D) => {
    const liste: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
    racine.traverse((objet) => {
      if ((objet as THREE.Mesh).isMesh) liste.push(objet as (typeof liste)[number])
    })
    return liste
  }
  // Le décor. A : un seul maillage aux couleurs cuites. B : matières éclairées par les lumières, occlusion dans les sommets.
  // C : les mêmes matières sans lumière, sous leur image de lumière cuite ; et les flaques.
  for (const maille of mailles(coinA.scene)) habits.push({ maille, par: { A: aplat, B: null, C: null } })
  for (const maille of mailles(coin.scene)) {
    const { name: nom, color: teinte } = maille.material
    habits.push({
      maille,
      par:
        nom === 'flaque'
          ? { A: null, B: null, C: eau }
          : {
              A: null,
              B: unique(`B ${nom}`, () => new THREE.MeshLambertMaterial({ map: matiereDe(nom).image, color: teinter(nom, teinte), vertexColors: true })),
              C: unique(`C ${nom}`, () => new THREE.MeshBasicMaterial({ map: matiereDe(nom).image, color: teinter(nom, teinte), lightMap: lumiere, lightMapIntensity: INTENSITE_LUMIERE_CUITE })),
            },
    })
  }
  const decor = habits.map(({ maille }) => maille)
  scene.add(coinA.scene, coin.scene)

  // Les barricades : à chaque porte son état, sous son étiquette ; le modèle montré dépend de la porte, pas de la partie.
  // Éclairées par les lumières dans les trois traitements : teinte seule en A, image teintée en B et C.
  function etiquette(texte: string) {
    const toile = document.createElement('canvas')
    ;[toile.width, toile.height] = [256, 64]
    const dessin = toile.getContext('2d')!
    dessin.fillStyle = 'rgb(20 24 23 / 80%)'
    dessin.roundRect(0, 0, 256, 64, 10)
    dessin.fill()
    dessin.fillStyle = '#e8e6d4'
    dessin.font = '600 40px system-ui, sans-serif'
    dessin.textAlign = 'center'
    dessin.textBaseline = 'middle'
    dessin.fillText(texte, 128, 34)
    const image = new THREE.CanvasTexture(toile)
    image.colorSpace = THREE.SRGBColorSpace
    const pancarte = new THREE.Sprite(new THREE.SpriteMaterial({ map: image, fog: false }))
    pancarte.scale.set(1.6, 0.4, 1)
    return pancarte
  }
  for (const [porte, [objet, mot]] of Object.entries(ETIQUETTES) as [keyof typeof ETIQUETTES, (typeof ETIQUETTES)[keyof typeof ETIQUETTES]][]) {
    const { centre, taille } = COIN.emplacements![porte]!
    const modeleDeLEtat = barricade.scene.getObjectByName(objet)
    if (!modeleDeLEtat) throw new Error(`barricade.glb : objet « ${objet} » introuvable`)
    modeleDeLEtat.position.set(centre[0], 0, centre[2])
    for (const maille of mailles(modeleDeLEtat)) {
      const { name: nom, color: teinte } = maille.material
      const image = unique(`barricade ${nom}`, () => new THREE.MeshLambertMaterial({ map: matiereDe(nom).image, color: teinter(nom, teinte), vertexColors: true }))
      habits.push({ maille, par: { A: unique(`barricade A ${nom}`, () => new THREE.MeshLambertMaterial({ color: teinte, vertexColors: true })), B: image, C: image } })
    }
    const pancarte = etiquette(mot)
    pancarte.position.set(centre[0], taille[1] + 0.42, centre[2] + 0.3)
    scene.add(pancarte)
    if (porte !== 'cassee') continue
    // L'emplacement vide montre son cadre orange, comme dans le jeu : seuil, linteau et deux montants.
    const orange = new THREE.MeshLambertMaterial({ color: TEINTE_INTERACTION })
    const barre = 0.15
    for (const [large, haute, x, y] of [
      [taille[0], barre, 0, barre / 2],
      [taille[0], barre, 0, taille[1] - barre / 2],
      [barre, taille[1], -taille[0] / 2 + barre / 2, taille[1] / 2],
      [barre, taille[1], taille[0] / 2 - barre / 2, taille[1] / 2],
    ] as const) {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(large, haute, taille[2] + 0.1), orange)
      piece.position.set(centre[0] + x, y, centre[2])
      scene.add(piece)
    }
  }
  scene.add(barricade.scene)

  // La pluie : un seul objet, des traits qui tombent. Chaque trait est dessiné deux fois, à une hauteur de pluie d'écart, pour
  // que la chute boucle sans saut.
  const gouttes: number[] = []
  const ouvert = [RUE, RUELLE].map((zone) => ({ zone, aire: (zone.x[1] - zone.x[0]) * (zone.z[1] - zone.z[0]) }))
  const aire = ouvert.reduce((somme, o) => somme + o.aire, 0)
  let graine = 7
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646
  for (let n = 0; n < TRAITS / 2; n++) {
    const { zone } = hasard() * aire < ouvert[0]!.aire ? ouvert[0]! : ouvert[1]!
    const [x, y, z] = [zone.x[0] + hasard() * (zone.x[1] - zone.x[0]), hasard() * HAUTEUR_PLUIE, zone.z[0] + hasard() * (zone.z[1] - zone.z[0])]
    for (const h of [0, HAUTEUR_PLUIE]) gouttes.push(x, y + h, z, x + 0.04, y + h + 0.55, z)
  }
  const pluie = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gouttes, 3)),
    new THREE.LineBasicMaterial({ color: 0xcfd8d2, transparent: true, opacity: 0.3, depthWrite: false }),
  )
  pluie.frustumCulled = false
  scene.add(pluie)

  // --- Goules : une copie du modèle par goule, avec son squelette et son lecteur de mouvements ---------------------------
  const MODELES = { boule: goule, blindee }
  const peau = (nom: string, d: THREE.MeshStandardMaterial) => unique(`goule ${nom}`, () => new THREE.MeshLambertMaterial({ color: d.color, vertexColors: true }))
  const signal = new THREE.MeshLambertMaterial({ color: TEINTE_SIGNAL, emissive: 0x4a2e00 })
  const touchee = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777 })
  const tache = new THREE.MeshBasicMaterial({ color: 0x0c100e, transparent: true, opacity: 0.38, depthWrite: false })
  const ronds = { boule: new THREE.CircleGeometry(TYPES.boule.rayon * 1.1, 20).rotateX(-Math.PI / 2), blindee: new THREE.CircleGeometry(TYPES.blindee.rayon * 1.1, 20).rotateX(-Math.PI / 2) }
  const copies = new Map<number, Copie>()
  const libres: Record<TypeEnnemi, Copie[]> = { boule: [], blindee: [] }
  function creerCopie(type: TypeEnnemi): Copie {
    const racine = copier(MODELES[type].scene)
    const peaux: THREE.SkinnedMesh[] = []
    racine.traverse((objet) => {
      const maille = objet as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
      if (!maille.isSkinnedMesh) return
      // La boîte du modèle au repos ne suit pas ses os : on ne l'écarte jamais du champ.
      maille.frustumCulled = false
      const nom = maille.material.name
      maille.material = peau(nom, maille.material) as never
      if (nom !== 'plaque') peaux.push(maille)
    })
    const mixer = new THREE.AnimationMixer(racine)
    const actions = Object.fromEntries(
      MOUVEMENTS.map((nom) => {
        const clip = THREE.AnimationClip.findByName(MODELES[type].animations, nom)
        if (!clip) throw new Error(`goule : mouvement « ${nom} » introuvable`)
        const action = mixer.clipAction(clip)
        if (nom === 'signal' || nom === 'frappe' || nom === 'mort') {
          action.setLoop(THREE.LoopOnce, 1)
          action.clampWhenFinished = true
        }
        return [nom, action]
      }),
    ) as Record<Mouvement, THREE.AnimationAction>
    return { type, racine, peaux, ombre: new THREE.Mesh(ronds[type], tache), mixer, actions, mouvement: null }
  }
  const peauDeBase = new WeakMap<THREE.SkinnedMesh, THREE.Material>()

  function poserGoules(goules: Goule[], part: number, dt: number) {
    for (const [id, copie] of copies) {
      if (goules.some((g) => g.id === id && g.type === copie.type)) continue
      scene.remove(copie.racine, copie.ombre)
      copie.mixer.stopAllAction()
      copie.mouvement = null
      libres[copie.type].push(copie)
      copies.delete(id)
    }
    const virage = 1 - 0.002 ** dt
    for (const g of goules) {
      let copie = copies.get(g.id)
      if (!copie) {
        copie = libres[g.type].pop() ?? creerCopie(g.type)
        copies.set(g.id, copie)
        scene.add(copie.racine, copie.ombre)
        copie.racine.rotation.y = g.cap
      }
      const recul = 1 - part
      copie.racine.position.set(g.x - g.dx * recul, g.pieds - g.dpieds * recul, g.z - g.dz * recul)
      copie.ombre.position.set(copie.racine.position.x, 0.03, copie.racine.position.z)
      copie.ombre.visible = g.mouvement !== 'mort' || g.depuis < 0.3
      // Elle tourne vers son cap par le plus court chemin, sans à-coup.
      const ecart = Math.atan2(Math.sin(g.cap - copie.racine.rotation.y), Math.cos(g.cap - copie.racine.rotation.y))
      copie.racine.rotation.y += ecart * virage
      if (copie.mouvement !== g.mouvement) {
        const action = copie.actions[g.mouvement].reset().play()
        // Une copie qui arrive en cours de mouvement (un corps déjà tombé) le reprend là où il en est.
        action.time = Math.min(g.depuis, action.getClip().duration)
        if (copie.mouvement) action.crossFadeFrom(copie.actions[copie.mouvement], g.mouvement === 'marche' || g.mouvement === 'attente' ? 0.15 : 0.05, false)
        copie.mouvement = g.mouvement
      }
      // La course suit la vitesse réelle : à la vitesse de son type, les appuis ne glissent pas.
      copie.actions.marche.timeScale = Math.max(0.3, g.cadence)
      copie.mixer.update(dt)
      for (const maille of copie.peaux) {
        if (!peauDeBase.has(maille)) peauDeBase.set(maille, maille.material as THREE.Material)
        maille.material = g.touche ? touchee : g.mouvement === 'signal' ? signal : peauDeBase.get(maille)!
      }
    }
  }

  // L'arme : le bloc du jeu, en bas à droite de la vue ; elle sort du cadre pendant le rechargement.
  const arme = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.4), new THREE.MeshLambertMaterial({ color: 0x33383c }))
  arme.position.set(0.2, -0.2, -0.45)
  camera.add(arme)
  const PROPORTIONS: Record<NomArme, [number, number, number]> = { pistolet: [1, 1, 1], pompe: [1.5, 1, 1.5], assaut: [1, 1.3, 1.8] }

  const marques = Array.from({ length: 40 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1a1a })))
  let marquesPosees = 0
  // Dans un groupe : la mesure les cache d'un coup, pour que son chiffre ne dépende pas de ce qu'on a tiré avant.
  const impacts = new THREE.Group()
  scene.add(impacts)
  for (const m of marques) {
    m.visible = false
    impacts.add(m)
  }

  let traitement: Traitement = 'A'
  function appliquer() {
    for (const { maille, par } of habits) {
      const habit = par[traitement]
      maille.visible = habit !== null
      if (habit) maille.material = habit
    }
    brume.density = DENSITES[traitement]
    pluie.visible = traitement === 'C'
    etalonnage.value = traitement === 'C' ? 1 : 0
  }
  appliquer()

  // Taille de rendu imposée (la mesure : 1920 × 1080 quelle que soit la fenêtre) ; sinon celle de la fenêtre.
  let imposee: [number, number] | null = null
  let derniereImage = performance.now()
  function ajuster() {
    const [largeur, hauteur] = imposee ?? [innerWidth, innerHeight]
    const finesse = imposee ? 1 : devicePixelRatio
    moteur.setPixelRatio(finesse)
    moteur.setSize(largeur, hauteur, false)
    camera.aspect = largeur / hauteur
    camera.updateProjectionMatrix()
  }
  ajuster()
  addEventListener('resize', ajuster)

  return {
    moteur,
    carte: (() => {
      const gl = moteur.getContext()
      const nom = nomCarte(gl.getParameter(gl.RENDERER), null)
      if (nom !== 'inconnue') return nom
      const extension = gl.getExtension('WEBGL_debug_renderer_info')
      return nomCarte(null, extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
    })(),
    get traitement() {
      return traitement
    },
    set traitement(nom: Traitement) {
      traitement = nom
      appliquer()
    },
    /**
     * Ce que montre la dernière image, lu dans la scène elle-même, pour les vérifications : son coût (appels de dessin,
     * triangles), la caméra, et ce que le traitement en cours fait vraiment du décor, de l'air et des couleurs.
     */
    get rendu() {
      const montres = [...new Set(decor.filter((maille) => maille.visible && maille.material !== eau).map((maille) => maille.material as THREE.Material & { map?: unknown; lightMap?: unknown; isMeshBasicMaterial?: boolean }))]
      const lumieres: { type: string; intensite: number }[] = []
      scene.traverse((objet) => {
        if ((objet as THREE.Light).isLight && objet.visible) lumieres.push({ type: objet.type, intensite: (objet as THREE.Light).intensity })
      })
      return {
        appels: moteur.info.render.calls,
        triangles: moteur.info.render.triangles,
        position: camera.position.toArray(),
        orientation: [camera.rotation.x, camera.rotation.y],
        traitement,
        decor: {
          materiaux: montres.length,
          avecImage: montres.filter((m) => m.map).length,
          avecImageDeLumiere: montres.filter((m) => m.lightMap).length,
          avecCouleursDeSommets: montres.filter((m) => m.vertexColors).length,
          eclaires: montres.filter((m) => !m.isMeshBasicMaterial).length,
        },
        flaques: decor.some((maille) => maille.visible && maille.material === eau),
        pluie: { visible: pluie.visible, traits: pluie.geometry.getAttribute('position').count / 2 },
        // Lu dans les programmes compilés : l'interrupteur est allumé, et chaque matériau dessiné porte bien le calcul.
        etalonnage: etalonnage.value === 1 && !!moteur.info.programs?.length && moteur.info.programs.every((programme) => 'etalonnage' in (programme.getUniforms() as unknown as { map: object }).map),
        brume: brume.density,
        lumieres,
        cielDeReflet: { surLaScene: scene.environment !== null, surLesFlaques: eau.envMap !== null },
        goules: copies.size,
      }
    },
    imposerTaille(taille: [number, number] | null) {
      imposee = taille
      ajuster()
    },
    /** Pose une marque là où une balle a touché le décor. */
    marquer(point: [number, number, number]) {
      const marque = marques[marquesPosees++ % marques.length]!
      marque.position.set(...point)
      marque.visible = true
    },
    /** Dessine une image. */
    dessiner({ oeil, vue, goules, part, dt, arme: enMain }: Image) {
      const maintenant = performance.now()
      const lissage = 1 - 0.7 ** Math.min(6, (maintenant - derniereImage) * 0.06)
      derniereImage = maintenant
      poserGoules(goules, part, dt)
      pluie.position.y = -(((maintenant / 1000) * VITESSE_PLUIE) % HAUTEUR_PLUIE)
      arme.visible = impacts.visible = enMain !== null
      if (enMain) {
        const proportions = PROPORTIONS[enMain.portees[enMain.enMain]!.nom]
        arme.scale.set(...proportions)
        arme.position.z = -0.45 - (proportions[2] - 1) * 0.2
        // Recharger fait sortir l'arme du cadre.
        arme.position.y += ((enMain.recharge > 0 ? -0.7 : -0.2) - arme.position.y) * lissage
      }
      camera.position.set(oeil.x, oeil.y, oeil.z)
      // Le recul relève la vue ; viser resserre le champ.
      camera.rotation.set(Math.min(Math.PI / 2, vue.tangage + ((enMain?.recul ?? 0) * Math.PI) / 180), vue.lacet, 0)
      camera.fov += ((enMain?.vise ? CHAMP_VISEE : CHAMP) - camera.fov) * lissage
      camera.updateProjectionMatrix()
      moteur.render(scene, camera)
    },
  }
}
