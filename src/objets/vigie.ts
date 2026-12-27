// La vigie, la tourelle du sonneur (docs/EPOQUE.md, « L'atome ») : ses quatre pièces montées l'une sur l'autre, et ce qui bouge dessus.
// Le pied ne bouge pas ; la fourche fait le tour avec sa sphère de bambou, la tête s'incline dedans, la lame du claquoir bat. Places et bouche : outils/blender/decor/vigie.py.
import * as THREE from 'three'
import type { Trio } from './donnees.ts'
import { creerLueur } from './enMain.ts'
import donnees from './modeles/mobiles.json'

const { pieces, bouche, penche } = donnees.vigie as unknown as { pieces: Record<string, Trio>; bouche: Trio; penche: Trio }
const DUREE_ECLAIR = 0.05
const [CLAP, OUVERT] = [0.11, 0.5] // secondes, radians : une ouverture de la lame, toujours la même
const [LENT, PRESSE, LOIN, PRES] = [0.5, 7, 22, 3] // coups par seconde au repos et au contact ; mètres entre lesquels il presse

/** Ce que la partie dit d'elle à chaque image ; mêmes angles que le regard du joueur : 0 regarde -z, le tangage monte. */
export interface VisibleDeLaVigie {
  regard: { lacet: number; tangage: number }
  /** À combien de mètres est l'ennemi le plus proche qu'elle compte, null s'il n'y en a pas. */
  proche: number | null
}
/** Les coups du claquoir par seconde : le son bat au même rythme. */
export const rythmeDuClaquoir = (proche: number | null) =>
  proche === null ? LENT : LENT + (PRESSE - LENT) * THREE.MathUtils.clamp((LOIN - proche) / (LOIN - PRES), 0, 1) ** 1.5

export function monterVigie(exemplaire: (nom: string) => THREE.Object3D, abimee = false) {
  const piece = (cle: string, modele = cle) => {
    const g = new THREE.Group().add(exemplaire(modele))
    g.position.set(...pieces[cle]!)
    return g
  }
  const tour = new THREE.Group()
  const [tete, lame, eclair] = [piece('tourelle-tete'), piece('tourelle-claquoir'), creerLueur()]
  eclair.position.set(...bouche).z -= 0.05
  eclair.scale.setScalar(0.3)
  eclair.visible = false
  tete.add(eclair)
  tour.add(piece('tourelle-fourche', abimee ? 'tourelle-fourche-abimee' : undefined), tete, lame)
  const support = new THREE.Group().add(tour)
  if (abimee) support.rotation.set(...(penche.map(THREE.MathUtils.degToRad) as Trio), 'ZXY') // même ordre que `place`, dans Blender
  const groupe = new THREE.Group().add(piece('tourelle-pied', abimee ? 'tourelle-pied-abime' : undefined), support)
  groupe.name = abimee ? 'tourelle-pied-abime' : 'tourelle-pied'
  return { groupe, support, tour, tete, lame, eclair, tir: 9, coup: 0 }
}

const [vise, redresse] = [new THREE.Vector3(), new THREE.Quaternion()]

/** Une image : elle regarde où la partie le dit, bat, et tire. `cap` : l'orientation de son pied. */
export function battre(v: ReturnType<typeof monterVigie>, { regard = { lacet: 0, tangage: 0 }, proche = null }: Partial<VisibleDeLaVigie>, cap: number, dt: number) {
  // Abîmée, son support penche : on cherche les angles qui, penchés, visent encore juste.
  vise.setFromSphericalCoords(1, Math.PI / 2 + regard.tangage, regard.lacet - cap).negate().applyQuaternion(redresse.copy(v.support.quaternion).invert())
  v.tour.rotation.y = Math.atan2(-vise.x, -vise.z)
  v.tete.rotation.x = Math.asin(THREE.MathUtils.clamp(vise.y, -1, 1))
  const rythme = rythmeDuClaquoir(proche)
  v.coup = (v.coup + dt * rythme) % 1
  v.lame.rotation.x = OUVERT * Math.sin(Math.PI * Math.min(1, v.coup / rythme / CLAP))
  if (v.tir === 0) v.eclair.material.rotation = Math.random() * 7
  v.eclair.visible = dt > 0 && v.tir < DUREE_ECLAIR // la partie finie, le temps s'arrête : l'éclair ne reste pas allumé
  v.tir += dt
}
