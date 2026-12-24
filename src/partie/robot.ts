// Le robot : il parcourt un circuit en donnant à la partie les mêmes commandes qu'un clavier (ADR 0001).
import { ETAGE } from './arene.ts'
import type { Commandes, Etat } from './partie.ts'

export interface Point {
  x: number
  z: number
  /** Hauteur minimale des pieds pour que le point compte comme atteint (estrade, dalle). */
  pieds?: number
  sprint?: boolean
  saut?: boolean
  /** Pousser vers le point jusqu'à rester immobile ce nombre de pas, puis passer au suivant : sert à buter contre un obstacle. */
  pousser?: number
}

/** Un point non atteint au bout de 10 s est un blocage. */
export const PAS_AVANT_BLOCAGE = 600
const DISTANCE_ATTEINT = 0.4
/** En dessous de ce déplacement par pas, le robot est arrêté par un obstacle. */
const IMMOBILE = 0.001
// La physique pose le joueur au millimètre près : 1 cm de marge sur la hauteur attendue.
const TOLERANCE_PIEDS = 0.01

/** Le circuit du stand de tir : sous les trois travées, chaque mur extérieur, la dalle, la rampe, l'estrade par un saut pris collé. */
export const CIRCUIT: Point[] = [
  { x: -2, z: -6 },
  { x: -2, z: -10 }, // sous les trois travées, d'est en ouest
  { x: -6, z: -10 },
  { x: -10, z: -10 },
  { x: -10, z: -6 },
  { x: -2, z: -6 },
  { x: 0, z: -2 },
  { x: 8, z: -2 },
  { x: 8, z: -10 },
  { x: 8, z: -13, pousser: 66, sprint: true }, // 1 s de sprint arrêté contre le mur nord (60 pas, et 6 de marge)
  { x: 8, z: -6 },
  { x: 10, z: -6 },
  { x: 13, z: -6, pousser: 66, sprint: true }, // mur est
  { x: 10, z: 6 },
  { x: 10, z: 10, pieds: 0.25 }, // la dalle, sans sauter
  { x: 6, z: 10 },
  { x: 6, z: 13, pousser: 66, sprint: true }, // mur sud
  { x: 0, z: 10 },
  { x: -3, z: 10 },
  { x: -10, z: 10, pieds: 1 }, // l'estrade, par la rampe
  { x: -13, z: 10, pousser: 66, sprint: true }, // mur ouest
  { x: -10, z: 6 }, // redescend en marchant dans le vide
  { x: -10, z: 9, pousser: 10 }, // s'arrête contre l'estrade
  { x: -10, z: 10, pieds: 1, saut: true }, // et y monte par un saut
  { x: -3, z: 10 }, // redescend par la rampe
  { x: 0, z: 0 },
]

const ARENE_DEBUT: Point[] = [
  { x: 22, z: 28 }, // milieu de la place
  { x: 6, z: 18 },
  { x: 6, z: 14 }, // porte sud-ouest
  { x: 6, z: 10 }, // halle, au pied de l'escalier A
  { x: 18, z: 10, pieds: ETAGE }, // son palier
  { x: 22, z: 10 },
  { x: 22, z: 14 }, // galerie est de la mezzanine
  { x: 28, z: 14, pieds: ETAGE }, // pont
  { x: 36, z: 10, pieds: ETAGE }, // terrasse
]
const ARENE_PAR_B: Point[] = [
  { x: 42, z: 14 },
  { x: 42, z: 18, pieds: ETAGE }, // palier de l'escalier B
  { x: 30, z: 18 }, // son pied, sur la place
  { x: 28, z: 18 },
  { x: 28, z: 10 }, // débouché de la rue du canal, sous le pont
]
// Le garde-corps ouest de la terrasse, sauté vers la rue du canal.
const ARENE_PAR_LE_GARDE_CORPS: Point[] = [{ x: 28, z: 10, saut: true }]
const ARENE_FIN: Point[] = [
  { x: 22, z: 10 }, // porte est, halle
  { x: 18, z: 14 },
  { x: 18, z: 18 }, // porte sud-est, place
]

/** Le circuit de l'arène, dans l'ordre de la spec E2 (« Robots », « Circuit ») ; au deuxième tour, il quitte la terrasse par-dessus son garde-corps ouest. */
export const circuitArene = (tour: number): Point[] => [...ARENE_DEBUT, ...(tour === 1 ? ARENE_PAR_LE_GARDE_CORPS : ARENE_PAR_B), ...ARENE_FIN]

export interface Robot {
  /** Tours complets du circuit. */
  tours: number
  blocages: number
  /** Les commandes du pas, d'après l'état de la partie. */
  commandes(etat: Etat): Commandes
}

/** @param parcours Le circuit, ou celui de chaque tour (le premier porte le numéro 0). */
export function creerRobot(parcours: Point[] | ((tour: number) => Point[]) = CIRCUIT): Robot {
  const duTour = (tour: number) => (typeof parcours === 'function' ? parcours(tour) : parcours)
  let circuit = duTour(0)
  let indice = 0
  let pasSurLePoint = 0
  let pasImmobile = 0
  let dernier = { x: NaN, z: NaN }
  const suivant = () => {
    pasSurLePoint = pasImmobile = 0
    indice = (indice + 1) % circuit.length
    if (indice === 0) circuit = duTour(++robot.tours)
  }
  const robot: Robot = {
    tours: 0,
    blocages: 0,
    commandes({ joueur }) {
      let point = circuit[indice]!
      const atteint = Math.hypot(point.x - joueur.x, point.z - joueur.z) < DISTANCE_ATTEINT && joueur.pieds >= (point.pieds ?? -Infinity) - TOLERANCE_PIEDS
      if (Math.hypot(joueur.x - dernier.x, joueur.z - dernier.z) < IMMOBILE) pasImmobile++
      dernier = { x: joueur.x, z: joueur.z }
      if (point.pousser ? pasImmobile >= point.pousser : atteint) suivant()
      else if (pasSurLePoint >= PAS_AVANT_BLOCAGE) {
        robot.blocages++
        suivant()
      }
      point = circuit[indice]!
      pasSurLePoint++
      return {
        avant: 1,
        droite: 0,
        lacet: Math.atan2(joueur.x - point.x, joueur.z - point.z),
        tangage: 0,
        sprint: point.sprint ?? false,
        saut: point.saut ?? false,
        tir: false,
        viser: false,
        recharger: false,
        ecourter: false,
        interagir: false,
        prendre: null,
        acheter: null,
      }
    },
  }
  return robot
}
