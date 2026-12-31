// Les vivants : le compagnon et les veilleurs du village flottant (#121), ceux qui s'abritent au temple (#123). Les jambes prennent les allures des goules (clips.ts) ;
// le haut du corps se calcule : l'épaule, le coude et le poignet rejoignent l'arme de qui en porte une, les bras de qui n'en a pas pendent, se croisent ou se lèvent.
import * as THREE from 'three'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import type { EtatLagune, EvenementLagune, Lagune } from '../partie/lagune.ts'
import type { EtatSanctuaire, Geste } from '../partie/sanctuaire.ts'
import type { NomArme } from '../partie/arme.ts'
import type { Etat, FaitDEquipier } from '../partie/partie.ts'
import { APRES_LES_TACHES } from '../objets/sang.ts'
import { creerOmbre } from '../style/matiere.ts'
import style from '../style/style.json'
import { BUSTE, REGARD, lireRepos, preter, type Repos } from './clips.ts'
import { tailler, type Apparence, type Etoffe } from './variantes.ts'

export interface Habit {
  racine: THREE.Object3D
  peau: THREE.SkinnedMesh
  matiere: THREE.Material
  donnees: Record<string, string>
}
interface Source {
  /** Les mouvements écrits pour la goule de base, et la vitesse où leurs pieds ne glissent pas, en longueurs de jambe par seconde. */
  clips: THREE.AnimationClip[]
  repos: Repos
  vitesses: Map<string, number>
}

/** Où est la poignée, dans les axes du corps, et comment l'arme penche : prête, puis à l'épaule. Le canon part vers l'avant. */
const PRETE = { place: new THREE.Vector3(-0.13, 1.06, 0.24), tour: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0.75, 0, 'YXZ')) }
const EPAULEE = { place: new THREE.Vector3(-0.12, 1.39, 0.17), tour: new THREE.Quaternion() }
/** Une main sur l'arme, dans les axes de l'arme : ce qu'elle serre, vers où vont ses doigts, vers où regarde sa paume. La droite derrière la détente, la gauche sous le fût ; blessé, la droite autour du canon. */
interface Prise { ou: THREE.Vector3; doigts: THREE.Vector3; paume: THREE.Vector3 }
const prise = (ou: [number, number, number], doigts: [number, number, number], paume: [number, number, number]): Prise => ({ ou: new THREE.Vector3(...ou), doigts: new THREE.Vector3(...doigts).normalize(), paume: new THREE.Vector3(...paume) })
const POIGNEE = prise([0, -0.03, 0.08], [-0.15, -0.5, -0.85], [-1, 0, 0.15])
const FUT = prise([0, 0.02, -0.2], [0.7, 0.2, -0.65], [0.1, 1, 0.1])
/** Une arme de poing se tient à deux mains, l'une contre l'autre. */
const CONTRE = prise([0.03, -0.05, 0.05], [-0.3, -0.4, -0.85], [-1, 0.2, 0])
const CANON = prise([0, 0, -0.3], [0, 1, -0.15], [1, 0, 0])
/** Du poignet au creux de la main, et du creux à la paume (m). */
const [PAUME, EPAISSEUR] = [0.085, 0.032]
const base = (doigts: THREE.Vector3, paume: THREE.Vector3) => {
  const p = paume.clone().addScaledVector(doigts, -paume.dot(doigts)).normalize()
  return { p, tour: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(doigts, p, doigts.clone().cross(p))) }
}
const [DE_BIAIS, VISEE, RECUL] = [0.62, 1.6, 0.14] // radians : l'épaule gauche en avant ; secondes : l'arme à l'épaule après un tir, puis son recul
const PLATEFORME = 1.48 // mètres du canon d'un veilleur à ses pieds (objets_village.py, vigie)
/** Blessé, un genou à terre, appuyé sur son arme debout devant lui (m, dans les axes du corps) : les chevilles, la gauche devant ; et l'arme. */
const A_GENOU = { g: new THREE.Vector3(0.14, 0.09, 0.36), d: new THREE.Vector3(-0.13, 0.14, -0.42), arme: new THREE.Vector3(-0.3, 0, 0.36) }
const LA_NUIT = 45 // mètres : au-delà, la version de loin

/** Ce qu'il fait : à terre, mort, un geste du bras, l'arme toujours levée ; assis par terre, les bras sur la tête, traîné par les pieds, ou à son travail. */
interface Pose { travail?: Geste | null; aTerre?: boolean; mort?: boolean; geste?: number; toujours?: boolean; assis?: boolean; peur?: boolean; traine?: boolean }

/** Un geste de tous les jours, à cet instant : de combien il se penche (radians), et ses poignets, le gauche puis le droit, dans ses axes à lui (gauche, haut, devant). */
interface Instant { penche: number; g: [number, number, number]; d: [number, number, number] }
const onde = (t: number, duree: number, decale = 0) => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / duree + decale)
/** Lentement levé, vite abattu : de 0 à 1. */
const abattu = (t: number, duree: number) => { const k = (t / duree) % 1; return k < 0.7 ? Math.sin((k / 0.7) * (Math.PI / 2)) : Math.cos(((k - 0.7) / 0.3) * (Math.PI / 2)) }
const GESTES: Partial<Record<Geste, (t: number) => Instant>> = {
  debout: (t) => { const k = onde(t, 5.3) ** 3; return { penche: 0, g: [0.2, 0.78, 0.08], d: [-0.2, 0.78 + 0.3 * k, 0.1 + 0.2 * k] } },
  bine: (t) => { const k = abattu(t, 2.1); return { penche: 0.55 - 0.35 * k, g: [0.1, 0.78 + 0.28 * k, 0.5], d: [-0.12, 0.95 + 0.42 * k, 0.32] } },
  seme: (t) => { const k = onde(t, 2.6); return { penche: 0.18, g: [0.24, 0.98, 0.24], d: [-0.12 - 0.45 * k, 0.98 - 0.12 * k, 0.28 + 0.25 * Math.sin(Math.PI * k)] } },
  martele: (t) => { const k = t % 9 < 6.5 ? abattu(t, 0.95) : 0; return { penche: 0.3 - 0.08 * k, g: [0.16, 0.9, 0.42], d: [-0.12, 0.96 + 0.4 * k, 0.42 - 0.12 * k] } },
  remue: (t) => ({ penche: 0.22, g: [0.24, 0.92, 0.2], d: [-0.06 + 0.1 * Math.cos(3.2 * t), 1.02, 0.42 + 0.1 * Math.sin(3.2 * t)] }),
  etend: (t) => { const k = onde(t, 6) > 0.35 ? 1 : 0; const l = k * onde(t, 6); return { penche: 0.5 * (1 - l), g: [0.26, 0.75 + 0.95 * l, 0.36], d: [-0.26, 0.75 + 0.95 * l, 0.36] } },
  // Assis : les mains sur l'ouvrage, l'aiguille qui tire le fil.
  coud: (t) => { const k = onde(t, 1.7); return { penche: 0.32, g: [0.1, 0.46, 0.34], d: [-0.08 - 0.16 * k, 0.48 + 0.16 * k, 0.32] } },
}

/** Un corps de vivant : de quoi en tirer des copies, armées ou non, dans l'apparence voulue. */
function creerCorpsVivant(scene: THREE.Object3D, pres: Habit, loin: Habit, { clips, repos: deBase, vitesses }: Source) {
  const repos = lireRepos(pres.peau.skeleton)
  const jambes = Object.fromEntries((['attente', 'marche-c', 'course-b'] as const).map((nom) => [nom, preter(clips.find((c) => c.name === nom)!, deBase, repos, false).bas]))
  const [un, deux, trois, q, p] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()]

  const etoffe = (lu: Habit): Etoffe => ({ geometrie: lu.peau.geometry, pieces: JSON.parse(lu.donnees.pieces!), os: repos.noms.map((nom) => ({ nom, place: repos.place.get(nom)! })), taille: repos.jambe / 0.79 })

  return function creerAllie(arme: THREE.Object3D | null, apparence?: Apparence) {
    const racine = copier(pres.racine)
    const peau = racine.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    peau.material = pres.matiere
    if (apparence) peau.geometry = tailler(etoffe(pres), apparence)
    const deLoin = new THREE.SkinnedMesh(apparence ? tailler(etoffe(loin), apparence) : loin.peau.geometry, loin.matiere)
    deLoin.bind(peau.skeleton, peau.bindMatrix)
    peau.parent!.add(deLoin)
    for (const m of [peau, deLoin]) {
      m.renderOrder = APRES_LES_TACHES
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5)
    }
    const os = Object.fromEntries(peau.skeleton.bones.map((b) => [b.name, b])) as Record<string, THREE.Bone>
    const auRepos = peau.skeleton.bones.map((b) => ({ b, tour: b.quaternion.clone() }))
    const buste = Object.assign(new THREE.Object3D(), { name: BUSTE })
    os.bassin!.parent!.add(buste, Object.assign(new THREE.Object3D(), { name: REGARD }))
    const ombre = creerOmbre()
    racine.add(ombre)
    racine.rotation.order = 'YXZ'
    racine.visible = false
    scene.add(racine)
    const fusil = arme?.clone() ?? new THREE.Group()
    fusil.visible = true
    racine.add(fusil)
    const mixer = new THREE.AnimationMixer(racine)
    const actions = Object.fromEntries(Object.entries(jambes).map(([nom, clip]) => [nom, mixer.clipAction(clip).play()]))
    const allure = { attente: 1, 'marche-c': 0, 'course-b': 0 } as Record<string, number>
    /** Les pieds au repos dans les axes du corps : ils s'y tiennent à plat, quoi que fasse la jambe. */
    racine.updateWorldMatrix(true, true)
    const aPlat = Object.fromEntries((['g', 'd'] as const).map((c) => [c, os[`pied_${c}`]!.getWorldQuaternion(new THREE.Quaternion())])) as Record<'g' | 'd', THREE.Quaternion>
    /** Les doigts et la paume, dans les axes de chaque main : bras pendants, les doigts prolongent l'avant-bras et la paume regarde la cuisse. */
    const aLaMain = Object.fromEntries((['g', 'd'] as const).map((c) => {
      const [avant, main] = [os[`avantbras_${c}`]!, os[`main_${c}`]!]
      const doigts = main.getWorldPosition(new THREE.Vector3()).sub(avant.getWorldPosition(new THREE.Vector3())).normalize()
      return [c, main.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(base(doigts, new THREE.Vector3(c === 'g' ? -1 : 1, 0, 0)).tour).invert()]
    })) as Record<'g' | 'd', THREE.Quaternion>
    const mesurer = () => (!arme ? 0 : new THREE.Box3().setFromObject(arme.clone()).max.z)
    let crosse = mesurer()
    let courte = false
    const vu = { genou: 0, cap: 0, x: 0, z: 0, vitesse: 0, vise: 0, tire: Infinity, vers: new THREE.Vector3(), hausse: 0, couche: 0, assis: 0, peur: 0, travail: 0, penche: 0, geste: null as Instant | null, t: Math.random() * 9 }

    /** Tourne un os autour de lui-même jusqu'à ce que son enfant soit vers ce point de la carte. */
    function pointer(quoi: THREE.Object3D, enfant: THREE.Object3D, but: THREE.Vector3) {
      quoi.getWorldPosition(un)
      enfant.getWorldPosition(deux).sub(un).normalize()
      q.setFromUnitVectors(deux, trois.copy(but).sub(un).normalize())
      tournerDans(quoi, q)
    }
    /** Ajoute à un os un tour dit dans les axes de la carte. */
    function tournerDans(quoi: THREE.Object3D, tour: THREE.Quaternion) {
      quoi.parent!.getWorldQuaternion(p)
      quoi.quaternion.premultiply(p).premultiply(tour).premultiply(p.invert())
      quoi.updateWorldMatrix(false, true)
    }
    const vise2 = new THREE.Vector3()
    /** Un point dit dans ses axes à lui : à gauche, en haut, devant. */
    const chezLui = (gauche: number, haut: number, devant: number) => vise2.set(gauche, haut, devant).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vu.cap).add(racine.position)
    const [poignet, epaule, coude, axe, dehors] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    /** Plie un membre pour que son bout atteigne ce point ; son coude ou son genou sort vers `dehors`. */
    function plier(haut: THREE.Object3D, bas: THREE.Object3D, bout: THREE.Object3D, but: THREE.Vector3, vers: [number, number, number]) {
      haut.getWorldPosition(epaule)
      const [a, b] = [epaule.distanceTo(bas.getWorldPosition(un)), un.distanceTo(bout.getWorldPosition(deux))]
      axe.copy(but).sub(epaule)
      const l = Math.min(a + b - 0.005, axe.length())
      axe.normalize()
      const le = (a * a - b * b + l * l) / (2 * l)
      dehors.set(...vers).applyAxisAngle(THREE.Object3D.DEFAULT_UP, racine.rotation.y)
      dehors.addScaledVector(axe, -dehors.dot(axe)).normalize()
      coude.copy(epaule).addScaledVector(axe, le).addScaledVector(dehors, Math.sqrt(Math.max(0, a * a - le * le)))
      pointer(haut, bas, coude)
      pointer(bas, bout, epaule.addScaledVector(axe, l))
    }
    // Le coude tombe, un peu en dehors.
    const tenir = (cote: 'g' | 'd', but: THREE.Vector3) => plier(os[`bras_${cote}`]!, os[`avantbras_${cote}`]!, os[`main_${cote}`]!, but, [cote === 'g' ? (arme ? 0.5 : 0.25) : arme ? -0.8 : -0.25, -1, arme ? 0 : -0.8])
    /** Où va le poignet pour cette prise, et comment la main se tourne. */
    function saisir({ ou, doigts, paume }: Prise, cote: 'g' | 'd', place: THREE.Vector3, sens: THREE.Quaternion) {
      const { p: creux, tour: t } = base(doigts, paume)
      fusil.localToWorld(place.copy(ou).addScaledVector(doigts, -PAUME).addScaledVector(creux, -EPAISSEUR))
      fusil.getWorldQuaternion(sens).multiply(t).multiply(aLaMain[cote])
    }
    function tourner(cote: 'g' | 'd', sens: THREE.Quaternion, part = 1) {
      const main = os[`main_${cote}`]!
      main.quaternion.slerp(main.parent!.getWorldQuaternion(p).invert().multiply(sens), part)
      main.updateWorldMatrix(false, true)
    }
    const [sens, autre, la] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()]
    /** Un pied et sa jambe, de là où il est vers la pose à genou. */
    function agenouiller(cote: 'g' | 'd', part: number) {
      const [cuisse, jambe, pied] = [os[`cuisse_${cote}`]!, os[`jambe_${cote}`]!, os[`pied_${cote}`]!]
      pied.getWorldPosition(levee)
      // Le pied se lève en chemin : il ne glisse pas.
      plier(cuisse, jambe, pied, levee.lerp(racine.localToWorld(poignet.copy(A_GENOU[cote])), part).setY(levee.y + 0.1 * Math.sin(Math.PI * part)), [cote === 'g' ? 0.15 : -0.1, 0, 1])
      // La pointe du pied arrière reste au sol, le talon levé.
      q.setFromAxisAngle(axe.set(1, 0, 0), cote === 'd' ? 1.15 : 0).multiply(aPlat[cote])
      q.premultiply(racine.getWorldQuaternion(tour))
      pied.quaternion.slerp(pied.parent!.getWorldQuaternion(p).invert().multiply(q), part)
      pied.updateWorldMatrix(false, true)
    }
    const tour = new THREE.Quaternion()
    const levee = new THREE.Vector3()
    /** Assis par terre, les genoux remontés. */
    function asseoir(part: number) {
      os.bassin!.position.y -= part * (repos.place.get('bassin')!.y - 0.17)
      racine.updateWorldMatrix(true, true)
      if (part < 0.5) return
      for (const [cote, s] of [['g', 1], ['d', -1]] as const) {
        const [cuisse, jambe, pied] = [os[`cuisse_${cote}`]!, os[`jambe_${cote}`]!, os[`pied_${cote}`]!]
        pointer(cuisse, jambe, chezLui(0.15 * s, 0.55, 0.34))
        pointer(jambe, pied, chezLui(0.12 * s, 0.08, 0.5))
      }
    }
    /** Les bras de qui n'a pas d'arme : ils pendent et balancent, tiennent les genoux, ou couvrent la tête. */
    function brasLibres() {
      const course = Math.min(1, vu.vitesse / 3)
      for (const [cote, s] of [['g', 1], ['d', -1]] as const) {
        const balance = 0.3 * course * Math.sin(vu.t * 9 + (s > 0 ? 0 : Math.PI))
        poignet.copy(chezLui(0.22 * s, 0.70 + 0.30 * course, 0.06 + 0.16 * course + balance)).lerp(chezLui(0.12 * s, 0.42, 0.4), vu.assis)
        if (vu.geste && vu.travail > 0.01) poignet.lerp(chezLui(...vu.geste[cote]), vu.travail)
        os.tete!.getWorldPosition(trois)
        trois.y += 0.13
        poignet.lerp(trois.add(un.set(0.1 * s, 0, 0.02).applyAxisAngle(THREE.Object3D.DEFAULT_UP, vu.cap)), vu.peur)
        tenir(cote, poignet)
      }
    }
    return {
      racine, vu,
      /** Il en prend une autre, ou n'en a plus ; `dePoing` : elle se tient à deux mains, l'une contre l'autre. */
      armer(neuve: THREE.Object3D | null, dePoing = false) {
        arme = neuve
        courte = dePoing
        crosse = mesurer()
        fusil.clear()
        if (neuve) fusil.add(Object.assign(neuve.clone(), { visible: true }))
      },
      /** Il tire vers ce point : l'arme monte à l'épaule. */
      tirer(de: THREE.Vector3, vers: THREE.Vector3) {
        vu.vers.copy(vers)
        vu.hausse = Math.atan2(vers.y - de.y, Math.hypot(vers.x - de.x, vers.z - de.z))
        vu.tire = 0
      },
      poser(x: number, y: number, z: number, cap: number, dt: number, oeil: THREE.Vector3, { aTerre = false, mort = false, geste = 0, toujours = false, assis = false, peur = false, traine = false, travail = null }: Pose = {}) {
        const vitesse = dt > 0 ? Math.hypot(x - vu.x, z - vu.z) / dt : vu.vitesse
        const neuf = !racine.visible
        vu.vitesse += ((neuf || vitesse > 20 ? 0 : vitesse) - vu.vitesse) * (1 - Math.exp(-10 * dt))
        Object.assign(vu, { x, z, tire: vu.tire + dt, t: vu.t + dt })
        const but = vu.tire < 0.7 ? Math.atan2(vu.vers.x - x, vu.vers.z - z) : cap
        vu.cap += Math.atan2(Math.sin(but - vu.cap), Math.cos(but - vu.cap)) * (neuf ? 1 : 1 - Math.exp(-12 * dt))
        vu.vise += ((!aTerre && !mort && (toujours || vu.tire < VISEE) ? 1 : 0) - vu.vise) * (1 - Math.exp(-9 * dt))
        vu.couche += ((mort ? 1 : traine ? 0.85 : 0) - vu.couche) * (neuf ? 1 : 1 - Math.exp(-5 * dt))
        vu.assis += ((assis && vu.vitesse < 0.3 ? 1 : 0) - vu.assis) * (neuf ? 1 : 1 - Math.exp(-6 * dt))
        const instant = travail && GESTES[travail]?.(vu.t)
        if (instant) vu.geste = instant
        vu.travail += ((instant && !peur && vu.vitesse < 0.3 ? 1 : 0) - vu.travail) * (neuf ? 1 : 1 - Math.exp(-5 * dt))
        vu.penche = vu.travail * (vu.geste?.penche ?? 0)
        vu.peur += ((peur ? 1 : 0) - vu.peur) * (1 - Math.exp(-7 * dt))
        // Relevé, il pousse sur sa jambe avant à mesure qu'on l'aide, et finit debout ; lâché, il retombe sur son genou.
        vu.genou += ((aTerre ? 1 - 0.8 * geste * geste * (3 - 2 * geste) : 0) - vu.genou) * (neuf ? 1 : 1 - Math.exp(-5 * dt))
        racine.visible = true
        const { couche, vise } = vu
        const genou = vu.genou * (1 - couche)
        racine.position.set(x, y + 0.13 * couche, z)
        racine.rotation.set(-1.48 * couche, vu.cap, 0)
        const eloigne = oeil.distanceTo(racine.position) > LA_NUIT
        peau.visible = !eloigne
        deLoin.visible = eloigne

        // Les jambes : l'allure qui va à sa vitesse.
        const k = vu.vitesse / repos.jambe
        const nom = vu.vitesse < 0.35 || couche > 0.3 ? 'attente' : k < 1.25 * vitesses.get('base/marche-c')! ? 'marche-c' : 'course-b'
        for (const [cle, action] of Object.entries(actions)) {
          allure[cle]! += ((cle === nom ? 1 : 0) - allure[cle]!) * (1 - Math.exp(-10 * dt))
          action.setEffectiveWeight(allure[cle]!)
          action.setEffectiveTimeScale(cle === 'attente' ? 1 : k / vitesses.get(`base/${cle}`)!)
        }
        for (const { b, tour } of auRepos) b.quaternion.copy(tour)
        mixer.update(dt)
        os.bassin!.position.copy(buste.position).multiplyScalar(repos.jambe).add(repos.place.get('bassin')!)
        if (couche > 0.3) for (const cote of ['g', 'd']) for (const nomOs of [`cuisse_${cote}`, `jambe_${cote}`, `pied_${cote}`]) os[nomOs]!.quaternion.slerp(auRepos.find(({ b }) => b.name === nomOs)!.tour, couche)
        const cuisse = os.jambe_g!.position.length() * racine.scale.y
        os.bassin!.position.y += (cuisse + 0.09 - os.bassin!.position.y) * genou
        racine.updateWorldMatrix(true, true)
        if (vu.assis > 0.02) asseoir(vu.assis)
        if (genou > 0.01) for (const cote of ['g', 'd'] as const) agenouiller(cote, genou)

        const debout = 1 - Math.min(1, couche * 1.4)
        // De biais, l'épaule gauche en avant ; la tête reste vers la cible. Il court penché.
        const haut = THREE.Object3D.DEFAULT_UP
        const biais = !arme ? 0 : -DE_BIAIS * (0.35 + 0.65 * vise) * debout
        tournerDans(os.ventre!, q.setFromAxisAngle(axe.set(Math.cos(vu.cap), 0, -Math.sin(vu.cap)), (0.05 + 0.03 * Math.min(6, vu.vitesse) + 0.25 * vu.assis * (1 - vu.travail) + vu.penche + 0.3 * vu.peur) * debout + 0.32 * genou + (0.015 + 0.03 * genou) * Math.sin((1.8 + genou) * vu.t)))
        tournerDans(os.poitrine!, q.setFromAxisAngle(haut, biais))
        tournerDans(os.cou!, q.setFromAxisAngle(haut, -0.8 * biais))
        tournerDans(os.tete!, q.setFromAxisAngle(axe, -0.5 * vu.hausse * vise + 0.08 * vise + 0.1 * genou))

        const recul = vu.tire < RECUL ? 1 - vu.tire / RECUL : 0
        fusil.position.copy(PRETE.place).lerp(EPAULEE.place, vise)
        fusil.position.z -= 0.07 * recul
        fusil.position.y += os.bassin!.position.y - repos.place.get('bassin')!.y + 0.006 * Math.sin(1.8 * vu.t)
        fusil.quaternion.copy(PRETE.tour).slerp(EPAULEE.tour, vise)
        fusil.quaternion.multiply(q.setFromAxisAngle(axe.set(1, 0, 0), -vu.hausse * vise - 0.05 * recul))
        // Ses modèles tirent vers −z.
        fusil.quaternion.multiply(q.setFromAxisAngle(haut, Math.PI))
        // Il s'y appuie jusqu'au bout, et ne la reprend en main que debout.
        const appui = Math.min(1, 4 * genou)
        if (genou > 0.01) {
          // Appuyé dessus : la crosse au sol, le canon en l'air.
          fusil.position.lerp(trois.copy(A_GENOU.arme).setY(crosse), appui)
          fusil.quaternion.slerp(q.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.12, 0, 0)), appui)
        }
        // Mort, l'arme est tombée à côté de lui.
        if (couche > 0.5) {
          fusil.position.set(-0.55, 0.9, -0.1)
          fusil.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.35))
        }
        fusil.updateWorldMatrix(true, true)
        if (couche <= 0.5 && !arme) brasLibres()
        else if (couche <= 0.5) {
          saisir(POIGNEE, 'd', levee, sens)
          if (genou > 0.01) {
            saisir(CANON, 'd', la, autre)
            levee.lerp(la, appui)
            sens.slerp(autre, appui)
          }
          tenir('d', levee)
          tourner('d', sens)
          // Blessé, il fait signe du bras gauche, puis le tend à qui le relève.
          saisir(courte ? CONTRE : FUT, 'g', levee, sens)
          if (genou > 0.01) levee.lerp(racine.localToWorld(geste > 0 ? la.set(0.16, 1.05, 0.55) : la.set(0.34 + 0.14 * Math.sin(4 * vu.t), 1.62, 0.2)), appui)
          tenir('g', levee)
          tourner('g', sens, 1 - appui)
        } else if (traine) {
          // Il lève un bras : on le trouve de loin.
          os.bras_g!.getWorldPosition(levee)
          levee.x += 0.5 * Math.sin(3 * vu.t)
          levee.y += 2
          pointer(os.bras_g!, os.avantbras_g!, levee)
          pointer(os.avantbras_g!, os.main_g!, levee)
        }
        ombre.visible = couche < 0.5
      },
    }
  }

}

export function creerAllies(scene: THREE.Object3D, pres: Habit, loin: Habit, source: Source, arme: THREE.Object3D, lieu: Lagune) {
  const creerAllie = creerCorpsVivant(scene, pres, loin, source)
  const compagnon = creerAllie(arme)
  const veilleurs = lieu.vigies.map((v) => ({ ...v, corps: creerAllie(arme) }))
  const milieu = { x: 86, z: 62 }
  let temps = 0
  return {
    evenement(e: EvenementLagune) {
      if (e.type !== 'tirAllie') return
      const qui = e.auteur === 'compagnon' ? compagnon : veilleurs.find((v) => v.nom === e.auteur)?.corps
      qui?.tirer(new THREE.Vector3(...e.de), new THREE.Vector3(...e.vers))
    },
    image({ compagnon: c }: EtatLagune, dt: number, oeil: THREE.Vector3) {
      temps += dt
      compagnon.poser(c.x, c.pieds, c.z, c.cap, dt, oeil, { aTerre: c.etape === 'aTerre', mort: c.etape === 'mort', geste: c.geste, toujours: c.etape === 'encercle' })
      // Un veilleur balaie l'eau du regard entre deux tirs, et garde l'arme là où il vient de tirer.
      for (const [i, { x, z, haut, corps }] of veilleurs.entries()) corps.poser(x, haut - PLATEFORME, z, Math.atan2(milieu.x - x, milieu.z - z) + 0.7 * Math.sin(0.13 * temps + 2 * i), dt, oeil, { toujours: true })
    },
  }
}

type Piece = keyof Apparence['teintes']
const RIEN = { sans: new Set<Piece>(), usure: { habits: 0, peau: 0 }, ton: { chemise: 0, pantalon: 0, peau: 0 }, mousse: 0, brulures: [], plaques: { g: 0, d: 0 }, chair: { ventre: 0, poitrine: 0, bras: 0, jambes: 0 }, visage: { machoire: 0, nez: 0, long: 0, joues: 0, crane: 0 } }
const TEINTES = Object.keys(style.palette)
/** Les habits de chacun, chemise, pantalon et tablier, en teintes de `style.json` ; de quoi ne pas les confondre. Ceux qui ont un rôle ont les leurs. */
const HABITS = [
  ['coton-ecru', 'charbon', 'indigo'], ['indigo', 'brun', 'drap'], ['coton-vert', 'coton-noir', 'coton-ecru'], ['brun', 'indigo', 'corde'], ['chair', 'drap', 'coton-noir'], ['kaki', 'charbon', 'cuir'],
  ['drap', 'brun', 'coton-ecru'], ['coton-noir', 'indigo', 'chair'], ['corde', 'coton-noir', 'cuir'], ['acier', 'brun', 'indigo'],
] as const
const DU_ROLE = { sonneur: ['laque', 'coton-noir', 'cuir'], soigneuse: ['ivoire', 'indigo', 'ivoire'], marchande: ['coton-vert', 'charbon', 'cuir'], garde: ['indigo', 'brun', 'cuir'] } as const
const PEUR = 9 // mètres : une goule plus proche, et il se couvre la tête
/** Les gestes qu'on fait assis par terre. */
const ASSIS: readonly Geste[] = ['assis', 'coud']
/** Leur place sur le bateau, vers la gauche et vers la proue (m). */
const BANCS = [[0.55, 0.9], [-0.55, 0.5], [0.5, -0.3], [-0.5, -0.8]] as const

/** Ceux qui vivent au temple (#123), ses gardes, et le compagnon à la proue du bateau. `femme`, `ancien`, `chapeau` : les trois corps, de près et de loin. */
export function creerSurvivants(scene: THREE.Object3D, corps: Record<'femme' | 'ancien' | 'chapeau', [Habit, Habit]>, source: Source, arme: THREE.Object3D) {
  const fabriques = Object.fromEntries(Object.entries(corps).map(([nom, [pres, loin]]) => [nom, creerCorpsVivant(scene, pres, loin, source)])) as Record<keyof typeof corps, ReturnType<typeof creerCorpsVivant>>
  const EAU = -0.55 // la rivière (quartier.ts)
  type Vivant = ReturnType<ReturnType<typeof creerCorpsVivant>>
  let gens: Vivant[] | null = null
  let veillent: Vivant[] | null = null
  let aBord: number[] = []
  const sauves = new Set<number>()
  const habiller = ({ nom, role }: { nom: string; role?: keyof typeof DU_ROLE }, rang: number) => {
    const [chemise, pantalon, tablier] = role ? DU_ROLE[role] : HABITS[rang % HABITS.length]!
    const teinte = (n: string) => TEINTES.indexOf(n)
    const t = (k: number) => ((rang * 7 + k * 5) % 11) / 11 - 0.45 // toujours les mêmes, d'une partie à l'autre
    const femme = nom.startsWith('la ')
    const apparence: Apparence = {
      ...RIEN, sans: new Set([...(femme && role !== 'soigneuse' && rang % 2 ? ['tablier'] : []), ...(rang % 3 === 1 ? ['chiffon'] : [])] as Piece[]),
      teintes: { chemise: teinte(chemise), pantalon: teinte(pantalon), tablier: teinte(tablier), ...(rang % 2 && role !== 'sonneur' && { cheveux: teinte('cheveux-noirs') }) },
      chair: { ventre: 0.02 * t(1), poitrine: 0.012 * t(2), bras: 0.006 * t(3), jambes: 0.01 * t(4) },
      visage: { machoire: 0.25 * t(5), nez: 0.012 * t(6), long: 0.12 * t(7), joues: 0.01 * t(8), crane: 0.08 * t(9) }, ton: { chemise: 0.15 * t(2), pantalon: 0.12 * t(3), peau: 0.14 * t(4) },
    }
    // Le chapeau de paille aux gens des champs et de l'eau, et à un garde sur deux.
    return fabriques[femme ? 'femme' : (role === 'garde' && rang % 2) || /rameur|pêcheur|eau|riz/.test(nom) ? 'chapeau' : 'ancien'](role === 'garde' ? arme : null, apparence)
  }
  const barreur = fabriques.chapeau(null)
  return {
    remettre() {
      aBord = []
      sauves.clear()
    },
    tirer: (auteur: string, de: THREE.Vector3, vers: THREE.Vector3, { gardes }: EtatSanctuaire) => veillent?.[gardes.findIndex((g) => g.nom === auteur)]?.tirer(de, vers),
    /** `sauve` : le compagnon du village est vivant. */
    image({ survivants, gardes, bateau }: EtatSanctuaire, sauve: boolean, ennemis: readonly { x: number; z: number; pieds: number }[], dt: number, oeil: THREE.Vector3) {
      gens ??= survivants.map(habiller)
      veillent ??= gardes.map(({ nom }, i) => habiller({ nom, role: 'garde' }, 30 + i))
      for (const [i, g] of gardes.entries()) veillent[i]!.poser(g.x, g.pieds, g.z, g.cap, dt, oeil, { mort: g.etape === 'tombe' })
      const surLeBateau = (qui: Vivant, [gauche, devant]: readonly [number, number], haut: number) => {
        const [s, c] = [Math.sin(bateau.cap), Math.cos(bateau.cap)]
        qui.poser(bateau.x + gauche * c + devant * s, EAU + haut, bateau.z - gauche * s + devant * c, bateau.cap, 0, oeil, { assis: true })
      }
      if (bateau.etape === 'absent') aBord = []
      if (bateau.etape === 'absent' || !sauve) barreur.racine.visible = false
      else barreur.poser(bateau.x + 3 * Math.sin(bateau.cap), EAU + 0.62, bateau.z + 3 * Math.cos(bateau.cap), bateau.cap, 0, oeil)
      for (const [rang, v] of survivants.entries()) {
        const qui = gens[rang]!
        if (v.etape === 'sauve' && !sauves.has(rang)) {
          sauves.add(rang)
          aBord.push(rang)
        }
        if (v.etape === 'sauve' || v.etape === 'perdu') {
          const banc = v.etape === 'sauve' ? aBord.indexOf(rang) : -1
          if (banc < 0) qui.racine.visible = false
          else surLeBateau(qui, BANCS[banc % BANCS.length]!, 0.15)
          continue
        }
        const pres = v.etape === 'la' && ennemis.some((e) => Math.hypot(e.x - v.x, e.z - v.z) < PEUR && Math.abs(e.pieds - v.pieds) < 2)
        qui.poser(v.x, v.pieds, v.z, v.cap, dt, oeil, (
          v.etape === 'traine' ? { traine: true }
          : v.etape !== 'la' || pres ? { peur: pres }
          // Chez lui, il travaille ; dans la salle, on s'assied ; au quai, on attend debout.
          : v.ou === 'chez lui' ? { travail: v.geste, assis: ASSIS.includes(v.geste), mort: v.geste === 'couche' }
          : v.ou === 'salle' ? { assis: rang % 4 !== 0 } : { travail: 'debout' }
        ))
      }
    },
  }
}

/** Les coéquipiers (#124) : jusqu'à trois autres joueurs, chacun son corps et ses habits, son arme en main. */
export function creerCoequipiers(scene: THREE.Object3D, corps: [Habit, Habit][], source: Source, armeDe: (nom: NomArme) => THREE.Object3D | null) {
  const fabriques = corps.map(([pres, loin]) => creerCorpsVivant(scene, pres, loin, source))
  const teinte = (n: string) => TEINTES.indexOf(n)
  const poches = new Map<number, { qui: ReturnType<ReturnType<typeof creerCorpsVivant>>; arme: string | null }>()
  const prendre = (rang: number) => {
    let sien = poches.get(rang)
    if (sien) return sien
    const [chemise, pantalon, tablier] = HABITS[(3 * rang + 1) % HABITS.length]!
    const qui = fabriques[rang % fabriques.length]!(null, { ...RIEN, sans: new Set(['tablier'] as Piece[]), teintes: { chemise: teinte(chemise), pantalon: teinte(pantalon), tablier: teinte(tablier) } })
    poches.set(rang, (sien = { qui, arme: null }))
    return sien
  }
  return {
    evenement(e: FaitDEquipier) {
      if (e.geste === 'tir' && e.de && e.vers) poches.get(e.rang)?.qui.tirer(new THREE.Vector3(...e.de), new THREE.Vector3(...e.vers))
    },
    /** `regarde` : celui dont on emprunte les yeux ne se voit pas. */
    // shortcut: accroupi, il se dessine debout ; lui plier les jambes quand on saura à quoi elles s'appuient.
    image({ equipiers, rang }: Pick<Etat, 'equipiers' | 'rang'>, dt: number, oeil: THREE.Vector3, regarde: number | null) {
      for (const [r, { qui }] of poches) if (!equipiers[r]?.present) qui.racine.visible = false
      for (const e of equipiers) {
        if (e.rang === rang || !e.present) continue
        const sien = prendre(e.rang)
        // Arrivés au même endroit, on verrait l'intérieur de son corps.
        if (e.rang === regarde || Math.hypot(e.joueur.x - oeil.x, e.joueur.z - oeil.z) < 0.45) {
          sien.qui.racine.visible = false
          continue
        }
        if (sien.arme !== e.arme) {
          sien.arme = e.arme
          sien.qui.armer(e.arme === null ? null : armeDe(e.arme as NomArme), e.arme === 'pistolet' || e.arme === 'paire')
        }
        if (e.vise) sien.qui.vu.hausse = e.tangage
        sien.qui.poser(e.joueur.x, e.joueur.pieds, e.joueur.z, e.lacet + Math.PI, dt, oeil, { aTerre: e.chute?.etape === 'aTerre', mort: e.chute?.etape === 'mort', geste: e.chute?.releve ?? 0, toujours: e.vise })
      }
    },
  }
}
