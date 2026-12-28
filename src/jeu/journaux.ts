// Les journaux des dernières parties, tels que le jeu les garde et les exporte (spec E2, « Journal »). Le stockage du navigateur
// est passé par qui appelle : ce n'est qu'une copie de confort, les journaux vivent en mémoire et s'exportent de là.
import type { Journal, JournalVague } from '../partie/journal.ts'

/** Le jeu garde les journaux de ce nombre de parties ; au-delà, les plus anciens sortent. */
export const MAX_JOURNAUX = 50
const CLE = 'canton-journaux'

const CLE_DES_RECORDS = 'canton-records'
/** Le meilleur score de chaque difficulté, par son nom. */
export type Records = Record<string, number>

export function lireRecords(stockage: Stockage): Records {
  try {
    const lus: unknown = JSON.parse(stockage().getItem(CLE_DES_RECORDS) ?? '{}')
    return Object.fromEntries(Object.entries(lus ?? {}).filter(([, score]) => Number.isFinite(score)))
  } catch {
    return {}
  }
}
/** Retient ce score s'il bat celui de sa difficulté, et rend celui d'avant : 0 sans lui. Le navigateur peut refuser : le record tient alors le temps de la page. */
export function rangerRecord(records: Records, difficulte: string, score: number, stockage: Stockage): number {
  const avant = records[difficulte] ?? 0
  if (score <= avant) return avant
  records[difficulte] = score
  try {
    stockage().setItem(CLE_DES_RECORDS, JSON.stringify(records))
  } catch {
    // Le jeu continue.
  }
  return avant
}

/** Ce que seul l'affichage sait d'une vague : les images qu'il a dessinées pendant qu'on la jouait, et celles arrivées en retard. */
export interface Images {
  images: number
  imagesEnRetard: number
}

/** Le journal tel que le jeu le garde et l'exporte : celui de la partie, et ce que l'affichage y ajoute. */
export interface JournalDuJeu extends Journal {
  /** La partie a été suivie d'une relance. */
  relance: boolean
  vagues: (JournalVague & Images)[]
}

/** Le stockage du navigateur. Le demander peut déjà lever une erreur, s'il est refusé. */
type Stockage = () => { getItem(cle: string): string | null; setItem(cle: string, valeur: string): void }

/** Une copie du journal de la partie, avec les images de chaque vague et la relance. */
export function journalDuJeu(journal: Journal, images: Images[], relance: boolean): JournalDuJeu {
  return structuredClone({ ...journal, relance, vagues: journal.vagues.map((vague, rang) => ({ ...vague, ...(images[rang] ?? { images: 0, imagesEnRetard: 0 }) })) })
}

/** Les journaux retenus dans le navigateur ; aucun si le stockage est refusé, vide ou illisible. */
export function lireJournaux(stockage: Stockage): JournalDuJeu[] {
  try {
    const lus: unknown = JSON.parse(stockage().getItem(CLE) ?? '[]')
    // Seul le rang sert au jeu, pour numéroter la partie suivante : le reste n'est que réexporté.
    return Array.isArray(lus) ? lus.filter((journal) => Number.isFinite(journal?.rang)) : []
  } catch {
    return []
  }
}

/**
 * Range ce journal après les précédents, à la place de celui de même rang s'il y est déjà (la même partie, rangée plus tôt),
 * et rend la liste à garder : les 50 dernières parties. Elle est recopiée dans le navigateur ; s'il refuse, elle reste en mémoire.
 */
export function rangerJournal(journaux: JournalDuJeu[], journal: JournalDuJeu, stockage: Stockage): JournalDuJeu[] {
  const gardes = [...journaux.filter((j) => j.rang !== journal.rang), journal].slice(-MAX_JOURNAUX)
  try {
    stockage().setItem(CLE, JSON.stringify(gardes))
  } catch {
    // Stockage refusé ou plein : le jeu continue, les journaux restent exportables jusqu'au rechargement de la page.
  }
  return gardes
}
