// Le journal d'une partie (spec E2, « Journal ») : ce que la partie relève d'elle-même, vague par vague, et les mesures du
// cahier § 6 qui se lisent dans les journaux. Des données simples : un journal passe par JSON sans rien perdre.
import type { Article, PointDAchat } from './achats.ts'
import { PAS_SIGNAL } from './ennemis.ts'
import { PAS } from './pas.ts'
import type { SorteDeKit } from './pose.ts'

/** Ce qui casse un objet ou tue un ennemi : une balle ou un coup du joueur, une explosion, le coup d'un ennemi, une balle de tourelle (elle ne casse rien). */
export type Cause = 'balle' | 'coup' | 'explosion' | 'feu' | 'ennemi' | 'tourelle'

/** Une vague du journal : l'intermède qui la précède, où le joueur achète et construit pour elle, puis la vague elle-même. */
export interface JournalVague {
  numero: number
  /** Pas joués pendant la vague, de son début à sa fin ou à la mort du joueur ; 0 tant qu'elle n'a pas commencé. */
  duree: number
  /** Pas entre ses deux derniers ennemis tués ; null tant qu'elle n'est pas finie, et si elle n'avait qu'un ennemi. */
  entreDeuxDerniers: number | null
  achats: { article: Article; point: PointDAchat; prix: number }[]
  /** Ennemis tués par une tourelle : à part, sur tous ceux de la vague. */
  tuesParTourelle: number
  /** Ce que le joueur a posé, réparé (l'arène), démonté et changé de place ; `sorte` : pour une pièce sortie d'un kit, payé avec la commande. */
  constructions: { geste: 'pose' | 'reparation' | 'demontage' | 'deplacement'; sorte?: SorteDeKit; emplacement: string; prix: number }[]
  /** Les barricades détruites, par leur emplacement. */
  detruites: string[]
  /** Les objets cassés (cahier § 5) : chaque cassable détruit et chaque bidon explosé, par son nom, avec ce qui l'a détruit ou allumé. */
  casses: { nom: string; cause: Cause }[]
  /** Chaque coup reçu : ce qu'il retire, et le nombre de pas pendant lesquels son ennemi a donné le signal juste avant. */
  degats: { points: number; signal: number }[]
  /** Ennemis replacés. */
  replacements: number
}

export interface Journal {
  /** Reçus à la création et recopiés tels quels : le rang de la partie dans ce navigateur, sa date, le numéro de version du jeu. */
  rang: number | null
  date: string | null
  version: string | null
  /** De quoi rejouer la partie, avec ses commandes : le décor, le préréglage de difficulté (son nom) et la graine. */
  decor: string | null
  difficulte: string
  graine: number
  score: number
  /** Les accès scellés ouverts, chacun avant cette vague. */
  acces: { nom: string; vague: number }[]
  /** La vague où le joueur est mort ; null tant qu'il vit. */
  vagueDeMort: number | null
  /** La dernière vague est finie, le joueur en vie. */
  victoire: boolean
  /** Pas joués. */
  duree: number
  /** Gains et primes, sans l'argent de départ. */
  argentGagne: number
  argentDepense: number
  /** La part de l'argent dépensé qui est passée en poses et en réparations, de 0 à 1. */
  partConstructions: number
  /** « Tout est acheté » (toutes les armes payantes au moins une fois, les trois atouts) : le numéro de la vague du journal où c'est arrivé, sinon null. */
  toutAchete: number | null
  vagues: JournalVague[]
}

/** La valeur du milieu, ou la moyenne des deux du milieu quand leur nombre est pair ; null sans valeur. */
function mediane(valeurs: number[]): number | null {
  if (valeurs.length === 0) return null
  const triees = valeurs.toSorted((a, b) => a - b)
  const milieu = triees.length >> 1
  return triees.length % 2 ? triees[milieu]! : (triees[milieu - 1]! + triees[milieu]!) / 2
}

/**
 * Les mesures du cahier § 6 qui se lisent « dans le journal, toutes parties » : dégâts reçus sans le signal complet, médiane en
 * secondes du temps entre les deux derniers ennemis tués d'une vague finie, médiane par partie de la part de l'argent dépensé
 * en constructions (parties où rien n'est dépensé mises à part), et parties suivies d'une relance, que seul le jeu note.
 */
export function mesurerJournaux(journaux: (Journal & { relance?: boolean })[]) {
  const vagues = journaux.flatMap((j) => j.vagues)
  const degats = vagues.flatMap((v) => v.degats)
  const ecarts = vagues.flatMap((v) => (v.entreDeuxDerniers === null ? [] : [v.entreDeuxDerniers * PAS]))
  return {
    parties: journaux.length,
    degats: degats.length,
    degatsSansSignal: degats.filter((d) => d.signal < PAS_SIGNAL).length,
    vaguesFinies: ecarts.length,
    entreDeuxDerniers: mediane(ecarts),
    partConstructions: mediane(journaux.filter((j) => j.argentDepense > 0).map((j) => j.partConstructions)),
    relances: journaux.filter((j) => j.relance).length,
  }
}
