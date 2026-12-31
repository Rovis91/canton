// Ce qui s'achète (spec E2, « Argent et achats ») : les articles de chaque point d'achat, dans l'ordre de leurs touches, et
// l'effet des trois atouts. Un décor a soit l'armurerie et l'infirmerie de E2, soit le panier du câble (GDD § 4) et l'atelier. Des données seulement : les prix sont dans les préréglages de difficulté, l'achat dans la partie.
import { PISTOLET } from './arme.ts'
import type { Materiau } from './decor.ts'
import type { Difficulte } from './difficulte.ts'
import type { Journal } from './journal.ts'

export const ARTICLES = {
  armurerie: ['chasse', 'assaut', 'sulfateuse', 'munitions'],
  infirmerie: ['soins', 'armure', 'mainsSures', 'cuirEpais', 'bricoleur'],
  /**
   * La commande au panier : pendant l'intermède, le joueur inscrit des articles sur un ticket, puis le paie d'un coup ; le panier
   * les rapporte à l'intermède suivant. L'ordre est celui de l'écran, section par section (`SECTIONS`, dans l'interface).
   */
  panier: ['chasse', 'assaut', 'sulfateuse', 'munitions', 'grenades', 'cocktails', 'soins', 'armure', 'mainsSures', 'cuirEpais', 'bricoleur', 'kit', 'kitMur', 'kitTourelle', 'kitMine', 'kitBarbele'],
  /** Le bateau du village flottant (#121) et la marchande du temple (#123) : tout ce que vend le panier, qu'on a aussitôt en main ; au temple seulement, un bateau de plus pour emmener ses habitants. */
  ravitailleur: ['bateau', 'chasse', 'assaut', 'sulfateuse', 'munitions', 'grenades', 'cocktails', 'soins', 'armure', 'mainsSures', 'cuirEpais', 'bricoleur', 'kit', 'kitMur', 'kitTourelle', 'kitMine', 'kitBarbele'],
  /** L'établi du restaurant (#103) : ce qui s'y fabrique, contre des matériaux et sans argent, même pendant une vague (#106), et qu'on a aussitôt en main. */
  atelier: ['munitions', 'grenades', 'cocktails', 'kit', 'kitMur', 'kitTourelle', 'kitMine', 'kitBarbele', 'kitPetards'],
} as const
/** Les matériaux que demande chaque objet de l'atelier. Valeurs de départ, à régler en jouant : les tas du quartier (materiaux.ts) ne reviennent pas, une tourelle en prend au plus un quart (porteur, 2026-12-30). */
export const RECETTES: Record<(typeof ARTICLES)['atelier'][number], Partial<Record<Materiau, number>>> = {
  munitions: { ferraille: 1, poudre: 1 },
  grenades: { ferraille: 1, poudre: 1 },
  cocktails: { bois: 1, poudre: 1 },
  kit: { bois: 3 },
  kitMur: { bois: 2, ferraille: 2 },
  kitTourelle: { bois: 3, ferraille: 3, poudre: 4 },
  kitMine: { ferraille: 1, poudre: 1 },
  kitBarbele: { bois: 1, ferraille: 1 },
  // Au temple seulement (#123).
  kitPetards: { poudre: 2 },
}
/** Un lot de munitions sert tout ce qu'il porte : ces balles de pistolet, et cette part de la réserve de chaque arme payante. Et combien de lots dans une commande. */
export const MUNITIONS = { balles: 12 * PISTOLET.chargeur, part: 1 / 3, parCommande: 8 }
/** Kits de barricade qu'on peut commander pendant un même intermède. */
export const KITS_PAR_COMMANDE = 8
/** Kits de mur plein, de même. */
export const MURS_PAR_COMMANDE = 4
export const MINES_PAR_COMMANDE = 6
export const BARBELES_PAR_COMMANDE = 6
/** Les grenades : combien au départ, par article acheté, et au plus sur soi. Deux articles au plus par intermède. */
export const GRENADES = { depart: 2, lot: 2, auPlus: 4 }
/** Les cocktails, de même. */
export const COCKTAILS = { depart: 2, lot: 2, auPlus: 4 }

export type PointDAchat = keyof typeof ARTICLES
export type Article = (typeof ARTICLES)[PointDAchat][number]
/** Ce que pose chaque kit. */
export const SORTE_DU_KIT = { kit: 'barricade', kitMur: 'mur', kitTourelle: 'tourelle', kitMine: 'mine', kitBarbele: 'barbele', kitPetards: 'petards' } as const
export const estKit = (nom: Article): nom is keyof typeof SORTE_DU_KIT => nom in SORTE_DU_KIT
/** Un article qui a son prix dans le préréglage : tous, sauf les kits, au prix de ce qu'ils posent. */
export type ArticleAPrix = Exclude<Article, keyof typeof SORTE_DU_KIT>
/** Chaque tourelle coûte plus cher que celle d'avant : de cette part du prix de la première. */
const HAUSSE_DES_TOURELLES = 0.5
/** Le calme avant cette vague est le premier où elle se commande : d'ici là, l'argent va aux armes et aux atouts (porteur, 2026-12-28). */
export const TOURELLE_DES_LA_VAGUE = 10
/** @param vague La dernière vague finie. */
export const tourelleEnVente = (vague: number) => vague + 1 >= TOURELLE_DES_LA_VAGUE
/** Les tourelles déjà payées dans la partie : détruites, elles comptent encore. */
export const tourellesPayees = (journal: Journal) => journal.vagues.flatMap((v) => v.achats).filter((a) => a.article === 'kitTourelle').length
/** Ce que coûte un kit au panier, rabais de « Bricoleur » compris. `avant` : les tourelles déjà payées ou inscrites. */
export const prixDuKit = (kit: keyof typeof SORTE_DU_KIT, difficulte: Difficulte, rabais: number, avant: number) =>
  Math.round(difficulte[SORTE_DU_KIT[kit]].prix * (kit === 'kitTourelle' ? 1 + HAUSSE_DES_TOURELLES * avant : 1) * (1 - rabais))

/** Les atouts, gardés jusqu'à la fin de la partie. Leurs effets sont des valeurs de sensation. */
export const ATOUTS = {
  /** « Mains sûres » : la durée de tout rechargement est multipliée par ce facteur. */
  mainsSures: { rechargement: 0.6 },
  /** « Cuir épais » : points ajoutés à la vie maximale, sans rendre de vie. */
  cuirEpais: { vie: 50 },
  /** « Bricoleur » : part du prix retirée à la pose et à la réparation d'une barricade, et à chaque kit. */
  bricoleur: { rabais: 0.3 },
}

export type Atout = keyof typeof ATOUTS
