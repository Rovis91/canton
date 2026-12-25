// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté : les vagues d'un préréglage citent les
// entrées de son décor. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'

export const DECORS = {
  arene: { decor: ARENE, difficultes: DIFFICULTES },
} satisfies Record<string, { decor: Decor; difficultes: Record<NomDifficulte, Difficulte> }>
export type NomDecor = keyof typeof DECORS

/** Le décor où le jeu s'ouvre, et que jouent la simulation et le balayage sans autre consigne. */
export const DECOR_DU_JEU: NomDecor = 'arene'
