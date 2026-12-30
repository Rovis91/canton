// Les revenants (#102) : une ou deux vagues après sa mort, un ennemi sur vingt se relève là où il est tombé, une seule fois.
// La règle seule : qui, quand, et ce qui prévient. La partie dit si la place est libre ; `src/goules/` montre le corps qui remue.
import type { TypeEnnemi } from './ennemis.ts'
import type { Membre } from './membres.ts'
import { enPas } from './pas.ts'

/** Voulue par le porteur (2026-12-28). */
export const CHANCE = 0.05
/** Combien de vagues plus tard, au plus. */
const PLUS_TARD = 2
/** Dans sa vague : quand il commence à remuer, au plus tôt et au plus tard (s). Avant, si c'est le dernier qu'elle attend. */
export const ATTENTE = [4, 16] as const
/** Combien de temps il remue avant de se relever (s) : c'est ce qui prévient. */
export const EVEIL = 2.5
/** Sa place prise, par le joueur, un ennemi ou une pièce posée, il remue encore tant (s), puis ne reviendra plus : la vague doit finir. */
export const PATIENCE = 8
/** Le temps de se mettre debout (s) : on le touche déjà, il ne fait rien. */
export const LEVER = 2.2

/** Un mort qui reviendra. */
export interface Gisant {
  /** Le numéro (`id`) de l'ennemi mort ; négatif, un mort couché là dès le début. */
  ennemi: number
  type: TypeEnnemi
  x: number
  z: number
  pieds: number
  perdus: readonly Membre[]
  /** Depuis combien de pas il remue ; 0 : il a l'air mort. */
  eveil: number
}

export function creerRevenants(hasard: () => number, derniere: number, chance = CHANCE) {
  let gisants: (Gisant & { vague: number; delai: number })[] = []
  return {
    /** Des morts couchés là dès le début : ils se relèvent l'un après l'autre au début de cette vague. */
    coucher(morts: Omit<Gisant, 'eveil'>[], vague: number) {
      gisants.push(...morts.map((mort, i) => ({ ...mort, eveil: 0, vague, delai: enPas(1 + i) })))
    },
    /** Un ennemi vient de mourir pendant cette vague. Rend vrai s'il reviendra : jamais sans tête ni en morceaux (`jamais`), ni le boss, ni un chien, ni après la dernière vague, ni qui est déjà revenu. */
    tomber({ ennemi, type, x, z, pieds, perdus }: Omit<Gisant, 'eveil'>, vague: number, jamais: boolean): boolean {
      const [tire, plusTard, delai] = [hasard(), 1 + Math.floor(hasard() * PLUS_TARD), ATTENTE[0] + (ATTENTE[1] - ATTENTE[0]) * hasard()]
      if (jamais || type === 'boss' || type === 'chien' || tire >= chance || vague + plusTard > derniere) return false
      gisants.push({ ennemi, type, x, z, pieds, perdus, eveil: 0, vague: vague + plusTard, delai: enPas(delai) })
      return true
    },
    /** Un pas de cette vague. `seuls` : elle n'attend plus qu'eux. `relever` le remet en jeu, ou rend faux si sa place est prise. */
    avancer(vague: number, seuls: boolean, relever: (gisant: Gisant) => boolean) {
      gisants = gisants.filter((g) => {
        if (g.vague !== vague || (!g.eveil && !seuls && --g.delai > 0)) return true
        if (++g.eveil <= enPas(EVEIL)) return true
        return !relever(g) && g.eveil <= enPas(EVEIL + PATIENCE)
      })
    },
    /** Ceux que cette vague attend encore. */
    enAttente: (vague: number) => gisants.filter((g) => g.vague === vague).length,
    etat: (): Gisant[] => gisants.map(({ ennemi, type, x, z, pieds, perdus, eveil }) => ({ ennemi, type, x, z, pieds, perdus, eveil })),
  }
}
