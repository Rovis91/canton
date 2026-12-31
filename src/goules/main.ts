// La page des goules : on y regarde chaque goule de `modeles/`, on y joue ses mouvements un par un ou enchaînés, on la fait
// tomber par la physique, seule ou à trente. Une page d'atelier, hors du jeu : elle ne lit ni ne change la partie.
// three 0.188 : GLTFLoader (EXT_texture_webp), AnimationMixer et ses fondus, OrbitControls, SkeletonUtils.clone.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import { compterImages } from '../jeu/mesure.ts'
import urlArmes from '../objets/modeles/armes.glb?url'
import ARMES from '../objets/modeles/armes.json'
import urlCreuxArmes from '../objets/modeles/armes.webp'
import { chargerCouches, chargerLumiere } from '../style/images.ts'
import { creerMatiere, creerOmbre } from '../style/matiere.ts'
import { decrireChute, formeBasse, osAuRepos, type Description, type Pose, type Triplet } from './chute.ts'
import { creerChute, preparerChute, type ChuteSeule } from './monde.ts'
import { pousser } from './coups.ts'
import { BOUCLES, MORT, cadence, etapeA, fondu, programme, rencontre, type Etape } from './mouvements.ts'

// Tous les fichiers `goule-*.glb` du dossier : en ajouter un l'ajoute à la liste. https://vite.dev/guide/features#glob-import
const FICHIERS = import.meta.glob<string>(['./modeles/goule-*.glb', '!./modeles/*-loin.glb', '!./modeles/goule-{femme,gros,batteur}.glb'], { query: '?url', import: 'default', eager: true })
/** L'image des creux d'une goule au style commun (docs/STYLE.md), posée à côté de son fichier sous le même nom. */
const CREUX = import.meta.glob<string>('./modeles/goule-*.webp', { query: '?url', import: 'default', eager: true })
const NOMS: Record<string, string> = { attente: 'Attente', marche: 'Marche', course: 'Course', alerte: 'Alerte', signal: 'Signal', frappe: 'Frappe', touche: 'Coup reçu', casse: 'Casse', grimpe: 'Grimpe', tombe: 'Tombe du mur', 'marche-b': 'Marche 2', 'marche-c': 'Marche 3', 'course-b': 'Course 2', 'course-c': 'Course 3', 'signal-b': 'Signal 2', 'frappe-b': 'Frappe 2', 'touche-b': 'Coup reçu 2' }
/** D'où vient le tir, et donc vers où il pousse : la goule regarde vers +z. */
const TIRS: Record<string, Triplet> = { face: [0, 0, -1], dos: [0, 0, 1], cote: [-1, 0, 0] }
// Valeurs de goût. Le fond, puis la lumière du ciel (teinte du haut, du bas, force) et celle du soleil ou d'une lampe (teinte, force).
const ECLAIRAGES: Record<string, { fond: number; ciel: [number, number, number]; soleil: [number, number] }> = {
  jour: { fond: 0x8f9a94, ciel: [0xdfe3d2, 0x4a524c, 1.7], soleil: [0xfff3dc, 1.6] },
  penombre: { fond: 0x1d2224, ciel: [0x7f93a8, 0x1c1f1e, 0.45], soleil: [0xffd9a0, 0.4] },
}
const TAILLE_JOUEUR = 1.75
const VUE_SEULE: [Triplet, Triplet] = [[2.4, 1.5, 3.4], [0, 0.9, 0]]
const VUE_TRENTE: [Triplet, Triplet] = [[9, 5, 12], [0, 0.9, 0]]

const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const virgule = (n: number, chiffres = 2) => n.toFixed(chiffres).replace('.', ',')
const dire = (texte: string) => (element('etat').textContent = texte)

// --- La scène : un sol qui défile, une silhouette à la taille du joueur, deux lumières ----------------------------------------
const canvas = element<HTMLCanvasElement>('scene')
const moteur = new THREE.WebGLRenderer({ canvas, antialias: true })
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 200)
const orbite = new OrbitControls(camera, canvas)
orbite.maxPolarAngle = Math.PI / 2 - 0.02 // jamais sous le sol
orbite.minDistance = 0.5
orbite.maxDistance = 40
function cadrer([oeil, cible]: [Triplet, Triplet]) {
  camera.position.set(...oeil)
  orbite.target.set(...cible)
  orbite.update()
}
const ciel = new THREE.HemisphereLight()
const soleil = new THREE.DirectionalLight()
soleil.position.set(-5, 8, 5)
scene.add(ciel, soleil)

const toile = (largeur: number, hauteur: number) => {
  const feuille = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur })
  return [feuille, feuille.getContext('2d')!] as const
}
const image = (feuille: HTMLCanvasElement) => Object.assign(new THREE.CanvasTexture(feuille), { colorSpace: THREE.SRGBColorSpace })

// Le sol : des carreaux de 50 cm, pour voir si un pied posé glisse. Le motif se répète tous les mètres : le sol recule d'autant
// que la goule avance, et revient d'un mètre sans que cela se voie.
const [carreaux, trait] = toile(128, 128)
trait.fillStyle = '#8b8f88'
trait.fillRect(0, 0, 128, 128)
trait.fillStyle = '#787c76'
trait.fillRect(0, 0, 64, 64)
trait.fillRect(64, 64, 64, 64)
const dalle = Object.assign(image(carreaux), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 })
dalle.repeat.set(80, 80)
const sol = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: dalle }))
scene.add(sol)

// La silhouette : 200 points par mètre, les pieds au bas de la feuille, son étiquette au-dessus de la tête.
const [feuille, dessin] = toile(128, 400)
dessin.fillStyle = '#dfe6ea'
dessin.beginPath()
dessin.arc(64, 72, 22, 0, 2 * Math.PI) // la tête
dessin.roundRect(22, 98, 84, 150, 20) // le tronc et les bras
dessin.roundRect(36, 240, 24, 160, 8) // les jambes
dessin.roundRect(68, 240, 24, 160, 8)
dessin.fill()
dessin.font = '600 26px system-ui, sans-serif'
dessin.textAlign = 'center'
dessin.fillText('1,75 m', 64, 30)
const toise = new THREE.Sprite(new THREE.SpriteMaterial({ map: image(feuille), transparent: true, opacity: 0.55 }))
toise.center.set(0.5, 0)
toise.scale.set((128 / 350) * TAILLE_JOUEUR, (400 / 350) * TAILLE_JOUEUR, 1)
toise.position.set(-0.9, 0, 0)
scene.add(toise)

function eclairer(nom: string) {
  const { fond, ciel: [haut, bas, force], soleil: [teinte, eclat] } = ECLAIRAGES[nom]!
  scene.background = new THREE.Color(fond)
  ciel.color.set(haut)
  ciel.groundColor.set(bas)
  ciel.intensity = force
  soleil.color.set(teinte)
  soleil.intensity = eclat
  // La silhouette n'est pas éclairée : en pénombre on l'assombrit, pour qu'elle n'éblouisse pas.
  toise.material.color.setScalar(nom === 'jour' ? 1 : 0.3)
}
for (const choix of document.querySelectorAll<HTMLInputElement>('input[name=eclairage]')) choix.addEventListener('change', () => eclairer(choix.value))
eclairer('jour')

function ajuster() {
  moteur.setPixelRatio(devicePixelRatio)
  moteur.setSize(canvas.clientWidth, canvas.clientHeight, false)
  camera.aspect = canvas.clientWidth / canvas.clientHeight
  camera.updateProjectionMatrix()
}
addEventListener('resize', ajuster)
ajuster()
cadrer(VUE_SEULE)

// Les volumes : les formes de la chute (une capsule par os, refaites à chaque mort) et la forme basse du corps au sol.
const orange = new THREE.MeshBasicMaterial({ color: 0xe8833a, wireframe: true, depthTest: false })
const capsules = new THREE.Group()
const boite = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x7fe0ff, depthTest: false }))
capsules.renderOrder = boite.renderOrder = 1
scene.add(capsules, boite)

// --- Les goules : chaque fichier est lu une fois, à la demande ----------------------------------------------------------------
interface Modele {
  racine: THREE.Object3D
  os: Map<string, THREE.Bone>
  /** La rotation de chaque os au repos, dans les axes de la goule : un corps de la chute tourne par rapport à elle. */
  repos: Map<string, THREE.Quaternion>
  clips: THREE.AnimationClip[]
  durees: Record<string, number>
  /** Vitesse, en m/s, à laquelle les pieds de chaque clip ne glissent pas. */
  vitesses: Record<string, number>
  description: Description
  chiffres: string
}
const charges = new Map<string, Promise<Modele>>()
const charger = (chemin: string) => charges.get(chemin) ?? charges.set(chemin, lire(chemin)).get(chemin)!

/** Les images de la matière commune à tout le jeu, chargées une fois, à la première goule ou au premier objet qui s'en sert. */
let couchesCommunes: ReturnType<typeof chargerCouches> | undefined
const commun = () => (couchesCommunes ??= chargerCouches(Math.min(8, moteur.capabilities.getMaxAnisotropy())))

async function lire(chemin: string): Promise<Modele> {
  const octets = await (await fetch(FICHIERS[chemin]!)).arrayBuffer()
  const { scene: racine, animations: clips, parser } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(octets, '')
  const peau = racine.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material> | undefined
  const donnees = racine.getObjectByName('squelette')?.userData
  if (!peau || !(donnees?.vitesse_marche > 0) || !(donnees?.vitesse_course > 0) || typeof donnees?.rayons !== 'string') throw new Error(`${chemin} : il manque le maillage, les vitesses ou les rayons`)
  // La boîte du modèle au repos ne suit pas ses os : on ne l'écarte jamais du champ.
  peau.frustumCulled = false
  // Une goule au style commun n'a pas de matériau à elle : celle de tout le jeu, ses creux dans l'image d'à côté, une tache d'ombre
  // au sol. Cette matière ne lit aucune lampe de la page : le choix « Pénombre » n'assombrit que le fond et les autres goules.
  const creux = CREUX[chemin.replace(/glb$/, 'webp')]
  if (creux) {
    const [{ couches, moyennes }, lumiere] = await Promise.all([commun(), chargerLumiere(creux)])
    peau.material = creerMatiere(couches, moyennes, { lumiere, pasUv: racine.userData.pasUv, lisse: true })
    racine.add(Object.assign(creerOmbre(), { name: 'ombre' }))
  }
  racine.updateMatrixWorld(true)
  const { bones } = peau.skeleton
  // Le poids de l'image, lu dans la table du fichier.
  const table = parser.json as { images?: { bufferView: number }[]; bufferViews: { byteLength: number }[] }
  const poidsImage = (table.images ?? []).reduce((somme, i) => somme + table.bufferViews[i.bufferView]!.byteLength, 0)
  const pixels = (peau.material as THREE.MeshStandardMaterial).map?.image as { width: number; height: number } | undefined
  const durees = Object.fromEntries(clips.map((clip) => [clip.name, clip.duration]))
  const ko = (n: number) => `${Math.round(n / 1000)} Ko`
  return {
    racine,
    os: new Map(bones.map((os) => [os.name, os])),
    repos: new Map(bones.map((os) => [os.name, os.getWorldQuaternion(new THREE.Quaternion())])),
    clips,
    durees,
    vitesses: { ...JSON.parse(donnees.vitesses ?? '{}'), marche: donnees.vitesse_marche, course: donnees.vitesse_course },
    description: decrireChute(osAuRepos(peau.skeleton), JSON.parse(donnees.rayons)),
    chiffres: [
      `Triangles : ${peau.geometry.index!.count / 3} — os : ${bones.length}`,
      creux ? `Fichier : ${ko(octets.byteLength)} ; matières communes à tout le jeu` : `Fichier : ${ko(octets.byteLength)}, dont l’image : ${ko(poidsImage)}${pixels ? ` (${pixels.width} × ${pixels.height})` : ''}`,
      `Sans glisser : marche ${virgule(donnees.vitesse_marche)} m/s, course ${virgule(donnees.vitesse_course)} m/s`,
      `Durées : ${ordonner(clips.map((clip) => clip.name)).map((nom) => `${(NOMS[nom] ?? nom).toLowerCase()} ${virgule(durees[nom]!)} s`).join(', ')}`,
    ].join('\n'),
  }
}
/** Les mouvements dans l'ordre d'une rencontre ; ceux que la page ne connaît pas (une goule à part) à la suite. */
const ordonner = (noms: string[]) => [...Object.keys(NOMS).filter((nom) => noms.includes(nom)), ...noms.filter((nom) => !(nom in NOMS)).sort()]

// --- La goule montrée ---------------------------------------------------------------------------------------------------------
let modele: Modele
let mixer: THREE.AnimationMixer
let actions = new Map<string, THREE.AnimationAction>()
/** Ce qu'elle joue : un programme, depuis combien de secondes, le rang de son étape en cours et son mouvement (null : aucun). */
let etapes: Etape[] = []
let depuis = 0
let rang = -1
let mouvement: string | null = null
/** La boucle jouée en dernier : un coup reçu y revient. */
let boucle = 'attente'
let chute: ChuteSeule | null = null
/** Mètres parcourus : le sol recule d'autant. */
let avance = 0
const curseurs = { marche: element<HTMLInputElement>('vitesse-marche'), course: element<HTMLInputElement>('vitesse-course') }
const vitesse = () => (mouvement === 'marche' || mouvement === 'course' ? Number(curseurs[mouvement].value) : (modele?.vitesses[mouvement ?? ''] ?? 0))

function reglerVitesses() {
  for (const nom of ['marche', 'course'] as const) {
    actions.get(nom)!.timeScale = cadence(Number(curseurs[nom].value), modele.vitesses[nom]!)
    element(`vitesse-${nom}-valeur`).textContent = `${virgule(Number(curseurs[nom].value))} m/s`
  }
}
for (const curseur of Object.values(curseurs)) curseur.addEventListener('input', reglerVitesses)

/** Passe au mouvement nommé, fondu depuis celui qu'elle jouait ; sans fondu si elle n'en jouait aucun (elle se relève). */
function jouer(nom: string) {
  const [action, avant] = [actions.get(nom)!, mouvement === null ? undefined : actions.get(mouvement)]
  action.reset().play()
  if (avant && avant !== action) {
    const duree = fondu(modele.durees[nom]!)
    action.fadeIn(duree)
    avant.fadeOut(duree)
  }
  mouvement = nom
  if (BOUCLES.includes(nom)) boucle = nom
  dire(`Mouvement : ${NOMS[nom] ?? nom}`)
}

/** Lance un programme de mouvements. Une goule tombée se relève d'abord. */
function lancer(programmeAJouer: Etape[]) {
  if (chute) {
    chute.liberer()
    chute = null
    mixer.stopAllAction()
    modele.racine.getObjectByName('ombre')?.position.set(0, 0, 0)
    mouvement = null
  }
  etapes = programmeAJouer
  depuis = 0
  rang = -1
  suivre(0)
}

/** Avance le programme de dt secondes et change de mouvement quand l'étape change. */
function suivre(dt: number) {
  depuis += dt
  const suivant = etapeA(etapes, depuis)
  if (suivant === rang) return
  rang = suivant
  if (etapes[rang]!.mouvement === MORT) tuer()
  else jouer(etapes[rang]!.mouvement)
}

/** La mort : la physique prend les os là où le mouvement les a laissés, avec l'élan de la goule et la poussée du tir. */
function tuer() {
  const poses: Record<string, Pose> = {}
  for (const { os: nom } of modele.description.corps) {
    const os = modele.os.get(nom)!
    poses[nom] = {
      position: os.getWorldPosition(new THREE.Vector3()).toArray() as Triplet,
      rotation: os.getWorldQuaternion(new THREE.Quaternion()).multiply(modele.repos.get(nom)!.clone().invert()).toArray() as Pose['rotation'],
    }
  }
  chute = creerChute(modele.description, poses, [0, 0, vitesse()], pousser('buste', TIRS[element<HTMLSelectElement>('tir').value]!, 0))
  for (const capsule of capsules.children) (capsule as THREE.Mesh).geometry.dispose()
  capsules.clear()
  for (const { a, b, rayon } of chute.formes()) capsules.add(new THREE.Mesh(new THREE.CapsuleGeometry(rayon, Math.max(0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) - 2 * rayon), 2, 8), orange))
  mouvement = MORT
  dire('Elle tombe…')
}

const [vecteur, tour, tourParent, HAUT] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
/** Pose les os sur les corps de la chute, les parents avant les enfants ; les os sans corps suivent leur parent. */
function suivreLaChute(enCours: ChuteSeule) {
  for (const [nom, corps] of enCours.corps) {
    const os = modele.os.get(nom)!
    const parent = os.parent!
    tour.copy(corps.rotation()).multiply(modele.repos.get(nom)!)
    os.quaternion.copy(parent.getWorldQuaternion(tourParent).invert().multiply(tour))
    os.position.copy(parent.worldToLocal(vecteur.copy(corps.translation())))
  }
  const { x, z } = enCours.corps.get('ventre')!.translation()
  modele.racine.getObjectByName('ombre')?.position.set(x, 0, z)
}

/** Les volumes de la chute, si on les demande : les formes pendant qu'elle tombe, puis la forme basse du corps immobile. */
function montrerVolumes() {
  const voir = chute !== null && element<HTMLInputElement>('volumes').checked && modele.racine.visible
  capsules.visible = voir
  boite.visible = voir && chute!.figee
  if (!voir) return
  for (const [rang, { a, b }] of chute!.formes().entries()) {
    const capsule = capsules.children[rang]!
    capsule.position.set(...a).add(vecteur.set(...b)).multiplyScalar(0.5)
    capsule.quaternion.setFromUnitVectors(HAUT, vecteur.sub(capsule.position).normalize())
  }
}

/** Le corps ne bouge plus : on mesure la forme basse qu'il laisse (tronc, tête et jambes : un bras étendu ne fait pas obstacle). */
function figer(immobile: ChuteSeule) {
  const { centre, taille, cap } = formeBasse(immobile.formes().filter((forme) => !forme.os.includes('bras')))
  boite.position.set(...centre)
  boite.scale.set(...taille)
  boite.rotation.y = -cap
  dire(`Corps immobile après ${virgule(immobile.temps, 1)} s, il reste au sol.\nSon volume (sans les bras) : ${virgule(taille[0])} m de long, ${virgule(taille[2])} m de large, ${virgule(taille[1])} m de haut.`)
}

async function montrer(chemin: string) {
  dire('Chargement…')
  const suivant = await charger(chemin)
  if (choixGoule.value && choixGoule.value !== chemin) return // une autre a été choisie entre-temps
  trente(false)
  chute?.liberer()
  chute = null
  if (modele) scene.remove(modele.racine)
  modele = suivant
  scene.add(modele.racine)
  mixer = new THREE.AnimationMixer(modele.racine)
  actions = new Map(
    modele.clips.map((clip) => {
      const action = mixer.clipAction(clip)
      // Un geste joué une fois tient sa dernière pose : la suite part de là.
      if (!BOUCLES.includes(clip.name)) Object.assign(action.setLoop(THREE.LoopOnce, 1), { clampWhenFinished: true })
      return [clip.name, action]
    }),
  )
  for (const nom of ['marche', 'course'] as const) Object.assign(curseurs[nom], { min: 0.3 * modele.vitesses[nom]!, max: 2 * modele.vitesses[nom]!, value: modele.vitesses[nom]! })
  reglerVitesses()
  element('mouvements').replaceChildren(
    ...ordonner([...actions.keys()]).map((nom) => {
      const bouton = Object.assign(document.createElement('button'), { type: 'button', textContent: NOMS[nom] ?? nom })
      bouton.dataset.nom = nom
      bouton.addEventListener('click', () => lancer(programme(nom, boucle, modele.durees)))
      return bouton
    }),
  )
  element('chiffres').textContent = modele.chiffres
  mouvement = null
  boucle = 'attente'
  avance = 0
  lancer(programme('attente', boucle, modele.durees))
}

// --- Un objet du décor à côté, dans la même matière et le même jour : pour juger que les goules et les objets vont ensemble ---
let arme: Promise<THREE.Group> | undefined
async function monterArme() {
  const [{ couches, moyennes }, { scene: pieces }, lumiere] = await Promise.all([commun(), new GLTFLoader().loadAsync(urlArmes), chargerLumiere(urlCreuxArmes)])
  const matiere = creerMatiere(couches, moyennes, { lumiere, pasUv: (pieces.userData as { pasUv: number }).pasUv })
  const fusil = new THREE.Group()
  for (const [nom, { place }] of Object.entries(ARMES.armes.chasse.pieces)) {
    const piece = pieces.getObjectByName(nom) as THREE.Mesh
    piece.material = matiere
    piece.position.set(...(place as Triplet))
    fusil.add(piece)
  }
  // À hauteur de main, à sa gauche, le canon vers l'extérieur : il ne masque pas la goule depuis la vue de départ.
  fusil.position.set(0.7, 1.05, 0.3)
  fusil.rotation.y = 2.2 - Math.PI
  scene.add(fusil)
  return fusil
}
element<HTMLInputElement>('arme').addEventListener('change', async ({ currentTarget }) => {
  const case_ = currentTarget as HTMLInputElement
  try {
    ;(await (arme ??= monterArme())).visible = case_.checked
  } catch (erreur) {
    arme = undefined // recocher la case réessaie
    echec(erreur)
  }
})

element('visage').addEventListener('click', () => {
  if (horde.length) trente(false)
  // Face à son regard à cet instant : elle baisse et tourne la tête.
  const tete = modele.os.get('tete')!
  const tourne = tete.getWorldQuaternion(new THREE.Quaternion()).multiply(modele.repos.get('tete')!.clone().invert())
  const autour = (...ecart: Triplet) => tete.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...ecart).applyQuaternion(tourne)).toArray()
  cadrer([autour(0.25, 0.05, 0.75), autour(0, 0.06, 0.05)])
})

// --- Trente goules : la moitié marche, l'autre court, décalées, et elles traversent la vue en boucle --------------------------
const LARGEUR_DE_RANG = 6
const LONGUEUR_DU_DEFILE = 16
let horde: { racine: THREE.Object3D; mixer: THREE.AnimationMixer; vitesse: number; z: number }[] = []
function trente(active: boolean) {
  for (const goule of horde) scene.remove(goule.racine)
  horde = []
  element('trente').setAttribute('aria-pressed', String(active))
  if (modele) modele.racine.visible = !active
  toise.visible = !active
  images.length = 0
  cadrer(active ? VUE_TRENTE : VUE_SEULE)
  if (!active) return
  horde = Array.from({ length: 30 }, (_, rang) => {
    const racine = copier(modele.racine)
    racine.visible = true
    racine.getObjectByName('ombre')?.position.set(0, 0, 0) // la dernière chute l'a laissée ailleurs
    racine.position.x = ((rang % LARGEUR_DE_RANG) - (LARGEUR_DE_RANG - 1) / 2) * 1.3
    const nom = rang % 2 ? 'course' : 'marche'
    const sonMixer = new THREE.AnimationMixer(racine)
    const action = sonMixer.clipAction(modele.clips.find((clip) => clip.name === nom)!).play()
    action.time = (rang * 0.37) % modele.durees[nom]!
    scene.add(racine)
    return { racine, mixer: sonMixer, vitesse: modele.vitesses[nom]!, z: Math.floor(rang / LARGEUR_DE_RANG) * 2.6 + (rang % LARGEUR_DE_RANG) * 0.45 }
  })
}

// --- Les commandes ------------------------------------------------------------------------------------------------------------
const choixGoule = element<HTMLSelectElement>('goule')
choixGoule.replaceChildren(...Object.keys(FICHIERS).sort().map((chemin) => new Option(chemin.replace(/^.*goule-|\.glb$/g, ''), chemin)))
choixGoule.addEventListener('change', () => montrer(choixGoule.value).catch(echec))
element('enchainement').addEventListener('click', () => lancer(rencontre(modele.durees)))
element('mort').addEventListener('click', () => chute || lancer([{ mouvement: MORT, duree: Infinity }]))
element('relever').addEventListener('click', () => lancer(programme('attente', boucle, modele.durees)))
element('trente').addEventListener('click', () => trente(horde.length === 0))

// Si la page ne peut pas démarrer (pas de WebGL, fichier manquant ou hors contrat), l'écran le dit au lieu de rester muet.
function echec(erreur: unknown) {
  dire(`La page n’a pas pu montrer cette goule. À rapporter tel quel : ${erreur instanceof Error ? erreur.message : String(erreur)}`)
  throw erreur
}

// Diagnostic en lecture, pour les vérifications de l'agent dans la console.
Object.assign(globalThis, {
  goules: {
    scene,
    camera,
    get etat() {
      return { mouvement, depuis, avance, horde: horde.length, chute: chute && { temps: chute.temps, figee: chute.figee, bassin: chute.corps.get('bassin')!.translation() }, appels: moteur.info.render.calls, triangles: moteur.info.render.triangles }
    },
  },
})

// --- La boucle d'affichage ----------------------------------------------------------------------------------------------------
/** Les instants des images des cinq dernières secondes : de quoi compter les images par seconde et celles en retard. */
const images: number[] = []
let prochainCompte = 0
const horloge = new THREE.Timer()
horloge.connect(document)

await Promise.all([preparerChute(), montrer(choixGoule.value)]).catch(echec)

moteur.setAnimationLoop((instant) => {
  horloge.update(instant)
  const dt = Math.min(horloge.getDelta(), 0.1)
  if (horde.length) {
    for (const goule of horde) {
      goule.z += goule.vitesse * dt
      goule.racine.position.z = (goule.z % LONGUEUR_DU_DEFILE) - LONGUEUR_DU_DEFILE / 2
      goule.mixer.update(dt)
    }
  } else if (chute) {
    const dejaFigee = chute.figee
    chute.avancer(dt)
    suivreLaChute(chute)
    if (chute.figee && !dejaFigee) figer(chute)
  } else {
    suivre(dt)
    mixer.update(dt)
    avance += vitesse() * dt
  }
  sol.position.z = horde.length ? 0 : -(avance % 1)
  for (const bouton of element('mouvements').children) bouton.setAttribute('aria-pressed', String((bouton as HTMLElement).dataset.nom === mouvement))
  montrerVolumes()
  moteur.render(scene, camera)

  images.push(instant)
  while (images[0]! < instant - 5000) images.shift()
  if (instant < prochainCompte) return
  prochainCompte = instant + 500
  const compte = compterImages(images)
  if (compte.images) element('images').textContent = `${Math.round((1000 * compte.images) / (instant - images[0]!))} images par seconde\nImages en retard : ${virgule(compte.part * 100, 1)} % (${compte.enRetard} sur ${compte.images}, cinq dernières secondes)`
})
