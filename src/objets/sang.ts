// Où lire le sang dessiné (outils/sang.py, qui explique les trois nombres de chaque point) : ses cases, et ce que la carte graphique en fait.
import type { Trio } from './donnees.ts'

/** Taille de la planche, en points. */
const PLANCHE = [2048, 2304]
/** Une famille : le coin de sa première case, le côté d'une case, combien de tirages et par rangée, combien d'images à chacun. */
interface Famille {
  coin: readonly [number, number]
  cote: number
  tirages: number
  rangee: number
  images: number
}
export const FAMILLES = {
  mare: { coin: [0, 0], cote: 512, tirages: 4, rangee: 4, images: 1 },
  tache: { coin: [0, 512], cote: 256, tirages: 8, rangee: 8, images: 1 },
  coulure: { coin: [0, 768], cote: 256, tirages: 4, rangee: 4, images: 1 },
  trainee: { coin: [1024, 768], cote: 256, tirages: 4, rangee: 4, images: 1 },
  giclee: { coin: [0, 1024], cote: 256, tirages: 3, rangee: 1, images: 8 },
  lambeau: { coin: [0, 1792], cote: 128, tirages: 6, rangee: 2, images: 8 },
  goutte: { coin: [0, 2176], cote: 128, tirages: 4, rangee: 4, images: 2 },
} satisfies Record<string, Famille>

/** Le coin haut gauche de la première image de ce tirage, puis la taille d'une case, en parts de la planche. */
export function caseDe(famille: keyof typeof FAMILLES, tirage: number): [number, number, number, number] {
  const { coin, cote, rangee, images } = FAMILLES[famille]
  return [(coin[0] + (tirage % rangee) * images * cote) / PLANCHE[0]!, (coin[1] + Math.floor(tirage / rangee) * cote) / PLANCHE[1]!, cote / PLANCHE[0]!, cote / PLANCHE[1]!]
}

/** Les corps et ce qui en tombe se dessinent après les taches, qui passent par-dessus le bord des dalles : sans cela, une mare couvrirait les boyaux posés dedans. */
export const APRES_LES_TACHES = 2

/** Frais, le sang est rouge ; en séchant il brunit. */
export const [FRAIS, SEC]: [Trio, Trio] = [[0.15, 0.008, 0.007], [0.06, 0.01, 0.007]]

/** `bord` : combien ce point est couvert ; `large` : la taille d'un point d'écran sur la planche ; `encrer` : la couleur que son ton donne au sang. */
export const LIRE_SANG = /* glsl */ `
uniform sampler2D sang;
const vec2 PLANCHE = vec2(${PLANCHE.map((v) => v.toFixed(1)).join(', ')});
float ecart(float rouge) { return (rouge - 0.5) * 32.0; }
float bord(float dedans, float large) { return clamp(dedans / max(large, 0.7) + 0.5, 0.0, 1.0); }
vec3 encrer(vec3 base, float ton, float mouille) {
  return ton < 0.5 ? mix(base * 0.2, base, ton * 2.0) : mix(base, base + (base * 1.3 + 0.035) * mouille, ton * 2.0 - 1.0);
}`
