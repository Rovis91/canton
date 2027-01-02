// Le filet du pêcheur (#88) : il part droit vers là où est le joueur à cet instant, s'ouvre en chemin et retombe. Logique pure.
import { PAS } from './pas.ts'
import { HAUTEUR_JOUEUR, type Physique, type Triplet } from './physique.ts'

/** Valeurs de sensation, en mètres et en secondes. */
export const FILET = {
  /** D'où il se lance : en vue du joueur, à cette distance au plus, et le joueur pas plus haut que cela au-dessus de lui. */
  portee: 12,
  montee: 2.5,
  /** Plus près que cela du joueur, le pêcheur recule en attendant de relancer. */
  recul: 5,
  /** D'où part le filet, au-dessus de ses pieds. */
  mains: 1.5,
  /** Le balancement qui prévient ; puis le temps de reprendre le filet avant d'en balancer un autre. */
  balance: 1.2,
  reprise: 4,
  vitesse: 12,
  /** Son rayon quand il quitte la main, et grand ouvert, au bout de tant de mètres. */
  rayon: [0.4, 1.4],
  ouverture: 4,
  /** Le joueur pris : combien de temps, et l'allure qu'il ne dépasse plus (m/s) : moins de la moitié de celle d'une goule, qui le rattrape. */
  prise: 2.5,
  allure: 1.8,
  /** Jamais plus de pêcheurs en jeu à la fois. */
  enJeu: 4,
} as const

type Corps = { x: number; z: number; pieds: number }
export interface EtatFilet {
  id: number
  position: Triplet
  /** Où il va : un vecteur unitaire. */
  sens: Triplet
  rayon: number
}

/** @param vue Le rayon qu'arrêtent le décor et ce qui est debout dessus : le filet s'y arrête aussi. */
export function creerFilets(vue: Physique['lancerRayon']) {
  let lances = 0
  let enVol: (EtatFilet & { fait: number; reste: number })[] = []
  const vers = (de: Triplet, a: Triplet) => {
    const v: Triplet = [a[0] - de[0], a[1] - de[1], a[2] - de[2]]
    const loin = Math.hypot(...v) || 1
    return { loin, sens: [v[0] / loin, v[1] / loin, v[2] / loin] as Triplet }
  }
  return {
    etat: (): EtatFilet[] => enVol.map(({ id, position, sens, rayon }) => ({ id, position, sens, rayon })),
    lancer(de: Triplet, a: Triplet) {
      const { loin, sens } = vers(de, a)
      enVol.push({ id: ++lances, position: de, sens, rayon: FILET.rayon[0], fait: 0, reste: loin })
      return lances
    },
    /** Un pas : chaque filet avance ; il prend le joueur qu'il recouvre (`joueur` : son rang dans la liste, s'il n'est pas le premier), ou retombe contre un mur ou au bout de sa course. */
    avancer(joueurs: Corps | readonly Corps[]) {
      const finis: { filet: number; etape: 'prise' | 'retombe'; point: Triplet; joueur?: number }[] = []
      enVol = enVol.filter((f) => {
        const pas = Math.min(FILET.vitesse * PAS, f.reste)
        const mur = vue(f.position, f.sens, pas)
        const avance = mur ?? pas
        f.position = [f.position[0] + f.sens[0] * avance, f.position[1] + f.sens[1] * avance, f.position[2] + f.sens[2] * avance]
        f.fait += avance
        f.reste -= avance
        f.rayon = FILET.rayon[0] + (FILET.rayon[1] - FILET.rayon[0]) * Math.min(1, f.fait / FILET.ouverture)
        const [x, y, z] = f.position
        // Sur lui, et sans mur entre eux : il ne prend personne de l'autre côté d'une cloison.
        const pris = [joueurs].flat().findIndex((joueur) => {
          const { loin, sens } = vers(f.position, [joueur.x, joueur.pieds + HAUTEUR_JOUEUR / 2, joueur.z])
          const dessus = Math.hypot(joueur.x - x, joueur.z - z) <= f.rayon && y >= joueur.pieds && y <= joueur.pieds + HAUTEUR_JOUEUR
          return dessus && vue(f.position, sens, loin) === null
        })
        if (pris >= 0 || mur !== null || f.reste < 1e-6) finis.push({ filet: f.id, etape: pris >= 0 ? 'prise' : 'retombe', point: f.position, ...(pris > 0 && { joueur: pris }) })
        else return true
        return false
      })
      return finis
    },
  }
}
