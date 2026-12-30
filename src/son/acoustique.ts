// Le calcul du son par lieu : ce qu'un endroit fait à un bruit, où il se place, lequel cède quand il y en a trop. Rien ici ne parle
// au navigateur : tout se teste sous Node. Repère de la partie : x vers l'est, y vers le haut, z vers le sud, en mètres.
import { PRES, type Famille, type NomSon, type Son } from './banque.ts'
import { ZONES } from './zones.ts'

/** Ce qu'est un endroit de la carte : mêmes mots que `src/partie/decor.ts` (E4). */
export type Nature = 'couvert' | 'ciel ouvert' | 'rue' | 'pont' | 'terrasse'

/** Un type d'écho : la taille de l'espace et la matière de ses surfaces (porteur, 2026-12-26). */
export interface TypeEcho {
  taille: Taille
  matiere: Matiere
}
export type Taille = 'petite pièce' | 'salle' | 'halle' | 'cour' | 'rue' | 'dehors'
export type Matiere = 'dur' | 'bois' | 'doux'

/** Un endroit de la carte. Ceux de E4 conviennent tels quels ; avec le nom de sa `zone`, il en a l'écho, sinon celui de sa nature. */
export interface Endroit {
  lieu: string
  nature: Nature
  /** Le nom de sa zone sur le plan : une clé de `ZONES`. */
  zone?: string
  /** Impose un type d'écho : la page d'écoute, une pièce que le plan ne nomme pas. */
  echo?: TypeEcho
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

/** Ce que la taille de l'espace fait à l'écho. */
export const TAILLES: Record<Taille, { duree: number; retard: number; coupure: number; plus: number; rebonds?: [secondes: number, force: number][] }> = {
  // `duree` : secondes pour perdre 60 dB. `retard` : avant que les premiers murs répondent.
  // `coupure` : les aigus que l'écho garde, en hertz. `plus` : décibels ajoutés à la force de `ECHOS`.
  // `rebonds` : les façades qui renvoient le bruit une par une, en secondes après le retard, et leur force à côté du reste de l'écho.
  // Chaque taille a son allure, pas seulement sa force : une salle claque court, la halle traîne, une rue répète, une cour plus vite, dehors une seule
  // réponse arrive de loin. Le porteur : trop d'écho à 2,4 s (2026-12-25), « inexistants » 30 dB sous un tir, puis « super » ainsi, la
  // halle un peu plus forte (2026-12-26).
  'petite pièce': { duree: 0.3, retard: 0.003, coupure: 5000, plus: 3 },
  salle: { duree: 0.6, retard: 0.008, coupure: 4500, plus: 3 },
  halle: { duree: 1.6, retard: 0.035, coupure: 3000, plus: 8 },
  cour: { duree: 0.6, retard: 0.03, coupure: 4000, plus: 1, rebonds: [[0.06, 6], [0.12, 4], [0.18, 2.5]] },
  rue: { duree: 0.8, retard: 0.02, coupure: 3500, plus: 1, rebonds: [[0.1, 5], [0.2, 2.5]] },
  dehors: { duree: 0.4, retard: 0.22, coupure: 3000, plus: -7 },
}

/** Ce que les surfaces en font : la pierre, la brique et les carreaux renvoient tout ; le bois boit un peu ; les sacs et les étoffes étouffent. */
export const MATIERES: Record<Matiere, { duree: number; coupure: number; plus: number }> = {
  dur: { duree: 1, coupure: 1, plus: 0 },
  bois: { duree: 0.7, coupure: 0.6, plus: -2 },
  doux: { duree: 0.45, coupure: 0.35, plus: -5 },
}

/**
 * Quel bruit réveille un lieu : de combien de décibels l'écho entier reste sous le bruit lui-même, avant `plus`. Un pas, très
 * faible, en a besoin de plus ; une voix de moins, on doit toujours savoir d'où vient une goule.
 */
export const ECHOS: Record<Famille, number> = { tir: 19, choc: 18, pas: 16, voix: 20 }

/** L'écho d'un endroit : celui qu'on lui impose, celui de sa zone, ou celui de sa nature. */
export const typeEcho = (endroit: Endroit): TypeEcho => endroit.echo ?? ZONES[endroit.zone ?? ''] ?? NATURES[endroit.nature].echo
export const nomEcho = ({ taille, matiere }: TypeEcho) => `${taille}, ${matiere}`

/** Volume de l'écho d'un bruit né dans cet endroit, par rapport au bruit. Sans famille, aucun écho : le fond, les vagues. */
export function forceEcho(famille: Famille | undefined, endroit: Endroit): number {
  const { taille, matiere } = typeEcho(endroit)
  return famille ? 10 ** ((TAILLES[taille].plus + MATIERES[matiere].plus - ECHOS[famille]) / 20) : 0
}

/** Ce que chaque nature donne : l'écho d'un endroit dont la zone est inconnue, le vent et ce qu'il garde d'aigus. */
export const NATURES: Record<Nature, { echo: TypeEcho; vent: number; aigusDuVent: number }> = {
  couvert: { echo: { taille: 'salle', matiere: 'dur' }, vent: 0.35, aigusDuVent: 350 },
  'ciel ouvert': { echo: { taille: 'cour', matiere: 'dur' }, vent: 0.7, aigusDuVent: 4000 },
  rue: { echo: { taille: 'rue', matiere: 'dur' }, vent: 0.8, aigusDuVent: 4000 },
  pont: { echo: { taille: 'dehors', matiere: 'dur' }, vent: 1.1, aigusDuVent: 8000 },
  terrasse: { echo: { taille: 'dehors', matiere: 'dur' }, vent: 1.05, aigusDuVent: 8000 },
}

/** Le volume où l'on est, pour deux endroits couverts : sa zone, ou à défaut son lieu et son écho. Aucun mur entre le marché et sa mezzanine. */
const salle = (e: Endroit) => (e.zone === 'mezz' ? 'marche' : (e.zone ?? `${e.lieu}, ${nomEcho(typeEcho(e))}`))

/**
 * Ce que les murs entre deux endroits enlèvent à un son : 0 rien, 1 tout ce qu'un mur peut enlever.
 * `degage` : le jeu sait s'il y a une ligne droite sans mur entre les deux ; sans lui, seule la carte parle. Il le faut entre deux
 * salles du même lieu dont la zone n'est pas dite : elles passeraient pour une seule.
 */
export function etouffement(ecoute: Endroit, source: Endroit, degage?: boolean): number {
  const dedans = ecoute.nature === 'couvert'
  const separes = dedans !== (source.nature === 'couvert') || (dedans && salle(ecoute) !== salle(source))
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

/** Secondes que dure le coup renvoyé par une façade, avant de perdre les deux tiers de sa force. */
const COUP = 0.006

/**
 * L'empreinte d'un type d'écho, sa réponse à un claquement : un court silence, puis du bruit qui s'éteint en perdant ses aigus, avec
 * les coups des façades. Deux canaux différents, pour que l'écho entoure. Chacun porte la moitié de l'énergie d'un claquement, comme un son placé au milieu, comptée avant de couper les
 * aigus : `ECHOS` se lit donc en vrais décibels pour les graves, et l'écho des aigus est plus faible encore.
 */
export function reponse({ taille, matiere }: TypeEcho, frequence: number, hasard = Math.random): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const duree = TAILLES[taille].duree * MATIERES[matiere].duree
  const coupure = TAILLES[taille].coupure * MATIERES[matiere].coupure
  const retard = Math.round(TAILLES[taille].retard * frequence)
  const rebonds = TAILLES[taille].rebonds ?? []
  const n = Math.ceil(duree * frequence)
  const canal = () => {
    const echantillons = new Float32Array(retard + n)
    let sortie = 0
    let energie = 0
    for (let i = 0; i < n; i++) {
      const t = i / n
      const bruit = hasard() * 2 - 1
      const reste = Math.max(Math.exp(-6.91 * t), ...rebonds.map(([quand, force]) => (i / frequence < quand ? 0 : force * Math.exp((quand - i / frequence) / COUP))))
      // Un filtre du premier ordre qui se ferme jusqu'au quart de sa coupure.
      const part = 1 - Math.exp((-2 * Math.PI * coupure * 0.25 ** t) / frequence)
      sortie += part * (bruit - sortie)
      echantillons[retard + i] = sortie * reste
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
export type Marcheur = 'joueur' | 'goule' | 'sprinteuse' | 'echafaudeur' | 'boss' | 'chien'
/** Mètres entre deux bruits de pas. */
export const PAS: Record<Marcheur, number> = { joueur: 2.5, goule: 1.4, sprinteuse: 2.2, echafaudeur: 1.4, boss: 1.9, chien: 1.1 }
/** La foulée du joueur, en mètres, s'allonge avec sa vitesse (m/s) : 2,4 pas par seconde en marchant (6 m/s), 3,1 en courant (11 m/s). */
export const foulee = (vitesse: number) => 1.3 + 0.2 * vitesse

/** Le bruit d'un pas. Sur l'eau et le sable, la goule prend les pas du joueur, ralentis et plus forts ; les autres, un peu accélérés. L'échafaudeur gratte pareil la pierre et le bois ; le chien aussi, plus vif : ses griffes ; le boss racle partout le même. */
export function bruitDePas(qui: Marcheur, sol: Sol): { nom: NomSon; vitesse: number; plus: number } {
  if (qui === 'boss') return { nom: 'boss-pas', vitesse: 1, plus: 0 }
  if (qui === 'joueur') return { nom: `pas-${sol}`, vitesse: 1, plus: 0 }
  if (sol !== 'pierre' && sol !== 'bois') return { nom: `pas-${sol}`, vitesse: qui === 'goule' ? 0.75 : 1.15, plus: 16 }
  if (qui === 'chien') return { nom: 'echafaudeur-gratte', vitesse: 1.5, plus: 2 }
  return { nom: qui === 'echafaudeur' ? 'echafaudeur-gratte' : `${qui}-pas-${sol}`, vitesse: 1, plus: 0 }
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
