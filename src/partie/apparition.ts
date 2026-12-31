// Où apparaît un ennemi (#112, porteur, 2026-12-30) : partout sur leur sol, toujours un mur entre le joueur et lui, et à plus de 20 m au quartier. Logique pure.
import type { Point } from './navigation.ts'

/** Jamais plus près du joueur, en plan (m) ; le village n'a pas cette limite (porteur, 2026-12-31). */
export const AU_MOINS = 20
/** Combien de places se regardent par pas, derrière lui puis devant : voir si l'une est cachée coûte des dizaines de rayons, la recherche s'étale. */
export const ESSAIS_PAR_PAS = 6

/**
 * Une place tirée au sort parmi celles qu'un mur lui cache, où qu'il regarde : derrière lui de préférence, sinon devant ; null : rien de
 * trouvé à ce pas, l'ennemi attend. `libre` : rien n'y est posé ni debout. `vue` : sans mur entre elle et lui.
 */
export function choisirPlace(places: readonly Point[], { x, z, lacet }: { x: number; z: number; lacet: number }, hasard: () => number, libre: (place: Point) => boolean, vue: (place: Point) => boolean, auMoins = AU_MOINS): Point | null {
  const loin = places.filter((p) => Math.hypot(p.x - x, p.z - z) > auMoins)
  const derriere = (p: Point) => -Math.sin(lacet) * (p.x - x) - Math.cos(lacet) * (p.z - z) < 0
  const tirer = (parmi: Point[]) => {
    for (let essais = ESSAIS_PAR_PAS; essais > 0 && parmi.length; essais--) {
      const rang = Math.floor(hasard() * parmi.length)
      const p = parmi[rang]!
      if (libre(p) && !vue(p)) return p
      parmi[rang] = parmi.at(-1)!
      parmi.pop()
    }
    return null
  }
  return tirer(loin.filter(derriere)) ?? tirer(loin.filter((p) => !derriere(p)))
}
