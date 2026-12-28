// D'où sort le son des haut-parleurs : le bout de chaque pavillon, d'après sa pose dans le quartier. Tous jouent.
import type { Quartier, Trio } from './donnees.ts'
import donnees from './modeles/quartier.json'

const { objets, poses } = donnees as unknown as Quartier
/** Le bout du pavillon dans le repère de chaque modèle, en mètres (haut_parleur_mural et haut_parleur, objets_rue.py). */
const BOUTS: Record<string, Trio> = { 'haut-parleur-mural': [0.11, -0.34, 0.95], 'haut-parleur': [-0.03, 5.13, 0.73] }
const noms = Object.keys(objets)

/** Dans l'ordre du quartier : le quai de la grue, la place, le marché couvert, la rue de l'auberge. */
export const HAUT_PARLEURS: Trio[] = poses.flatMap((p) => {
  const [rang, x, y, z, cap] = p as unknown as number[] as [number, number, number, number, number]
  const bout = BOUTS[noms[rang]!]
  if (!bout) return []
  const a = (cap * Math.PI) / 180
  return [[x + bout[0] * Math.cos(a) + bout[2] * Math.sin(a), y + bout[1], z - bout[0] * Math.sin(a) + bout[2] * Math.cos(a)]]
})
