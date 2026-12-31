// La pièce que le joueur a en main, prête à poser : B la sort, puis passe à la suivante ; X prend la tourelle qu'il regarde ; la molette la tourne ; un clic la pose.
import { KITS } from '../partie/construction.ts'
import type { Commandes, Etat } from '../partie/partie.ts'
import { SORTES, type SorteDeKit } from '../partie/pose.ts'
import { kitSuivant, lacetDePose } from './touches.ts'

/** Ce que le joueur vient de faire. `ranger` : clic droit, ou la commande ouverte. */
export interface GestesDePose {
  sortir: boolean
  deplacer: boolean
  ranger: boolean
  clic: boolean
  /** Le cran de molette : -1, 0 ou 1. */
  molette: number
  lacet: number
}
type Vu = Pick<Etat, 'apercu' | 'demontage' | 'emplacements' | (typeof KITS)[SorteDeKit]>

/** Les kits portés, par sorte. */
export const kitsPortes = (etat: Vu) => Object.fromEntries(SORTES.map((sorte) => [sorte, etat[KITS[sorte]]])) as Record<SorteDeKit, number>

/** @param enRetard Chez un invité : l'état répond au geste quelques pas plus tard. */
export function creerPieceEnMain(enRetard: boolean) {
  let piece: {
    crans: number
    sorte: SorteDeKit
    /** La tourelle debout qu'il change de place. */
    deplace?: string
    /** Son aperçu est déjà venu. */
    vue?: boolean
    /** Il en portait un kit, ou il a cliqué : sans kit, elle n'a plus rien à dire. */
    servie?: boolean
  } | null = null
  return {
    /** Il a une pièce en main : l'arme est rangée. */
    get tenue() {
      return piece !== null
    },
    ranger() {
      piece = null
    },
    /** Avant un pas : ce que la partie doit savoir de la pièce. `rangee` : ce geste-ci vient de la ranger. */
    demander({ sortir, deplacer, ranger, clic, molette, lacet }: GestesDePose, etat: Vu): Pick<Commandes, 'apercu' | 'poser'> & { rangee: boolean } {
      if (sortir) {
        const sorte = piece?.deplace ? null : kitSuivant(piece?.sorte ?? null, kitsPortes(etat))
        piece = sorte && { crans: piece?.crans ?? 0, sorte }
      }
      // La vraie tourelle reste à sa place jusqu'au clic.
      if (deplacer && !piece && etat.demontage?.sorte === 'tourelle') piece = { crans: 0, sorte: 'tourelle', deplace: etat.demontage.emplacement }
      if (!piece) return { apercu: null, poser: false, rangee: false }
      if (ranger) {
        piece = null
        return { apercu: null, poser: false, rangee: true }
      }
      piece.crans += molette
      piece.servie ||= clic || etat[KITS[piece.sorte]] > 0
      return { apercu: { lacet: lacetDePose(lacet, piece.crans), sorte: piece.sorte, deplace: piece.deplace }, poser: clic, rangee: false }
    },
    /**
     * Après un pas : plus rien en main une fois le dernier kit posé, ou la tourelle à sa nouvelle place ou détruite entre-temps.
     * Chez un invité, la pièce reste en main jusqu'à la réponse de l'hôte, qui a le dernier mot.
     * Sortie sans aucun kit, elle y reste jusqu'au clic : c'est elle qui fait lire ce qui manque.
     */
    accorder(etat: Vu) {
      if (!piece) return
      const { deplace, sorte } = piece
      if (deplace === undefined) {
        if (piece.servie && etat[KITS[sorte]] === 0) piece = null
        return
      }
      if (etat.apercu?.deplace === deplace) piece.vue = true
      if (etat.apercu) return
      const debout = etat.emplacements.some((e) => e.nom === deplace && e.solidite > 0)
      if (piece.vue || !enRetard || !debout) piece = null
    },
  }
}
