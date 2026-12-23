// Compte des images en retard (cahier § 6 : au plus 5 % d'images arrivées plus de 20 ms après la précédente). Logique pure.

export const RETARD_MS = 20

export interface Compte {
  /** Images mesurées : la première sert de repère et ne compte pas. */
  images: number
  enRetard: number
  /** De 0 à 1. */
  part: number
  seuilTenu: boolean
  /** Fréquence de l'écran en Hz, estimée par la médiane des intervalles ; 0 si rien n'a été mesuré. */
  frequence: number
  /** Sous 55 Hz, chaque image frôle les 20 ms : le chiffre n'est pas fiable (docs/recherche/three.md § 11). */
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

/**
 * Nom de la carte graphique : le paramètre RENDERER du contexte WebGL s'il nomme une carte, sinon ce que donne
 * l'extension WEBGL_debug_renderer_info (en voie de retrait dans Firefox), sinon « inconnue ».
 * https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_debug_renderer_info
 */
export function nomCarte(renderer: string | null, extension: string | null): string {
  const nomme = (texte: string | null) => (texte && texte.trim() && texte.trim() !== 'WebKit WebGL' ? texte.trim() : null)
  return nomme(renderer) ?? nomme(extension) ?? 'inconnue'
}

/** Le résultat de la mesure, en texte à copier. */
export function texteMesure(compte: Compte, carte: string, rendu: [number, number], jeu: [number, number], tempsJoue: number, date: Date): string {
  const part = (compte.part * 100).toFixed(1).replace('.', ',')
  return [
    `Canton E1 — mesure du ${date.toLocaleString('fr-FR')}`,
    `Images en retard : ${part} % (${compte.enRetard} sur ${compte.images}) — seuil 5 % : ${compte.seuilTenu ? 'tenu' : 'dépassé'}`,
    `Carte graphique : ${carte}`,
    `Fréquence de l’écran estimée : ${compte.frequence} Hz`,
    ...(compte.peuFiable ? ['Attention : écran sous 55 Hz, chaque image frôle les 20 ms. Ce chiffre n’est pas fiable.'] : []),
    `Rendu de la mesure : ${rendu.join(' × ')} — rendu du jeu : ${jeu.join(' × ')}`,
    `Temps joué : ${Math.floor(tempsJoue)} s`,
  ].join('\n')
}
