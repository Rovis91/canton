// Ce que l'interface écrit. Le chinois, en caractères traditionnels, n'a été relu par personne qui le lise : choix du porteur (docs/DECISIONS.md).
import { BALLES, RECETTES, type Article } from '../partie/achats.ts'
import type { NomArme } from '../partie/arme.ts'
import { MATERIAUX, type Materiau } from '../partie/decor.ts'

export const NOMS: Record<NomArme | Article, string> = {
  pistolet: 'Pistolet',
  paire: 'Deux pistolets',
  chasse: 'Fusil de chasse',
  assaut: 'Fusil d’assaut',
  sulfateuse: 'Sulfateuse',
  munitions: 'Munitions de fusil',
  balles: 'Balles de pistolet',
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
  grenades: 'Grenades',
  cocktails: 'Cocktails molotov',
}
export const EFFETS: Record<Article, string> = {
  chasse: 'arrive chargé',
  assaut: 'arrive chargé',
  sulfateuse: 'trop lourde pour courir',
  munitions: 'remplit tes fusils',
  balles: `${BALLES.lot} balles`,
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
  grenades: 'par deux, quatre au plus',
  cocktails: 'par deux',
}
// shortcut: la sulfateuse se dit « jīqiāng », absent de la police : ici « l'arme lourde ». La mine se dit « dìléi » et les barbelés « tiěsīwǎng », absents de la police : à remettre quand elle est reprise (docs/ASSETS.md).
export const PRODUITS: Record<Article, string> = { chasse: '獵槍', assaut: '突擊步槍', sulfateuse: '重槍', munitions: '彈藥', balles: '手槍彈', soins: '傷藥', armure: '護甲', mainsSures: '穩手', cuirEpais: '厚皮', bricoleur: '巧匠', kit: '路障木料', kitMur: '牆料', kitTourelle: '砲塔', kitMine: '置彈', kitBarbele: '設障', grenades: '手榴彈', cocktails: '手投彈' }

export const NOMS_DES_MATERIAUX: Record<Materiau, string> = { bois: 'Bois', ferraille: 'Ferraille', poudre: 'Poudre' }
/** « du bois » : ce qu'un tas donne. */
export const DU_MATERIAU: Record<Materiau, string> = { bois: 'du bois', ferraille: 'de la ferraille', poudre: 'de la poudre' }
/** « 1 bois, 2 ferraille » : ce que demande cet article à l'atelier. */
export const recette = (nom: keyof typeof RECETTES) => MATERIAUX.flatMap((sorte) => (RECETTES[nom][sorte] ? [`${RECETTES[nom][sorte]} ${sorte}`] : [])).join(', ')

/** Les zones du quartier et ses passages, comme le jeu les nomme au joueur. */
export const ZONES: Record<string, string> = { halle: 'la halle aux poissons', entrepot: 'l’entrepôt', ateliers: 'les ateliers', marche: 'le marché couvert', logements: 'les logements', cour: 'la cour au banian', place: 'la place et le restaurant', auberge: 'l’auberge' }
export const PASSAGES: Record<string, string> = { passerelle: 'la passerelle', planche: 'la planche', pontDeLAuberge: 'le pont de l’auberge' }

/** Les sections de la commande : chacune commence à cet article, dans l'ordre de `ARTICLES.panier`. */
export const SECTIONS: Partial<Record<Article, { nom: string; chinois: string }>> = { chasse: { nom: 'Armes', chinois: '槍' }, soins: { nom: 'Soins', chinois: '藥' }, mainsSures: { nom: 'Atouts', chinois: '巧' }, kit: { nom: 'À construire', chinois: '障' } }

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
  ['F, à la cloche ou au gong', 'appeler la vague', '敲鑼'],
  ['E, devant un tas', 'ramasser', ''],
  ['E, à la grue', 'commander', '訂貨'],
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
