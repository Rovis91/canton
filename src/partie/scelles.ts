// Les accès scellés (#103) : des bouches d'égout et des portes que le joueur ouvre entre deux vagues, sans retour. Chacun ajoute des ennemis à chaque vague, qui arrivent comme les autres, multiplie le score, et donne des matériaux.
import { creerForcage } from './caisses.ts'
import type { Decor, Scelle } from './decor.ts'

/** Ce que change chaque accès ouvert. Fixés par le porteur : les ennemis en plus, 10 % de ceux de la vague. Valeurs de départ, à régler en jouant : la part ajoutée au score, les matériaux de chaque sorte donnés à l'ouverture. */
export const ACCES = { ennemis: 0.1, score: 0.25, materiaux: 3 }

export type AccesScelle = Pick<Scelle, 'sorte' | 'volume'> & { nom: string; ouvert: boolean; /** Où en est celui qui l'ouvre, de 0 à 1. */ force: number }

export function creerAcces(scelles: Decor['scelles'] = {}) {
  const etat: AccesScelle[] = Object.entries(scelles).map(([nom, { sorte, volume }]) => ({ nom, sorte, volume, ouvert: false, force: 0 }))
  return {
    etat,
    // Une porte a un dos, contre son mur ; une bouche d'égout s'ouvre de tous les côtés.
    ...creerForcage(etat, (a) => a.ouvert, (a) => (a.ouvert = true), (a) => a.sorte === 'porte'),
  }
}
