// La pose libre (tickets #66 et #70) : où tombe l'objet que le joueur s'apprête à poser, et ce qui l'empêche de se poser là.
import { MEME_NIVEAU, coins, distanceAuVolume, type Decor, type Entree, type Volume } from './decor.ts'
import type { Physique, Triplet } from './physique.ts'

/** Ce que le joueur pose : la barricade laisse passer les balles et la vue, le mur plein les arrête. */
export const SORTES = ['barricade', 'mur'] as const
export type SorteDePiece = (typeof SORTES)[number]
/** Une pièce, barricade ou mur, en mètres : sa largeur, sa hauteur, son épaisseur. Valeurs de départ, à régler en jouant. */
export const PIECE: Triplet = [3, 3, 0.4]
/** Jusqu'où le joueur la pose, de lui à son milieu. */
export const PORTEE_DE_POSE = 4
/** Pièces de chaque sorte debout en même temps : les surfaces du plan de marche sont comptées (`MAX_SURFACES`, navigation.ts). */
export const POSEES_AU_PLUS: Record<SorteDePiece, number> = { barricade: 30, mur: 20 }
/** Un ennemi apparaît à moins de cette distance de son entrée : rien ne s'y pose. */
const LARGE_D_UNE_ENTREE = 3
/** Un sol est plat quand il ne varie pas de plus que cela sous la pièce. */
const PLAT = 0.06

/** Ce que le joueur demande : l'objet en main, tourné de `lacet` par rapport au monde ; `ou` le met à un endroit précis (les robots), sinon il suit le regard. */
export interface DemandeDePose {
  lacet: number
  /** Sans elle, une barricade. */
  sorte?: SorteDePiece
  ou?: { x: number; z: number }
}
/** Ce qui empêche de poser : une vague en cours, pas de kit, trop de pièces de cette sorte debout, pas de sol plat dessous, la place prise, le carré du panier, le gong, une entrée des ennemis. Un escalier n'a pas de sol plat. */
export type RefusDePose = 'vague' | 'sansKit' | 'maximum' | 'vide' | 'encombre' | 'panier' | 'gong' | 'entree'

/** L'objet en blanc transparent : son volume, là où il se poserait, et ce qui l'en empêche. */
export interface Apercu {
  sorte: SorteDePiece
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
  { pointsDAchat, entrees = [], gong }: Pick<Decor, 'pointsDAchat' | 'entrees' | 'gong'>,
  joueur: { x: number; z: number; pieds: number },
  regard: { lacet: number; tangage: number },
  yeux: number,
  { lacet, sorte = 'barricade', ou }: DemandeDePose,
): Apercu {
  // Là où le regard touche le sol du joueur, ou à bout de bras s'il regarde plus loin.
  const recul = regard.tangage < 0 ? Math.min(PORTEE_DE_POSE, yeux / Math.tan(-regard.tangage)) : PORTEE_DE_POSE
  const x = ou?.x ?? joueur.x - Math.sin(regard.lacet) * recul
  const z = ou?.z ?? joueur.z - Math.cos(regard.lacet) * recul
  const depuis = joueur.pieds + yeux
  const milieu = solSous(sonde, x, z, depuis, joueur.pieds)
  const pieds = milieu ?? joueur.pieds
  const volume: Volume = { centre: [x, pieds + PIECE[1] / 2, z], taille: [...PIECE], lacet }

  const loin = Math.hypot(x - joueur.x, z - joueur.z)
  // Un mur entre le joueur et l'endroit : il ne pose pas de l'autre côté.
  const cache = loin > 0 && sonde.lancerRayon([joueur.x, depuis, joueur.z], [(x - joueur.x) / loin, 0, (z - joueur.z) / loin], loin) !== null
  const bords = coins(volume, -0.05)
  // Le long de ses deux grands côtés, un appui tous les 50 cm : elle ne déborde pas dans le vide entre deux.
  const appuis = [[bords[0]!, bords[1]!], [bords[3]!, bords[2]!]].flatMap(([a, b]) => Array.from({ length: 7 }, (_, i): [number, number] => [a![0] + ((b![0] - a![0]) * i) / 6, a![1] + ((b![1] - a![1]) * i) / 6]))
  const plat = milieu !== null && loin <= PORTEE_DE_POSE + 0.01 && appuis.every(([ax, az]) => Math.abs((solSous(sonde, ax, az, pieds + 0.5, pieds) ?? -Infinity) - pieds) <= PLAT)
  const carre = pointsDAchat?.panier
  const auPanier = !!carre && Math.abs(pieds - carre.niveau) <= MEME_NIVEAU && distanceAuVolume({ x: (carre.x[0] + carre.x[1]) / 2, z: (carre.z[0] + carre.z[1]) / 2 }, volume) < Math.max(carre.x[1] - carre.x[0], carre.z[1] - carre.z[0]) / 2
  const auGong = !!gong && distanceAuVolume({ x: gong.centre[0], z: gong.centre[2] }, volume) < 1.2
  const aUneEntree = (e: Entree) => Math.abs(e.pieds - pieds) <= MEME_NIVEAU && distanceAuVolume(e, volume) < LARGE_D_UNE_ENTREE
  const refus = cache || sonde.encombre(volume) ? 'encombre' : !plat ? 'vide' : auPanier ? 'panier' : auGong ? 'gong' : entrees.some(aUneEntree) ? 'entree' : null
  return { sorte, volume, refus }
}
