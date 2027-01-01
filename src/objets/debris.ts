// Ce qui cède tombe en ses vraies pièces : les planches d'une barricade, les briques d'une percée partent de là où elles étaient, rebondissent,
// roulent sur les morts et restent au sol. Une explosion renvoie en l'air celles qui traînaient là. Rien de tout cela n'arrête ni une balle ni
// un ennemi : la partie n'en sait rien. Le monde où elles tombent est celui des morts (src/goules/commun.ts).
import * as THREE from 'three'
import type { MondeDuJeu } from '../goules/commun.ts'
import type { Debris } from '../goules/monde.ts'
import type { Triplet } from '../goules/chute.ts'
import { APRES_LES_TACHES } from './sang.ts'
import { defaire, type Piece } from './pieces.ts'

/** Ce qui bouge à la fois, et tout ce qui reste au sol : au-delà, les plus anciennes s'arrêtent, puis s'effacent. */
export const [EN_VOL, AU_SOL] = [80, 240]
/** Les plus grandes pièces d'un objet, et pas plus : le reste passe dans la poussière. Quand tout cède à la fois, chacun en jette moins, jamais moins que l'autre nombre. */
const [PAR_OBJET, AU_MOINS] = [22, 4]
/** Au bout de ce temps une pièce s'arrête où elle est (s) : une sur cinq roulerait sans fin sur une arête. */
const DUREE = 7
/** Plus mince que cela (m), une pièce n'a pas de poids et resterait en l'air ; un pan plus large que `PAN` dans ses deux grands sens tiendrait debout comme un mur qu'on traverse. Les deux passent dans la poussière. */
const [MINCE, PAN] = [0.01, 1]
/** Elle tombe ou rebondit encore (m/s) : on ne l'arrête pas là. */
const TOMBE = 0.3
/** Ce que l'explosion arrache au sol, des morceaux de brique plus petits que `GRAVAT` (m). */
const [GRAVATS, GRAVAT] = [9, 0.45]
/** Un objet qui cède moins de tant de secondes après une explosion est soufflé par elle. */
const SOUFFLE = 0.25

interface Lancee {
  piece: Piece
  instance: number
  echelle: THREE.Vector3
  points: Float32Array
  /** Combien de fois on l'a fait basculer. */
  bascules: number
  /** null : elle ne bouge plus. */
  debris: Debris | null
}

/** Ce que ces points couvrent le long de cet axe (m). */
function etendue(points: Float32Array, axe: number) {
  const v = points.filter((_, i) => i % 3 === axe)
  return Math.max(...v) - Math.min(...v)
}
/** Cette pièce tombe et se couche comme une planche ou une brique. */
function volante(points: Float32Array) {
  const [mince, large] = [0, 1, 2].map((axe) => etendue(points, axe)).sort((a, b) => a - b) as [number, number, number]
  return mince >= MINCE && large <= PAN
}

/** `modeles` : tout ce qui peut céder, par son nom ; `gravats` : le modèle dont les plus petites pièces volent aux explosions, s'il en part. */
export function creerDebris(scene: THREE.Object3D, matiere: THREE.Material, modeles: THREE.Mesh[], gravats: string | null, monde: MondeDuJeu) {
  const pieces = new Map(modeles.map((m) => [m.name, defaire(m.geometry, m.scale).filter(({ points }) => volante(points)).sort((a, b) => b.taille - a.taille)]))
  const toutes = [...pieces.values()].flat()
  const lot = new THREE.BatchedMesh(AU_SOL, toutes.reduce((s, p) => s + p.geometrie.getAttribute('position').count, 0), toutes.reduce((s, p) => s + p.geometrie.getIndex()!.count, 0), matiere)
  lot.name = 'debris'
  lot.renderOrder = APRES_LES_TACHES
  lot.frustumCulled = false // chaque pièce est triée à part
  const formes = new Map(toutes.map((p) => [p, lot.addGeometry(p.geometrie)]))
  scene.add(lot)

  /** De la plus ancienne à la plus récente. */
  const lancees: Lancee[] = []
  let derniere: { point: THREE.Vector3; rayon: number; age: number } | null = null
  const [place, tour, vers, matrice, echelle] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Vector3()]
  const h = (etendue: number) => (Math.random() - 0.5) * 2 * etendue

  function effacer(l: Lancee) {
    l.debris?.oter()
    lot.deleteInstance(l.instance)
    lancees.splice(lancees.indexOf(l), 1)
  }
  const tombe = (l: Lancee) => Math.abs(l.debris!.corps.linvel().y) > TOMBE
  /** Une planche tombée tout droit tient en équilibre sur son bout : on la fait basculer, trois fois au plus ; appuyée à un mur, elle y reste. */
  function bascule(l: Lancee) {
    if (l.bascules >= 3 || l.piece.taille < 0.6) return false
    let [bas, haut] = [Infinity, -Infinity]
    for (let i = 0; i < l.points.length; i += 3) {
      const { y } = vers.fromArray(l.points, i).applyQuaternion(tour)
      ;[bas, haut] = [Math.min(bas, y), Math.max(haut, y)]
    }
    if (haut - bas < 0.7 * l.piece.taille) return false
    l.bascules++
    l.debris!.relancer([0, 0, 0])
    // Autour de sa largeur, du côté où elle est mince.
    const [, large] = [0, 1, 2].sort((a, b) => etendue(l.points, a) - etendue(l.points, b))
    l.debris!.corps.setAngvel(vers.set(0, 0, 0).setComponent(large!, 2 + l.bascules).applyQuaternion(tour), true)
    return true
  }
  function arreter(l: Lancee) {
    l.debris!.oter()
    l.debris = null
  }
  /** La lance de cette place ; `deja` : une qui était au sol. */
  function lancer(piece: Piece, ou: THREE.Vector3, sens: THREE.Quaternion, taille: THREE.Vector3, vitesse: Triplet, tourne: number, deja?: Lancee) {
    const enVol = lancees.filter((l) => l.debris)
    // Encore en l'air, la plus ancienne ne s'arrête pas : elle s'efface.
    if (enVol.length >= EN_VOL) (enVol[0]!.debris!.age > 2 && !tombe(enVol[0]!) ? arreter : effacer)(enVol[0]!)
    if (!deja && lancees.length >= AU_SOL) effacer(lancees[0]!)
    const points = deja?.points ?? piece.points.map((v, i) => v * taille.getComponent(i % 3))
    const debris = monde.jeter({ points, position: ou.toArray(), rotation: sens.toArray() as [number, number, number, number], vitesse, tour: [h(tourne), h(tourne), h(tourne)] })
    if (!debris) return // une lame sans épaisseur n'a pas de forme à faire tomber
    if (deja) return void Object.assign(deja, { debris, bascules: 0 })
    const instance = lot.addInstance(formes.get(piece)!)
    lancees.push({ piece, instance, echelle: taille.clone(), points, bascules: 0, debris })
    lot.setMatrixAt(instance, matrice.compose(ou, sens, taille))
  }
  /** La vitesse que l'explosion donne à ce point : plus près, plus fort, et toujours vers le haut. */
  function soufflee(ici: THREE.Vector3, { point, rayon }: { point: THREE.Vector3; rayon: number }): Triplet {
    vers.copy(ici).sub(point).setY(0)
    const loin = ici.distanceTo(point)
    const force = 9 * Math.max(0.15, 1 - loin / (1.5 * rayon))
    vers.setLength(force)
    return [vers.x + h(1.2), 0.75 * force + h(1), vers.z + h(1.2)]
  }

  // Ce qui le portait s'en va : une pièce arrêtée retombe.
  monde.suivre((proche) => {
    for (const l of [...lancees]) {
      if (l.debris) continue
      lot.getMatrixAt(l.instance, matrice).decompose(place, tour, echelle)
      if (proche(place)) lancer(l.piece, place, tour, l.echelle, [0, 0, 0], 0, l)
    }
  })
  return {
    /** Cet objet cède, là où il est, vers le joueur si rien ne l'a soufflé. */
    briser(objet: THREE.Object3D, etat: Parameters<MondeDuJeu['accorder']>[0] & { joueur?: { x: number; z: number } }) {
      monde.accorder(etat) // ses pièces naissent là où il se dressait : il n'y est plus
      objet.updateWorldMatrix(true, true)
      const chacun = Math.floor((EN_VOL - lancees.filter((l) => l.debris).length) / 4)
      objet.traverse((m) => {
        for (const piece of pieces.get(m.name)?.slice(0, Math.min(PAR_OBJET, Math.max(AU_MOINS, chacun))) ?? []) {
          matrice.copy(m.matrixWorld).decompose(place, tour, echelle)
          // Ses points sont déjà en mètres : il ne reste que l'étirement du groupe.
          echelle.divide(m.scale)
          place.copy(piece.centre).multiply(echelle).applyQuaternion(tour).add(vecteurDe(matrice))
          // Un morceau retourné : la pièce garde sa forme à l'endroit, sans quoi sa lumière viendrait de l'autre côté.
          echelle.set(Math.abs(echelle.x), Math.abs(echelle.y), Math.abs(echelle.z))
          const pousse = vers.set((etat.joueur?.x ?? 0) - place.x, 0, (etat.joueur?.z ?? 0) - place.z).setLength(0.5 + 0.35 * Math.max(0, place.y)).toArray()
          lancer(piece, place, tour, echelle, derniere && derniere.age < SOUFFLE ? soufflee(place, derniere) : [pousse[0] + h(0.5), h(0.4), pousse[2] + h(0.5)], derniere && derniere.age < SOUFFLE ? 7 : 1.2)
        }
      })
    },
    /** Une explosion : des gravats partent, et ce qui traînait à portée s'envole. */
    exploser([x, y, z]: Triplet, rayon: number) {
      derniere = { point: new THREE.Vector3(x, y, z), rayon, age: 0 }
      for (const l of [...lancees]) {
        lot.getMatrixAt(l.instance, matrice).decompose(place, tour, echelle)
        if (place.distanceTo(derniere.point) > 1.2 * rayon || !monde.libre([x, y + 0.3, z], [place.x, place.y + 0.2, place.z])) continue
        const vitesse = soufflee(place, derniere)
        if (l.debris) l.debris.relancer(vitesse)
        else lancer(l.piece, place.setY(place.y + 0.05), tour, l.echelle, vitesse, 7, l)
      }
      const petites = pieces.get(gravats ?? '')?.filter((p) => p.taille < GRAVAT) ?? []
      for (let i = 0; i < GRAVATS && petites.length; i++) {
        const angle = (2 * Math.PI * (i + Math.random())) / GRAVATS
        const force = 3 + 5 * Math.random()
        lancer(petites[Math.floor(Math.random() * petites.length)]!, place.set(x + 0.4 * Math.cos(angle), y + 0.25, z + 0.4 * Math.sin(angle)), tour.random(), echelle.setScalar(0.5 + 0.5 * Math.random()), [force * Math.cos(angle), 4 + 4 * Math.random(), force * Math.sin(angle)], 12)
      }
    },
    image(dt: number) {
      if (derniere) derniere.age += dt
      for (const l of [...lancees]) {
        if (!l.debris) continue
        const { corps, age } = l.debris
        lot.setMatrixAt(l.instance, matrice.compose(place.copy(corps.translation()), tour.copy(corps.rotation()), l.echelle))
        if (place.y < -20) effacer(l)
        else if (corps.isSleeping() || (age > DUREE && !tombe(l))) { if (!bascule(l)) arreter(l) }
      }
    },
    vider() {
      for (const l of [...lancees]) effacer(l)
      derniere = null
    },
    compte: () => ({ enVol: lancees.filter((l) => l.debris).length, total: lancees.length }),
  }
}
const vecteur = new THREE.Vector3()
const vecteurDe = (m: THREE.Matrix4) => vecteur.setFromMatrixPosition(m)
export type LesDebris = ReturnType<typeof creerDebris>
