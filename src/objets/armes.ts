// Les gestes des armes : où en est chaque pièce de sa course, à l'instant t du geste. Sans affichage, pour que le jeu puisse s'en servir.
import type { Arme, Trio } from './donnees.ts'

export type Geste = 'tir' | 'recharge'
/** Durée de chaque geste, en secondes. */
export const DUREES: Record<string, Record<Geste, number>> = {
  pistolet: { tir: 0.32, recharge: 1.7 },
  // Chaque pistolet a fini son geste quand son tour revient, même à la cadence la plus vive (0,16 s) : rien ne saute.
  paire: { tir: 0.16, recharge: 2 },
  chasse: { tir: 0.35, recharge: 2.7 },
  assaut: { tir: 0.2, recharge: 2.1 },
  sulfateuse: { tir: 0.2, recharge: 3.2 },
  // Le coup part, puis la main ouvre et referme la culasse.
  precision: { tir: 0.9, recharge: 2.2 },
}
/** Le plateau de la sulfateuse, lourd, se change plus lentement qu'un chargeur. */
const lenteur = (nom: string) => (nom === 'sulfateuse' ? 1.7 : 1)
const entre = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
export const doux = (k: number) => k * k * (3 - 2 * k)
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
    if (nom === 'precision') mettre('culasse', allerRetour(t, 0.3, 0.52, 0.8))
    else mettre('culasse', allerRetour(t, 0.01, 0.05, nom === 'assaut' ? 0.1 : nom === 'sulfateuse' ? 0.08 : 0.14))
    mettre('chien', allerRetour(t, 0.01, 0.05, nom === 'paire' ? 0.15 : 0.3))
    return { course, recul: allerRetour(t, 0, 0.03, nom === 'chasse' || nom === 'precision' ? 0.3 : nom === 'paire' ? 0.16 : 0.18), cartouche: null }
  }
  if (nom === 'paire') {
    // La culasse reste ouverte jusqu'au retour, puis claque ; le chargeur neuf entre hors champ, à la ceinture.
    mettre('culasse', doux(entre(t, 0.1, 0.18)) * (1 - entre(t, 1.55, 1.59)))
    mettre('chargeur', t < CEINTURE ? doux(entre(t, 0.2, 0.3)) : 0)
    return { course, recul: 0.5 * allerRetour(t, 1.55, 1.6, 1.8), cartouche: null }
  }
  if (nom === 'chasse') {
    // La clef, les canons basculent, deux étuis sortent, deux cartouches entrent, on referme.
    mettre('clef', doux(entre(t, 0.05, 0.2)) * (1 - doux(entre(t, 2.4, 2.6))))
    for (const p of ['canons', 'cartouches']) mettre(p, doux(entre(t, 0.18, 0.55)) * (1 - doux(entre(t, 2.05, 2.45))))
    return { course, recul: 0, cartouche: doux(entre(t, 0.65, 0.95)) * (1 - doux(entre(t, 1.35, 1.8))) }
  }
  const fin = DUREES[nom]!.recharge
  const l = t / lenteur(nom)
  mettre('chargeur', doux(entre(l, 0.1, 0.45)) * (1 - doux(entre(l, 0.8, 1.2))))
  mettre('culasse', allerRetour(t, fin - 0.4, fin - 0.2, fin - 0.05))
  return { course, recul: 0, cartouche: null }
}

/** L'instant où les chargeurs neufs entrent, les deux pistolets au plus bas. */
const CEINTURE = 0.95
/** Le pistolet gauche fait chaque geste de la recharge un peu après le droit, et finit avec la partie. */
export const RETARD = 0.18
/** Un des deux pistolets pendant la recharge : canon levé (0 à 1), descendu à la ceinture (0 à 1), et chute du chargeur vide, en mètres. */
export const rechargerPaire = (t: number) => ({
  leve: doux(entre(t, 0, 0.22)) * (1 - doux(entre(t, 1.1, 1.5))),
  baisse: doux(entre(t, 0.55, 0.85)) * (1 - doux(entre(t, 1.05, 1.45))),
  chute: t < CEINTURE ? 4.9 * Math.max(0, t - 0.28) ** 2 : 0,
})
/** La sortie de la paire (0 à 1) : le droit monte, puis le gauche, qui tourne le poignet et le remet droit. */
export const sortirPaire = (sortie: number, gauche: boolean) => ({
  monte: doux(gauche ? entre(sortie, 0.3, 0.75) : entre(sortie, 0, 0.5)),
  poignet: gauche ? allerRetour(sortie, 0.4, 0.7, 1) : 0,
})

/** La main gauche pendant la recharge : 0, à sa place sous l'arme ; 1, sur le chargeur ou les cartouches. */
export const mainGauche = (nom: string, t: number) =>
  nom === 'chasse' ? doux(entre(t, 0.4, 0.65)) * (1 - doux(entre(t, 1.8, 2.1))) : doux(entre(t / lenteur(nom), 0, 0.14)) * (1 - doux(entre(t / lenteur(nom), 1.2, 1.4)))

/** Les gestes d'une main, sans arme : à chaque instant (secondes), la place de la poignée dans le repère de l'œil et sa rotation. Le manche est
 *  vertical et la tête en haut ; le coup de mailloche touche au deuxième instant, le jeu l'ayant déjà compté à l'appui. */
type Temps = readonly [t: number, place: Trio, tourne: Trio]
const GESTES = {
  coup: [[0, [0.36, -0.10, -0.42], [0.55, -0.1, -0.55]], [0.08, [0.12, -0.17, -0.62], [-0.95, 0.35, 0.35]], [0.19, [-0.02, -0.34, -0.50], [-1.15, 0.30, 0.62]], [0.38, [-0.02, -0.95, -0.42], [-1.1, 0.3, 0.7]]],
  /** La hallebarde, tenue par le milieu : le fer part de la droite et fauche jusqu'à gauche. */
  fauche: [[0, [0.34, -0.26, -0.40], [-1.30, 0, -1.05]], [0.10, [0.12, -0.27, -0.56], [-1.42, 0, -0.1]], [0.24, [-0.12, -0.30, -0.46], [-1.36, 0, 1.1]], [0.46, [-0.26, -0.95, -0.40], [-1.0, 0, 1.4]]],
  gong: [[0, [0.36, -0.10, -0.42], [0.50, -0.1, -0.35]], [0.08, [0.13, -0.20, -0.64], [-0.80, 0.12, 0.10]], [0.20, [0.24, -0.18, -0.48], [0.10, 0, -0.15]], [0.42, [0.30, -0.85, -0.40], [0.2, 0, -0.3]]],
  grenade: [[0, [0.22, -0.60, -0.42], [-0.2, 0, 0.2]], [0.16, [0.10, -0.15, -0.44], [0.15, 0.2, 0.35]], [0.36, [0.36, 0.02, -0.28], [0.95, 0, -0.45]], [0.5, [0.14, 0.04, -0.62], [-0.85, 0.1, 0.05]], [0.74, [0.02, -0.95, -0.45], [-0.7, 0.2, 0.2]]],
} satisfies Record<string, readonly Temps[]>
export type GesteDeMain = keyof typeof GESTES
/** Le geste où la grenade quitte la main : 0,5 s après le cordon, comme la partie (src/grenade). */
export const LACHER = 0.5
export const dureeDuGeste = (geste: GesteDeMain) => GESTES[geste].at(-1)![0]

/** Où en est la main à cet instant du geste : place et rotation, sans à-coup d'un temps à l'autre. */
export function poserMain(geste: GesteDeMain, t: number): { place: Trio; tourne: Trio } {
  const temps: readonly Temps[] = GESTES[geste]
  const rang = Math.max(1, temps.findIndex(([fin]) => fin >= t))
  const [[t0, p0, r0], [t1, p1, r1]] = [temps[rang - 1]!, temps[rang]!]
  const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
  // Elle accélère jusqu'au choc, puis freine.
  const part = rang === 1 && geste !== 'grenade' ? k * k : doux(k)
  const entre = (a: Trio, b: Trio) => a.map((v, i) => v + (b[i]! - v) * part) as Trio
  return { place: entre(p0, p1), tourne: entre(r0, r1) }
}
