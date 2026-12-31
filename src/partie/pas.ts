// Le pas fixe de la partie (docs/DECISIONS.md, « Architecture ») et la règle d'arrondi des durées (spec E1, « Durées et pas »).

export const PAS = 1 / 60

/** Nombre de pas d'une durée en secondes, arrondi au pas supérieur : 0,18 s font 11 pas. */
export const enPas = (secondes: number) => Math.ceil(secondes * 60 - 1e-9)

/** Générateur de nombres de 0 à 1 à graine (mulberry32) : la partie ne tire jamais au sort autrement. */
export function creerHasard(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ce qui multiplie une cadence pour que deux tirs de suite ne tombent jamais au même intervalle, la même en moyenne. */
export const irregulier = (hasard: () => number) => 0.55 + 0.9 * hasard()
