// Le calcul du son par lieu : ce qu'un endroit fait à un bruit, où il se place, lequel cède quand il y en a trop. Rien ici ne parle
// au navigateur : tout se teste sous Node. Repère de la partie : x vers l'est, y vers le haut, z vers le sud, en mètres.
import { PRES, type Famille, type NomSon, type Son } from './banque.ts'

/** Ce qu'est un endroit de la carte : mêmes mots que `src/partie/decor.ts` (E4). */
export type Nature = 'couvert' | 'ciel ouvert' | 'rue' | 'pont' | 'terrasse'
/** Les quatre acoustiques du cahier (§ 5). */
export type Acoustique = 'rue' | 'ruelle ou cour' | 'petite pièce' | 'grand volume'

/** Un endroit de la carte. Ceux de E4 conviennent tels quels ; `acoustique` corrige celle que donne la nature (une petite pièce). */
export interface Endroit {
  lieu: string
  nature: Nature
  acoustique?: Acoustique
}

export interface Position {
  x: number
  y: number
  z: number
}

/** Où sont les oreilles du joueur ; `lacet` comme dans la partie : 0 regarde vers le nord, positif tourne à gauche. */
export interface Ecouteur extends Position {
  lacet: number
}

interface Echo {
  /** Temps, en secondes, pour que l'écho perde 60 dB. */
  duree: number
  /** Au-dessus de cette fréquence, en hertz, l'écho s'éteint : les murs rendent moins d'aigus. */
  coupure: number
}

/** L'empreinte de chaque lieu. Courtes, et sans retour net de façade : le porteur entend « encore trop d'écho » (2026-12-25). */
export const ACOUSTIQUES: Record<Acoustique, Echo> = {
  rue: { duree: 0.6, coupure: 3500 },
  'ruelle ou cour': { duree: 0.5, coupure: 4000 },
  'petite pièce': { duree: 0.3, coupure: 5000 },
  'grand volume': { duree: 0.8, coupure: 3000 },
}

/**
 * Quel bruit réveille quel lieu : de combien de décibels l'écho entier reste sous le bruit lui-même. Un tir, très fort, en a besoin de
 * moins qu'un pas ou une voix ; entre dedans et dehors, l'écart reste petit : le porteur trouvait qu'il changeait « trop ».
 */
export const ECHOS: Record<Famille, Record<Acoustique, number>> = {
  tir: { rue: 32, 'ruelle ou cour': 31, 'petite pièce': 28, 'grand volume': 28 },
  choc: { rue: 26, 'ruelle ou cour': 25, 'petite pièce': 23, 'grand volume': 21 },
  pas: { rue: 23, 'ruelle ou cour': 22, 'petite pièce': 20, 'grand volume': 18 },
  voix: { rue: 23, 'ruelle ou cour': 22, 'petite pièce': 20, 'grand volume': 18 },
}

/** Volume de l'écho d'un bruit né dans cet endroit, par rapport au bruit. Sans famille, aucun écho : le fond, les vagues. */
export const forceEcho = (famille: Famille | undefined, endroit: Endroit) =>
  famille ? 10 ** (-ECHOS[famille][acoustique(endroit)] / 20) * NATURES[endroit.nature].echo : 0

/** Ce que chaque nature donne : l'acoustique et sa part (à découvert, en haut, presque rien ne revient), le vent et ce qu'il garde d'aigus. */
export const NATURES: Record<Nature, { acoustique: Acoustique; echo: number; vent: number; aigusDuVent: number }> = {
  couvert: { acoustique: 'grand volume', echo: 1, vent: 0.35, aigusDuVent: 350 },
  'ciel ouvert': { acoustique: 'ruelle ou cour', echo: 1, vent: 0.7, aigusDuVent: 4000 },
  rue: { acoustique: 'rue', echo: 1, vent: 0.8, aigusDuVent: 4000 },
  pont: { acoustique: 'rue', echo: 0.35, vent: 1.1, aigusDuVent: 8000 },
  terrasse: { acoustique: 'ruelle ou cour', echo: 0.35, vent: 1.05, aigusDuVent: 8000 },
}

export const acoustique = (endroit: Endroit) => endroit.acoustique ?? NATURES[endroit.nature].acoustique

/**
 * Ce que les murs entre deux endroits enlèvent à un son : 0 rien, 1 tout ce qu'un mur peut enlever.
 * `degage` : le jeu sait s'il y a une ligne droite sans mur entre les deux ; sans lui, seule la carte parle. Il le faut entre deux
 * salles du même lieu : la carte de E4 nomme pareil deux bâtiments couverts d'un même lieu, qui passeraient pour une seule salle.
 */
export function etouffement(ecoute: Endroit, source: Endroit, degage?: boolean): number {
  const dedans = ecoute.nature === 'couvert'
  const separes = dedans !== (source.nature === 'couvert') || (dedans && (ecoute.lieu !== source.lieu || acoustique(ecoute) !== acoustique(source)))
  const carte = separes ? 1 : ecoute.lieu === source.lieu ? 0 : 0.4
  if (degage === undefined) return carte
  return degage ? carte * 0.25 : Math.max(carte, 0.7)
}

export interface Placement {
  /** Volume du son direct. */
  volume: number
  /** Volume envoyé à l'écho, avant `forceEcho` : il baisse moins vite avec la distance, un bruit lointain est surtout de l'écho. */
  echo: number
  /** -1 à gauche, 1 à droite. */
  cote: number
  /** Fréquence, en hertz, au-dessus de laquelle le son est coupé. */
  coupure: number
}

const OUVERT = 20000
const DERRIERE_UN_MUR = 900
/** Un mur plein laisse passer 40 % du volume, en plus des aigus qu'il coupe. */
const A_TRAVERS = 0.4

/** Comment un son arrive aux oreilles. `gain` : en décibels, ce qui l'amène à son niveau dans le jeu. Sans position, il vient du joueur. */
export function placer(gain: number, { portee, plancher = 0 }: Pick<Son, 'portee' | 'plancher'>, ecouteur: Ecouteur, source: Position | undefined, mur = 0): Placement {
  const plein = 10 ** (gain / 20)
  const [dx, dy, dz] = source ? [source.x - ecouteur.x, source.y - ecouteur.y, source.z - ecouteur.z] : [0, 0, 0]
  const distance = Math.hypot(dx, dy, dz)
  const parLaDistance = portee / Math.max(portee, distance)
  const parLeMur = A_TRAVERS ** mur
  // Tout près, un son n'est pas d'un seul côté.
  const ecart = Math.max(distance, 1)
  const cote = (dx * Math.cos(ecouteur.lacet) - dz * Math.sin(ecouteur.lacet)) / ecart
  const devant = (-dx * Math.sin(ecouteur.lacet) - dz * Math.cos(ecouteur.lacet)) / ecart
  // Derrière soi, un peu moins d'aigus : deux haut-parleurs ne savent pas placer un son dans le dos.
  const derriere = OUVERT * 0.35 ** Math.max(0, -devant)
  const volume = Math.max(parLaDistance * parLeMur, distance < PRES ? plancher : 0)
  return {
    volume: plein * volume,
    echo: plein * Math.sqrt(parLaDistance) * parLeMur,
    cote: 0.9 * cote,
    coupure: Math.min(derriere, OUVERT * (DERRIERE_UN_MUR / OUVERT) ** mur),
  }
}

export const VOIX_AU_PLUS = 12

interface EnCours {
  importance: number
  volume: number
}

/**
 * Qui laisse sa place quand tout est pris : le rang de la voix qui cède, `undefined` s'il reste de la place, ou `'aucune'` si le
 * nouveau son est le moins important de tous. À importance égale, le plus faible cède, puis le plus ancien.
 */
export function quiCede(voix: readonly EnCours[], nouvelle: EnCours, places = VOIX_AU_PLUS): number | undefined | 'aucune' {
  if (voix.length < places) return undefined
  let rang = 0
  for (let i = 1; i < voix.length; i++) {
    const [a, b] = [voix[i]!, voix[rang]!]
    if (a.importance < b.importance || (a.importance === b.importance && a.volume < b.volume)) rang = i
  }
  const perdante = voix[rang]!
  return nouvelle.importance > perdante.importance || (nouvelle.importance === perdante.importance && nouvelle.volume >= perdante.volume) ? rang : 'aucune'
}

/**
 * L'empreinte d'un lieu, sa réponse à un claquement : du bruit qui s'éteint en perdant ses aigus. Deux canaux différents, pour que
 * l'écho entoure. Chacun porte la moitié de l'énergie d'un claquement, comme un son placé au milieu, comptée avant de couper les
 * aigus : `ECHOS` se lit donc en vrais décibels pour les graves, et l'écho des aigus est plus faible encore.
 */
export function reponse({ duree, coupure }: Echo, frequence: number, hasard = Math.random): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const canal = () => {
    const echantillons = new Float32Array(Math.ceil(duree * frequence))
    let sortie = 0
    let energie = 0
    for (let i = 0; i < echantillons.length; i++) {
      const t = i / echantillons.length
      const [bruit, reste] = [hasard() * 2 - 1, Math.exp(-6.91 * t)]
      // Un filtre du premier ordre qui se ferme jusqu'au quart de sa coupure.
      const part = 1 - Math.exp((-2 * Math.PI * coupure * 0.25 ** t) / frequence)
      sortie += part * (bruit - sortie)
      echantillons[i] = sortie * reste
      energie += (bruit * reste) ** 2
    }
    return echantillons.map((v) => v * Math.sqrt(0.5 / energie))
  }
  return [canal(), canal()]
}

/** Une variante au hasard parmi `nombre`, jamais la précédente s'il y a le choix. */
export function varier(nombre: number, precedente: number | undefined, hasard = Math.random): number {
  if (nombre < 2 || precedente === undefined) return Math.floor(hasard() * nombre)
  const rang = Math.floor(hasard() * (nombre - 1))
  return rang >= precedente ? rang + 1 : rang
}

export type Sol = 'pierre' | 'bois' | 'eau' | 'sable'
export type Marcheur = 'joueur' | 'goule'
/** Mètres entre deux bruits de pas. */
export const PAS: Record<Marcheur, number> = { joueur: 2, goule: 1.4 }

/** Le bruit d'un pas. Sur l'eau et le sable, la goule prend les pas du joueur, ralentis et plus forts. */
export function bruitDePas(qui: Marcheur, sol: Sol): { nom: NomSon; vitesse: number; plus: number } {
  if (qui === 'joueur') return { nom: `pas-${sol}`, vitesse: 1, plus: 0 }
  return sol === 'pierre' || sol === 'bois' ? { nom: `goule-pas-${sol}`, vitesse: 1, plus: 0 } : { nom: `pas-${sol}`, vitesse: 0.75, plus: 9 }
}

/** Compte les mètres d'un marcheur : `true` quand un pied touche le sol. */
export function creerFoulee(qui: Marcheur) {
  let reste = PAS[qui] / 2
  return (metres: number): boolean => {
    reste -= metres
    if (reste > 0) return false
    // Un seul pas par appel, même après un grand bond.
    reste = PAS[qui] - (-reste % PAS[qui])
    return true
  }
}

/** Secondes de silence, sans tir ni goule, avant qu'un bruit rare soit permis ; puis écarts entre deux. */
export const RARES = { silence: 40, ecart: [40, 120] } as const

/** Décide des bruits rares. `temps` : une horloge en secondes qui ne recule pas. */
export function creerRares(hasard = Math.random) {
  const tirer = () => RARES.ecart[0] + hasard() * (RARES.ecart[1] - RARES.ecart[0])
  let calme = 0
  let prochain = tirer()
  return {
    /** Un tir ou une goule : le silence repart de zéro. */
    danger(temps: number) {
      calme = Math.max(calme, temps)
      prochain = Math.max(prochain, calme + RARES.silence)
    },
    /** `true` quand c'est le moment d'un bruit rare. */
    tour(temps: number): boolean {
      if (temps < prochain) return false
      prochain = temps + tirer()
      return true
    },
  }
}
