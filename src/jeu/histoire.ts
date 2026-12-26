// L'histoire à l'écran : une phrase, la descente au câble, puis une remarque la première fois que le joueur voit chaque chose.
// Textes d'après docs/HISTOIRE.md et docs/EPOQUE.md ; aucune date (docs/V1.md). Logique pure : main.ts l'écrit à l'écran.
import type { Decor } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import type { Vue } from './touches.ts'

/** La phrase d'ouverture, mot pour mot celle du porteur (2026-12-26). */
export const OUVERTURE = 'Vous avez été désigné comme le sonneur.'

/** Où en est l'ouverture : la phrase sur fond noir, puis le câble ; depuis combien de secondes. */
export interface Ouverture {
  etape: 'phrase' | 'cable'
  depuis: number
}
/** Secondes de glisse, du milieu du canal au mur ; puis on lâche la poulie, on tombe au pied du mur et on se tourne vers la grue. */
const [GLISSE, CHUTE, DEMI_TOUR] = [5.5, 0.35, 0.9]
export const DUREES = { phrase: 4.5, glisse: GLISSE, cable: GLISSE + Math.max(CHUTE, DEMI_TOUR) }
/** La phrase reste écrite au début de la descente : même passée vite, elle a été vue. */
export const PHRASE_SUR_LE_CABLE = 2.5
/** Avant ce délai un clic ne passe rien, et la phrase reste écrite trois secondes même en cliquant sans arrêt : les trois lignes d'avant disparaissaient en trois clics impatients, sans être lues. */
const AVANT_DE_PASSER = { phrase: 1.5, cable: 1.5 }

export const suite = ({ etape }: Ouverture): Ouverture | null => (etape === 'phrase' ? { etape: 'cable', depuis: 0 } : null)
/** Un clic ou Espace : la suite, ou rien si c'est trop tôt. */
export const passer = (ouverture: Ouverture): Ouverture | null => (ouverture.depuis < AVANT_DE_PASSER[ouverture.etape] ? ouverture : suite(ouverture))

/** Où commence une partie : à l'arrivée du câble pendant l'ouverture ; une relance, au départ du décor, le pied de la grue. */
export const departDe = (ouverture: Ouverture | null, decor: Decor) => (ouverture && decor.tyrolienne?.arrivee) ?? decor.depart

type Tyrolienne = NonNullable<Decor['tyrolienne']>
/** Le point du câble à cette part de sa longueur : une droite, plus la flèche que lui donne son poids. */
export function surLeCable({ de, a, fleche }: Tyrolienne, part: number): [number, number, number] {
  return [0, 1, 2].map((i) => de[i]! + (a[i]! - de[i]!) * part - (i === 1 ? 4 * fleche * part * (1 - part) : 0)) as [number, number, number]
}
/** Les pieds du joueur pendent à cette distance sous le câble ; il part à cette part du câble, au-dessus de l'eau. */
const PENDU = 2.35
const DEPART_DU_CABLE = 0.4
/** Où le joueur s'arrête, à un bras du mur. */
const A_UN_BRAS = 0.99
const doux = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
/** La part de la glisse déjà faite à chaque centième de sa durée : on prend de la vitesse, puis on freine sur le dernier cinquième. */
const AVANCEE = (() => {
  const vitesses = Array.from({ length: 101 }, (_, i) => (0.3 + 0.7 * Math.min(1, i / 55)) * (1 - 0.8 * doux((i - 80) / 20)))
  const total = vitesses.reduce((s, v) => s + v, 0)
  let somme = 0
  return [0, ...vitesses.map((v) => (somme += v) / total)]
})()

/**
 * La descente, vue par le joueur, à cette seconde : ses pieds, et le regard qui suit le câble, balancé par la glisse. À la fin il
 * est au point d'arrivée, tourné vers `vers`.
 */
export function descente(cable: Tyrolienne, secondes: number, vers: { x: number; z: number }): { x: number; pieds: number; z: number; vue: Vue & { roulis: number } } {
  const t = Math.min(1, Math.max(0, secondes / GLISSE)) * 100
  const rang = Math.min(100, Math.floor(t))
  const avancee = AVANCEE[rang]! + (AVANCEE[rang + 1]! - AVANCEE[rang]!) * (t - rang)
  const part = DEPART_DU_CABLE + (A_UN_BRAS - DEPART_DU_CABLE) * avancee
  const [x, y, z] = surLeCable(cable, part)
  const [x1, y1, z1] = surLeCable(cable, part + 0.01)
  // Le balancement : large dans la glisse, il meurt au mur.
  const balance = Math.sin(secondes * 2.6) * (1 - doux((secondes - GLISSE + 1) / 1))
  const lacetDuCable = Math.atan2(-(x1 - x), -(z1 - z)) + 0.04 * balance
  const { arrivee } = cable
  const chute = Math.min(1, Math.max(0, (secondes - GLISSE) / CHUTE))
  const tour = doux((secondes - GLISSE) / DEMI_TOUR)
  const lacetFinal = Math.atan2(-(vers.x - arrivee.x), -(vers.z - arrivee.z))
  const ecart = Math.atan2(Math.sin(lacetFinal - lacetDuCable), Math.cos(lacetFinal - lacetDuCable))
  return {
    x: x + 0.22 * balance + (arrivee.x - x - 0.22 * balance) * chute,
    pieds: (y - PENDU) * (1 - chute ** 2),
    z: z + (arrivee.z - z) * chute,
    vue: { lacet: lacetDuCable + ecart * tour, tangage: Math.atan2(y1 - y, Math.hypot(x1 - x, z1 - z)) * (1 - tour) - 0.06 * (1 - tour), roulis: -0.07 * balance },
  }
}

interface Remarque {
  texte: string
  /** Vrai quand le joueur a la chose sous les yeux. */
  quand(etat: Etat, decor: Decor): boolean
}
const pres = (etat: Etat, x: number, z: number, niveau: number, distance: number) => Math.hypot(etat.joueur.x - x, etat.joueur.z - z) < distance && Math.abs(etat.joueur.pieds - niveau) < 1.5

/** Dans l'ordre où elles passent quand plusieurs attendent. */
export const REMARQUES: Remarque[] = [
  { texte: 'La grue du quai tient le câble du panier. Le tien s’arrête au mur de l’entrepôt.', quand: (etat) => etat.pas > 60 },
  { texte: 'Écris ta commande : le panier remonte quand elles arrivent, et redescend quand elles se taisent.', quand: (etat) => etat.liste?.point === 'panier' && etat.pas > 60 },
  { texte: 'Frappe le gong quand tu es prêt : elles viendront au bruit.', quand: (etat, decor) => !!decor.gong && etat.vague === 0 && etat.pas > 25 * 60 },
  { texte: 'C’étaient les gens d’ici.', quand: (etat) => etat.compteurs.tues > 0 },
  {
    texte: 'Un cadre marqué d’orange : un sonneur d’avant s’est tenu là. Ses planches ont cédé, le cadre tient encore.',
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
