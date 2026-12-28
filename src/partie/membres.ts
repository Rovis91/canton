// Les membres qu'un ennemi perd sans en mourir (#102) : lequel, à combien de dégâts, et ce qu'il peut encore faire. Logique pure.
// L'image est dans src/goules/membres.ts. Toutes les valeurs sont de sensation.
import type { Zone } from './zones.ts'

export type Membre = 'bras_g' | 'bras_d' | 'jambe_g' | 'jambe_d'
/** Un membre part quand les coups reçus à ces bras, ou à ces jambes, ont retiré cette part de sa vie de départ, et qu'il lui en reste. Une explosion doit la retirer d'un seul coup. */
export const PART_ARRACHE = 0.4
/** Le temps (s) de tomber, ou d'encaisser : il n'avance ni ne frappe. */
export const SONNE = 0.6
/** Ce que fait encore son coup, avec un seul bras. */
export const UN_SEUL_BRAS = 0.6
/** À terre, il garde cette part de son allure, jamais moins que tant (m/s) : une vague finit toujours. Son bras tendu porte aussi loin que debout. */
export const RAMPER = { part: 0.35, auMoins: 1.2, hauteur: 0.65 }

/** Il n'a plus qu'une jambe : il rampe. */
export const rampe = ({ perdus }: { perdus?: readonly Membre[] }) => !!perdus?.some((m) => m.startsWith('jambe'))
/** Ce qui reste de ses dégâts. */
export const partDuCoup = (perdus: readonly Membre[]) => (perdus.some((m) => m.startsWith('bras')) ? UN_SEUL_BRAS : 1)

/** Le membre que ce coup lui arrache, ou null : un bras et une jambe au plus. `subis` : ce que cette zone a déjà pris, ce coup compris ; `cote` : positif, touché à sa gauche. */
export function perd(perdus: readonly Membre[], zone: Zone, subis: number, vieDeDepart: number, cote: number): Membre | null {
  const quoi = zone === 'bras' ? 'bras' : zone === 'jambes' ? 'jambe' : null
  if (!quoi || subis < PART_ARRACHE * vieDeDepart || perdus.some((m) => m.startsWith(quoi))) return null
  return `${quoi}_${cote >= 0 ? 'g' : 'd'}`
}
