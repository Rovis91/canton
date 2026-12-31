// La pose libre (tickets #66 et #70) : où tombe l'objet que le joueur s'apprête à poser, et ce qui l'empêche de se poser là.
import { MEME_NIVEAU, coins, distanceAuVolume, type Decor, type Surface, type Volume } from './decor.ts'
import type { Physique, Triplet } from './physique.ts'

/** Ce que le joueur pose : la barricade laisse passer les balles et la vue, le mur plein les arrête ; la tourelle tire (tourelle.ts) ; la mine attend sous les pas ; les barbelés freinent ; les pétards, au temple seulement (#123), attirent. À chaque sorte, son compteur dans l'état : tout ce qui les compte part de cette liste, et son ordre est celui de la touche B et de l'écran. */
export const KITS = { barricade: 'kits', mur: 'kitsMur', tourelle: 'kitsTourelle', mine: 'kitsMine', barbele: 'kitsBarbele', petards: 'kitsPetards' } as const
export type SorteDeKit = keyof typeof KITS
export const SORTES = Object.keys(KITS) as SorteDeKit[]
/** Les kits portés, tels que l'état les compte. */
export type Kits = Record<(typeof KITS)[SorteDeKit], number>
export const COMPTEURS = Object.values(KITS)
/** Des kits de chaque sorte, autant que le dit `combien`. */
export const creerKits = (combien: (compteur: keyof Kits) => number) => Object.fromEntries(COMPTEURS.map((c) => [c, combien(c)])) as Kits
/** Les kits portés, par sorte. */
export const kitsPortes = (etat: Kits) => Object.fromEntries(SORTES.map((sorte) => [sorte, etat[KITS[sorte]]])) as Record<SorteDeKit, number>
/** Celles qui se dressent et arrêtent les corps. */
export type SorteDePiece = Exclude<SorteDeKit, 'mine' | 'barbele' | 'petards'>
export const seDresse = (sorte: SorteDeKit): sorte is SorteDePiece => sorte !== 'mine' && sorte !== 'barbele' && sorte !== 'petards'
/** Une barricade ou un mur, en mètres : sa largeur, sa hauteur, son épaisseur. Valeurs de départ, à régler en jouant. */
export const PIECE: Triplet = [3, 3, 0.4]
export const TAILLES: Record<SorteDeKit, Triplet> = { barricade: PIECE, mur: PIECE, tourelle: [1, 1.5, 1], mine: [0.4, 0.12, 0.4], barbele: [3, 1, 1], petards: [0.4, 1.5, 0.4] }
/**
 * La mine : les secondes avant qu'elle soit armée, à quelle distance du bord d'un ennemi elle se déclenche (m), les secondes de son signal avant de sauter, le rayon de l'explosion, ce qu'elle
 * retire de près, jusqu'où en entier (au-delà, la perte baisse en ligne droite jusqu'à 0 au bord), et la part qu'en prend le joueur. Il marche dessus sans risque.
 */
export const MINE = { armement: 1, declic: 0.8, meche: 0.4, rayon: 5, degats: 200, plein: 2, auPoseur: 0.5 }
/** Les barbelés : la part de son allure que garde un ennemi pris dedans, et combien d'ennemis les traversent avant qu'ils soient écrasés. Le joueur passe sans gêne. */
export const BARBELE = { frein: 0.25, passages: 24 }
/** Jusqu'où le joueur la pose, de lui à son milieu. */
export const PORTEE_DE_POSE = 4
/** Un sol est plat quand il ne varie pas de plus que cela sous la pièce. */
const PLAT = 0.06

/** Ce que le joueur demande : l'objet en main, tourné de `lacet` par rapport au monde ; `ou` le met à un endroit précis (les robots), sinon il suit le regard. */
export interface DemandeDePose {
  lacet: number
  /** Sans elle, une barricade. */
  sorte?: SorteDeKit
  /** Le nom de la tourelle debout qu'il change de place : sans kit, elle garde ses coups. */
  deplace?: string
  ou?: { x: number; z: number }
}
/** Ce qui empêche de poser : pas de kit, pas de sol plat dessous (ni meuble, ni escalier, ni bord), la place prise (un ennemi compte), le carré du panier, celui de l'atelier, le gong ou la cloche. `horsDAtteinte` : une tourelle là où aucune goule ne pourrait la frapper. */
export type RefusDePose = 'sansKit' | 'vide' | 'encombre' | 'panier' | 'atelier' | 'gong' | 'horsDAtteinte' | /** Le ponton en porte déjà assez, ou le bateau y accoste (#121). */ 'poids' | 'escale' | /** La porte du temple y coulisse (#123). */ 'porte' | /** Il y en a déjà autant debout que le décor en accepte. */ 'tourelles'

/** L'objet en blanc transparent : son volume, là où il se poserait, et ce qui l'en empêche. */
export interface Apercu {
  sorte: SorteDeKit
  /** La tourelle qu'il change de place, encore debout à la sienne ; sans lui, l'objet sort d'un kit. */
  deplace?: string
  volume: Volume
  refus: RefusDePose | null
}

type Sonde = Pick<Physique, 'lancerRayon' | 'encombre'>

/** Le sol sous ce point, cherché depuis cette hauteur jusqu'à 1,5 m sous les pieds, ou null. */
const solSous = (sonde: Sonde, x: number, z: number, depuis: number, pieds: number) => {
  const chute = sonde.lancerRayon([x, depuis, z], [0, -1, 0], depuis - pieds + MEME_NIVEAU)
  return chute === null ? null : depuis - chute
}

/** Où l'objet se poserait, et si la place convient. `yeux` : la hauteur des yeux au-dessus des pieds. */
export function viserLaPose(
  sonde: Sonde,
  { paves = [], pointsDAchat, atelier, gong, cloche }: Partial<Pick<Decor, 'paves' | 'pointsDAchat' | 'atelier' | 'gong' | 'cloche'>>,
  joueur: { x: number; z: number; pieds: number },
  regard: { lacet: number; tangage: number },
  yeux: number,
  { lacet, sorte = 'barricade', deplace, ou }: DemandeDePose,
): Apercu {
  // Là où le regard touche le sol du joueur, ou à bout de bras s'il regarde plus loin.
  const recul = regard.tangage < 0 ? Math.min(PORTEE_DE_POSE, yeux / Math.tan(-regard.tangage)) : PORTEE_DE_POSE
  const x = ou?.x ?? joueur.x - Math.sin(regard.lacet) * recul
  const z = ou?.z ?? joueur.z - Math.cos(regard.lacet) * recul
  const depuis = joueur.pieds + yeux
  const milieu = solSous(sonde, x, z, depuis, joueur.pieds)
  const pieds = milieu ?? joueur.pieds
  const taille = TAILLES[sorte]
  const volume: Volume = { centre: [x, pieds + taille[1] / 2, z], taille: [...taille], lacet }

  const loin = Math.hypot(x - joueur.x, z - joueur.z)
  // Un mur entre le joueur et l'endroit : il ne pose pas de l'autre côté.
  const cache = loin > 0 && sonde.lancerRayon([joueur.x, depuis, joueur.z], [(x - joueur.x) / loin, 0, (z - joueur.z) / loin], loin) !== null
  const bords = coins(volume, -0.05)
  // Le long de ses deux grands côtés, un appui tous les 50 cm : elle ne déborde pas dans le vide entre deux.
  const appuis = [[bords[0]!, bords[1]!], [bords[3]!, bords[2]!]].flatMap(([a, b]) => Array.from({ length: 7 }, (_, i): [number, number] => [a![0] + ((b![0] - a![0]) * i) / 6, a![1] + ((b![1] - a![1]) * i) / 6]))
  const plat = milieu !== null && loin <= PORTEE_DE_POSE + 0.01 && appuis.every(([ax, az]) => Math.abs((solSous(sonde, ax, az, pieds + 0.5, pieds) ?? -Infinity) - pieds) <= PLAT)
  // Un étal, une caisse, une charrette : leur volume est une boîte plus haute que ce qui se dessine, la pièce y flotterait.
  const surUnMeuble = paves.some(({ type, centre, taille: t }) => (type === 'etal' || type === 'caisse') && Math.abs(centre[1] + t[1] / 2 - pieds) <= PLAT && Math.abs(x - centre[0]) <= t[0] / 2 && Math.abs(z - centre[2]) <= t[2] / 2)
  const surLeCarre = (carre?: Surface) => !!carre && Math.abs(pieds - carre.niveau) <= MEME_NIVEAU && distanceAuVolume({ x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 }, volume) < Math.max(carre.x[1] - carre.x[0], carre.z[1] - carre.z[0]) / 2
  const auGong = [gong, cloche].some((g) => g && distanceAuVolume({ x: g.centre[0], z: g.centre[2] }, volume) < 1.2)
  const refus = cache || sonde.encombre(volume) ? 'encombre' : !plat || surUnMeuble ? 'vide' : surLeCarre(pointsDAchat?.panier) ? 'panier' : surLeCarre(atelier?.carre) ? 'atelier' : auGong ? 'gong' : null
  return { sorte, volume, refus, ...(deplace && { deplace }) }
}
