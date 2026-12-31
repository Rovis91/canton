// La mort du joueur, vue par ses yeux (#83) : la partie est arrêtée, seule la caméra tombe, puis vient l'écran de fin.
import type { Etat } from '../partie/partie.ts'
import type { Vue } from './touches.ts'

/** Secondes depuis la mort : la vue touche le sol, l'image commence à s'assombrir, l'écran de fin s'affiche. */
export const CHUTE = { auSol: 0.8, noir: 1.2, ecran: 2 }
/** Les yeux au sol, couché sur le côté, le regard un peu relevé vers les goules. */
const COUCHE = { yeux: 0.25, roulis: 1.25, tangage: 0.12 }

/** Ce qui se montre de la partie arrêtée : le dernier pas ne se rejoue pas à chaque image (une goule touchée, une pièce frappée), et ni papier de commande ni pièce en main ne cachent la chute. */
export const figer = (etat: Etat): Etat => ({
  ...etat,
  liste: null,
  apercu: null,
  ennemis: etat.ennemis.map((e) => ({ ...e, touche: false })),
  emplacements: etat.emplacements.map((e) => ({ ...e, touche: false })),
})

/** À plusieurs, à terre (#124) : la vue tombe presque au sol et se penche, `p` de 0 à 1 ; elle se relève de même. */
export const aTerre = (p: number, { lacet, tangage }: Vue, yeux: number): Vue => ({ lacet, tangage, roulis: 0.28 * p, baisse: Math.max(0, yeux - 0.45) * p })

const part = (t: number, de: number, a: number) => Math.max(0, Math.min(1, (t - de) / (a - de)))

/** Ce que voit le joueur `depuis` secondes après sa mort, lui qui regardait `vue`, les yeux à cette hauteur : la caméra baissée de `baisse` mètres, et le noir de 0 à 1. */
export function tomber(depuis: number, { lacet, tangage }: Vue, yeux: number): { vue: Vue; noir: number } {
  // Il s'effondre de plus en plus vite, comme ce qui tombe.
  const p = part(depuis, 0, CHUTE.auSol) ** 2
  return {
    vue: { lacet, tangage: tangage + (COUCHE.tangage - tangage) * p, roulis: COUCHE.roulis * p, baisse: (yeux - COUCHE.yeux) * p },
    noir: part(depuis, CHUTE.noir, CHUTE.ecran),
  }
}
