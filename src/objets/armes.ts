// Les gestes des trois armes : où en est chaque pièce de sa course, à l'instant t du geste. Sans affichage, pour que le jeu puisse s'en servir.
import type { Arme } from './donnees.ts'

export type Geste = 'tir' | 'recharge'
/** Durée de chaque geste, en secondes. */
export const DUREES: Record<string, Record<Geste, number>> = {
  pistolet: { tir: 0.32, recharge: 1.7 },
  chasse: { tir: 0.35, recharge: 2.7 },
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
    mettre('culasse', allerRetour(t, 0.01, 0.05, nom === 'assaut' ? 0.1 : 0.14))
    mettre('chien', allerRetour(t, 0.01, 0.05, 0.3))
    return { course, recul: allerRetour(t, 0, 0.03, nom === 'chasse' ? 0.3 : 0.18), cartouche: null }
  }
  if (nom === 'chasse') {
    // La clef, les canons basculent, deux étuis sortent, deux cartouches entrent, on referme.
    mettre('clef', doux(entre(t, 0.05, 0.2)) * (1 - doux(entre(t, 2.4, 2.6))))
    for (const p of ['canons', 'cartouches']) mettre(p, doux(entre(t, 0.18, 0.55)) * (1 - doux(entre(t, 2.05, 2.45))))
    return { course, recul: 0, cartouche: doux(entre(t, 0.65, 0.95)) * (1 - doux(entre(t, 1.35, 1.8))) }
  }
  const fin = DUREES[nom]!.recharge
  mettre('chargeur', doux(entre(t, 0.1, 0.45)) * (1 - doux(entre(t, 0.8, 1.2))))
  mettre('culasse', allerRetour(t, fin - 0.4, fin - 0.2, fin - 0.05))
  return { course, recul: 0, cartouche: null }
}

/** La main gauche pendant la recharge : 0, à sa place sous l'arme ; 1, sur le chargeur ou les cartouches. */
export const mainGauche = (nom: string, t: number) =>
  nom === 'chasse' ? doux(entre(t, 0.4, 0.65)) * (1 - doux(entre(t, 1.8, 2.1))) : doux(entre(t, 0, 0.14)) * (1 - doux(entre(t, 1.2, 1.4)))
