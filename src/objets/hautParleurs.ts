// D'où sort le son des haut-parleurs qui jouent encore : le bout de chaque pavillon mural, d'après sa pose dans le quartier. Celui de la place est mort, il n'y est pas.
import type { Quartier, Trio } from './donnees.ts'
import donnees from './modeles/quartier.json'

const { objets, poses } = donnees as unknown as Quartier
/** Le bout du pavillon dans le repère du modèle, en mètres (haut_parleur_mural, objets_rue.py). */
const BOUT = [0.11, -0.34, 0.95] as const
const rang = Object.keys(objets).indexOf('haut-parleur-mural')

/** Dans l'ordre : le quai de la grue, le marché couvert, la rue de l'auberge. */
export const HAUT_PARLEURS: Trio[] = poses.filter((p) => p[0] === rang).map((p) => {
  const [, x, y, z, cap] = p as unknown as number[] as [number, number, number, number, number]
  const a = (cap * Math.PI) / 180
  return [x + BOUT[0] * Math.cos(a) + BOUT[2] * Math.sin(a), y + BOUT[1], z - BOUT[0] * Math.sin(a) + BOUT[2] * Math.cos(a)]
})
