// L'histoire à l'écran : trois lignes, la descente au câble, puis une remarque la première fois que le joueur voit chaque chose.
// Textes d'après docs/HISTOIRE.md et docs/EPOQUE.md ; aucune date (docs/V1.md). Logique pure : main.ts l'écrit à l'écran.
import type { Decor } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'

/** L'ouverture, mot pour mot celle de docs/HISTOIRE.md : une voix des tiens, une ligne à la fois sur fond noir. */
export const OUVERTURE = [
  'Les goules sont revenues au bord du canal. Elles nous entendent.',
  'Va en face et fais du bruit. Tant qu’elles viennent à toi, elles ne viennent pas à nous.',
  'Écris ce qu’il te faut, mets-le dans le panier : on te l’enverra. Toi, tiens bon.',
]
/** Durée d'une ligne, puis de la descente, en secondes. */
export const DUREE_LIGNE = 5
export const DUREE_DESCENTE = 8

type Place = { x: number; pieds: number; z: number }
/** La part de la descente passée sur le câble ; le reste, on lâche la poulie et on tombe au pied de la grue. */
const SUR_LE_CABLE = 0.9
/** Du milieu du canal, haut sur l'eau, jusque sous la flèche de la grue. */
const [DEBUT, LACHER]: [Place, Place] = [{ x: 63.6, pieds: 12, z: -36 }, { x: 62.2, pieds: 3, z: 6 }]
const entre = (a: Place, b: Place, k: number): Place => ({ x: a.x + (b.x - a.x) * k, pieds: a.pieds + (b.pieds - a.pieds) * k, z: a.z + (b.z - a.z) * k })

/** Où est le joueur à cette part (0 à 1) de la descente, qui finit à son départ. */
export function descente(part: number, depart: Place): Place {
  const k = Math.min(1, Math.max(0, part))
  if (k < SUR_LE_CABLE) return entre(DEBUT, LACHER, 1 - (1 - k / SUR_LE_CABLE) ** 1.5)
  const chute = (k - SUR_LE_CABLE) / (1 - SUR_LE_CABLE)
  return { ...entre(LACHER, depart, chute), pieds: LACHER.pieds + (depart.pieds - LACHER.pieds) * chute ** 2 }
}

interface Remarque {
  texte: string
  /** Vrai quand le joueur a la chose sous les yeux. */
  quand(etat: Etat, decor: Decor): boolean
}
const pres = (etat: Etat, x: number, z: number, niveau: number, distance: number) => Math.hypot(etat.joueur.x - x, etat.joueur.z - z) < distance && Math.abs(etat.joueur.pieds - niveau) < 1.5

/** Dans l'ordre où elles passent quand plusieurs attendent. */
export const REMARQUES: Remarque[] = [
  { texte: 'La grue du quai tient le câble. Par lui on descend, par lui descend le panier.', quand: (etat) => etat.pas > 60 },
  { texte: 'Écris ta commande : le panier remonte quand elles arrivent, et redescend quand elles se taisent.', quand: (etat) => etat.liste?.point === 'panier' && etat.pas > 60 },
  { texte: 'C’étaient les gens d’ici.', quand: (etat) => etat.compteurs.tues > 0 },
  {
    texte: 'Un chiffon orange sur ce cadre : un sonneur d’avant s’est tenu là. Ses planches ont cédé, le cadre tient encore.',
    quand: (etat, decor) => etat.emplacements.some((e) => !e.cassable && e.etat === 'vide' && decor.emplacements?.[e.nom] && pres(etat, decor.emplacements[e.nom]!.centre[0], decor.emplacements[e.nom]!.centre[2], decor.emplacements[e.nom]!.centre[1] - decor.emplacements[e.nom]!.taille[1] / 2, 7)),
  },
  { texte: 'Un fût roulé là depuis le quai, marqué d’orange : le piège d’un autre sonneur.', quand: (etat) => etat.bidons.some((b) => b.etat === 'pose' && pres(etat, b.x, b.z, b.pieds, 7)) },
  { texte: 'La ligne sombre sur les murs : l’eau est montée jusque-là. La vase, elle, est restée.', quand: (etat) => etat.vague >= 1 && etat.moment === 'intermede' && etat.joueur.z > 16 },
  { texte: 'Ton bruit porte de plus en plus loin. Il en vient d’autres.', quand: (etat) => etat.vague >= 3 && etat.moment === 'vague' },
]

const PAS_DE_REMARQUE = 7 * 60
const PAS_ENTRE_REMARQUES = 2 * 60

/** Les remarques d'une visite : chacune une seule fois, même après « Rejouer ». `avancer` rend celle à écrire, ou une chaîne vide. */
export function creerRemarques(decor: Decor) {
  const dites = new Set<Remarque>()
  let enCours: { texte: string; debut: number } | null = null
  return {
    avancer(etat: Etat): string {
      // Une nouvelle partie repart au pas 0 : la remarque de la précédente s'efface.
      if (enCours && etat.pas < enCours.debut) enCours = null
      if (enCours && etat.pas < enCours.debut + PAS_DE_REMARQUE) return enCours.texte
      if (etat.finie || (enCours && etat.pas < enCours.debut + PAS_DE_REMARQUE + PAS_ENTRE_REMARQUES)) return ''
      const suivante = REMARQUES.find((r) => !dites.has(r) && r.quand(etat, decor))
      if (!suivante) return ''
      dites.add(suivante)
      enCours = { texte: suivante.texte, debut: etat.pas }
      return suivante.texte
    },
  }
}
