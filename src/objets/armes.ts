// Les gestes des trois armes : où en est chaque pièce de sa course, à l'instant t du geste. Sans affichage, pour que le jeu puisse s'en servir.
import type { Arme } from './donnees.ts'

export type Geste = 'tir' | 'recharge'
/** Durée de chaque geste, en secondes. */
export const DUREES: Record<string, Record<Geste, number>> = {
  pistolet: { tir: 0.32, recharge: 1.7 },
  pompe: { tir: 0.95, recharge: 2.8 },
  assaut: { tir: 0.2, recharge: 2.1 },
}
const entre = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
const doux = (k: number) => k * k * (3 - 2 * k)
/** Aller de a à b, retour de b à c. */
const allerRetour = (t: number, a: number, b: number, c: number) => doux(entre(t, a, b)) * (1 - doux(entre(t, b, c)))

/** Part de course (0 : au repos, 1 : au bout) de chaque pièce, et recul de l'arme (0 à 1). `t` en secondes depuis le début du geste. */
export function avancer(nom: string, arme: Arme, geste: Geste, t: number) {
  const course: Record<string, number> = {}
  const pieces = Object.keys(arme.pieces)
  const mettre = (fin: string, k: number) => {
    const p = pieces.find((x) => x.endsWith(`-${fin}`))
    if (p) course[p] = k
  }
  if (geste === 'tir') {
    mettre('detente', allerRetour(t, 0, 0.03, 0.14))
    if (nom === 'pompe') for (const p of ['devant', 'culasse']) mettre(p, allerRetour(t, 0.32, 0.55, 0.85))
    else mettre('culasse', allerRetour(t, 0.01, 0.05, nom === 'assaut' ? 0.1 : 0.14))
    mettre('chien', allerRetour(t, 0.01, 0.05, 0.3))
    return { course, recul: allerRetour(t, 0, 0.03, nom === 'pompe' ? 0.3 : 0.18), cartouche: null }
  }
  if (nom === 'pompe') {
    // Quatre cartouches poussées par-dessous, une à une, puis un coup de pompe.
    const k = Math.floor(t / 0.5)
    const cartouche = k < 4 ? 1 - doux(entre(t - k * 0.5, 0.05, 0.4)) : null
    for (const p of ['devant', 'culasse']) mettre(p, allerRetour(t, 2.15, 2.4, 2.7))
    return { course, recul: 0, cartouche }
  }
  const fin = DUREES[nom]!.recharge
  mettre('chargeur', doux(entre(t, 0.1, 0.45)) * (1 - doux(entre(t, 0.8, 1.2))))
  mettre('culasse', allerRetour(t, fin - 0.4, fin - 0.2, fin - 0.05))
  return { course, recul: 0, cartouche: null }
}
