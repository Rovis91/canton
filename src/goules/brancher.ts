// Les goules dans le jeu, à la place des cylindres : le contrat des modules est dans src/jeu/modules.ts. Lit la partie, ne la change jamais.
// Une réserve de corps par type : une goule qui apparaît en prend un, elle le garde jusqu'à sa mort, puis il reste au sol ;
// quand la réserve est vide, le plus ancien mort rend le sien.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import type { ImageDuJeu, Module, Socle } from '../jeu/modules.ts'
import { chargerCommun } from '../objets/quartier.ts'
import type { TypeEnnemi } from '../partie/ennemis.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerMatiere, creerOmbre } from '../style/matiere.ts'
import { creerChute, decrireChute, osAuRepos, preparerChute, type Chute, type Description, type Pose, type Triplet } from './chute.ts'
import { allure, type Allure } from './jeu.ts'
import urlBase from './modeles/goule-base.glb?url'
import urlCreuxBase from './modeles/goule-base.webp'
import urlBaseLoin from './modeles/goule-base-loin.glb?url'
import urlCreuxBaseLoin from './modeles/goule-base-loin.webp'
import urlBrute from './modeles/goule-brute.glb?url'
import urlCreuxBrute from './modeles/goule-brute.webp'
import urlBruteLoin from './modeles/goule-brute-loin.glb?url'
import urlCreuxBruteLoin from './modeles/goule-brute-loin.webp'

/** Corps gardés par type, vivants et morts ensemble : trente goules au plus sont debout (spec E2). */
const RESERVE: Record<TypeEnnemi, number> = { goule: 40, brute: 12 }
type Fichiers = [modele: string, creux: string]
const FICHIERS: Record<TypeEnnemi, { pres: Fichiers; loin: Fichiers }> = {
  goule: { pres: [urlBase, urlCreuxBase], loin: [urlBaseLoin, urlCreuxBaseLoin] },
  brute: { pres: [urlBrute, urlCreuxBrute], loin: [urlBruteLoin, urlCreuxBruteLoin] },
}
/** Au plus ce nombre de corps dessinés avec tout leur détail, et jamais au-delà de cette distance (m) : les autres prennent la version de loin (docs/STYLE.md). */
const DE_PRES = 4
const PRES = 8
/** Secondes de fondu entre deux mouvements. */
const FONDU = 0.15
/** Au-delà de cette distance (m), la pose d'une goule ne se calcule qu'une image sur deux. */
const LOIN = 18

interface Modele {
  racine: THREE.Object3D
  clips: THREE.AnimationClip[]
  /** Le même corps vu de loin : sa forme et sa matière, sur le même squelette. */
  loin: THREE.SkinnedMesh
  description: Description
  vitesses: { marche: number; course: number }
}

/** Un corps de la réserve : une copie du modèle, son squelette, ses mouvements. */
interface Corps {
  racine: THREE.Object3D
  os: Map<string, THREE.Bone>
  /** La place et la rotation de chaque os au repos : la chute déplace les os, un corps réemployé les retrouve. */
  repos: { os: THREE.Bone; position: THREE.Vector3; rotation: THREE.Quaternion }[]
  ombre: THREE.Object3D
  /** Le corps détaillé et celui de loin : un seul des deux se dessine. */
  pres: THREE.SkinnedMesh
  loin: THREE.SkinnedMesh
  mixer: THREE.AnimationMixer
  actions: Map<string, THREE.AnimationAction>
  modele: Modele
  /** L'ennemi qui l'occupe ; null : libre, ou mort. */
  ennemi: number | null
  chute: Chute | null
  mouvement: string
  allure: Allure
  cap: number
  /** Temps d'animation en attente, pour une goule lointaine dont la pose ne se calcule pas à chaque image. */
  retard: number
  /** Sa distance au regard, au carré, à cette image. */
  eloignement: number
}

const peauDe = (racine: THREE.Object3D) => racine.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh

async function habiller([url, creux]: Fichiers, commun: ReturnType<typeof chargerCommun>) {
  const [{ scene: racine, animations: clips }, lumiere, { couches, moyennes, sondes }] = await Promise.all([new GLTFLoader().loadAsync(url), chargerLumiere(creux), commun])
  const peau = peauDe(racine)
  peau.material = creerMatiere(couches, moyennes, { lumiere, pasUv: 1, sondes, lisse: true })
  return { racine, clips, peau }
}

async function lire({ pres, loin }: (typeof FICHIERS)[TypeEnnemi], commun: ReturnType<typeof chargerCommun>): Promise<Modele> {
  const [{ racine, clips, peau }, { peau: peauLoin }] = await Promise.all([habiller(pres, commun), habiller(loin, commun)])
  const rangs = ({ skeleton }: THREE.SkinnedMesh) => skeleton.bones.map((os) => os.name).join()
  if (rangs(peau) !== rangs(peauLoin)) throw new Error(`${loin[0]} : son squelette n'est pas celui du corps de près`)
  const donnees = racine.getObjectByName('squelette')!.userData
  racine.updateMatrixWorld(true)
  return { racine, clips, loin: peauLoin, description: decrireChute(osAuRepos(peau.skeleton), JSON.parse(donnees.rayons)), vitesses: { marche: donnees.vitesse_marche, course: donnees.vitesse_course } }
}

function creerCorps(modele: Modele): Corps {
  const racine = copier(modele.racine)
  const peau = peauDe(racine)
  const loin = new THREE.SkinnedMesh(modele.loin.geometry, modele.loin.material)
  loin.bind(peau.skeleton, peau.bindMatrix)
  peau.parent!.add(loin)
  // La boîte du modèle ne suit pas ses os : une boule assez grande pour tous ses mouvements et pour un corps couché.
  peau.boundingSphere = loin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3)
  const ombre = creerOmbre()
  racine.add(ombre)
  racine.visible = false
  const mixer = new THREE.AnimationMixer(racine)
  const actions = new Map(
    modele.clips.map((clip) => {
      const action = mixer.clipAction(clip)
      if (!['attente', 'marche', 'course'].includes(clip.name)) Object.assign(action.setLoop(THREE.LoopOnce, 1), { clampWhenFinished: true })
      return [clip.name, action]
    }),
  )
  const { bones } = peau.skeleton
  return {
    racine, ombre, pres: peau, loin, mixer, actions, modele,
    os: new Map(bones.map((os) => [os.name, os])),
    repos: bones.map((os) => ({ os, position: os.position.clone(), rotation: os.quaternion.clone() })),
    ennemi: null, chute: null, mouvement: '', allure: { vitesse: 0, immobile: 0 }, cap: 0, retard: 0, eloignement: Infinity,
  }
}

export async function brancher({ scene, camera, moteur }: Socle): Promise<Module> {
  const commun = chargerCommun(moteur)
  const [goule, brute] = await Promise.all([lire(FICHIERS.goule, commun), lire(FICHIERS.brute, commun), preparerChute()])
  const reserves: Record<TypeEnnemi, Corps[]> = {
    goule: Array.from({ length: RESERVE.goule }, () => creerCorps(goule)),
    brute: Array.from({ length: RESERVE.brute }, () => creerCorps(brute)),
  }
  const tous = [...reserves.goule, ...reserves.brute]
  for (const { racine } of tous) scene.add(racine)
  // Les programmes de la carte graphique se préparent ici, pas à la première goule qui apparaît.
  for (const { racine } of [reserves.goule[0]!, reserves.brute[0]!]) {
    racine.visible = true
    await moteur.compileAsync(racine, camera, scene)
    racine.visible = false
  }
  /** Le corps de chaque ennemi debout. */
  const debout = new Map<number, Corps>()
  /** Les morts, du plus ancien au plus récent. */
  const morts: Corps[] = []
  /** Où ont explosé les bidons de ce pas : ce qui les a tués pousse les corps. */
  let explosion: Triplet | null = null
  let images = 0

  function liberer(corps: Corps) {
    corps.chute?.liberer()
    corps.chute = null
    corps.ennemi = null
    corps.racine.visible = false
    corps.mixer.stopAllAction()
    corps.mouvement = ''
    corps.ombre.position.set(0, 0, 0)
    for (const { os, position, rotation } of corps.repos) (os.position.copy(position), os.quaternion.copy(rotation))
  }

  function prendre(type: TypeEnnemi, id: number): Corps {
    let corps = reserves[type].find((c) => c.ennemi === null && !morts.includes(c))
    if (!corps) {
      // Trente debout au plus par type : s'il n'y a plus de corps libre, c'est qu'un mort en tient un.
      corps = morts.splice(morts.findIndex((c) => reserves[type].includes(c)), 1)[0]!
      liberer(corps)
    }
    corps.ennemi = id
    corps.allure = { vitesse: 0, immobile: 0 }
    corps.racine.visible = true
    debout.set(id, corps)
    return corps
  }

  function jouer(corps: Corps, nom: string, depuis = 0) {
    if (corps.mouvement === nom) return
    const avant = corps.actions.get(corps.mouvement)
    const action = corps.actions.get(nom)!.reset().play()
    action.time = depuis
    if (avant) action.crossFadeFrom(avant, FONDU, false)
    corps.mouvement = nom
  }

  const [vecteur, tour, parentDuTour] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()]
  /** Le tour d'un os au repos, dans les axes de la goule : le même pour tous les corps d'un modèle. */
  const reposDuMonde = new Map(
    [goule, brute].map((modele) => [modele, new Map(peauDe(modele.racine).skeleton.bones.map((os) => [os.name, os.getWorldQuaternion(new THREE.Quaternion())]))]),
  )

  /** La chute se calcule dans les axes du corps, posé à plat : seuls ses os bougent. */
  // shortcut: le sol de la chute est plat et sans murs ; un mort en haut d'un escalier flotte au bord. À revoir si cela se voit en jeu.
  function tomber(corps: Corps, pousse: Triplet) {
    corps.racine.updateMatrixWorld(true)
    const inverse = corps.racine.getWorldQuaternion(parentDuTour).invert().clone()
    const repos = reposDuMonde.get(corps.modele)!
    const poses: Record<string, Pose> = {}
    for (const { os: nom } of corps.modele.description.corps) {
      const os = corps.os.get(nom)!
      const position = corps.racine.worldToLocal(os.getWorldPosition(vecteur)).toArray()
      const rotation = os.getWorldQuaternion(tour).premultiply(inverse).multiply(repos.get(nom)!.clone().invert()).toArray() as Pose['rotation']
      poses[nom] = { position, rotation }
    }
    const sens = vecteur.set(...pousse).setY(0).normalize().applyQuaternion(inverse).toArray()
    corps.chute = creerChute(corps.modele.description, poses, [0, 0, corps.allure.vitesse], sens)
    corps.mixer.stopAllAction()
    corps.mouvement = ''
  }

  function poserLaChute(corps: Corps) {
    const repos = reposDuMonde.get(corps.modele)!
    const inverse = corps.racine.getWorldQuaternion(new THREE.Quaternion()).invert()
    for (const [nom, solide] of corps.chute!.corps) {
      const os = corps.os.get(nom)!
      const parent = os.parent!
      tour.copy(solide.rotation()).multiply(repos.get(nom)!)
      os.quaternion.copy(parent.getWorldQuaternion(parentDuTour).premultiply(inverse).invert().multiply(tour))
      os.position.copy(parent.worldToLocal(corps.racine.localToWorld(vecteur.copy(solide.translation()))))
    }
    const { x, z } = corps.chute!.corps.get('ventre')!.translation()
    corps.ombre.position.set(x, 0, z)
  }

  /** Donne tout leur détail aux corps les plus proches, la version de loin aux autres. */
  function detailler() {
    for (const corps of tous) {
      corps.eloignement = corps.racine.visible ? corps.racine.position.distanceToSquared(camera.position) : Infinity
      corps.pres.visible = false
    }
    for (let i = 0; i < DE_PRES; i++) {
      let proche: Corps | undefined
      for (const corps of tous) if (!corps.pres.visible && corps.eloignement < (proche?.eloignement ?? PRES * PRES)) proche = corps
      if (proche) proche.pres.visible = true
    }
    for (const corps of tous) corps.loin.visible = !corps.pres.visible
  }

  return {
    remplace: ['ennemis'],

    image({ avant, etat, part, ecoule }: ImageDuJeu) {
      images++
      for (const [rang, ennemi] of etat.ennemis.entries()) {
        const corps = debout.get(ennemi.id) ?? prendre(ennemi.type, ennemi.id)
        const d = avant.ennemis.find((a) => a.id === ennemi.id)
        const a = d ?? ennemi
        corps.racine.position.set(a.x + (ennemi.x - a.x) * part, a.pieds + (ennemi.pieds - a.pieds) * part, a.z + (ennemi.z - a.z) * part)
        if (ecoule === 0) continue // en pause, rien ne bouge
        // Ce qu'elle fait, tiré de ce qu'elle parcourt : la partie ne dit ni son cap ni son allure.
        const geste = allure(corps.allure, { dx: ennemi.x - a.x, dz: ennemi.z - a.z, signal: ennemi.signal, touche: ennemi.touche, casse: ennemi.vise !== null }, ecoule, corps.modele.vitesses, corps.actions.has('casse'))
        const cible = geste.cap === 'joueur' || !d ? Math.atan2(etat.joueur.x - ennemi.x, etat.joueur.z - ennemi.z) : (geste.cap ?? corps.cap)
        const ecart = Math.atan2(Math.sin(cible - corps.cap), Math.cos(cible - corps.cap))
        corps.cap = d ? corps.cap + ecart * (1 - Math.exp(-10 * ecoule)) : cible
        corps.racine.rotation.y = corps.cap
        // Un geste joué une fois va à son bout avant de rendre la main.
        const enCours = corps.actions.get(corps.mouvement)
        const occupe = enCours !== undefined && enCours.loop === THREE.LoopOnce && !enCours.paused && corps.mouvement !== 'signal'
        if (!occupe || geste.presse) jouer(corps, geste.nom, geste.depuis)
        if (!occupe || geste.presse) corps.actions.get(geste.nom)!.timeScale = geste.cadence
        corps.retard += ecoule
        if (corps.racine.position.distanceToSquared(camera.position) > LOIN * LOIN && (images + rang) % 2) continue
        corps.mixer.update(corps.retard)
        corps.retard = 0
      }
      for (const corps of morts) {
        if (!corps.chute) continue
        corps.chute.avancer(ecoule)
        poserLaChute(corps)
        if (corps.chute.figee) (corps.chute.liberer(), (corps.chute = null)) // immobile pour de bon : son monde physique ne sert plus
      }
      detailler()
      explosion = null
    },

    evenement(evenement: Evenement, etat: Etat) {
      if (evenement.type === 'explosion') explosion = evenement.point
      if (evenement.type === 'coup' || evenement.type === 'frappe') {
        // Le coup part à la fin du signal. La brute qui casse a un seul geste pour armer et frapper : il continue.
        const corps = debout.get(evenement.ennemi)
        if (corps && corps.mouvement !== 'casse') (jouer(corps, 'frappe'), (corps.actions.get('frappe')!.timeScale = 1))
      }
      if (evenement.type === 'mort') {
        const corps = debout.get(evenement.ennemi)
        if (!corps) return // morte avant d'avoir été dessinée
        debout.delete(evenement.ennemi)
        corps.ennemi = null
        morts.push(corps)
        const [x, y, z] = evenement.point
        corps.racine.position.set(x, y, z)
        // Poussée par ce qui la tue : le joueur qui tire, ou le bidon qui explose.
        const [ox, oz] = explosion ? [explosion[0], explosion[2]] : [etat.joueur.x, etat.joueur.z]
        tomber(corps, [x - ox, 0, z - oz])
      }
    },

    nouvellePartie() {
      for (const corps of tous) liberer(corps)
      debout.clear()
      morts.length = 0
      explosion = null
    },
  }
}
