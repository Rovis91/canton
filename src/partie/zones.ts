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
  // Voûtée, la tête en avant.
  aquatique: { tete: { haut: 1.2, avance: 0.32, rayon: 0.18 }, bassin: 0.75, buste: 0.19, corps: 0.32 },
  // Prises sur son modèle, plaques comprises, entre son pas lent et sa course.
  boss: { tete: { haut: 1.9, avance: 0.23, rayon: 0.22 }, bassin: 1.1, buste: 0.32, corps: 0.55 },
  moine: { tete: { haut: 1.35, avance: 0.2, rayon: 0.17 }, bassin: 0.86, buste: 0.19, corps: 0.32 },
  // Sous sa charge ou sous la toile, c'est une goule ; la tête du dragon, elle, est au-dessus de celle de qui la tient.
  porteur: { tete: { haut: 1.35, avance: 0.2, rayon: 0.17 }, bassin: 0.86, buste: 0.18, corps: 0.32 },
  dragon: { tete: { haut: 1.6, avance: 0.5, rayon: 0.45 }, bassin: 0.86, buste: 0.3, corps: 0.5 },
  // À quatre pattes : le bas du tronc tient lieu de bassin, l'os est au milieu du dos.
  echafaudeur: { tete: { haut: 0.67, avance: 0.41, rayon: 0.17 }, bassin: 0.38, buste: 0.16, corps: 0.35 },
  // Quatre pattes : le ventre tient lieu de bassin, la tête est loin devant.
  chien: { tete: { haut: 0.58, avance: 0.44, rayon: 0.12 }, bassin: 0.33, buste: 0.14, corps: 0.35 },
}

/** Une tête à toucher : son centre depuis les pieds de l'ennemi, dans les axes de la carte, et son rayon (m). */
export interface Tete {
  ecart: Triplet
  rayon: number
}
/** Les têtes telles que l'écran les montre, par `id` d'ennemi. Sans image (robots, simulation), `teteSupposee` en tient lieu. */
export type Tetes = ReadonlyMap<number, Tete>

/**
 * Celui qui rampe (#102), pour un corps de goule : sa tête, ses épaules et le bout de sa jambe, avance puis hauteur (m) depuis le point où la
 * partie le met, et l'épaisseur de ce qu'on en touche, des épaules aux genoux écartés. Les autres types, à la taille de leur tête debout. Vérifié sur les modèles : outils/goules-jeu.test.ts.
 */
export const COUCHE = { tete: [0.41, 0.47], epaules: [0.28, 0.28], pied: [-1, 0.1], rayon: [0.24, 0.32], jambes: 0.45 } as const
export const tailleCouche = (type: TypeEnnemi) => (type === 'brute' ? 1.27 : 1)

/** Où serait la tête d'un ennemi de ce type, tourné vers ce cap, debout ou à terre. */
export function teteSupposee(type: TypeEnnemi, cap: number, couche = false): Tete {
  const { rayon } = MESURES[type].tete
  const [avance, haut] = couche ? COUCHE.tete.map((c) => c * tailleCouche(type)) as [number, number] : [MESURES[type].tete.avance, MESURES[type].tete.haut]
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

/** Où ce rayon entre dans le corps d'un ennemi à terre, et la zone : une file de boules, des épaules au bout de la jambe, et la tête. */
export function croiserCouche(origine: Triplet, direction: Triplet, pieds: Triplet, type: TypeEnnemi, cap: number, tete: Tete): { distance: number; zone: Zone } | null {
  const alaTete = distanceTete(origine, direction, pieds, tete)
  let touche: { distance: number; zone: Zone } | null = alaTete === null ? null : { distance: alaTete, zone: 'tete' }
  const [taille, boules] = [tailleCouche(type), 9]
  for (let i = 0; i < boules; i++) {
    const part = i / (boules - 1)
    const [avance, haut] = [0, 1].map((k) => (COUCHE.epaules[k]! + (COUCHE.pied[k]! - COUCHE.epaules[k]!) * part) * taille) as [number, number]
    const ecart: Triplet = [Math.sin(cap) * avance, haut, Math.cos(cap) * avance]
    const distance = distanceTete(origine, direction, pieds, { ecart, rayon: (COUCHE.rayon[0] + (COUCHE.rayon[1] - COUCHE.rayon[0]) * part) * taille })
    if (distance === null || (touche && touche.distance <= distance)) continue
    // De combien il passe à côté de l'échine, en travers du corps.
    const [x, z] = [0, 2].map((k) => origine[k]! + direction[k]! * distance - pieds[k]!) as [number, number]
    const cote = Math.abs(x * Math.cos(cap) - z * Math.sin(cap))
    touche = { distance, zone: part >= COUCHE.jambes ? 'jambes' : cote > MESURES[type].buste ? 'bras' : 'buste' }
  }
  return touche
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
