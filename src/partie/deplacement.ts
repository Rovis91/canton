// Préréglages de déplacement (spec E1) et calcul de la vitesse au sol. Logique pure.

export interface PrereglageDeplacement {
  /** Vitesse de marche, en m/s. */
  marche: number
  /** Temps pour atteindre la vitesse de marche ou s'arrêter, en secondes ; 0 = immédiat. */
  tempsAccel: number
  /** En m/s². */
  gravite: number
}

export const DEPLACEMENT_A: PrereglageDeplacement = { marche: 5, tempsAccel: 0.15, gravite: 22 }

/** Rapproche la vitesse (vx, vz) de la vitesse voulue, d'au plus ce que l'accélération permet en un pas. */
export function versVitesse(
  vx: number,
  vz: number,
  voulueX: number,
  voulueZ: number,
  p: PrereglageDeplacement,
  dt: number,
): [number, number] {
  const ecart = Math.hypot(voulueX - vx, voulueZ - vz)
  const gain = p.tempsAccel > 0 ? (p.marche / p.tempsAccel) * dt : Infinity
  if (ecart <= gain) return [voulueX, voulueZ]
  return [vx + ((voulueX - vx) / ecart) * gain, vz + ((voulueZ - vz) / ecart) * gain]
}
