// L'échafaudeur hors du sol : contre quel mur il est, s'il y monte, le redescend ou en tombe. La partie ne donne que sa place ; le reste se
// lit dans son mouvement et dans le décor. Sans affichage : grimpe.test.ts l'essaie seul.
import { auPlusPres, type Volume } from '../partie/decor.ts'
import { PAS } from '../partie/pas.ts'

/** Ce qu'on retient d'un grimpeur d'une image à l'autre : le mur qu'il tient, de quel côté il est (unitaire, au sol), s'il en a trouvé un, et s'il en est tombé. */
export interface Escalade {
  mur: Volume | null
  vers: [x: number, z: number]
  trouve: boolean
  tombe: boolean
}
export const escalade = (): Escalade => ({ mur: null, vers: [0, 1], trouve: false, tombe: false })
export interface Prise {
  nom: 'grimpe' | 'tombe'
  /** Vers le haut, positif ; vers le bas, négatif (m/s). */
  vitesse: number
  /** Jusqu'au mur, depuis l'axe de son corps (m) ; null : rien à portée de main, l'embrasure d'une fenêtre. */
  distance: number | null
}

/** Jusqu'où un mur est le sien (m) : il se tourne vers lui et s'en approche un peu (`RAPPROCHE`, brancher.ts). */
const PORTEE = 1.2
/** Plus vite que cela vers le bas (m/s), au-dessus de `VITESSE_GRIMPE` de src/partie/navigation.ts, il ne descend pas : il tombe. */
const CHUTE = 3.5

/** Ce qu'il fait dans son passage, ou null s'il en franchit la crête, où il court comme au sol. `pas` : ce qu'il a parcouru au dernier pas (m). */
export function grimper(e: Escalade, [x, y, z]: [number, number, number], [dx, dy, dz]: [number, number, number], touche: boolean, volumes: readonly Volume[]): Prise | null {
  const vitesse = dy / PAS
  if (vitesse < -CHUTE || (touche && vitesse < 0)) e.tombe = true
  if (e.tombe) return { nom: 'tombe', vitesse, distance: null }
  if (Math.abs(dy) <= Math.hypot(dx, dz)) {
    e.mur = null // de l'autre côté, il en prendra un autre
    return null
  }
  /** Le point de ce volume le plus près de lui, à hauteur de ses mains ; plus loin que `PORTEE` : aucun. */
  const tenir = (mur: Volume) => {
    const [px, , pz] = auPlusPres([x, y, z], mur)
    const loin = Math.hypot(px - x, pz - z)
    const enFace = mur.centre[1] - mur.taille[1] / 2 < y + 1 && mur.centre[1] + mur.taille[1] / 2 > y + 0.2
    return enFace && loin < PORTEE && loin > 1e-3 ? { mur, loin, vers: [(px - x) / loin, (pz - z) / loin] as [number, number] } : null
  }
  const tenu = (e.mur && tenir(e.mur)) ?? volumes.reduce<ReturnType<typeof tenir>>((pres, mur) => { const la = tenir(mur); return la && la.loin < (pres?.loin ?? Infinity) ? la : pres }, null)
  if (tenu) Object.assign(e, { mur: tenu.mur, vers: tenu.vers, trouve: true })
  return { nom: 'grimpe', vitesse, distance: tenu?.loin ?? null }
}
