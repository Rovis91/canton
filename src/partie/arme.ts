// Le pistolet, au réglage de tir retenu par le porteur à E1 (« nerveux »). Logique pure : ni physique, ni affichage.
import { PAS, enPas } from './pas.ts'

export const PISTOLET = {
  /** Tir continu au clic tenu ; sinon un tir par clic. */
  continu: true,
  /** Délai entre deux tirs, en secondes. */
  delai: 0.11,
  /** Points de vie retirés à l'ennemi par chaque balle. */
  degats: 10,
  chargeur: 15,
  /** Durée du rechargement, en secondes. */
  rechargement: 1.1,
  /** Relèvement de la vue à chaque tir, en degrés. */
  recul: 1,
  /** Écart maximal de la balle à l'axe du viseur, en degrés : à la hanche, puis en visant. */
  dispersion: 2,
  dispersionVisee: 0.6,
}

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
  const p = PISTOLET
  let attente = 0 // pas avant le prochain tir permis
  let tirTenu = false
  const etat: EtatArme = { balles: p.chargeur, recul: 0, recharge: 0, vise: false }

  return {
    etat,
    /** Avance d'un pas ; si une balle part, rend sa direction (vecteur unitaire). */
    avancer({ tir, viser, recharger, lacet, tangage }: CommandesArme): [number, number, number] | null {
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
      // Dispersion : un écart tiré dans un disque autour de l'axe, d'au plus l'angle du pistolet.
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
