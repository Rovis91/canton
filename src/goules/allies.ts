// Les vivants du village flottant (#121) : le compagnon et les veilleurs sur leurs vigies. Un seul corps, le chapeau de paille et le fusil de précision ; les jambes
// prennent les allures des goules (clips.ts), le haut du corps tient l'arme par le calcul : l'épaule, le coude et le poignet rejoignent la crosse et le fût.
import * as THREE from 'three'
import { clone as copier } from 'three/addons/utils/SkeletonUtils.js'
import type { EtatLagune, EvenementLagune, Lagune } from '../partie/lagune.ts'
import { APRES_LES_TACHES } from '../objets/sang.ts'
import { creerOmbre } from '../style/matiere.ts'
import { BUSTE, REGARD, lireRepos, preter, type Repos } from './clips.ts'

interface Habit {
  racine: THREE.Object3D
  peau: THREE.SkinnedMesh
  matiere: THREE.Material
}
interface Source {
  /** Les mouvements écrits pour la goule de base, et la vitesse où leurs pieds ne glissent pas, en longueurs de jambe par seconde. */
  clips: THREE.AnimationClip[]
  repos: Repos
  vitesses: Map<string, number>
}

/** Où est la poignée, dans les axes du corps, et comment l'arme penche : prête, puis à l'épaule. Le canon part vers l'avant. */
const PRETE = { place: new THREE.Vector3(-0.13, 1.06, 0.24), tour: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0.75, 0, 'YXZ')) }
const EPAULEE = { place: new THREE.Vector3(-0.11, 1.4, 0.24), tour: new THREE.Quaternion() }
/** Dans les axes de l'arme : le poignet droit derrière la poignée, le gauche sous le fût. */
const [POIGNEE, FUT] = [new THREE.Vector3(0, -0.05, 0.07), new THREE.Vector3(0, -0.06, -0.26)]
const [DE_BIAIS, VISEE, RECUL] = [0.62, 1.6, 0.14] // radians : l'épaule gauche en avant ; secondes : l'arme à l'épaule après un tir, puis son recul
const PLATEFORME = 1.48 // mètres du canon d'un veilleur à ses pieds (objets_village.py, vigie)
const LA_NUIT = 45 // mètres : au-delà, la version de loin

export function creerAllies(scene: THREE.Object3D, pres: Habit, loin: Habit, { clips, repos: deBase, vitesses }: Source, arme: THREE.Object3D, lieu: Lagune) {
  const repos = lireRepos(pres.peau.skeleton)
  const jambes = Object.fromEntries((['attente', 'marche-c', 'course-b'] as const).map((nom) => [nom, preter(clips.find((c) => c.name === nom)!, deBase, repos, false).bas]))
  const [un, deux, trois, q, p] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()]

  function creerAllie() {
    const racine = copier(pres.racine)
    const peau = racine.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    peau.material = pres.matiere
    const deLoin = new THREE.SkinnedMesh(loin.peau.geometry, loin.matiere)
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
    const fusil = arme.clone()
    fusil.visible = true
    racine.add(fusil)
    const mixer = new THREE.AnimationMixer(racine)
    const actions = Object.fromEntries(Object.entries(jambes).map(([nom, clip]) => [nom, mixer.clipAction(clip).play()]))
    const allure = { attente: 1, 'marche-c': 0, 'course-b': 0 } as Record<string, number>
    const vu = { cap: 0, x: 0, z: 0, vitesse: 0, vise: 0, tire: Infinity, vers: new THREE.Vector3(), hausse: 0, couche: 0, t: Math.random() * 9 }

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
    const [poignet, epaule, coude, axe, dehors] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    function tenir(cote: 'g' | 'd', prise: THREE.Vector3) {
      const [bras, avant, main] = [os[`bras_${cote}`]!, os[`avantbras_${cote}`]!, os[`main_${cote}`]!]
      fusil.localToWorld(poignet.copy(prise))
      bras.getWorldPosition(epaule)
      const [a, b] = [epaule.distanceTo(avant.getWorldPosition(un)), un.distanceTo(main.getWorldPosition(deux))]
      axe.copy(poignet).sub(epaule)
      const l = Math.min(a + b - 0.005, axe.length())
      axe.normalize()
      const le = (a * a - b * b + l * l) / (2 * l)
      // Le coude tombe, un peu en dehors.
      dehors.set(cote === 'g' ? 0.5 : -0.8, -1, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, racine.rotation.y)
      dehors.addScaledVector(axe, -dehors.dot(axe)).normalize()
      coude.copy(epaule).addScaledVector(axe, le).addScaledVector(dehors, Math.sqrt(Math.max(0, a * a - le * le)))
      pointer(bras, avant, coude)
      pointer(avant, main, epaule.addScaledVector(axe, l))
    }
    const levee = new THREE.Vector3()
    return {
      racine, vu,
      /** Il tire vers ce point : l'arme monte à l'épaule. */
      tirer(de: THREE.Vector3, vers: THREE.Vector3) {
        vu.vers.copy(vers)
        vu.hausse = Math.atan2(vers.y - de.y, Math.hypot(vers.x - de.x, vers.z - de.z))
        vu.tire = 0
      },
      poser(x: number, y: number, z: number, cap: number, dt: number, oeil: THREE.Vector3, { aTerre = false, mort = false, geste = 0, toujours = false } = {}) {
        const vitesse = dt > 0 ? Math.hypot(x - vu.x, z - vu.z) / dt : vu.vitesse
        const neuf = !racine.visible
        vu.vitesse += ((neuf || vitesse > 20 ? 0 : vitesse) - vu.vitesse) * (1 - Math.exp(-10 * dt))
        Object.assign(vu, { x, z, tire: vu.tire + dt, t: vu.t + dt })
        const but = vu.tire < 0.7 ? Math.atan2(vu.vers.x - x, vu.vers.z - z) : cap
        vu.cap += Math.atan2(Math.sin(but - vu.cap), Math.cos(but - vu.cap)) * (neuf ? 1 : 1 - Math.exp(-12 * dt))
        vu.vise += ((!aTerre && !mort && (toujours || vu.tire < VISEE) ? 1 : 0) - vu.vise) * (1 - Math.exp(-9 * dt))
        vu.couche += ((aTerre || mort ? 1 - 0.45 * geste : 0) - vu.couche) * (neuf ? 1 : 1 - Math.exp(-7 * dt))
        racine.visible = true
        const { couche, vise } = vu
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
        racine.updateWorldMatrix(true, true)

        const debout = 1 - Math.min(1, couche * 1.4)
        // De biais, l'épaule gauche en avant ; la tête reste vers la cible. Il court penché.
        const haut = THREE.Object3D.DEFAULT_UP
        const biais = -DE_BIAIS * (0.35 + 0.65 * vise) * debout
        tournerDans(os.ventre!, q.setFromAxisAngle(axe.set(Math.cos(vu.cap), 0, -Math.sin(vu.cap)), (0.05 + 0.03 * Math.min(6, vu.vitesse)) * debout + 0.015 * Math.sin(1.8 * vu.t)))
        tournerDans(os.poitrine!, q.setFromAxisAngle(haut, biais))
        tournerDans(os.cou!, q.setFromAxisAngle(haut, -0.8 * biais))
        tournerDans(os.tete!, q.setFromAxisAngle(axe, -0.5 * vu.hausse * vise + 0.08 * vise))

        const recul = vu.tire < RECUL ? 1 - vu.tire / RECUL : 0
        fusil.position.copy(PRETE.place).lerp(EPAULEE.place, vise)
        fusil.position.z -= 0.07 * recul
        fusil.position.y += os.bassin!.position.y - repos.place.get('bassin')!.y + 0.006 * Math.sin(1.8 * vu.t)
        fusil.quaternion.copy(PRETE.tour).slerp(EPAULEE.tour, vise)
        fusil.quaternion.multiply(q.setFromAxisAngle(axe.set(1, 0, 0), -vu.hausse * vise - 0.05 * recul))
        // Ses modèles tirent vers −z.
        fusil.quaternion.multiply(q.setFromAxisAngle(haut, Math.PI))
        // À terre, l'arme est tombée à côté de lui.
        if (couche > 0.5) {
          fusil.position.set(-0.55, 0.9, -0.1)
          fusil.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.35))
        }
        fusil.updateWorldMatrix(true, true)
        if (couche <= 0.5) {
          tenir('d', POIGNEE)
          tenir('g', FUT)
        } else if (!mort) {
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

  const compagnon = creerAllie()
  const veilleurs = lieu.vigies.map((v) => ({ ...v, corps: creerAllie() }))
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
