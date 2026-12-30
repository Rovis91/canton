// La page des objets : le même quartier que dans le jeu (quartier.ts, mobiles.ts, enMain.ts), une caméra qu'on tourne à la souris.
// three 0.188, https://threejs.org/docs/pages/OrbitControls.html
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CONTENUS, type Contenu } from '../partie/caisses.ts'
import { MATERIAUX } from '../partie/decor.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { DUREES, type Geste } from './armes.ts'
import type { Trio } from './donnees.ts'
import { ARMES, creerArmes, creerLueur } from './enMain.ts'
import { creerMobiles, MOBILES, type EtatDesObjets } from './mobiles.ts'
import { creerQuartier, QUARTIER, qualite } from './quartier.ts'
import { reglages } from '../style/matiere.ts'

export { ARMES, MOBILES, QUARTIER }
/** Où une arme est présentée : devant le panier qui l'apporte. */
const PRESENTOIR = new THREE.Vector3(63.6, 1.45, 7.7)
const SORTES_DE_CAISSES = Object.keys(CONTENUS) as Contenu[]
/** Un état figé qui montre chaque chose debout, abîmée ou détruite, pour juger les trois. */
const ETAT: EtatDesObjets = {
  pas: 0,
  moment: 'intermede',
  emplacements: [
    ...Object.keys(XIGUAN.emplacements!).map((nom, i) => ({ nom, volume: XIGUAN.emplacements![nom]!, solidite: 1, touche: false, etat: nom === 'porteDeLaHalle' || nom === 'tasDeLaRue' ? ('vide' as const) : i % 2 ? ('abimee' as const) : ('intacte' as const) })),
    // Les trois kits, chacun dans ses trois états, sur le quai.
    ...(['intacte', 'abimee', 'vide'] as const).flatMap((etat, i) =>
      [{ x: 47 }, { x: 58, sorte: 'mur' as const }].map(({ x, sorte }) => ({ nom: `kit-${x + i}`, volume: { centre: [x + 3.6 * i, 1.5, 13] as Trio, taille: [3, 3, 0.4] as Trio }, solidite: 1, touche: false, etat, posee: true as const, ...(sorte && { sorte }) })),
    ),
    ...(['intacte', 'abimee', 'vide'] as const).map((etat, i) =>
      ({ nom: `vigie-${i}`, sorte: 'tourelle' as const, volume: { centre: [41.5 + 1.4 * i, 0.75, 13] as Trio, taille: [1, 1.5, 1] as Trio }, solidite: 1, touche: false, etat, posee: true as const, regard: { lacet: 2.6 + 0.9 * i, tangage: 0.25 * i }, proche: 14 - 10 * i }),
    ),
  ],
  bidons: Object.entries(XIGUAN.bidons!).map(([nom, { centre: [x, , z] }], i) => ({ nom, x, z, pieds: 0, etat: (['pose', 'allume', 'pose', 'explose'] as const)[i % 4]! })),
  boites: [{ x: 61.6, z: 9, pieds: 0 }],
  // Les quatre contenus dans leurs trois sortes de caisses, fermées puis ouvertes, sur le quai ; aux six places du quartier, chaque sorte à son tour.
  caisses: [
    ...SORTES_DE_CAISSES.flatMap((contenu, i) => [false, true].map((ouverte) => ({ nom: `caisse-${contenu}-${ouverte}`, volume: { centre: [51 + 1.6 * i, 0.3, ouverte ? 8.5 : 10.5] as Trio, taille: [1.1, 0.6, 0.6] as Trio }, ouverte, contenu }))),
    ...Object.entries(XIGUAN.caisses!).map(([nom, { volume }], i) => ({ nom, volume, ouverte: false, contenu: SORTES_DE_CAISSES[i % 4]! })),
  ],
  barbeles: [1, 0.4, 0].map((reste, i) => ({ nom: `barbele-${i}`, x: 66 + 3.6 * i, z: 13, pieds: 0, lacet: 0, reste })),
  mines: [{ nom: 'mine', x: 60.4, z: 9, pieds: 0, armee: 0, saute: null }],
  // Un lot sur chacune des places où la partie peut en poser, et les trois sortes côte à côte sur le quai ; de chaque sorte d'accès, un fermé et un ouvert.
  materiaux: [...[42.5, 43.8, 45.1].map((x) => [`montre-${x}`, { x, z: 4.5, pieds: 0, haut: 0, sortes: undefined }] as const), ...Object.entries(XIGUAN.materiaux!)].map(([nom, { x, z, pieds, haut, sortes = MATERIAUX }], i) => ({ nom, sorte: sortes[i % sortes.length]!, x, z, pieds, haut })),
  scelles: Object.entries(XIGUAN.scelles!).map(([nom, { sorte, volume }], i) => ({ nom, sorte, volume, ouvert: i % 2 === 1, force: 0 })),
  // Chaque fermeture dans l'un de ses trois états, à son tour ; les passages refaits.
  ouvertures: {
    fermetures: Object.entries(XIGUAN.fermetures!).map(([nom, { sorte, volume }], i) => ({ nom, sorte, volume, etat: (['close', 'fendue', 'ouverte'] as const)[i % 3]!, force: 0 })),
    passages: Object.entries(XIGUAN.passages!).map(([nom, { volume, bois }]) => ({ nom, volume, bois, fait: true, force: 0 })),
    zones: new Set<string>(),
    cogne: null,
  },
  panier: { enRoute: [], arrivee: ['kit'] },
}
const v = (p: readonly number[]) => new THREE.Vector3(...(p as Trio))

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

  const [quartier, mobiles, { armes, poser }] = await Promise.all([creerQuartier(moteur, scene), creerMobiles(moteur, scene, XIGUAN), creerArmes(moteur)])
  mobiles.coller(quartier.affiches)

  // --- Les armes, montrées une par une --------------------------------------------------------------------------------------------------
  const eclair = creerLueur()
  for (const { groupe } of Object.values(armes)) {
    groupe.position.copy(PRESENTOIR)
    scene.add(groupe)
  }
  let montree: string | null = null
  let geste: { nom: Geste; t: number } | null = null
  function animerArme(dt: number) {
    eclair.visible = false
    if (!montree || !geste) return
    const { arme, groupe } = armes[montree]!
    geste.t += dt
    if (geste.t >= DUREES[montree]![geste.nom]) geste = null
    const recul = poser(montree, geste && geste.nom, geste?.t)
    groupe.position.copy(PRESENTOIR).add(new THREE.Vector3(0, 0.006 * recul, 0.03 * recul))
    groupe.rotation.x = 0.05 * recul
    if (geste?.nom !== 'tir' || geste.t > 0.05) return
    eclair.visible = true
    eclair.position.set(...arme.bouche).z -= 0.05
    eclair.scale.setScalar(0.35)
    groupe.add(eclair)
  }

  // --- La caméra : un trajet court d'une vue à l'autre ---------------------------------------------------------------------------
  let trajet: { oeil: [THREE.Vector3, THREE.Vector3]; cible: [THREE.Vector3, THREE.Vector3]; part: number } | null = null
  mains.addEventListener('start', () => (trajet = null))
  const sujet = new THREE.Vector3()
  /** Les reflets se prennent entre l'œil et ce qu'il regarde. */
  const viser = () => sujet.set(mains.target.x, Math.max(1.8, Math.min(camera.position.y, mains.target.y + 1.5)), mains.target.z).lerp(camera.position, 0.35)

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
    animerArme(dt)
    mobiles.image(ETAT, dt)
    // Le plan proche recule avec la distance : de près on voit une arme entière, de loin les toits ne scintillent pas.
    const pres = THREE.MathUtils.clamp(camera.position.distanceTo(mains.target) * 0.02, 0.02, 0.4)
    if (Math.abs(pres / camera.near - 1) > 0.2) {
      camera.near = pres
      camera.updateProjectionMatrix()
    }
    quartier.image(camera.position, dt, viser())
    moteur.render(scene, camera)
  }

  quartier.photographier(viser(), true)

  return {
    image,
    regler(nom: 'usure' | 'vert' | 'obscurite', valeur: number) {
      reglages[nom].value = valeur
      quartier.photographier(viser())
    },
    eclairer(oui: boolean) {
      reglages.lampe.value = oui ? 1 : 0
    },
    voirVolumes(oui: boolean) {
      quartier.volumes.visible = oui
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
      if (montree) poser(montree, null) // quittée en plein geste : ses pièces reviennent en place
      montree = nom
      geste = null
      for (const [n, { groupe }] of Object.entries(armes)) groupe.visible = n === nom
      if (!nom) return
      const { groupe } = armes[nom]!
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
    qualite,
  }
}
