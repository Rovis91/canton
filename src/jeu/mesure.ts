// La mesure des images en retard (GDD § 6 : au plus 5 % d'images arrivées plus de 20 ms après la précédente) : la partie
// qu'elle joue, le compte de ses images et le texte de son résultat. Rien ici ne touche à la page.
import type { Decor } from '../partie/decor.ts'
import { sansDegat, type Difficulte } from '../partie/difficulte.ts'
import { MAX_ENNEMIS, creerNavigation } from '../partie/navigation.ts'
import type { Options } from '../partie/partie.ts'

export const RETARD_MS = 20
/** Autant de sprinteuses que de brutes, le reste de goules, comme aux grosses vagues. */
const SORTES = ['goule', 'goule', 'brute', 'goule', 'goule', 'sprinteuse'] as const

/**
 * La partie de la mesure (spec E2, « Mesure ») : le décor du jeu, les 30 ennemis qu'un jeu peut porter, des trois sortes, répartis
 * sur tout leur sol dès le premier pas, et dont les coups ne retirent rien au robot du circuit : mort, il ne ferait plus rien bouger.
 */
export async function partieDeMesure(decor: Decor, difficulte: Difficulte): Promise<Options> {
  const navigation = await creerNavigation(decor)
  const { places } = navigation
  navigation.liberer()
  // Au village, le compagnon prend une de leurs places.
  const ennemis = Array.from({ length: MAX_ENNEMIS - (decor.lagune ? 1 : 0) }, (_, i) => {
    const { x, y, z } = places[Math.floor((i * places.length) / MAX_ENNEMIS)]!
    return { type: SORTES[i % SORTES.length]!, x, z, pieds: y }
  })
  return { decor, difficulte: sansDegat(difficulte), ennemis }
}

export interface Compte {
  /** Images mesurées : la première sert de repère et ne compte pas. */
  images: number
  enRetard: number
  /** De 0 à 1. */
  part: number
  seuilTenu: boolean
  /** Fréquence de l'écran en Hz, estimée par la médiane des intervalles ; 0 si rien n'a été mesuré. */
  frequence: number
  /** Sous 55 Hz, chaque image frôle les 20 ms : le chiffre n'est pas fiable (docs/recherche/bibliotheques.md, « three »). */
  peuFiable: boolean
}

export function compterImages(horodatagesMs: number[]): Compte {
  const intervalles = horodatagesMs.slice(1).map((t, i) => t - horodatagesMs[i]!)
  const images = intervalles.length
  if (images === 0) return { images: 0, enRetard: 0, part: 0, seuilTenu: true, frequence: 0, peuFiable: false }
  const enRetard = intervalles.filter((i) => i > RETARD_MS).length
  const mediane = intervalles.toSorted((a, b) => a - b)[Math.floor(images / 2)]!
  // Comparaison en entiers : 5 % pile tient le seuil, sans erreur d'arrondi.
  const frequence = Math.round(1000 / mediane)
  return { images, enRetard, part: enRetard / images, seuilTenu: enRetard * 20 <= images, frequence, peuFiable: Math.round(10_000 / mediane) < 550 } // au dixième de hertz : 54,6 Hz s'affiche « 55 » mais reste sous le seuil
}

/** Guette un jeu qui saccade : rend vrai quand plus du quart des 300 dernières images jouées sont en retard, par paquets de 300. */
export function creerVeille() {
  let [images, enRetard] = [0, 0]
  return (ecartMs: number) => {
    images++
    if (ecartMs > RETARD_MS) enRetard++
    if (images < 300) return false
    const saccade = enRetard > images / 4
    images = enRetard = 0
    return saccade
  }
}

/**
 * Nom de la carte graphique : le paramètre RENDERER du contexte WebGL s'il nomme une carte, sinon ce que donne
 * l'extension WEBGL_debug_renderer_info (en voie de retrait dans Firefox), sinon « inconnue ».
 * https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_debug_renderer_info
 */
export function nomCarte(renderer: string | null, extension: string | null): string {
  const nomme = (texte: string | null) => (texte && texte.trim() && texte.trim() !== 'WebKit WebGL' ? texte.trim() : null)
  return nomme(renderer) ?? nomme(extension) ?? 'inconnue'
}

/** Le résultat de la mesure, en texte à lire à l'écran. `dans` nomme le décor dans la phrase. */
export function texteMesure(dans: string, compte: Compte, carte: string, rendu: [number, number], jeu: [number, number], tempsJoue: number, date: Date): string {
  const part = (compte.part * 100).toFixed(1).replace('.', ',')
  return [
    `Canton — mesure dans ${dans}, ${MAX_ENNEMIS} ennemis, du ${date.toLocaleString('fr-FR')}`,
    `Images en retard : ${part} % (${compte.enRetard} sur ${compte.images}) — seuil 5 % : ${compte.seuilTenu ? 'tenu' : 'dépassé'}`,
    `Carte graphique : ${carte}`,
    `Fréquence de l’écran estimée : ${compte.frequence} Hz`,
    ...(compte.peuFiable ? ['Attention : écran sous 55 Hz, chaque image frôle les 20 ms. Ce chiffre n’est pas fiable.'] : []),
    `Rendu de la mesure : ${rendu.join(' × ')} — rendu du jeu : ${jeu.join(' × ')}`,
    `Temps joué : ${Math.floor(tempsJoue)} s`,
  ].join('\n')
}
