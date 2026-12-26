// Table des touches, lues par position physique (KeyboardEvent.code) : ZQSD sur un clavier français,
// WASD sur un clavier américain. Jamais KeyboardEvent.key.
// https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code

export type Action = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'sprint' | 'saut' | 'recharger' | 'frapper' | 'interagir'

/** Touches tenues. */
export const TOUCHES: Record<string, Action> = {
  KeyW: 'avancer',
  KeyS: 'reculer',
  KeyA: 'gauche',
  KeyD: 'droite',
  ShiftLeft: 'sprint',
  Space: 'saut',
  KeyR: 'recharger',
  KeyF: 'frapper',
  KeyE: 'interagir',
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

/**
 * Devant le panier, la souris tient le ticket au lieu de l'arme : la molette change de ligne, clic gauche ajoute, clic droit enlève,
 * E paie. Une touche chiffre ajoute l'article de son rang et y amène la ligne choisie.
 */
export function commandeDuTicket(choisi: number, articles: number, { cran, chiffre, ajoute, enleve, paie }: { cran: number; chiffre: number | null; ajoute: boolean; enleve: boolean; paie: boolean }) {
  const ligne = chiffre !== null && chiffre < articles ? chiffre : (choisi + cran + articles) % articles
  return { choisi: ligne, commandes: { acheter: ajoute || ligne === chiffre ? ligne : null, retirer: enleve ? ligne : null, valider: paie, prendre: null, tir: false, viser: false, interagir: false } }
}

/** Le rang de l'arme que donne un cran de molette : la suivante des armes portées vers le bas (cran 1), la précédente vers le haut (-1), en boucle. */
export const rangDeMolette = (enMain: number, portees: number, cran: number) => (enMain + cran + portees) % portees

/** Commandes du clavier d'après les codes des touches tenues. */
export function commandesClavier(tenues: ReadonlySet<string>) {
  const tenue = (action: Action) => [...tenues].some((code) => TOUCHES[code] === action)
  return {
    avant: Number(tenue('avancer')) - Number(tenue('reculer')),
    droite: Number(tenue('droite')) - Number(tenue('gauche')),
    sprint: tenue('sprint'),
    saut: tenue('saut'),
    recharger: tenue('recharger'),
    frapper: tenue('frapper'),
    interagir: tenue('interagir'),
  }
}

export interface Vue {
  lacet: number
  tangage: number
  /** La tête penchée, en radians : seulement au bout du câble. */
  roulis?: number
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
