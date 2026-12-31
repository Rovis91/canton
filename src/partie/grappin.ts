// Le grappin du boss (#99) : il part droit vers là où est le joueur à cet instant ; pris, le joueur est ramené peu à peu vers lui, jusqu'à ce que
// le boss ait encaissé assez de dégâts. Logique pure ; ennemis.ts dit quand il le balance, la partie déplace le joueur.
import { PAS, enPas } from './pas.ts'
import { HAUTEUR_JOUEUR, type Physique, type Triplet } from './physique.ts'

/** Valeurs de sensation, en mètres et en secondes. */
export const GRAPPIN = {
  /** Il le balance en vue du joueur, entre ces deux distances, et le joueur pas plus haut ni plus bas que cela. */
  auMoins: 5,
  portee: 18,
  ecart: 2.5,
  /** D'où il part, au-dessus des pieds du boss. */
  mains: 1.4,
  /** À cette hauteur aussi, rien entre eux : un garde-corps ou un étal retiendrait le joueur, que le boss reprendrait sans fin au lieu de venir. */
  bas: 0.5,
  /** Le balancement qui prévient ; puis, une fois le crochet revenu, au moins ce temps avant le balancement suivant. */
  balance: 1,
  reprise: 8,
  vitesse: 22,
  /** À cette distance de son axe, le crochet accroche le joueur. */
  rayon: 0.8,
  /** L'allure à laquelle il ramène le joueur (m/s). */
  traction: 2.5,
  /** Ce que le boss doit encaisser pour lâcher prise, plomb compris. */
  rupture: 90,
  /** Il lâche de lui-même au bout de ce temps, ou quand un mur les sépare depuis `cache` : on n'est jamais tenu sans fin. */
  auPlus: 10,
  cache: 1,
} as const

/** `reste` : de 1 à 0, ce que le boss doit encore encaisser pour que la prise rompe. */
export interface EtatGrappin {
  etape: 'vol' | 'tient'
  /** La main du boss, et le crochet. */
  de: Triplet
  bout: Triplet
  reste: number
  /** C'est un coéquipier qu'il tient. */
  autre?: true
}
type Corps = { x: number; z: number; pieds: number } | null
/** Où en est le boss au pas : ses pieds, et tout ce qu'il peut encore encaisser. */
export interface Lanceur {
  id: number
  pieds: Triplet
  resistance: number
}

const main = ([x, y, z]: Triplet): Triplet => [x, y + GRAPPIN.mains, z]
const vers = (de: Triplet, a: Triplet) => {
  const v: Triplet = [a[0] - de[0], a[1] - de[1], a[2] - de[2]]
  const loin = Math.hypot(...v) || 1
  return { loin, sens: [v[0] / loin, v[1] / loin, v[2] / loin] as Triplet }
}

/** @param vue Le rayon qu'arrêtent le décor et ce qui est debout dessus : le crochet s'y arrête aussi. */
export function creerGrappin(vue: Physique['lancerRayon']) {
  let enCours: { ennemi: number; etape: 'vol' | 'tient'; de: Triplet; bout: Triplet; sens: Triplet; fait: number; depuis: number; pas: number; cache: number; reste: number; /** Le rang de celui qu'il tient. */ qui: number } | null = null
  return {
    /** Le rang de celui qu'il tient ; null : personne. */
    tenu: () => (enCours?.etape === 'tient' ? enCours.qui : null),
    etat: (): EtatGrappin | null => enCours && { etape: enCours.etape, de: enCours.de, bout: enCours.bout, reste: enCours.reste },
    lancer(ennemi: number, de: Triplet, a: Triplet) {
      enCours = { ennemi, etape: 'vol', de, bout: de, sens: vers(de, a).sens, fait: 0, depuis: 0, pas: 0, cache: 0, reste: 1, qui: 0 }
    },
    /** Un pas : le crochet avance, accroche, ou retombe ; accroché, il suit le joueur jusqu'à la rupture. `boss` : null s'il est mort. `joueurs` : null à la place de celui qui est tombé. */
    avancer(joueurs: Corps | readonly Corps[], boss: Lanceur | null): { ennemi: number; etape: 'prise' | 'rompu' | 'retombe'; point: Triplet } | null {
      const g = enCours
      if (!g) return null
      const finir = (etape: 'rompu' | 'retombe') => {
        enCours = null
        return { ennemi: g.ennemi, etape, point: g.bout }
      }
      if (!boss) return finir(g.etape === 'tient' ? 'rompu' : 'retombe')
      g.de = main(boss.pieds)
      const liste = [joueurs].flat()
      const corpsDe = (joueur: NonNullable<Corps>): Triplet => [joueur.x, joueur.pieds + HAUTEUR_JOUEUR * 0.6, joueur.z]
      if (g.etape === 'tient') {
        const lui = liste[g.qui]
        if (!lui) return finir('retombe')
        const corps = corpsDe(lui)
        g.bout = corps
        g.reste = Math.max(0, 1 - (g.depuis - boss.resistance) / GRAPPIN.rupture)
        const { loin, sens } = vers(g.de, corps)
        g.cache = vue(g.de, sens, loin) === null ? 0 : g.cache + 1
        if (g.reste === 0) return finir('rompu')
        return ++g.pas >= enPas(GRAPPIN.auPlus) || g.cache >= enPas(GRAPPIN.cache) ? finir('retombe') : null
      }
      const pas = Math.min(GRAPPIN.vitesse * PAS, GRAPPIN.portee - g.fait)
      const mur = vue(g.bout, g.sens, pas)
      const avance = mur ?? pas
      g.bout = [g.bout[0] + g.sens[0] * avance, g.bout[1] + g.sens[1] * avance, g.bout[2] + g.sens[2] * avance]
      g.fait += avance
      for (const [qui, joueur] of liste.entries()) {
        if (!joueur) continue
        const corps = corpsDe(joueur)
        const { loin, sens } = vers(g.bout, corps)
        const dessus = Math.hypot(joueur.x - g.bout[0], joueur.z - g.bout[2]) <= GRAPPIN.rayon && g.bout[1] >= joueur.pieds && g.bout[1] <= joueur.pieds + HAUTEUR_JOUEUR
        if (dessus && vue(g.bout, sens, loin) === null) {
          Object.assign(g, { etape: 'tient', bout: corps, depuis: boss.resistance, qui })
          return { ennemi: g.ennemi, etape: 'prise', point: corps }
        }
      }
      return mur !== null || GRAPPIN.portee - g.fait < 1e-6 ? finir('retombe') : null
    },
  }
}
