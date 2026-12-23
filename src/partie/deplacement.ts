// Préréglages de déplacement (spec E1) et calcul de la vitesse horizontale. Logique pure.

export interface PrereglageDeplacement {
  nom: string
  /** Ce que le préréglage change, en une ligne, pour l'écran. */
  resume: string
  /** Vitesses, en m/s. */
  marche: number
  sprint: number
  /** Temps pour atteindre la vitesse de marche ou s'arrêter, en secondes ; 0 = immédiat. */
  tempsAccel: number
  /** Part de l'accélération au sol qui reste en l'air, de 0 à 1. */
  controleAir: number
  /** Hauteur de saut, en mètres. */
  saut: number
  /** En m/s². */
  gravite: number
}

export const DEPLACEMENTS: PrereglageDeplacement[] = [
  { nom: 'A « posé »', resume: 'vitesse moyenne, élan court', marche: 5, sprint: 7.5, tempsAccel: 0.15, controleAir: 0.3, saut: 1.25, gravite: 22 },
  { nom: 'B « vif »', resume: 'rapide, départ et arrêt immédiats', marche: 6, sprint: 8.5, tempsAccel: 0, controleAir: 1, saut: 1.4, gravite: 25 },
  { nom: 'C « lourd »', resume: 'lent, long à lancer et à arrêter', marche: 4.2, sprint: 6.3, tempsAccel: 0.4, controleAir: 0.1, saut: 1.1, gravite: 20 },
]

/** Accélération horizontale, en m/s² ; infinie si le préréglage est immédiat. */
export function acceleration(p: PrereglageDeplacement, auSol: boolean): number {
  if (p.tempsAccel === 0) return Infinity
  return (p.marche / p.tempsAccel) * (auSol ? 1 : p.controleAir)
}

/** Vitesse verticale au décollage pour atteindre la hauteur de saut ; le second terme compense le pas fixe. */
export function vitesseDeSaut(p: PrereglageDeplacement, dt: number): number {
  return Math.sqrt(2 * p.gravite * p.saut) + (p.gravite * dt) / 2
}

/** Rapproche la vitesse (vx, vz) de la vitesse voulue, d'au plus ce que l'accélération permet en un pas. */
export function versVitesse(vx: number, vz: number, voulueX: number, voulueZ: number, accel: number, dt: number): [number, number] {
  const ecart = Math.hypot(voulueX - vx, voulueZ - vz)
  const gain = accel * dt
  if (ecart <= gain) return [voulueX, voulueZ]
  return [vx + ((voulueX - vx) / ecart) * gain, vz + ((voulueZ - vz) / ecart) * gain]
}
