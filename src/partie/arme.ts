// Les armes du joueur : le pistolet, au réglage de tir retenu par le porteur à E1 (« nerveux »), toujours porté, et une seconde
// arme au plus, fusil à pompe ou fusil d'assaut. Une seule série de valeurs, toutes de sensation. Logique pure : ni physique, ni affichage.
import { PAS, enPas } from './pas.ts'

interface Arme {
  /** Tir continu au clic tenu ; sinon un tir par clic. */
  continu: boolean
  /** Délai entre deux tirs, en secondes. */
  delai: number
  /** Points de vie retirés à l'ennemi par chaque balle ou plomb. */
  degats: number
  /** Balles ou plombs qui partent à chaque tir, chacun avec sa dispersion. */
  plombs: number
  chargeur: number
  /** Munitions portées hors du chargeur, au plus ; sans fin pour le pistolet. */
  reserve: number
  /** Durée du rechargement, en secondes. */
  rechargement: number
  /** Relèvement de la vue à chaque tir, en degrés. */
  recul: number
  /** Écart maximal de la balle à l'axe du viseur, en degrés : à la hanche, puis en visant. */
  dispersion: number
  dispersionVisee: number
}

export const ARMES = {
  pistolet: { continu: true, delai: 0.11, degats: 10, plombs: 1, chargeur: 15, reserve: Infinity, rechargement: 1.1, recul: 1, dispersion: 2, dispersionVisee: 0.6 },
  pompe: { continu: false, delai: 0.8, degats: 8, plombs: 8, chargeur: 6, reserve: 30, rechargement: 2, recul: 4, dispersion: 5, dispersionVisee: 3.5 },
  assaut: { continu: true, delai: 0.09, degats: 14, plombs: 1, chargeur: 30, reserve: 120, rechargement: 1.8, recul: 0.9, dispersion: 2.5, dispersionVisee: 1 },
} satisfies Record<string, Arme>

export type NomArme = keyof typeof ARMES
export const PISTOLET = ARMES.pistolet

/** Le relèvement de la vue se résorbe à cette vitesse, en degrés par seconde. */
export const RESORPTION = 6
/** Le relèvement cumulé ne dépasse jamais cet angle, en degrés. */
export const RECUL_MAX = 8
/** Part de sa réserve pleine qu'une boîte de munitions lâchée par un ennemi rend à la seconde arme. */
export const PART_BOITE = 0.25

const RADIANS = Math.PI / 180

/** Une arme portée : chacune garde son chargeur et sa réserve. */
export interface Portee {
  nom: NomArme
  /** Balles dans le chargeur. */
  balles: number
  /** Munitions hors du chargeur ; sans fin (`Infinity`) pour le pistolet. */
  reserve: number
}

export interface EtatArme {
  /** Les armes portées : le pistolet, puis la seconde arme s'il y en a une. */
  portees: Portee[]
  /** Rang, dans `portees`, de l'arme en main. */
  enMain: number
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
  /** Prendre en main l'arme portée de ce rang. */
  prendre: number | null
  /** Facteur appliqué à la durée d'un rechargement lancé à ce pas (« Mains sûres ») ; 1 sans atout. */
  rechargement: number
  lacet: number
  tangage: number
}

const neuve = (nom: NomArme): Portee => ({ nom, balles: ARMES[nom].chargeur, reserve: ARMES[nom].reserve })

export function creerArme(hasard: () => number) {
  /** Pas avant le prochain tir permis, par arme portée : un aller-retour d'une arme à l'autre ne raccourcit pas son délai. */
  let attentes = [0, 0]
  let tirTenu = false
  const etat: EtatArme = { portees: [neuve('pistolet')], enMain: 0, recul: 0, recharge: 0, vise: false }

  return {
    etat,
    /** Cette arme devient la seconde arme, neuve et en main, à la place de celle qu'on portait ; le rechargement en cours est annulé. */
    porter(nom: NomArme) {
      etat.portees[1] = neuve(nom)
      attentes[1] = 0
      etat.enMain = 1
      etat.recharge = 0
    },
    /** Rend à la réserve de la seconde arme cette part de son plein, sans le dépasser. */
    remplir(part: number) {
      const seconde = etat.portees[1]
      if (seconde) seconde.reserve = Math.min(ARMES[seconde.nom].reserve, seconde.reserve + Math.ceil(part * ARMES[seconde.nom].reserve))
    },
    /** Avance d'un pas ; si un tir part, rend la direction (vecteur unitaire) de chacune de ses balles ou de ses plombs. */
    avancer({ tir, viser, recharger, prendre, rechargement, lacet, tangage }: CommandesArme): [number, number, number][] | null {
      attentes = attentes.map((attente) => attente - 1)
      etat.recul = Math.max(0, etat.recul - RESORPTION * PAS)
      etat.vise = viser
      // Changer d'arme est immédiat et annule le rechargement en cours : l'arme prise peut tirer à ce pas.
      if (prendre !== null && prendre !== etat.enMain && etat.portees[prendre]) {
        etat.enMain = prendre
        etat.recharge = 0
      }
      const portee = etat.portees[etat.enMain]!
      const a = ARMES[portee.nom]
      const clic = tir && (a.continu || !tirTenu)
      tirTenu = tir

      if (etat.recharge > 0) {
        if (--etat.recharge === 0) {
          const prises = Math.min(a.chargeur - portee.balles, portee.reserve)
          portee.balles += prises
          portee.reserve -= prises
        }
        return null
      }
      // R, ou un clic sur chargeur vide, recharge, s'il reste de la réserve.
      if (portee.reserve > 0 && ((recharger && portee.balles < a.chargeur) || (clic && portee.balles === 0))) {
        etat.recharge = enPas(a.rechargement * rechargement)
        return null
      }
      if (!clic || attentes[etat.enMain]! > 0 || portee.balles === 0) return null

      portee.balles--
      attentes[etat.enMain] = enPas(a.delai)
      // Le tir part dans l'axe du viseur au clic : la vue relevée de ce qu'il reste du recul. Ce tir la relève ensuite, une fois.
      const hauteur = Math.min(Math.PI / 2, tangage + etat.recul * RADIANS) // jamais au-delà de la verticale
      etat.recul = Math.min(RECUL_MAX, etat.recul + a.recul)
      const sinL = Math.sin(lacet)
      const cosL = Math.cos(lacet)
      const sinH = Math.sin(hauteur)
      const cosH = Math.cos(hauteur)
      return Array.from({ length: a.plombs }, () => {
        // Dispersion : pour chaque balle ou plomb, un écart tiré dans un disque autour de l'axe, d'au plus l'angle de l'arme.
        const ecart = Math.tan((viser ? a.dispersionVisee : a.dispersion) * RADIANS * Math.sqrt(hasard()))
        const tour = 2 * Math.PI * hasard()
        const aDroite = ecart * Math.cos(tour)
        const enHaut = ecart * Math.sin(tour)
        // axe + aDroite × (droite de la vue) + enHaut × (haut de la vue)
        const x = -sinL * cosH + aDroite * cosL + enHaut * sinL * sinH
        const y = sinH + enHaut * cosH
        const z = -cosL * cosH - aDroite * sinL + enHaut * cosL * sinH
        const norme = Math.hypot(x, y, z)
        return [x / norme, y / norme, z / norme]
      })
    },
  }
}
