// La secousse de l'image quand quelque chose explose : l'image seule, jamais la visée. Valeurs de sensation.

/** Plus loin que cela (m), rien ne tremble ; une petite explosion s'arrête avant, à tant de fois son rayon. Un mur ne compte pas : le sol porte le choc. */
const [AU_PLUS_LOIN, FOIS_LE_RAYON] = [25, 3]
/** Secondes pour qu'une secousse entière s'éteigne. */
const DUREE = 0.7

/** La force d'une explosion de ce rayon, à cette distance : 1 dessus, 0 à sa portée. */
export const forceDe = (loin: number, rayon: number) => Math.max(0, 1 - loin / Math.min(AU_PLUS_LOIN, FOIS_LE_RAYON * rayon))

export function creerSecousse() {
  let reste = 0
  return {
    /** Des bidons en chaîne s'ajoutent, sans jamais dépasser la plus forte secousse. */
    frapper: (loin: number, rayon: number) => void (reste = Math.min(1, reste + forceDe(loin, rayon))),
    /** `dt` secondes passent ; rend ce qui tremble encore, de 0 à 1. */
    passer: (dt: number) => (reste = Math.max(0, reste - dt / DUREE)),
  }
}
