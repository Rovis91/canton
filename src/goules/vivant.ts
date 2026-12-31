// Ce qu'une goule debout ajoute à ses mouvements : elle penche en virage et au freinage, et sa tête suit celui qui est le plus près d'elle. Sans affichage :
// vivant.test.ts l'essaie seul. Angles dans ses axes, comme coups.ts : x vers sa gauche, y en haut, z vers l'avant. Valeurs de goût.
import { PAS } from '../partie/pas.ts'

type Lieu = { x: number; y: number; z: number }
export interface Vie {
  /** Sa vitesse lissée, dans les axes de la carte (m/s). */
  vx: number
  vz: number
  /** De combien elle penche, autour de x et de z ; de combien sa tête tourne, autour de y et de x (radians). */
  penche: [number, number]
  regard: [number, number]
  /** La dernière grenade qu'elle a vue tomber, et combien de secondes elle la regarde encore. */
  grenade: { id: number; reste: number }
  /** Quelle part de tout cela se voit, bras et bassin secoués compris : 0 quand elle arme ou donne un coup, dont le geste doit rester lisible. */
  libre: number
}
export const vie = (): Vie => ({ vx: 0, vz: 0, penche: [0, 0], regard: [0, 0], grenade: { id: -1, reste: 0 }, libre: 0 })

/** Au-delà, ce n'est pas un pas mais un replacement (m/s). */
const SAUT = 15
/** Sur combien de secondes se lit son élan, et de combien elle penche par m/s². */
const [ELAN, PENTE] = [0.1, 0.015]
/** En deçà (m/s²), rien ne se lit : les places d'un ami en ligne arrivent au centimètre, et cet arrondi ferait trembler toutes les têtes. */
const ARRONDI = 5
/** Elle penche au plus d'autant (radians) : davantage, son tronc sortirait de ce que les balles touchent (`MESURES`). Bousculée, un instant, elle perd l'équilibre. */
const [PENCHE, BOUSCULEE] = [0.1, 0.25]
/** La tête tourne au plus d'autant de côté, vers le haut et vers le bas (radians), et à cette vitesse (rad/s) ; dans son dos, elle ne le suit plus. */
const [COTE, HAUT, BAS, VITE, DERRIERE] = [0.9, 0.35, 0.45, 4, 2.2]
/** Une grenade se remarque à cette distance, posée à moins de tant de ses pieds (m), et se regarde ce temps (s). */
const [REMARQUE, AU_SOL, COUP_D_OEIL] = [6, 0.6, 0.8]

/** Avance d'une image. `dx`, `dz` : son déplacement du dernier pas ; `subi` : ce n'est pas elle qui se déplace ; `libre` : aucun geste à laisser lire. */
export function vivre(v: Vie, { dx, dz, cap, subi, libre }: { dx: number; dz: number; cap: number; subi: boolean; libre: boolean }, ecoule: number) {
  // Le geste prend le dessus en moins d'un dixième de seconde : un signal en dure quatre.
  v.libre = Math.min(1, Math.max(0, v.libre + (libre ? 4 : -12) * ecoule))
  const saute = Math.hypot(dx, dz) / PAS > SAUT
  const [ax, az] = saute ? [0, 0] : [(dx / PAS - v.vx) / ELAN, (dz / PAS - v.vz) / ELAN]
  const part = 1 - Math.exp(-ecoule / ELAN)
  const pente = subi ? PENTE : PENTE * Math.max(0, 1 - ARRONDI / (Math.hypot(ax, az) || 1))
  v.vx += ax * ELAN * part
  v.vz += az * ELAN * part
  // Vers le dedans du virage, en arrière quand elle freine : du côté où sa vitesse change.
  const vers = [pente * (ax * Math.sin(cap) + az * Math.cos(cap)), -pente * (ax * Math.cos(cap) - az * Math.sin(cap))]
  const trop = Math.max(1, Math.hypot(vers[0]!, vers[1]!) / (subi ? BOUSCULEE : PENCHE))
  for (const i of [0, 1] as const) v.penche[i] += (vers[i]! / trop - v.penche[i]) * (1 - Math.exp(-10 * ecoule))
}

/** Ce qu'elle regarde, de sa tête : un court instant la grenade qui vient de se poser près d'elle, sinon le plus proche des joueurs. */
export function cibler(v: Vie, tete: Lieu, pieds: number, joueurs: readonly Lieu[], grenades: readonly { id: number; position: readonly [number, number, number] }[], ecoule: number): Lieu | null {
  const loin = (l: Lieu) => Math.hypot(l.x - tete.x, l.z - tete.z)
  const auSol = grenades.map(({ id, position: [x, y, z] }) => ({ id, x, y, z })).filter((g) => Math.abs(g.y - pieds) < AU_SOL && loin(g) < REMARQUE)
  // Leurs numéros montent : une fois vue, une grenade ne la distrait plus, même s'il en vient une autre.
  const neuve = auSol.find((g) => g.id > v.grenade.id)
  v.grenade = neuve ? { id: neuve.id, reste: COUP_D_OEIL } : { ...v.grenade, reste: v.grenade.reste - ecoule }
  const vue = v.grenade.reste > 0 ? auSol.find((g) => g.id === v.grenade.id) : undefined
  return vue ?? joueurs.reduce<Lieu | null>((pres, l) => (pres && loin(pres) <= loin(l) ? pres : l), null)
}

/** Tourne sa tête vers ce lieu ; null : droit devant elle. */
export function regarder(v: Vie, tete: Lieu, cap: number, cible: Lieu | null, ecoule: number) {
  let vers: [number, number] = [0, 0]
  if (cible) {
    const [dx, dz] = [cible.x - tete.x, cible.z - tete.z]
    const ecart = Math.atan2(dx, dz) - cap
    const cote = Math.atan2(Math.sin(ecart), Math.cos(ecart))
    if (Math.abs(cote) < DERRIERE) vers = [Math.max(-COTE, Math.min(COTE, cote)), Math.max(-HAUT, Math.min(BAS, Math.atan2(tete.y - cible.y, Math.hypot(dx, dz))))]
  }
  for (const i of [0, 1] as const) v.regard[i] += Math.max(-VITE * ecoule, Math.min(VITE * ecoule, vers[i] - v.regard[i]))
}
