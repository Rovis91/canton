// Le filet du pêcheur, et le grappin du boss, qui se lance du même bras : ses deux gestes selon le temps passé, et où est son filet pendant ce temps. Une fois lancé : `toile.ts`.
import { FILET } from '../partie/filet.ts'

/** Où est le filet qu'il porte ; `rien` : il l'a lancé. */
export type Porte = 'epaule' | 'main' | 'rien'

/** Dans son mouvement `reprise`, à 30 images par seconde (outils/blender/lanceur.py) : le filet part, il l'a ramené dans sa main, il le remet sur l'épaule. */
const [LANCE, NOUE, EPAULE] = [12, 68, 102].map((image) => image / 30) as [number, number, number]
/** Le bras part tant de secondes avant que la partie ne lâche le filet : les deux se quittent ensemble. */
const ELAN = 0.2

/** Ce qu'il fait `t` secondes après le début de ce geste : le mouvement, l'instant où y entrer, sa cadence, et où est son filet. `balance` : combien de secondes il balance avant de lancer. */
export function auFilet(geste: 'balance' | 'reprise', t: number, balance: number = FILET.balance): { nom: 'balance' | 'reprise'; depuis: number; cadence: number; filet: Porte } {
  const avant = balance - ELAN
  if (geste === 'balance' && t < avant) return { nom: 'balance', depuis: (t * FILET.balance) / avant, cadence: FILET.balance / avant, filet: 'main' }
  if (geste === 'balance') return { nom: 'reprise', depuis: ((t - avant) * LANCE) / ELAN, cadence: LANCE / ELAN, filet: 'main' }
  const la = LANCE + t
  return { nom: 'reprise', depuis: la, cadence: 1, filet: la < NOUE ? 'rien' : la < EPAULE ? 'main' : 'epaule' }
}
/** Secondes qu'il met à ramener le filet du sol à sa main. */
export const RAMENE = NOUE - LANCE
/** La cadence de sa reprise quand son filet a pris le joueur : il tire sur une corde ou une chaîne tendue, sans rien ramener ; puis, le joueur libre, il se dépêche. */
export const PRIS = { tient: 0.1, libre: 2 }
