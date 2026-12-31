// D'où sort le son des haut-parleurs : le bout de chaque pavillon, d'après sa pose dans le quartier. Tous jouent.
import type { Quartier, Trio } from './donnees.ts'
import donnees from './modeles/quartier.json'

const { objets, poses } = donnees as unknown as Quartier
/** Le bout du pavillon dans le repère de chaque modèle, en mètres (objets_rue.py ; le poste, objets_atome.py). */
const BOUTS: Record<string, Trio> = { 'haut-parleur-mural': [0.11, -0.34, 0.95], 'haut-parleur': [-0.09, 5.08, 0.71], radio: [0, 0.16, 0.3] }
/** Le point d'où sort le son de ce modèle posé là ; rien, si c'en est un autre. */
export function boutDe(modele: string, [x, y, z]: Trio, cap: number): Trio | undefined {
  const bout = BOUTS[modele]
  const a = (cap * Math.PI) / 180
  return bout && [x + bout[0] * Math.cos(a) + bout[2] * Math.sin(a), y + bout[1], z - bout[0] * Math.sin(a) + bout[2] * Math.cos(a)]
}
const noms = Object.keys(objets)

/** Dans l'ordre du quartier : le quai de la grue, la place, le marché couvert, la rue de l'auberge. Le poste de l'atelier, lui, se tait. */
export const HAUT_PARLEURS: Trio[] = poses.flatMap((p) => {
  const [rang, x, y, z, cap] = p as unknown as number[] as [number, number, number, number, number]
  const bout = noms[rang] === 'radio' ? undefined : boutDe(noms[rang]!, [x, y, z], cap)
  return bout ? [bout] : []
})
