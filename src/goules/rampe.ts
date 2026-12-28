// Celle qui rampe, une jambe en moins (#102) : ses mouvements, écrits ici au chargement pour les os du modèle, sans rien ajouter aux fichiers.
// Chaque pose dit où est le bassin, comment se plie le dos, et où sont les mains ; les bras s'en déduisent, comme dans
// outils/blender/quatre_pattes.py. Axes de la goule : x vers sa gauche, y en haut, z vers l'avant ; mètres d'un corps de 1,66 m.
import * as THREE from 'three'
import type { Repos } from './clips.ts'

type Vecteur = [number, number, number]
interface Pose {
  /** La place du bassin, et de combien il penche, en degrés : 90, à plat ventre. */
  bassin: Vecteur
  /** Les tours du dos et de la tête autour de x, y et z (degrés), chacun porté par l'os d'avant. */
  dos: Record<string, Vecteur>
  /** Où sont les poignets. */
  mains: { g: Vecteur; d: Vecteur }
  /** De combien chaque jambe se plie et s'écarte (0 : tendue derrière). */
  plis: { g: number; d: number }
}
const IPS = 30
/** Images de chaque mouvement. L'allure : deux tractions, une par bras. */
const DUREES = { course: 32, attente: 60, alerte: 30, signal: 12, frappe: 12, touche: 9 }
/** Chaque main porte pendant cette part du cycle, et recule d'autant (m). */
const [PORTE, TRACTION] = [0.55, 0.62]
/** La hauteur du poignet, la main à plat au sol. */
const POIGNET = 0.08

const doux = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c) }
const melange = (a: Pose, b: Pose, k: number): Pose => {
  const v = (x: Vecteur, y: Vecteur) => x.map((c, i) => c + (y[i]! - c) * k) as Vecteur
  return {
    bassin: v(a.bassin, b.bassin),
    dos: Object.fromEntries(Object.keys(a.dos).map((os) => [os, v(a.dos[os]!, b.dos[os]!)])),
    mains: { g: v(a.mains.g, b.mains.g), d: v(a.mains.d, b.mains.d) },
    plis: { g: a.plis.g + (b.plis.g - a.plis.g) * k, d: a.plis.d + (b.plis.d - a.plis.d) * k },
  }
}
const A_TERRE: Pose = {
  bassin: [0, 0.17, -0.22],
  dos: { bassin: [82, 0, 0], ventre: [-12, 0, 0], poitrine: [-12, 0, 0], cou: [-14, 0, 0], tete: [-26, 0, 0], machoire: [12, 0, 0] },
  mains: { g: [0.24, POIGNET, 0.52], d: [-0.22, POIGNET, 0.42] },
  plis: { g: 0.2, d: 0.35 },
}
const avec = (dos: Record<string, Vecteur>, reste: Partial<Pose> = {}): Pose => ({ ...A_TERRE, ...reste, dos: { ...A_TERRE.dos, ...dos } })
/** Dressée sur un bras, l'autre levé haut : c'est ce qui prévient. */
const ARMEE = avec({ ventre: [-22, 0, -8], poitrine: [-24, 0, -14], cou: [-8, 0, 8], tete: [-14, 0, 8], machoire: [34, 0, 0] }, { mains: { g: [0.3, POIGNET, 0.34], d: [-0.36, 0.95, 0.12] } })
const ABATTUE = avec({ ventre: [-10, 0, 8], poitrine: [-8, 0, 12], tete: [-24, 0, -8], machoire: [30, 0, 0] }, { mains: { g: [0.3, POIGNET, 0.36], d: [-0.02, 0.16, 0.86] } })
const DRESSEE = avec({ ventre: [-22, 0, 0], poitrine: [-24, 0, 0], cou: [-8, 0, 0], tete: [-10, 8, 0], machoire: [38, 0, 0] }, { mains: { g: [0.28, POIGNET, 0.32], d: [-0.28, POIGNET, 0.32] } })
const TOUCHEE = avec({ poitrine: [-22, 0, -10], cou: [2, 0, 8], tete: [-12, 14, 6], machoire: [32, 0, 0] })

/** Elle se tire d'un bras, puis de l'autre ; le dos ondule, la jambe qui reste pousse, la tête ne quitte pas sa proie. */
function course(part: number): Pose {
  const [s, c] = [Math.sin(2 * Math.PI * part), Math.cos(2 * Math.PI * part)]
  const main = (cote: number, decale: number): Vecteur => {
    const t = (part + decale) % 1
    const revient = (t - PORTE) / (1 - PORTE)
    const avance = t < PORTE ? 0.5 - t / PORTE : doux(revient) - 0.5
    return [cote * 0.24, POIGNET + (t < PORTE ? 0 : 0.12 * Math.sin(Math.PI * revient)), 0.42 + TRACTION * avance]
  }
  return avec(
    { bassin: [82, 0, 7 * c], ventre: [-12, 0, -7 * c], poitrine: [-12 - 3 * Math.abs(s), 0, -8 * c], cou: [-14, 0, 4 * c], tete: [-26, 4 * s, 4 * c] },
    { bassin: [0.02 * s, 0.17 + 0.012 * Math.abs(s), -0.22], mains: { g: main(1, 0), d: main(-1, 0.5) }, plis: { g: 0.35 + 0.35 * s, d: 0.35 - 0.35 * s } },
  )
}
const POSES: Record<keyof typeof DUREES, (image: number) => Pose> = {
  course: (i) => course(i / DUREES.course),
  attente: (i) => {
    const a = (2 * Math.PI * i) / DUREES.attente
    return avec({ poitrine: [-12 + 2 * Math.sin(2 * a), 0, 0], tete: [-26, 6 * Math.sin(a), 9 * Math.sin(a)] })
  },
  alerte: (i) => melange(A_TERRE, DRESSEE, doux(i / 7) - doux((i - 22) / 8)),
  signal: (i) => melange(A_TERRE, ARMEE, doux(i / 9)),
  frappe: (i) => (i <= 3 ? melange(ARMEE, ABATTUE, doux(i / 3)) : melange(ABATTUE, A_TERRE, doux((i - 4) / 8))),
  touche: (i) => melange(A_TERRE, TOUCHEE, doux(i / 2) - doux((i - 2) / 7)),
}

/** Ses mouvements, pour ce squelette, et la vitesse où ses mains ne glissent pas (m/s). */
export function ramper(repos: Repos): { clips: THREE.AnimationClip[]; vitesse: number } {
  const taille = repos.jambe / 0.79
  const place = (os: string) => repos.place.get(os)!
  const V = (v: Vecteur) => new THREE.Vector3(...v)
  const degres = ([x, y, z]: Vecteur) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...([x, y, z].map((a) => (a * Math.PI) / 180) as Vecteur), 'ZYX'))
  /** Ce qui tourne un os couché au repos de `de` vers cet autre sens, l'avant du corps suivant au mieux. */
  const mener = (de: THREE.Vector3, vers: THREE.Vector3, depart: THREE.Quaternion) => new THREE.Quaternion().setFromUnitVectors(de.clone().applyQuaternion(depart).normalize(), vers.clone().normalize()).multiply(depart)

  /** Le tour de chaque os dans les axes du corps, et la place du bassin. */
  function deplier(pose: Pose) {
    const bassin = V(pose.bassin).multiplyScalar(taille)
    const tours = new Map<string, THREE.Quaternion>()
    const lieux = new Map<string, THREE.Vector3>([['bassin', bassin]])
    for (const os of repos.noms) {
      const parent = repos.parent.get(os)
      const duParent = parent ? tours.get(parent)! : new THREE.Quaternion()
      if (parent) lieux.set(os, place(os).clone().sub(place(parent)).applyQuaternion(duParent).add(lieux.get(parent)!))
      const [membre, c] = os.split('_') as [string, 'g' | 'd' | undefined]
      const cote = c === 'g' ? 1 : -1
      if (membre === 'bras') {
        // Deux os jusqu'au poignet, le coude en dehors.
        const [epaule, avantbras, main] = [lieux.get(os)!, place(`avantbras_${c}`), place(`main_${c}`)]
        const [a, b] = [place(os).distanceTo(avantbras), avantbras.distanceTo(main)]
        const vers = V(pose.mains[c!]).multiplyScalar(taille).sub(epaule)
        const l = Math.min(Math.max(vers.length(), Math.abs(a - b) + 0.02), (a + b) * 0.995)
        vers.normalize()
        const dehors = new THREE.Vector3(cote, 0.35, -0.2)
        dehors.addScaledVector(vers, -dehors.dot(vers)).normalize()
        const k = (a * a + l * l - b * b) / (2 * l)
        const coude = vers.clone().multiplyScalar(k).addScaledVector(dehors, Math.sqrt(Math.max(a * a - k * k, 0)))
        tours.set(os, mener(avantbras.clone().sub(place(os)), coude, duParent))
        tours.set(`avantbras_${c}`, mener(main.clone().sub(avantbras), vers.multiplyScalar(l).sub(coude), tours.get(os)!))
      } else if (membre === 'main') {
        // À plat devant elle, sauf levée : elle prolonge alors l'avant-bras.
        const leve = doux((pose.mains[c!][1] - 0.2) / 0.3)
        const doigts = repos.noms.find((nom) => repos.parent.get(nom) === os)
        const axe = doigts ? place(doigts).clone().sub(place(os)) : place(os).clone().sub(place(`avantbras_${c}`))
        tours.set(os, mener(axe, new THREE.Vector3(0.1 * cote, -0.15, 1), duParent).slerp(duParent, leve))
      } else if (membre === 'cuisse') {
        const pli = pose.plis[c!]
        tours.set(os, mener(place(`jambe_${c}`).clone().sub(place(os)), new THREE.Vector3(cote * (0.1 + 0.6 * pli), -0.08, -1), duParent))
      } else if (membre === 'jambe') tours.set(os, mener(place(`pied_${c}`).clone().sub(place(os)), new THREE.Vector3(cote * (0.1 - 0.3 * pose.plis[c!]), -0.05, -1), duParent))
      // Le dessus du pied traîne par terre.
      else if (membre === 'pied') tours.set(os, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.9).premultiply(duParent))
      else if (!tours.has(os)) tours.set(os, duParent.clone().multiply(degres(pose.dos[os] ?? [0, 0, 0])))
    }
    return { bassin, tours }
  }

  const clips = (Object.keys(DUREES) as (keyof typeof DUREES)[]).map((nom) => {
    const n = DUREES[nom]
    const temps = Array.from({ length: n + 1 }, (_, i) => i / IPS)
    const poses = temps.map((_, i) => deplier(POSES[nom](i)))
    const pistes: THREE.KeyframeTrack[] = [new THREE.VectorKeyframeTrack('bassin.position', temps, poses.flatMap(({ bassin }) => bassin.toArray()))]
    for (const os of repos.noms) {
      const parent = repos.parent.get(os)
      const valeurs = poses.flatMap(({ tours }) => {
        const monde = tours.get(os)!.clone().multiply(repos.tour.get(os)!)
        return (parent ? tours.get(parent)!.clone().multiply(repos.tour.get(parent)!).invert().multiply(monde) : monde).toArray()
      })
      pistes.push(new THREE.QuaternionKeyframeTrack(`${os}.quaternion`, temps, valeurs))
    }
    return new THREE.AnimationClip(nom, n / IPS, pistes)
  })
  return { clips, vitesse: (TRACTION * taille * IPS) / (PORTE * DUREES.course) }
}
