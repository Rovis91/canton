// Le réglage du déplacement, retenu par le porteur à E1 (« vif »), et le calcul de la vitesse horizontale. Logique pure.

export const DEPLACEMENT = {
  /** Vitesses, en m/s. */
  marche: 6,
  sprint: 11,
  /** Temps pour atteindre la vitesse de marche ou s'arrêter, en secondes ; 0 = immédiat. */
  tempsAccel: 0,
  /** Part de l'accélération au sol qui reste en l'air, de 0 à 1. */
  controleAir: 1,
  /** Hauteur de saut, en mètres. */
  saut: 1.4,
  /** En m/s². */
  gravite: 25,
  /** Sauts enchaînés : ce que chaque rebond ajoute à l'allure, la plus haute allure atteinte ainsi, et le temps au sol qui les rompt. */
  rebond: 1.06,
  elan: 14,
  tempsDeRebond: 0.1,
  /** Accroupi : l'allure au sol, la hauteur des yeux, et leur vitesse pour y descendre ou en remonter. */
  accroupi: 3,
  yeuxAccroupi: 0.75,
  flexion: 5,
}

/** Accélération horizontale, en m/s² ; infinie si le départ est immédiat. */
export function acceleration(auSol: boolean): number {
  const { marche, tempsAccel, controleAir } = DEPLACEMENT
  if (tempsAccel === 0) return Infinity
  return (marche / tempsAccel) * (auSol ? 1 : controleAir)
}

/** Vitesse verticale au décollage pour atteindre la hauteur de saut ; le second terme compense le pas fixe. */
export function vitesseDeSaut(dt: number): number {
  return Math.sqrt(2 * DEPLACEMENT.gravite * DEPLACEMENT.saut) + (DEPLACEMENT.gravite * dt) / 2
}

/** Rapproche la vitesse (vx, vz) de la vitesse voulue, d'au plus ce que l'accélération permet en un pas. */
export function versVitesse(vx: number, vz: number, voulueX: number, voulueZ: number, accel: number, dt: number): [number, number] {
  const ecart = Math.hypot(voulueX - vx, voulueZ - vz)
  const gain = accel * dt
  if (ecart <= gain) return [voulueX, voulueZ]
  return [vx + ((voulueX - vx) / ecart) * gain, vz + ((voulueZ - vz) / ecart) * gain]
}
