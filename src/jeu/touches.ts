// Table des touches, lues par position physique (KeyboardEvent.code) : ZQSD sur un clavier français,
// WASD sur un clavier américain. Jamais KeyboardEvent.key.
// https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code

export type Action = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'sprint' | 'saut' | 'recharger' | 'ecourter'

/** Touches tenues. */
export const TOUCHES: Record<string, Action> = {
  KeyW: 'avancer',
  KeyS: 'reculer',
  KeyA: 'gauche',
  KeyD: 'droite',
  ShiftLeft: 'sprint',
  Space: 'saut',
  KeyR: 'recharger',
  KeyF: 'ecourter',
}

/** Commandes du clavier d'après les codes des touches tenues. */
export function commandesClavier(tenues: ReadonlySet<string>) {
  const tenue = (action: Action) => [...tenues].some((code) => TOUCHES[code] === action)
  return {
    avant: Number(tenue('avancer')) - Number(tenue('reculer')),
    droite: Number(tenue('droite')) - Number(tenue('gauche')),
    sprint: tenue('sprint'),
    saut: tenue('saut'),
    recharger: tenue('recharger'),
    ecourter: tenue('ecourter'),
  }
}

export interface Vue {
  lacet: number
  tangage: number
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
