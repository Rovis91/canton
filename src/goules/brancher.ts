// Les goules dans le jeu, à la place des cylindres : le contrat des modules est dans src/jeu/modules.ts. Lit la partie, ne la change jamais.
// Une réserve de corps par type : une goule qui apparaît en prend un, elle le garde jusqu'à sa mort, puis il reste au sol ;
// quand la réserve est vide, le plus ancien mort rend le sien.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import type { ImageDuJeu, Module, Socle } from '../jeu/modules.ts'
import { chargerCommun } from '../objets/quartier.ts'
import type { TypeEnnemi } from '../partie/ennemis.ts'
import { MAX_ENNEMIS } from '../partie/navigation.ts'
import type { Etat, Evenement } from '../partie/partie.ts'
import { chargerLumiere } from '../style/images.ts'
import { creerMatiere, creerOmbre } from '../style/matiere.ts'
import { creerChute, decrireChute, osAuRepos, preparerChute, type Chute, type Description, type Pose, type Triplet } from './chute.ts'
import { allure, choisir, origine, type Allure } from './jeu.ts'
import urlBase from './modeles/goule-base.glb?url'
import urlCreuxBase from './modeles/goule-base.webp'
import urlBaseLoin from './modeles/goule-base-loin.glb?url'
import urlCreuxBaseLoin from './modeles/goule-base-loin.webp'
import urlBrute from './modeles/goule-brute.glb?url'
import urlCreuxBrute from './modeles/goule-brute.webp'
import urlBruteLoin from './modeles/goule-brute-loin.glb?url'
import urlCreuxBruteLoin from './modeles/goule-brute-loin.webp'

/** Corps gardés par type, vivants et morts ensemble : trente ennemis au plus sont debout, et une vague peut n'avoir que des brutes ; dix morts restent au sol. */
const RESERVE = MAX_ENNEMIS + 10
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
/** Les os que mène la marche, même quand le haut du corps fait un geste. */
const JAMBES = /^(bassin|cuisse|jambe|pied)/
/** Un repère à côté du bassin : le tour du ventre voulu par le geste, bassin du geste compris. */
const BUSTE = 'buste'
const ALLURES = ['marche', 'course']
/** Au-delà de cette distance (m), la pose d'une goule ne se calcule qu'une image sur deux. */
const LOIN = 18

interface Modele {
  racine: THREE.Object3D
  /** Chaque mouvement coupé en deux, haut du corps et jambes. */
  haut: THREE.AnimationClip[]
  bas: THREE.AnimationClip[]
  /** Le même corps vu de loin : sa forme et sa matière, sur le même squelette. */
  loin: THREE.SkinnedMesh
  description: Description
  vitesses: { marche: number; course: number }
}

/** Le haut du corps, ou les jambes : ses mouvements, celui qu'il joue ('' : aucun), et ce qui reste du fondu vers lui (s ; null : fini). */
interface Couche {
  actions: Map<string, THREE.AnimationAction>
  nom: string
  reste: number | null
}

/** La piste du buste d'un mouvement : le ventre ne se pose pas sur le bassin de la course, dont la pente s'ajouterait à celle du geste. */
function pisteDuBuste(clip: THREE.AnimationClip) {
  const piste = (os: string) => clip.tracks.find((p) => p.name === `${os}.quaternion`)!
  const [bassin, ventre] = [piste('bassin'), piste('ventre')]
  const temps = bassin.times.length > ventre.times.length ? bassin.times : ventre.times
  const [duBassin, duVentre] = [new THREE.QuaternionLinearInterpolant(bassin.times, bassin.values, 4), new THREE.QuaternionLinearInterpolant(ventre.times, ventre.values, 4)]
  const tours = Array.from(temps, (t) => new THREE.Quaternion().fromArray(duBassin.evaluate(t)).multiply(new THREE.Quaternion().fromArray(duVentre.evaluate(t))).toArray())
  return new THREE.QuaternionKeyframeTrack(`${BUSTE}.quaternion`, Array.from(temps), tours.flat())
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
  haut: Couche
  bas: Couche
  buste: THREE.Object3D
  modele: Modele
  /** L'ennemi qui l'occupe ; null : libre, ou mort. */
  ennemi: number | null
  chute: Chute | null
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
  const buste = new THREE.Object3D()
  buste.name = BUSTE
  racine.getObjectByName('bassin')!.parent!.add(buste)
  const haut = clips.map((clip) => new THREE.AnimationClip(clip.name, clip.duration, [pisteDuBuste(clip), ...clip.tracks.filter(({ name }) => !JAMBES.test(name) && !name.startsWith('ventre.'))]))
  const bas = clips.map((clip) => new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(({ name }) => JAMBES.test(name))))
  return { racine, haut, bas, loin: peauLoin, description: decrireChute(osAuRepos(peau.skeleton), JSON.parse(donnees.rayons)), vitesses: { marche: donnees.vitesse_marche, course: donnees.vitesse_course } }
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
  const couche = (clips: THREE.AnimationClip[]): Couche => ({
    actions: new Map(
      clips.map((clip) => {
        const action = mixer.clipAction(clip).setEffectiveWeight(0)
        if (!['attente', ...ALLURES].includes(clip.name)) Object.assign(action.setLoop(THREE.LoopOnce, 1), { clampWhenFinished: true })
        return [clip.name, action]
      }),
    ),
    nom: '',
    reste: null,
  })
  const { bones } = peau.skeleton
  return {
    racine, ombre, pres: peau, loin, mixer, haut: couche(modele.haut), bas: couche(modele.bas), buste: racine.getObjectByName(BUSTE)!, modele,
    os: new Map(bones.map((os) => [os.name, os])),
    repos: bones.map((os) => ({ os, position: os.position.clone(), rotation: os.quaternion.clone() })),
    ennemi: null, chute: null, allure: { vitesse: 0, immobile: 0 }, cap: 0, retard: 0, eloignement: Infinity,
  }
}

export async function brancher({ scene, camera, moteur }: Socle): Promise<Module> {
  const commun = chargerCommun(moteur)
  const [goule, brute] = await Promise.all([lire(FICHIERS.goule, commun), lire(FICHIERS.brute, commun), preparerChute()])
  const reserves: Record<TypeEnnemi, Corps[]> = {
    goule: Array.from({ length: RESERVE }, () => creerCorps(goule)),
    brute: Array.from({ length: RESERVE }, () => creerCorps(brute)),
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
  let images = 0

  function arreter(corps: Corps) {
    corps.mixer.stopAllAction()
    for (const couche of [corps.haut, corps.bas]) {
      for (const action of couche.actions.values()) action.setEffectiveWeight(0)
      Object.assign(couche, { nom: '', reste: null })
    }
  }

  function liberer(corps: Corps) {
    corps.chute?.liberer()
    corps.chute = null
    corps.ennemi = null
    corps.racine.visible = false
    arreter(corps)
    corps.ombre.position.set(0, 0, 0)
    for (const { os, position, rotation } of corps.repos) (os.position.copy(position), os.quaternion.copy(rotation))
  }

  function prendre(type: TypeEnnemi, id: number): Corps {
    const corps = choisir(reserves[type], morts, () => {
      const neuf = creerCorps(type === 'brute' ? brute : goule)
      tous.push(neuf)
      scene.add(neuf.racine)
      return neuf
    })
    liberer(corps)
    corps.ennemi = id
    corps.allure = { vitesse: 0, immobile: 0 }
    corps.racine.visible = true
    debout.set(id, corps)
    return corps
  }

  /** L'instant où entrer dans ce mouvement : dans une marche ou une course, là où les jambes en sont de leur pas, ou à une part du pas propre à chacune, sans quoi la horde courrait au pas cadencé ; sinon au début. */
  function foulee({ bas, ennemi }: Corps, nom: string) {
    if (!ALLURES.includes(nom)) return 0
    const pas = bas.actions.get(bas.nom)
    const part = pas && ALLURES.includes(bas.nom) ? pas.time / pas.getClip().duration : ((ennemi! * 3) % 8) / 8
    return part * bas.actions.get(nom)!.getClip().duration
  }

  /** Sans fondu du signal à la frappe, qui commence dans la pose où il finit : le coup tombe à l'instant dit. */
  const fonduVers = (couche: Couche, nom: string) => (couche.nom === 'signal' && nom === 'frappe' ? 0 : FONDU)

  function jouer(couche: Couche, nom: string, cadence: number, depuis = 0, fondu = FONDU) {
    const action = couche.actions.get(nom)!
    action.timeScale = cadence
    // Touchée en rafale, la secousse finie repart du début : elle ne reste pas figée. Un signal fini, lui, attend son coup.
    if (couche.nom === nom && !(nom === 'touche' && action.paused)) return
    action.reset().play().time = depuis
    couche.reste = couche.nom ? fondu : 0
    couche.nom = nom
  }

  /** Avance le fondu : le mouvement en cours prend la place des autres, d'où qu'ils en soient de leur propre fondu. */
  function fondre(couche: Couche, ecoule: number) {
    if (couche.reste === null) return
    const part = couche.reste > ecoule ? ecoule / couche.reste : 1
    for (const [nom, action] of couche.actions) {
      if (nom === couche.nom) action.setEffectiveWeight(action.weight + (1 - action.weight) * part)
      else if (part === 1) action.stop().setEffectiveWeight(0)
      else action.setEffectiveWeight(action.weight * (1 - part))
    }
    couche.reste = part === 1 ? null : couche.reste - ecoule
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
    arreter(corps)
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
        const geste = allure(corps.allure, { dx: ennemi.x - a.x, dz: ennemi.z - a.z, signal: ennemi.signal, touche: ennemi.touche, casse: ennemi.vise !== null }, ecoule, corps.modele.vitesses, corps.haut.actions.has('casse'))
        const cible = geste.cap === 'joueur' || !d ? Math.atan2(etat.joueur.x - ennemi.x, etat.joueur.z - ennemi.z) : (geste.cap ?? corps.cap)
        const ecart = Math.atan2(Math.sin(cible - corps.cap), Math.cos(cible - corps.cap))
        corps.cap = d ? corps.cap + ecart * (1 - Math.exp(-10 * ecoule)) : cible
        corps.racine.rotation.y = corps.cap
        // Un geste joué une fois va à son bout avant de rendre la main.
        const { haut, bas } = corps
        const enCours = haut.actions.get(haut.nom)
        const occupe = enCours !== undefined && enCours.loop === THREE.LoopOnce && !enCours.paused && haut.nom !== 'signal'
        if (geste.jambes) jouer(bas, geste.jambes.nom, geste.jambes.cadence, foulee(corps, geste.jambes.nom))
        if (!occupe || geste.presse) jouer(haut, geste.nom, geste.cadence, geste.depuis ?? foulee(corps, geste.nom))
        if (!geste.jambes) jouer(bas, haut.nom, haut.actions.get(haut.nom)!.timeScale, haut.actions.get(haut.nom)!.time, fonduVers(bas, haut.nom))
        corps.retard += ecoule
        if (corps.racine.position.distanceToSquared(camera.position) > LOIN * LOIN && (images + rang) % 2) continue
        for (const couche of [haut, bas]) fondre(couche, corps.retard)
        corps.mixer.update(corps.retard)
        corps.os.get('ventre')!.quaternion.copy(corps.os.get('bassin')!.quaternion).invert().multiply(corps.buste.quaternion)
        corps.retard = 0
      }
      for (const corps of morts) {
        if (!corps.chute) continue
        corps.chute.avancer(ecoule)
        poserLaChute(corps)
        if (corps.chute.figee) (corps.chute.liberer(), (corps.chute = null)) // immobile pour de bon : son monde physique ne sert plus
      }
      detailler()
    },

    evenement(evenement: Evenement, etat: Etat) {
      if (evenement.type === 'coup' || evenement.type === 'frappe') {
        // Le coup part à la fin du signal. La brute qui casse a un seul geste pour armer et frapper : il continue.
        const corps = debout.get(evenement.ennemi)
        if (corps && corps.haut.nom !== 'casse') jouer(corps.haut, 'frappe', 1, 0, fonduVers(corps.haut, 'frappe'))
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
        const [ox, , oz] = origine(evenement, etat.evenements, etat.joueur)
        tomber(corps, [x - ox, 0, z - oz])
      }
    },

    nouvellePartie() {
      for (const corps of tous) liberer(corps)
      debout.clear()
      morts.length = 0
    },
  }
}
