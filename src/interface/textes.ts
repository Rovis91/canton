// Ce que l'interface écrit. Le chinois, en caractères traditionnels, n'a été relu par personne qui le lise : choix du porteur (docs/DECISIONS.md).
import type { Replique } from '../partie/sanctuaire.ts'
import { MUNITIONS, RECETTES, type Article } from '../partie/achats.ts'
import type { NomArme } from '../partie/arme.ts'
import { MATERIAUX, type Materiau } from '../partie/decor.ts'
import type { Parole } from '../partie/lagune.ts'

export const NOMS: Record<NomArme | Article, string> = {
  pistolet: 'Pistolet',
  paire: 'Deux pistolets',
  chasse: 'Fusil de chasse',
  assaut: 'Fusil d’assaut',
  sulfateuse: 'Sulfateuse',
  precision: 'Fusil de précision',
  munitions: 'Munitions',
  soins: 'Soins',
  armure: 'Armure',
  mainsSures: 'Mains sûres',
  cuirEpais: 'Cuir épais',
  bricoleur: 'Bricoleur',
  kit: 'Kit de barricade',
  kitMur: 'Kit de mur',
  kitTourelle: 'Kit de tourelle',
  kitMine: 'Mine',
  kitBarbele: 'Barbelés',
  kitPetards: 'Pétards',
  grenades: 'Grenades',
  cocktails: 'Cocktails molotov',
}
export const EFFETS: Record<Article, string> = {
  chasse: 'arrive chargé',
  assaut: 'arrive chargé',
  sulfateuse: 'trop lourde pour courir',
  munitions: `${MUNITIONS.balles} balles, un tiers par fusil`,
  soins: 'rend toute la vie',
  armure: 'armure complète',
  mainsSures: 'recharger plus vite',
  cuirEpais: 'plus de vie, toute la partie',
  bricoleur: 'kits moins chers',
  kit: 'où tu veux',
  kitMur: 'où tu veux',
  kitTourelle: 'tire toute seule',
  kitMine: 'saute sous les goules',
  kitBarbele: 'freinent les goules',
  kitPetards: 'attirent les goules',
  grenades: 'par deux, quatre au plus',
  cocktails: 'par deux',
}
// shortcut: la sulfateuse se dit « jīqiāng », absent de la police : ici « l'arme lourde ». La mine se dit « dìléi » et les barbelés « tiěsīwǎng », absents de la police : à remettre quand elle est reprise (docs/ASSETS.md).
export const PRODUITS: Record<Article, string> = { chasse: '獵槍', assaut: '突擊步槍', sulfateuse: '重槍', munitions: '彈藥', soins: '傷藥', armure: '護甲', mainsSures: '穩手', cuirEpais: '厚皮', bricoleur: '巧匠', kit: '路障木料', kitMur: '牆料', kitTourelle: '砲塔', kitMine: '置彈', kitBarbele: '設障', kitPetards: '手投彈', grenades: '手榴彈', cocktails: '手投彈' }

export const NOMS_DES_MATERIAUX: Record<Materiau, string> = { bois: 'Bois', ferraille: 'Ferraille', poudre: 'Poudre' }
/** « du bois » : ce qu'un tas donne. */
export const DU_MATERIAU: Record<Materiau, string> = { bois: 'du bois', ferraille: 'de la ferraille', poudre: 'de la poudre' }
/** « 1 bois, 2 ferraille » : ce que demande cet article à l'atelier. */
export const recette = (nom: keyof typeof RECETTES) => MATERIAUX.flatMap((sorte) => (RECETTES[nom][sorte] ? [`${RECETTES[nom][sorte]} ${sorte}`] : [])).join(', ')

/** Les passages à refaire, comme le jeu les nomme au joueur. */
export const PASSAGES: Record<string, string> = { passerelle: 'Passerelle', planche: 'Planche', pontDeLAuberge: 'Pont de l’auberge' }

/** Les sections de la commande : chacune commence à cet article, dans l'ordre de `ARTICLES.panier`. */
export const SECTIONS: Partial<Record<Article, { nom: string; chinois: string }>> = { chasse: { nom: 'Armes', chinois: '槍' }, soins: { nom: 'Soins', chinois: '藥' }, mainsSures: { nom: 'Atouts', chinois: '巧' }, kit: { nom: 'À construire', chinois: '障' } }

/** Ce que dit le compagnon, au village flottant. */
export const PAROLES: Record<Parole, string> = {
  secours: 'À moi ! Ils m’ont encerclé !',
  merci: 'Je te dois la vie. Je te couvre, avance !',
  derriere: 'Derrière toi !',
  releve: 'Je suis à terre… aide-moi !',
  debout: 'Debout. On n’a pas fini.',
  eau: 'Des bulles ! Ils viennent de l’eau !',
  bateau: 'Le bateau est à quai, va te ravitailler !',
  crabe: 'Tire sur ses cordes ! Sa carapace arrête tout !',
}

/** Ce que dit le vieux sonneur, au temple (#123). */
export const REPLIQUES: Record<Replique, string> = {
  arrivee: 'Monte, vite ! Nous sommes quatorze là-haut.',
  reste: 'Le bateau n’en prend que deux à la fois. Reste, qu’ils partent.',
  bateau: 'Il est là. À toi de dire qui descend.',
  pris: 'Lâchez-moi ! À moi !',
  dernier: 'Écoute les tambours… Ce soir-là aussi, le dragon sortait.',
  dragon: 'Sa tête est de fer. Abats ceux qui le portent !',
  aube: 'Le jour. Trente ans que je ne l’avais pas sonné.',
}

export const TOUCHES = [
  ['Z Q S D', 'marcher', '行走'],
  ['Maj', 'courir', '奔跑'],
  ['Espace', 'sauter', '跳躍'],
  // shortcut: sans son chinois (« dūn xià »), absent de la police : à remettre quand elle est reprise (docs/ASSETS.md).
  ['Ctrl', 's’accroupir', ''],
  ['Clic gauche', 'tirer', '射擊'],
  ['Clic droit', 'viser', '瞄準'],
  ['R', 'recharger', '裝彈'],
  ['1 à 4, molette', 'changer d’arme', '換槍'],
  ['F', 'frapper', '揮槌'],
  ['G, H', 'grenade, cocktail', '投彈'],
  ['F ou tir', 'sonner cloche ou gong', '敲鑼'],
  ['E, devant un tas', 'ramasser', ''],
  ['E, à la grue ou au bateau', 'acheter', '訂貨'],
  ['E, à l’atelier', 'fabriquer', '巧匠'],
  ['B', 'poser un kit', '設障'],
  ['X', 'démonter, déplacer', '拆除'],
  ['Échap', 'pause', '暫停'],
] as const

/** « 1,25 ». */
export const fois = (n: number) => String(n).replace('.', ',')
/** « 1 240 » : une espace insécable tous les trois chiffres. */
export const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ')

/** Un nombre en chiffres chinois, de 0 à 99 ; au-delà, en chiffres arabes. */
export function chiffresChinois(n: number) {
  const chiffre = (c: number) => '零一二三四五六七八九'[c]!
  if (n > 99) return String(n)
  if (n < 10) return chiffre(n)
  const [dizaines, unites] = [Math.floor(n / 10), n % 10]
  return `${dizaines > 1 ? chiffre(dizaines) : ''}十${unites ? chiffre(unites) : ''}`
}
