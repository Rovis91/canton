// Où apparaît un ennemi (#107, porteur, 2026-12-29) : partout sur leur sol, toujours derrière le joueur et à plus de 20 m. Logique pure.
import type { Point } from './navigation.ts'

/** Jamais plus près du joueur, en plan (m). */
export const AU_MOINS = 20
/** Combien de places devant lui se cherchent par pas : voir si l'une est cachée coûte des dizaines de rayons, la recherche s'étale. */
const ESSAIS_PAR_PAS = 3

/**
 * Une place tirée au sort parmi celles qui sont derrière son regard. S'il n'y en a aucune, une place devant lui, à condition qu'il ne la
 * voie pas ; null : rien pour l'instant, l'ennemi attend. `libre` : rien n'y est posé ni debout.
 */
export function choisirPlace(places: readonly Point[], { x, z, lacet }: { x: number; z: number; lacet: number }, hasard: () => number, libre: (place: Point) => boolean, vue: (place: Point) => boolean): Point | null {
  const loin = places.filter((p) => Math.hypot(p.x - x, p.z - z) > AU_MOINS)
  const derriere = (p: Point) => -Math.sin(lacet) * (p.x - x) - Math.cos(lacet) * (p.z - z) < 0
  const tirer = (parmi: Point[], essais: number, convient: (p: Point) => boolean) => {
    for (; essais > 0 && parmi.length; essais--) {
      const rang = Math.floor(hasard() * parmi.length)
      const p = parmi[rang]!
      if (convient(p)) return p
      parmi[rang] = parmi.at(-1)!
      parmi.pop()
    }
    return null
  }
  return tirer(loin.filter(derriere), Infinity, libre) ?? tirer(loin.filter((p) => !derriere(p)), ESSAIS_PAR_PAS, (p) => libre(p) && !vue(p))
}
