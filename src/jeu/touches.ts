// Table des touches, lues par position physique (KeyboardEvent.code) : ZQSD sur un clavier français,
// WASD sur un clavier américain. Jamais KeyboardEvent.key.
// https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code

import { SORTES, type SorteDeKit } from '../partie/pose.ts'

export type Action = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'sprint' | 'saut' | 'accroupi' | 'recharger' | 'frapper' | 'interagir' | 'demonter'

/** Touches tenues. */
export const TOUCHES: Record<string, Action> = {
  KeyW: 'avancer',
  KeyS: 'reculer',
  KeyA: 'gauche',
  KeyD: 'droite',
  ShiftLeft: 'sprint',
  Space: 'saut',
  // Le choix du porteur : avec W, sur un clavier américain, il ferme l'onglet, d'où la confirmation de main.ts.
  ControlLeft: 'accroupi',
  KeyR: 'recharger',
  KeyF: 'frapper',
  KeyE: 'interagir',
  KeyX: 'demonter',
}

/** Les chiffres du haut du clavier, par position : la touche « 1 » a le rang 0. */
export const CHIFFRES: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9 }

/**
 * Ce que demande une touche chiffre, d'après son rang : tant que la liste d'un point d'achat est affichée, acheter l'article
 * de ce rang ; sinon, prendre en main l'arme de ce rang. Sans touche (null), rien.
 */
export function commandeChiffre(rang: number | null, listeAffichee: boolean) {
  return { acheter: listeAffichee ? rang : null, prendre: listeAffichee ? null : rang }
}

/** Le rang de l'arme que donne un cran de molette : la suivante des armes portées vers le bas (cran 1), la précédente vers le haut (-1), en boucle. */
export const rangDeMolette = (enMain: number, portees: number, cran: number) => (enMain + cran + portees) % portees

/** Ce que B met en main : le kit suivant parmi ceux qu'on porte, puis rien. Sans aucun kit, la barricade, pour lire ce qui manque. */
export function kitSuivant(enMain: SorteDeKit | null, portes: Record<SorteDeKit, number>): SorteDeKit | null {
  const sortes = SORTES.filter((sorte) => portes[sorte] > 0)
  return (sortes.length || enMain ? sortes : SORTES).slice(enMain ? sortes.indexOf(enMain) + 1 : 0)[0] ?? null
}

/** Un cran de molette, une pièce en main. */
const CRAN = Math.PI / 12

/** L'orientation de la barricade en main : de face pour le joueur, au cran près, tournée de `crans` ; deux pièces s'alignent donc entre elles et avec les murs. */
export const lacetDePose = (vue: number, crans: number) => (Math.round(vue / CRAN) + crans) * CRAN

/** Commandes du clavier d'après les codes des touches tenues. */
export function commandesClavier(tenues: ReadonlySet<string>) {
  const tenue = (action: Action) => [...tenues].some((code) => TOUCHES[code] === action)
  return {
    avant: Number(tenue('avancer')) - Number(tenue('reculer')),
    droite: Number(tenue('droite')) - Number(tenue('gauche')),
    sprint: tenue('sprint'),
    saut: tenue('saut'),
    accroupi: tenue('accroupi'),
    recharger: tenue('recharger'),
    frapper: tenue('frapper'),
    interagir: tenue('interagir'),
    demonter: tenue('demonter'),
  }
}

export interface Vue {
  lacet: number
  tangage: number
  /** La tête penchée, en radians : au bout du câble et à la mort. */
  roulis?: number
  /** De combien les yeux descendent, en mètres : à la mort (mort.ts). */
  baisse?: number
}

// Radians par pixel de souris à la sensibilité 1 (spec E1).
const RADIANS_PAR_PIXEL = 0.002
const TANGAGE_MAX = Math.PI / 2 - 0.01

/** Nouvelle orientation de la vue après un mouvement de souris, en pixels. */
export function tourner(vue: Vue, mouvementX: number, mouvementY: number, sensibilite: number): Vue {
  const pas = RADIANS_PAR_PIXEL * sensibilite
  return {
    lacet: vue.lacet - mouvementX * pas,
    tangage: Math.max(-TANGAGE_MAX, Math.min(TANGAGE_MAX, vue.tangage - mouvementY * pas)),
  }
}
