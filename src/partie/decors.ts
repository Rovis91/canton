// Les décors où le jeu se joue, par leur nom, chacun avec ses préréglages de difficulté : les vagues d'un préréglage citent les
// entrées de son décor. C'est le seul fichier qui nomme les décors : le jeu, la mesure, la simulation et le balayage lisent ici.
import { ARENE } from './arene.ts'
import type { Decor } from './decor.ts'
import { DIFFICULTES, type Difficulte, type NomDifficulte } from './difficulte.ts'
import { XIGUAN } from './xiguan.ts'

// Les entrées du quartier par leur rang (xiguan.ts) : 0 quai ouest, 1 quai est, 2 cour, 3 sud de la place, 4 rue de l'auberge,
// 5 ruelle de la halle aux poissons, 6 logements hauts. Chaque entrée de l'arène a la sienne dans le quartier : les premières
// vagues viennent des deux bouts du quai, où le joueur arrive ; une vague qui prenait les cinq entrées de l'arène prend aussi
// les deux de la place.
// shortcut: les vagues du quartier sont celles de l'arène, entrées changées ; à régler par la simulation de référence du quartier.
const DU_QUARTIER = [5, 0, 1, 2, 6]
const vaguesDuQuartier = (difficulte: Difficulte): Difficulte => ({
  ...difficulte,
  vagues: difficulte.vagues.map((vague) => ({ ...vague, entrees: [...vague.entrees.map((rang) => DU_QUARTIER[rang]!), ...(vague.entrees.length === 5 ? [3, 4] : [])] })),
})

export const DECORS = {
  arene: { decor: ARENE, difficultes: DIFFICULTES },
  xiguan: { decor: XIGUAN, difficultes: { A: vaguesDuQuartier(DIFFICULTES.A), B: vaguesDuQuartier(DIFFICULTES.B), C: vaguesDuQuartier(DIFFICULTES.C) } },
} satisfies Record<string, { decor: Decor; difficultes: Record<NomDifficulte, Difficulte> }>
export type NomDecor = keyof typeof DECORS

/** Le décor où le jeu s'ouvre. */
export const DECOR_DU_JEU: NomDecor = 'xiguan'
/** Le décor que jouent la simulation et le balayage sans autre consigne. shortcut: l'arène, tant que les robots ne connaissent pas le quartier. */
export const DECOR_DES_OUTILS: NomDecor = 'arene'
