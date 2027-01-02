// Ce qu'un coup fait au corps, selon l'endroit touché et d'où il vient : la secousse d'un ennemi debout, l'élan de la chute d'un mort.
// Sans affichage. Tout est dit dans les axes de l'ennemi : x vers sa gauche, y en haut, z vers l'avant. Valeurs de goût.
import type { TypeEnnemi } from '../partie/ennemis.ts'
import type { Zone } from '../partie/zones.ts'
import { POUSSEE, type Triplet } from './chute.ts'
import type { Facon } from './membres.ts'

/** Un ressort qui revient sans osciller : de combien une partie du corps a tourné autour de chaque axe (radians), et à quelle vitesse. */
export interface Ressort {
  angle: Triplet
  vitesse: Triplet
}
export const ressort = (): Ressort => ({ angle: [0, 0, 0], vitesse: [0, 0, 0] })
/** Un ressort par partie que les coups secouent. Le bassin et les bras ne bougent pas quand elle arme ou donne un coup : c'est l'affaire de qui les montre (brancher.ts). */
export const ressorts = () => ({ buste: ressort(), tete: ressort(), bassin: ressort(), bras_g: ressort(), bras_d: ressort() })
export type Ressorts = ReturnType<typeof ressorts>
/** La secousse est à son plus fort après 1 / RAIDEUR seconde, et finie en trois quarts de seconde. */
const RAIDEUR = 9
/** Au plus, de combien une partie tourne sous une rafale (radians). */
const LIMITE = 0.9

export function detendre(r: Ressort, dt: number) {
  const amorti = Math.exp(-RAIDEUR * dt)
  for (const i of [0, 1, 2]) {
    const pente = r.vitesse[i]! + RAIDEUR * r.angle[i]!
    r.angle[i] = (r.angle[i]! + pente * dt) * amorti
    r.vitesse[i] = (r.vitesse[i]! - RAIDEUR * pente * dt) * amorti
  }
}
/** Ajoute à ce ressort de quoi tourner jusqu'à ces angles s'il était au repos. */
function frapper(r: Ressort, angles: Triplet) {
  const force = RAIDEUR * Math.E
  for (const i of [0, 1, 2]) r.vitesse[i] = Math.min((LIMITE - r.angle[i]!) * force, Math.max((-LIMITE - r.angle[i]!) * force, r.vitesse[i]! + angles[i]! * force))
}

/** De combien, pour une goule : le buste et la tête basculent dans le sens du coup, le buste tourne vers le côté touché, ou plonge en avant (jambe fauchée). */
const SECOUSSES: Record<Zone, { buste: number; tete: number; tour: number; plonge: number }> = {
  tete: { buste: 0.45, tete: 0.75, tour: 0, plonge: 0 },
  buste: { buste: 0.3, tete: -0.15, tour: 0.2, plonge: 0 },
  bras: { buste: 0.2, tete: 0, tour: 0.85, plonge: 0 },
  jambes: { buste: 0, tete: -0.15, tour: 0.15, plonge: 0.65 },
}
/** Le bras touché : de combien il est jeté dans le sens du coup, et de combien il s'ouvre ; le bassin suit le tour du buste pour cette part. */
const [JETE, OUVRE, SUIT] = [0.8, 0.5, 0.4]
/** Une brute encaisse, une sprinteuse et un échafaudeur volent. */
const POIDS: Record<TypeEnnemi, number> = { goule: 1, brute: 0.45, sprinteuse: 1.25, echafaudeur: 1.25, pecheur: 1, boss: 0.2, chien: 1.4, aquatique: 1, moine: 1, porteur: 0.6, dragon: 0.3 }

/** `sens` : où va le coup, de longueur 1 vu de dessus ; `cote` : 1 touché à gauche, -1 à droite, 0 au milieu. */
export function secouer(r: Ressorts, type: TypeEnnemi, zone: Zone, [sx, , sz]: Triplet, cote: number) {
  const s = SECOUSSES[zone]
  const p = POIDS[type]
  // Ce qui est poussé vers `sens` bascule autour de l'axe couché en travers.
  frapper(r.buste, [p * (sz * s.buste + s.plonge), -p * cote * sz * s.tour, -p * (sx * s.buste + 0.5 * cote * s.plonge)])
  frapper(r.tete, [p * sz * s.tete, 0, -p * sx * s.tete])
  frapper(r.bassin, [0, -p * SUIT * cote * sz * s.tour, 0])
  // Il pend : ce qui le jette vers `sens` le tourne à l'inverse du buste, qui se dresse.
  if (zone === 'bras' && cote) frapper(cote > 0 ? r.bras_g : r.bras_d, [-p * sz * JETE, -p * cote * sz * OUVRE, p * sx * JETE])
}

/** Ce que ces morts poussent de plus qu'une balle. Plus fort, une sprinteuse abattue dans le dos sortirait du décor que sa chute connaît. */
const FORCE: Partial<Record<Facon, number>> = { rafale: 1.3, charge: 1.3, coup: 1.4 }

/**
 * L'élan que la mort donne à chaque partie du corps (m/s), par os meneur de la chute. `zone` null : une explosion, qui le soulève.
 * Le feu ne pousse pas : il s'écroule sur lui-même. Tête : elle part en arrière et le corps suit. Bras : il tourne sur lui-même. Jambes : fauchées, il tombe la tête la première.
 */
export function pousser(zone: Zone | null, [sx, , sz]: Triplet, cote: number, facon: Facon = 'balle'): Record<string, Triplet> {
  if (facon === 'feu') return { cuisse_g: [0, 0, 0.8], cuisse_d: [0, 0, 0.8], cou: [0, 0, 0.6] }
  const part = FORCE[facon] ?? 1
  const vers = (force: number, haut = 0): Triplet => [sx * force * part, haut, sz * force * part]
  const bras = cote < 0 ? 'bras_d' : 'bras_g'
  if (zone === 'tete') return { cou: vers(2 * POUSSEE, 1), poitrine: vers(0.4 * POUSSEE) }
  if (zone === 'bras') return { [bras]: vers(2.5 * POUSSEE), poitrine: vers(0.4 * POUSSEE) }
  if (zone === 'jambes') return { jambe_g: vers(cote < 0 ? POUSSEE : 2 * POUSSEE), jambe_d: vers(cote > 0 ? POUSSEE : 2 * POUSSEE), poitrine: vers(-0.4 * POUSSEE) }
  if (zone === 'buste') return { poitrine: vers(POUSSEE) }
  return { bassin: vers(4.5, 3.5), ventre: vers(4.5, 3.5), poitrine: vers(6, 4.5), cou: vers(6, 4.5), cuisse_g: vers(3.5, 3), cuisse_d: vers(3.5, 3) }
}
