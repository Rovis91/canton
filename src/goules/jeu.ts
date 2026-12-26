// Le mouvement d'une goule en jeu, tiré de ce que la partie dit d'elle à chaque image. Sans affichage : jeu.test.ts l'essaie seul.
import type { Evenement } from '../partie/partie.ts'
import { PAS } from '../partie/pas.ts'
import type { Triplet } from './chute.ts'

/** Ce qu'on retient d'une goule d'une image à l'autre : sa vitesse lissée (m/s) et depuis combien de secondes elle est arrêtée. */
export interface Allure {
  vitesse: number
  immobile: number
}
/** Ce que la partie dit d'elle : son déplacement du dernier pas (m), et si elle arme un coup, vient d'être touchée, ou vise une barricade. */
export interface Fait {
  dx: number
  dz: number
  signal: boolean
  touche: boolean
  casse: boolean
}
export interface Geste {
  nom: string
  /** À quelle vitesse jouer le mouvement. */
  cadence: number
  /** En déplacement, ce que font le bassin et les jambes, quel que soit le geste du haut du corps : ses pieds glisseraient sinon. null : le corps entier fait le geste. */
  jambes: { nom: 'marche' | 'course'; cadence: number } | null
  /** L'instant du mouvement où entrer (s). */
  depuis?: number
  /** Vrai : interrompt un geste en cours. */
  presse?: boolean
  /** Vers où elle se tourne (radians autour de y, 0 vers +z), ou vers le joueur ; null : elle garde son cap. */
  cap: number | 'joueur' | null
}

/** Sous cette vitesse elle est arrêtée (m/s). */
const ARRET = 0.3
/** Au-delà, ce n'est pas un pas mais un replacement (m/s) : elle n'a rien parcouru. */
const SAUT = 15
/** Arrêtée depuis ce temps, elle n'atteint pas le joueur : elle crie, puis recommence tous les `CRI` secondes. */
const CRI = 4
/** Dans « casse », le bras touche la barricade à cet instant ; le signal de la partie dure 0,4 s : on entre d'autant plus tôt. */
const COUP_DE_CASSE = 16 / 30 - 0.4

export function allure(etat: Allure, fait: Fait, ecoule: number, vitesses: { marche: number; course: number }, saitCasser: boolean): Geste {
  const parcours = Math.hypot(fait.dx, fait.dz) / PAS
  const instant = parcours > SAUT ? 0 : parcours
  etat.vitesse += (instant - etat.vitesse) * (1 - Math.exp(-20 * ecoule))
  const arretee = etat.vitesse < ARRET
  const avant = etat.immobile
  etat.immobile = arretee && !fait.signal ? etat.immobile + ecoule : 0
  // Arrêtée devant la barricade qu'elle vise, elle y fait déjà face : elle y est venue.
  const cap = !arretee && !fait.signal ? Math.atan2(fait.dx, fait.dz) : fait.casse ? null : 'joueur'
  // Entre les deux allures, celle dont la cadence change le moins.
  const nom = etat.vitesse / vitesses.marche < vitesses.course / etat.vitesse ? 'marche' : 'course'
  // Elle s'arrête net pour armer son coup : ses jambes aussi, sans attendre que sa vitesse lissée retombe.
  const jambes = arretee || (fait.signal && instant < ARRET) ? null : ({ nom, cadence: etat.vitesse / vitesses[nom] } as const)
  if (fait.signal) return fait.casse && saitCasser ? { nom: 'casse', cadence: 1, jambes, depuis: COUP_DE_CASSE, presse: true, cap } : { nom: 'signal', cadence: 1, jambes, presse: true, cap }
  if (fait.touche) return { nom: 'touche', cadence: 1, jambes, cap }
  if (jambes) return { ...jambes, jambes, cap }
  return { nom: Math.floor(etat.immobile / CRI) > Math.floor(avant / CRI) ? 'alerte' : 'attente', cadence: 1, jambes, cap }
}

/** Le corps d'un ennemi qui apparaît : un corps libre de sa réserve, sinon celui de son plus ancien mort, sinon un neuf. Ne manque jamais. */
export function choisir<C extends { ennemi: number | null }>(reserve: C[], morts: C[], creer: () => C): C {
  const libre = reserve.find((corps) => corps.ennemi === null && !morts.includes(corps))
  if (libre) return libre
  const rang = morts.findIndex((corps) => reserve.includes(corps))
  if (rang >= 0) return morts.splice(rang, 1)[0]!
  const neuf = creer()
  reserve.push(neuf)
  return neuf
}

/** D'où vient ce qui la tue : le bidon qui explose, que la partie annonce juste après la mort, sinon le joueur. */
export function origine(mort: Evenement & { type: 'mort' }, evenements: Evenement[], joueur: { x: number; z: number }): Triplet {
  const bidon = mort.cause === 'explosion' ? evenements.slice(evenements.indexOf(mort)).find((e) => e.type === 'explosion') : undefined
  return bidon?.point ?? [joueur.x, 0, joueur.z]
}
