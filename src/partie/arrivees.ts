// Pour les essais seulement : des points de départ dans les deux décors, et de quoi imposer où la vague arrive quand l'essai porte sur
// autre chose. La vraie règle est dans apparition.ts, essayée par apparition.test.ts.
import { afterEach } from 'vitest'
import type * as Apparition from './apparition.ts'
import { ETAGE } from './arene.ts'
import type { Depart, TypeEnnemi } from './ennemis.ts'

interface Lieu {
  x: number
  z: number
  pieds: number
}
const lieux = (...l: [number, number, number][]): Lieu[] => l.map(([x, z, pieds]) => ({ x, z, pieds }))

/** Des points du quartier, à tous ses bords et à l'étage : d'où partent les ennemis des essais. */
export const COINS_DU_QUARTIER = lieux([7, 10, 0], [113, 10, 0], [11, 73, 0], [65, 111, 0], [108, 93, 0], [108, 42.5, 0], [8, 52, 4.5], [9, 36, 0], [13, 105, 0], [87, 110, 0], [104, 80, 0], [99.6, 71.5, 4.5])
/** De même dans l'arène : rue du canal, ouest et sud de la place, halle, mezzanine. */
export const COINS_DE_L_ARENE = lieux([28, 10, 0], [2, 28, 0], [22, 38, 0], [6, 2, 0], [2, 8, ETAGE])

const NEUF = [0, -1.5, 1.5].flatMap((dx) => [0, -1.5, 1.5].map((dz) => [dx, dz] as const))
/** Ces ennemis, répartis tour à tour entre ces lieux, neuf places à chacun. */
export const repartir = (lieux: Lieu[], types: TypeEnnemi[]): Depart[] =>
  types.map((type, i) => {
    const { x, z, pieds } = lieux[i % lieux.length]!
    const [dx, dz] = NEUF[Math.floor(i / lieux.length) % NEUF.length]!
    return { type, x: x + dx, z: z + dz, pieds }
  })

let ici: Lieu[] | null = null
/** Jusqu'à la fin de l'essai, les ennemis des vagues arrivent là, à la première des places libres. */
export const arriverPar = (...lieux: Lieu[]) => void (ici = lieux)
afterEach(() => void (ici = null))

/** À passer à `vi.mock('./apparition.ts', …)` : la vraie règle, sauf après `arriverPar`. */
export const imposer = (vrai: typeof Apparition): typeof Apparition => ({
  ...vrai,
  choisirPlace: (places, joueur, hasard, libre, vue, auMoins) =>
    ici ? (ici.flatMap(({ x, z, pieds }) => NEUF.map(([dx, dz]) => ({ x: x + dx, y: pieds, z: z + dz }))).find((p) => Math.hypot(p.x - joueur.x, p.z - joueur.z) > 1.2 && libre(p)) ?? null) : vrai.choisirPlace(places, joueur, hasard, libre, vue, auMoins),
})
