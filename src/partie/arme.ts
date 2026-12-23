// Le pistolet et ses préréglages de tir (spec E1). Logique pure : ni physique, ni affichage.
import { PAS, enPas } from './pas.ts'

export interface PrereglageTir {
  nom: string
  /** Ce que le préréglage change, en une ligne, pour l'écran. */
  resume: string
  /** Tir continu au clic tenu ; sinon un tir par clic. */
  continu: boolean
  /** Délai entre deux tirs, en secondes. */
  delai: number
  ballesPourTuer: number
  chargeur: number
  /** Durée du rechargement, en secondes. */
  rechargement: number
  /** Relèvement de la vue à chaque tir, en degrés. */
  recul: number
  /** Écart maximal de la balle à l'axe du viseur, en degrés : à la hanche, puis en visant. */
  dispersion: number
  dispersionVisee: number
}

export const TIRS: PrereglageTir[] = [
  { nom: 'A « sec »', resume: 'coup par coup, 2 balles pour tuer, 8 balles', continu: false, delai: 0.18, ballesPourTuer: 2, chargeur: 8, rechargement: 1.3, recul: 2.5, dispersion: 1.2, dispersionVisee: 0.2 },
  { nom: 'B « nerveux »', resume: 'tir continu, 3 balles pour tuer, 15 balles', continu: true, delai: 0.11, ballesPourTuer: 3, chargeur: 15, rechargement: 1.1, recul: 1, dispersion: 2, dispersionVisee: 0.6 },
  { nom: 'C « lourd »', resume: 'coup par coup lent, 1 balle pour tuer, 6 balles', continu: false, delai: 0.5, ballesPourTuer: 1, chargeur: 6, rechargement: 1.7, recul: 5, dispersion: 0.6, dispersionVisee: 0.1 },
]

/** Le relèvement de la vue se résorbe à cette vitesse, en degrés par seconde. */
export const RESORPTION = 6
/** Le relèvement cumulé ne dépasse jamais cet angle, en degrés. */
export const RECUL_MAX = 8

const RADIANS = Math.PI / 180

export interface EtatArme {
  balles: number
  /** Relèvement de la vue qu'il reste des tirs précédents, en degrés. */
  recul: number
  /** Pas restants du rechargement en cours ; 0 hors rechargement. */
  recharge: number
  vise: boolean
}

export interface CommandesArme {
  tir: boolean
  viser: boolean
  recharger: boolean
  lacet: number
  tangage: number
}

export function creerArme(hasard: () => number) {
  let prereglage = TIRS[0]!
  let attente = 0 // pas avant le prochain tir permis
  let tirTenu = false
  const etat: EtatArme = { balles: prereglage.chargeur, recul: 0, recharge: 0, vise: false }

  return {
    etat,
    /** Change de préréglage de tir, ce qui remplit le chargeur. */
    choisir(nouveau: PrereglageTir) {
      if (nouveau === prereglage) return
      prereglage = nouveau
      etat.balles = nouveau.chargeur
      etat.recharge = 0
      // Le délai en cours ne dépasse pas celui du nouveau préréglage.
      attente = Math.min(attente, enPas(nouveau.delai))
    },
    /** Avance d'un pas ; si une balle part, rend sa direction (vecteur unitaire). */
    avancer({ tir, viser, recharger, lacet, tangage }: CommandesArme): [number, number, number] | null {
      const p = prereglage
      attente--
      etat.recul = Math.max(0, etat.recul - RESORPTION * PAS)
      etat.vise = viser
      const clic = tir && (p.continu || !tirTenu)
      tirTenu = tir

      if (etat.recharge > 0) {
        if (--etat.recharge === 0) etat.balles = p.chargeur
        return null
      }
      // R, ou un clic sur chargeur vide, recharge.
      if ((recharger && etat.balles < p.chargeur) || (clic && etat.balles === 0)) {
        etat.recharge = enPas(p.rechargement)
        return null
      }
      if (!clic || attente > 0) return null

      etat.balles--
      attente = enPas(p.delai)
      // La balle part dans l'axe du viseur au clic : la vue relevée de ce qu'il reste du recul. Ce tir la relève ensuite.
      const hauteur = Math.min(Math.PI / 2, tangage + etat.recul * RADIANS) // jamais au-delà de la verticale
      etat.recul = Math.min(RECUL_MAX, etat.recul + p.recul)
      // Dispersion : un écart tiré dans un disque autour de l'axe, d'au plus l'angle du préréglage.
      const ecart = Math.tan((viser ? p.dispersionVisee : p.dispersion) * RADIANS * Math.sqrt(hasard()))
      const tour = 2 * Math.PI * hasard()
      const aDroite = ecart * Math.cos(tour)
      const enHaut = ecart * Math.sin(tour)
      const sinL = Math.sin(lacet)
      const cosL = Math.cos(lacet)
      const sinH = Math.sin(hauteur)
      const cosH = Math.cos(hauteur)
      // axe + aDroite × (droite de la vue) + enHaut × (haut de la vue)
      const x = -sinL * cosH + aDroite * cosL + enHaut * sinL * sinH
      const y = sinH + enHaut * cosH
      const z = -cosL * cosH - aDroite * sinL + enHaut * cosL * sinH
      const norme = Math.hypot(x, y, z)
      return [x / norme, y / norme, z / norme]
    },
  }
}
