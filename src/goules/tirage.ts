// Ce que chaque ennemi a à lui, tiré de son seul numéro : sa taille, sa façon de se tenir, de quel pied il part. Sans affichage ni three :
// la partie peut s'en servir pour savoir où est sa tête.

/** Un générateur à graine (mulberry32) : la même graine redonne la même suite, entre 0 et 1. */
export function creerTirage(graine: number) {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
export type Tirage = ReturnType<typeof creerTirage>
export const entre = (t: Tirage, a: number, b: number) => a + (b - a) * t()
export const parmi = <T>(t: Tirage, choix: readonly T[]) => choix[Math.floor(t() * choix.length)]!

/** Le numéro d'un ennemi, d'après la graine de la partie et son rang d'apparition. */
export const tirage = (graine: number, id: number) => (Math.imul(graine ^ 0x5bd1e995, 0x9e3779b1) + Math.imul(id + 1, 0x85ebca6b)) >>> 0

export interface Individu {
  /** Sa taille, 1 : celle du modèle. */
  taille: number
  /** Comment il se tient, en radians : le buste et la tête, penchés en avant, tournés, penchés sur le côté. */
  buste: [avant: number, tour: number, cote: number]
  tete: [avant: number, tour: number, cote: number]
  /** Vrai : ses allures sont inversées, il part de l'autre pied. */
  miroir: boolean
  /** Où il en est de sa foulée, de 0 à 1. */
  phase: number
  /** Pour tirer la suite : ses allures, puis chacun de ses coups. */
  tirage: Tirage
}
export function individu(numero: number): Individu {
  const t = creerTirage(numero)
  return {
    taille: entre(t, 0.93, 1.06),
    buste: [entre(t, -0.1, 0.08), entre(t, -0.12, 0.12), entre(t, -0.12, 0.12)],
    tete: [entre(t, -0.12, 0.1), entre(t, -0.2, 0.2), entre(t, -0.28, 0.28)],
    miroir: t() < 0.5,
    phase: t(),
    tirage: t,
  }
}
