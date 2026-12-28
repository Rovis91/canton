// Où une balle ou un coup touche un ennemi : tête, buste, bras, jambes. Logique pure. La tête compte double (porteur, 2026-12-26).
import type { TypeEnnemi } from './ennemis.ts'
import type { Triplet } from './physique.ts'

export type Zone = 'tete' | 'buste' | 'bras' | 'jambes'
/** Ce que chaque zone fait des dégâts d'un coup. */
export const FACTEUR: Record<Zone, number> = { tete: 2, buste: 1, bras: 1, jambes: 1 }
/** Une balle de tourelle : la tête ne compte pas double (spec #68, S12). */
export const FACTEUR_TOURELLE: typeof FACTEUR = { ...FACTEUR, tete: 1 }

/**
 * Les mesures du corps dessiné de chaque type, en mètres depuis ses pieds, dans sa posture de course : le centre de la tête, qui
 * penche vers l'avant, et son rayon ; la hauteur du bassin ; la demi-largeur du buste, au-delà de laquelle ce sont les bras ; celle du
 * corps, bras compris, au-delà de laquelle une balle passe. Le gabarit des déplacements (`GABARITS`), plus gros, n'arrête pas les balles.
 */
export const MESURES: Record<TypeEnnemi, { tete: { haut: number; avance: number; rayon: number }; bassin: number; buste: number; corps: number }> = {
  goule: { tete: { haut: 1.35, avance: 0.2, rayon: 0.17 }, bassin: 0.86, buste: 0.18, corps: 0.3 },
  brute: { tete: { haut: 1.7, avance: 0.2, rayon: 0.2 }, bassin: 1.12, buste: 0.25, corps: 0.4 },
  sprinteuse: { tete: { haut: 1.33, avance: 0.2, rayon: 0.17 }, bassin: 0.73, buste: 0.17, corps: 0.3 },
  // Celles d'une goule, vérifiées sur son modèle (outils/goules-jeu.test.ts).
  pecheur: { tete: { haut: 1.35, avance: 0.2, rayon: 0.17 }, bassin: 0.86, buste: 0.18, corps: 0.3 },
  // Prises sur son modèle, plaques comprises, entre son pas lent et sa course.
  boss: { tete: { haut: 1.9, avance: 0.23, rayon: 0.22 }, bassin: 1.1, buste: 0.32, corps: 0.55 },
  // À quatre pattes : le bas du tronc tient lieu de bassin, l'os est au milieu du dos.
  echafaudeur: { tete: { haut: 0.67, avance: 0.41, rayon: 0.17 }, bassin: 0.38, buste: 0.16, corps: 0.35 },
}

/** Une tête à toucher : son centre depuis les pieds de l'ennemi, dans les axes de la carte, et son rayon (m). */
export interface Tete {
  ecart: Triplet
  rayon: number
}
/** Les têtes telles que l'écran les montre, par `id` d'ennemi. Sans image (robots, simulation), `teteSupposee` en tient lieu. */
export type Tetes = ReadonlyMap<number, Tete>

/** Où serait la tête d'un ennemi de ce type, tourné vers ce cap. */
export function teteSupposee(type: TypeEnnemi, cap: number): Tete {
  const { haut, avance, rayon } = MESURES[type].tete
  return { ecart: [Math.sin(cap) * avance, haut, Math.cos(cap) * avance], rayon }
}

/** Où le rayon (direction unitaire) entre dans la tête d'un ennemi debout sur ces pieds, ou null s'il la manque. */
export function distanceTete(origine: Triplet, direction: Triplet, pieds: Triplet, { ecart, rayon }: Tete): number | null {
  const [x, y, z] = [pieds[0] + ecart[0] - origine[0], pieds[1] + ecart[1] - origine[1], pieds[2] + ecart[2] - origine[2]]
  const devant = x * direction[0] + y * direction[1] + z * direction[2]
  const ecart2 = x * x + y * y + z * z - devant * devant
  if (ecart2 > rayon * rayon || devant < 0) return null
  return Math.max(0, devant - Math.sqrt(rayon * rayon - ecart2))
}

/** La zone d'un rayon qui touche le corps sans toucher la tête, lue là où il passe au plus près de l'axe du corps. */
export function zoneDuCorps(origine: Triplet, direction: Triplet, pieds: Triplet, type: TypeEnnemi): Zone {
  const [x, z] = [pieds[0] - origine[0], pieds[2] - origine[2]]
  const auSol = direction[0] ** 2 + direction[2] ** 2
  // Tiré presque à la verticale : par le dessus ou par le dessous, c'est le buste.
  if (auSol < 1e-6) return 'buste'
  const t = Math.max(0, (x * direction[0] + z * direction[2]) / auSol)
  if (origine[1] + direction[1] * t - pieds[1] < MESURES[type].bassin) return 'jambes'
  return Math.hypot(direction[0] * t - x, direction[2] * t - z) > MESURES[type].buste ? 'bras' : 'buste'
}
