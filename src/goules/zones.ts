// Où un tir touche un ennemi : la tête, le buste, les bras ou les jambes. Sans affichage ni three : la partie s'en sert à chaque plomb.
// La tête se juge là où elle est dessinée (`tetes()` de brancher.ts) : d'une goule à l'autre et d'un geste à l'autre, elle se déplace de
// 50 cm ; un tir ajusté sur elle doit compter, même quand elle dépasse du cylindre. Sans affichage (robots), elle est à sa place moyenne.
import type { TypeEnnemi } from '../partie/ennemis.ts'
import type { Triplet } from './chute.ts'

export type Zone = 'tete' | 'buste' | 'bras' | 'jambes'
/** Une boule : son centre depuis les pieds de l'ennemi, dans les axes de la carte, et son rayon (m). */
export interface Tete {
  ecart: Triplet
  rayon: number
}
/** Le haut des jambes et la demi-largeur du buste (m), et la tête moyenne, mesurée sur les modèles du jeu. */
const MESURES: Record<TypeEnnemi, { jambes: number; buste: number; tete: Tete }> = {
  goule: { jambes: 0.78, buste: 0.2, tete: { ecart: [0, 1.35, 0], rayon: 0.16 } },
  brute: { jambes: 0.98, buste: 0.33, tete: { ecart: [0, 1.7, 0], rayon: 0.2 } },
}
export const rayonTete = (type: TypeEnnemi) => MESURES[type].tete.rayon

/** Où le rayon (direction unitaire) entre dans cette boule, ou null s'il la manque ; elle est derrière : manquée. */
function distanceBoule(origine: Triplet, direction: Triplet, centre: Triplet, rayon: number): number | null {
  const vers = centre.map((v, i) => v - origine[i]!)
  const long = vers.reduce((s, v, i) => s + v * direction[i]!, 0)
  const reste = rayon ** 2 - (vers.reduce((s, v) => s + v * v, 0) - long ** 2)
  return reste < 0 || long + Math.sqrt(reste) < 0 ? null : Math.max(0, long - Math.sqrt(reste))
}

/**
 * Ce que ce rayon touche de cet ennemi, et à quelle distance ; null : il le manque.
 * @param cylindre La distance où le rayon entre dans son cylindre, null s'il le manque : la tête compte aussi quand elle en dépasse.
 * @param tete Sa tête à l'écran ; sans elle, la moyenne.
 */
export function toucher(ennemi: { type: TypeEnnemi; x: number; pieds: number; z: number }, origine: Triplet, direction: Triplet, cylindre: number | null, tete?: Tete): { distance: number; zone: Zone } | null {
  const { jambes, buste, tete: moyenne } = MESURES[ennemi.type]
  const { ecart, rayon } = tete ?? moyenne
  const pieds: Triplet = [ennemi.x, ennemi.pieds, ennemi.z]
  const alaTete = distanceBoule(origine, direction, [pieds[0] + ecart[0], pieds[1] + ecart[1], pieds[2] + ecart[2]], rayon)
  if (alaTete !== null) return { distance: Math.min(alaTete, cylindre ?? Infinity), zone: 'tete' }
  if (cylindre === null) return null
  // Là où le rayon passe au plus près de l'axe de l'ennemi, vu de dessus : c'est ce que le joueur vise.
  const [x, z] = [pieds[0] - origine[0], pieds[2] - origine[2]]
  const [dx, dy, dz] = direction
  const auSol = dx ** 2 + dz ** 2
  const t = auSol < 1e-12 ? cylindre : Math.max(cylindre, (x * dx + z * dz) / auSol)
  const hauteur = origine[1] + dy * t - pieds[1]
  const deCote = Math.hypot(x - dx * t, z - dz * t)
  return { distance: cylindre, zone: hauteur < jambes ? 'jambes' : deCote > buste ? 'bras' : 'buste' }
}
