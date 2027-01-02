// Les armes du joueur : le pistolet, porté dès le début ou trouvé là où le décor le pose (#113), le second pistolet, et les armes
// payantes qu'il a achetées, fusil de chasse, fusil d'assaut et sulfateuse. Une seule série de valeurs, toutes de sensation. Logique pure : ni physique, ni affichage.
// Le porteur veut des armes qui ont existé (2026-12-26, ticket #56) : un pistolet à 8 coups, tiré coup par coup, et un fusil de chasse
// à deux canons côte à côte. Leurs dégâts et leurs délais gardent, chargeur après chargeur, la puissance des armes qu'ils remplacent
// (pistolet de 15 balles en tir continu : 150 points en 2,75 s ; fusil à pompe de 6 cartouches : 576 points en 5,5 s), pour que les
// vagues et les prix réglés par la simulation restent justes. Depuis, le fusil de chasse est plus fort (porteur, 2026-12-27).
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
  /** Munitions portées hors du chargeur, au plus. */
  reserve: number
  /** Durée du rechargement, en secondes. */
  rechargement: number
  /** Relèvement de la vue à chaque tir, en degrés. */
  recul: number
  /** Écart maximal de la balle à l'axe du viseur, en degrés : à la hanche, puis en visant. */
  dispersion: number
  dispersionVisee: number
  /** Une dans chaque main : on ne vise pas. */
  double?: true
  /** En main, elle empêche de courir. */
  lourde?: true
  /** Combien d'ennemis de plus sa balle va chercher derrière celui qu'elle tue. */
  perce?: number
}

export const ARMES = {
  // Dispersions et réserves reprises d'un bloc : les balles partaient trop de travers, et l'on finissait avec cinq cents balles de pistolet pour vingt cartouches (porteur, 2027-01-02).
  // Sa réserve : de quoi tenir la huitième vague de la difficulté C avec lui seul, en manquant un tir sur trois (panier.test.ts).
  pistolet: { continu: false, delai: 0.16, degats: 15, plombs: 1, chargeur: 8, reserve: 360, rechargement: 1.1, recul: 3, dispersion: 1, dispersionVisee: 0.3 },
  // Un pistolet dans chaque main (porteur, 2026-12-30) : ils tirent tour à tour, deux fois plus vite et deux fois plus longtemps, mais moins droit et sans viser.
  paire: { continu: false, delai: 0.08, degats: 15, plombs: 1, chargeur: 16, reserve: 360, rechargement: 2, recul: 3, dispersion: 2, dispersionVisee: 2, double: true },
  // Ses huit plombs tuent une brute d'un seul coup de près, dans les trois difficultés, et il se recharge vite (porteur, 2026-12-27).
  chasse: { continu: false, delai: 0.25, degats: 24, plombs: 8, chargeur: 2, reserve: 112, rechargement: 1.3, recul: 11, dispersion: 3, dispersionVisee: 1.8 },
  assaut: { continu: true, delai: 0.09, degats: 15, plombs: 1, chargeur: 30, reserve: 420, rechargement: 1.8, recul: 1.8, dispersion: 1.2, dispersionVisee: 0.4 },
  // Une balle par goule en difficulté A, deux en B et en C, douze par seconde, mais mal ajustées, un rechargement très long, et sa réserve part en quarante-cinq secondes (#104).
  sulfateuse: { continu: true, delai: 0.08, degats: 30, plombs: 1, chargeur: 60, reserve: 540, rechargement: 3.2, recul: 1.3, dispersion: 2, dispersionVisee: 1, lourde: true },
  // Celui du compagnon (#121), qui ne s'achète pas : à la lunette, une balle juste qui traverse ceux qu'elle tue ; à verrou, un coup à la fois.
  precision: { continu: false, delai: 1, degats: 200, plombs: 1, chargeur: 5, reserve: 40, rechargement: 2.2, recul: 7, dispersion: 2, dispersionVisee: 0, perce: 3 },
} satisfies Record<string, Arme>
/** Cette arme empêche de courir. */
export const estLourde = (nom: NomArme | null) => nom !== null && 'lourde' in ARMES[nom]

export type NomArme = keyof typeof ARMES
/** Le pistolet, ou la paire qu'il devient : la même réserve de balles. */
export const estPistolet = (nom: string) => nom === 'pistolet' || nom === 'paire'
/** L'arme en main ; null les mains vides, tant qu'il n'a rien trouvé ni acheté. */
export const armeEnMain = ({ portees, enMain }: Pick<EtatArme, 'portees' | 'enMain'>): NomArme | null => portees[enMain]?.nom ?? null
/** L'ordre fixe des armes portées : pistolet ou paire, fusil de chasse, fusil d'assaut, sulfateuse, fusil de précision. */
const ORDRE = Object.keys(ARMES) as NomArme[]
export const PISTOLET = ARMES.pistolet

/** Le relèvement de la vue se résorbe à cette vitesse, en degrés par seconde. */
export const RESORPTION = 14
/** Le relèvement cumulé ne dépasse jamais cet angle, en degrés. */
export const RECUL_MAX = 16
/** Part de sa réserve pleine qu'une boîte de munitions lâchée par un ennemi rend à chaque arme payante portée. */
export const PART_BOITE = 0.25
/** Et ce qu'elle rend de balles au pistolet. */
export const BALLES_BOITE = 2 * PISTOLET.chargeur

const RADIANS = Math.PI / 180

/** Une arme portée : chacune garde son chargeur et sa réserve. */
export interface Portee {
  nom: NomArme
  /** Balles dans le chargeur. */
  balles: number
  /** Munitions hors du chargeur ; sans fin (`Infinity`) pour le pistolet d'un décor où il ne se trouve pas. */
  reserve: number
}

export interface EtatArme {
  /** Les armes portées, dans leur ordre fixe : le pistolet ou la paire, puis les armes payantes achetées. Vide tant qu'il n'a que la mailloche. */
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

/** @param balles La réserve du pistolet au départ ; null : le joueur n'en a pas encore. */
export function creerArme(hasard: () => number, balles: number | null = Infinity) {
  /** Pas avant le prochain tir permis, par arme : un aller-retour d'une arme à l'autre ne raccourcit pas son délai. */
  const attentes = Object.fromEntries(ORDRE.map((nom) => [nom, 0])) as Record<NomArme, number>
  let tirTenu = false
  /** Les balles achetées avant d'avoir de quoi les tirer : elles viennent avec le pistolet. */
  let enPoche = 0
  /** Sans fin, une réserve le reste. */
  const completer = (portee: Portee, balles: number) => {
    if (portee.reserve < ARMES[portee.nom].reserve) portee.reserve = Math.min(ARMES[portee.nom].reserve, portee.reserve + balles)
  }
  const etat: EtatArme = { portees: balles === null ? [] : [{ ...neuve('pistolet'), reserve: balles }], enMain: 0, recul: 0, recharge: 0, vise: false }

  return {
    etat,
    /** Cette arme rejoint les armes portées, neuve et en main, sans en retirer aucune ; le rechargement en cours est annulé. */
    porter(nom: NomArme) {
      etat.portees = [...etat.portees.filter((portee) => portee.nom !== nom), neuve(nom)].sort((a, b) => ORDRE.indexOf(a.nom) - ORDRE.indexOf(b.nom))
      attentes[nom] = 0
      etat.enMain = etat.portees.findIndex((portee) => portee.nom === nom)
      etat.recharge = 0
    },
    /** Il prend un pistolet, chargé, et ces balles : le premier, ou le second, un dans chaque main pour toute la partie. */
    prendrePistolet(balles: number) {
      const premier = etat.portees.find((portee) => portee.nom === 'pistolet')
      const pris = neuve(premier ? 'paire' : 'pistolet')
      if (premier) pris.balles = premier.balles + PISTOLET.chargeur
      pris.reserve = premier ? premier.reserve : enPoche
      completer(pris, balles)
      enPoche = 0
      etat.portees = [pris, ...etat.portees.filter((portee) => portee !== premier)]
      etat.enMain = 0
      etat.recharge = 0
    },
    /** Un coup au corps à corps : il interrompt le rechargement. */
    lacher() {
      etat.recharge = 0
    },
    /** Rend à la réserve de chaque arme portée cette part de son plein, sans le dépasser, et ces `balles` au pistolet, ou les garde pour lui ; sans rien de dit, le plein. */
    remplir(part = 1, balles = PISTOLET.reserve) {
      for (const portee of etat.portees) completer(portee, estPistolet(portee.nom) ? balles : Math.ceil(part * ARMES[portee.nom].reserve))
      if (!etat.portees.some(({ nom }) => estPistolet(nom))) enPoche = Math.min(PISTOLET.reserve, enPoche + balles)
    },
    /** Toutes les réserves sont pleines. */
    plein: () => etat.portees.every(({ nom, reserve }) => reserve >= ARMES[nom].reserve) && (enPoche >= PISTOLET.reserve || etat.portees.some(({ nom }) => estPistolet(nom))),
    /** Avance d'un pas ; si un tir part, rend la direction (vecteur unitaire) de chacune de ses balles ou de ses plombs. */
    avancer({ tir, viser, recharger, prendre, rechargement, lacet, tangage }: CommandesArme): [number, number, number][] | null {
      for (const nom of ORDRE) attentes[nom]--
      etat.recul = Math.max(0, etat.recul - RESORPTION * PAS)
      // Changer d'arme est immédiat et annule le rechargement en cours : l'arme prise peut tirer à ce pas.
      if (prendre !== null && prendre !== etat.enMain && etat.portees[prendre]) {
        etat.enMain = prendre
        etat.recharge = 0
      }
      const portee = etat.portees[etat.enMain]
      etat.vise = viser && !!portee && !('double' in ARMES[portee.nom])
      if (!portee) {
        tirTenu = tir
        return null
      }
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
      if (!clic || attentes[portee.nom] > 0 || portee.balles === 0) return null

      portee.balles--
      attentes[portee.nom] = enPas(a.delai)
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
