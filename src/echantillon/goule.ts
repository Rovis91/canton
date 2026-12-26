// La goule telle que l'échantillon la montre : quel mouvement elle joue, vers où elle est tournée, à quelle cadence elle court.
// Rien ici n'affiche ni ne décide du jeu : on lit les ennemis de la partie, pas après pas (docs/recherche/animation-creature.md).
import { PAS_SIGNAL, TYPES, type EtatEnnemi, type TypeEnnemi } from '../partie/ennemis.ts'
import { PAS } from '../partie/pas.ts'

export const MOUVEMENTS = ['attente', 'marche', 'signal', 'frappe', 'mort'] as const
export type Mouvement = (typeof MOUVEMENTS)[number]

/** Durée en secondes des mouvements joués une seule fois. Le signal dure celui du moteur : son coup tombe à la fin. */
export const DUREES = { signal: PAS_SIGNAL * PAS, frappe: 0.3, mort: 0.8 }
/** Le corps reste au sol ce temps après sa chute, puis disparaît. */
export const REPOS_DU_CORPS = 2.5
/** En m/s : en dessous, la goule est tenue pour immobile. */
const SEUIL = 0.3

export interface Goule {
  id: number
  type: TypeEnnemi
  x: number
  z: number
  pieds: number
  /** Son déplacement pendant le dernier pas : l'affichage la place entre les deux. */
  dx: number
  dz: number
  dpieds: number
  /** Vers où elle est tournée, en radians autour de la verticale : 0 vers +z, l'avant du modèle. */
  cap: number
  mouvement: Mouvement
  /** Secondes depuis le début de son mouvement. */
  depuis: number
  /** Cadence de sa course : sa vitesse réelle rapportée à celle de son type. À 1, ses appuis ne glissent pas. */
  cadence: number
  /** Elle vient d'être touchée par une balle. */
  touche: boolean
}

interface Point {
  x: number
  z: number
}

/** La goule d'un ennemi après un pas de la partie ; `vers` est ce qu'il frappe (le joueur, ou sa barricade). */
export function suivre(avant: Goule | undefined, ennemi: EtatEnnemi, vers: Point): Goule {
  const [dx, dz, dpieds] = avant ? [ennemi.x - avant.x, ennemi.z - avant.z, ennemi.pieds - avant.pieds] : [0, 0, 0]
  const vitesse = Math.hypot(dx, dz) / PAS
  const frappeEnCours = avant?.mouvement === 'frappe' && avant.depuis + PAS < DUREES.frappe
  const mouvement: Mouvement = ennemi.signal ? 'signal' : avant?.mouvement === 'signal' || frappeEnCours ? 'frappe' : vitesse > SEUIL ? 'marche' : 'attente'
  const face = Math.atan2(vers.x - ennemi.x, vers.z - ennemi.z)
  return {
    id: ennemi.id,
    type: ennemi.type,
    x: ennemi.x,
    z: ennemi.z,
    pieds: ennemi.pieds,
    dx,
    dz,
    dpieds,
    // Elle regarde ce qu'elle frappe ; sinon là où elle va ; immobile, elle garde son cap.
    cap: mouvement === 'signal' || mouvement === 'frappe' ? face : vitesse > SEUIL ? Math.atan2(dx, dz) : (avant?.cap ?? face),
    mouvement,
    depuis: mouvement === avant?.mouvement ? avant.depuis + PAS : 0,
    cadence: vitesse / TYPES[ennemi.type].vitesse,
    touche: ennemi.touche,
  }
}

/** Les goules à montrer d'un pas à l'autre : celles des ennemis en jeu, et les corps de ceux qui viennent de mourir. */
export function creerHorde() {
  let goules = new Map<number, Goule>()
  return {
    /** À appeler après chaque pas de la partie. */
    pas(ennemis: EtatEnnemi[], vers: (ennemi: EtatEnnemi) => Point) {
      const suite = new Map<number, Goule>()
      for (const ennemi of ennemis) suite.set(ennemi.id, suivre(goules.get(ennemi.id), ennemi, vers(ennemi)))
      for (const [id, goule] of goules) {
        if (suite.has(id)) continue
        // L'ennemi a quitté la partie : sa goule tombe sur place, reste un moment, puis disparaît.
        const corps: Goule = goule.mouvement === 'mort' ? { ...goule, depuis: goule.depuis + PAS } : { ...goule, mouvement: 'mort', depuis: 0, dx: 0, dz: 0, dpieds: 0, cadence: 0, touche: false }
        if (corps.depuis < DUREES.mort + REPOS_DU_CORPS) suite.set(id, corps)
      }
      goules = suite
    },
    get goules() {
      return [...goules.values()]
    },
  }
}
