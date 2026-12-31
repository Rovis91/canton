// Ce que les grands murs droits du temple cachent (niveau 3), calculé pendant la partie : sans lui, au pied de la grande salle, la carte graphique recevait
// 1,4 million de triangles pour quelques milliers de visibles (2027-01-01). Le quartier a sa liste toute faite (vues.ts), le village est trop ouvert.
import type { Boite, Pave } from '../partie/decor.ts'

/** Un mur vu comme un rectangle : `axe` est celui qui le traverse (0 : x, 2 : z), `ou` sa place dessus, puis ses bornes le long et en hauteur. */
interface Ecran { axe: 0 | 2; ou: number; long: [number, number]; haut: [number, number] }
/** L'œil peut s'éloigner d'autant, sur chaque axe, avant qu'il faille recommencer (m). */
export const MARGE = 0.5
/** Les murs pleins jusqu'à leur crête (outils/blender/decor/objets_temple.py), aux joints d'un centimètre près entre les pierres de leur pied. Les autres sont troués, ajourés ou en ruine. */
const PLEINS = new Set(['rempart', 'enceinte', 'mur-brique'])

export function creerEcrans(blocs: readonly (Pave & { habit?: string })[]): Ecran[] {
  const murs = blocs.filter((b) => b.type === 'mur' && PLEINS.has(b.habit!) && Math.max(b.taille[0], b.taille[2]) >= 3).map(({ centre: c, taille: t }): Ecran => {
    const [axe, k] = t[0] < t[2] ? [0, 2] as const : [2, 0] as const
    return { axe, ou: c[axe], long: [c[k] - t[k] / 2, c[k] + t[k] / 2], haut: [c[1] - t[1] / 2, c[1] + t[1] / 2] }
  })
  // Deux murs bout à bout en font aussi un seul, à la hauteur qu'ils ont en commun.
  const joints = murs.flatMap((m) => murs.filter((n) => m !== n && m.axe === n.axe && Math.abs(m.ou - n.ou) < 0.1 && Math.abs(m.long[1] - n.long[0]) < 0.05)
    .map((n): Ecran => ({ ...m, long: [m.long[0], n.long[1]], haut: [Math.max(m.haut[0], n.haut[0]), Math.min(m.haut[1], n.haut[1])] })))
  return [...murs, ...joints]
}

/** Vrai si un seul mur cache toute la boîte à un œil placé là, ou à moins de `MARGE` de là. Dans le doute, faux. */
export function estCache(ecrans: Ecran[], oeil: readonly [number, number, number], { min, max }: Boite) {
  return ecrans.some(({ axe, ou, long, haut }) => {
    const k = axe ? 0 : 2
    const loin = oeil[axe] - ou
    if (Math.abs(loin) <= MARGE || (loin > 0 ? max[axe] >= ou : min[axe] <= ou)) return false
    // La droite de chaque coin de l'œil à chaque coin de la boîte passe par le mur.
    for (const a of [oeil[axe] - MARGE, oeil[axe] + MARGE]) for (const b of [min[axe], max[axe]]) {
      const part = (ou - a) / (b - a)
      for (const [i, bornes] of [[k, long], [1, haut]] as const) {
        if ((oeil[i] - MARGE) * (1 - part) + min[i] * part < bornes[0] || (oeil[i] + MARGE) * (1 - part) + max[i] * part > bornes[1]) return false
      }
    }
    return true
  })
}
