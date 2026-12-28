// La banque de sons : ce que chaque bruit pèse dans le jeu. Les fichiers et leur sonie viennent de `outils/blender/banque-son.py` ;
// leurs sources et leurs licences sont dans docs/SONS.md. Un fichier se nomme « <son>-<candidat><variante>.ogg ».
import SONIES from './sonies.json'

const FICHIERS = import.meta.glob<string>('./sons/*.ogg', { eager: true, query: '?url', import: 'default' })

/** Ce qu'un bruit est pour l'écho d'un lieu (`ECHOS`, acoustique.ts). */
export type Famille = 'tir' | 'pas' | 'voix' | 'choc'

export interface Son {
  /**
   * Sonie dans le jeu, en LUFS (les 400 ms les plus fortes, de près ; toute la durée pour le vent et l'eau). Deux candidats d'un même son sonnent aussi fort l'un que l'autre :
   * le porteur choisit un bruit, pas un volume.
   */
  niveau: number
  /** Jusqu'à cette distance, en mètres, le son garde son volume ; au-delà, il baisse de moitié chaque fois que la distance double. */
  portee: number
  /** Quand trop de sons jouent à la fois, le moins important cède. */
  importance: number
  /** Part du volume que la distance et les murs n'enlèvent jamais, à moins de `PRES` mètres. */
  plancher?: number
  /** Sans elle, le son n'a pas d'écho. */
  famille?: Famille
  /** Dans la tête du joueur : le monde qui s'étouffe à sa mort ne l'étouffe pas. */
  aSoi?: true
}

/** Une goule plus proche que ça garde son volume plancher (cahier, pilier 4 : on l'entend avant qu'elle frappe) ; la musique peut couvrir son râle, pas son cri. */
export const PRES = 10

// Repères : un tir vers -22 (le fusil de chasse -18, un bidon -16), une goule qui va frapper -25, tes pas -47, le vent -54.
export const SONS = {
  'tir-pistolet': { niveau: -22, portee: 4, importance: 5, famille: 'tir' },
  'tir-chasse': { niveau: -18, portee: 6, importance: 5, famille: 'tir' },
  'tir-assaut': { niveau: -22, portee: 5, importance: 5, famille: 'tir' },
  'recharge-pistolet': { niveau: -36, portee: 2, importance: 4, famille: 'pas' },
  'recharge-chasse': { niveau: -36, portee: 2, importance: 4, famille: 'pas' },
  'recharge-assaut': { niveau: -36, portee: 2, importance: 4, famille: 'pas' },
  'pas-pierre': { niveau: -47, portee: 2, importance: 1, famille: 'pas' },
  'pas-bois': { niveau: -47, portee: 2, importance: 1, famille: 'pas' },
  'pas-eau': { niveau: -47, portee: 2, importance: 1, famille: 'pas' },
  'pas-sable': { niveau: -47, portee: 2, importance: 1, famille: 'pas' },
  'goule-pas-pierre': { niveau: -34, portee: 3, importance: 2, famille: 'pas' },
  'goule-pas-bois': { niveau: -34, portee: 3, importance: 2, famille: 'pas' },
  'goule-repos': { niveau: -29, portee: 3, importance: 4, plancher: 0.3, famille: 'voix' },
  'goule-alerte': { niveau: -26, portee: 5, importance: 5, plancher: 0.4, famille: 'voix' },
  'goule-attaque': { niveau: -25, portee: 5, importance: 9, plancher: 0.6, famille: 'voix' },
  'goule-mort': { niveau: -29, portee: 4, importance: 4, famille: 'voix' },
  'sprinteuse-pas-pierre': { niveau: -34, portee: 4, importance: 2, famille: 'pas' },
  'sprinteuse-pas-bois': { niveau: -34, portee: 4, importance: 2, famille: 'pas' },
  'sprinteuse-repos': { niveau: -29, portee: 4, importance: 4, plancher: 0.3, famille: 'voix' },
  'sprinteuse-alerte': { niveau: -26, portee: 5, importance: 5, plancher: 0.4, famille: 'voix' },
  'sprinteuse-attaque': { niveau: -25, portee: 5, importance: 9, plancher: 0.6, famille: 'voix' },
  // Le même grattement au sol et au mur : c'est lui qui dit où il est.
  'echafaudeur-gratte': { niveau: -32, portee: 4, importance: 2, famille: 'pas' },
  'echafaudeur-repos': { niveau: -29, portee: 4, importance: 4, plancher: 0.3, famille: 'voix' },
  'echafaudeur-alerte': { niveau: -26, portee: 5, importance: 5, plancher: 0.4, famille: 'voix' },
  'echafaudeur-attaque': { niveau: -25, portee: 5, importance: 9, plancher: 0.6, famille: 'voix' },
  // Le pêcheur a la voix d'une goule ; son filet prévient avant de partir, même dans le dos : il passe devant tout, sauf un coup.
  'filet-balance': { niveau: -25, portee: 7, importance: 8, plancher: 0.6, famille: 'choc' },
  'filet-lance': { niveau: -25, portee: 6, importance: 7, famille: 'choc' },
  'filet-tombe': { niveau: -29, portee: 4, importance: 5, famille: 'choc' },
  // Le boss : on l'entend venir avant de le voir. Le plomb arrête une balle sans résonner.
  'boss-pas': { niveau: -25, portee: 9, importance: 6, plancher: 0.4, famille: 'pas' },
  'plomb-coup': { niveau: -27, portee: 6, importance: 5, famille: 'choc' },
  'plomb-tombe': { niveau: -24, portee: 7, importance: 7, famille: 'choc' },
  'goule-touchee': { niveau: -32, portee: 4, importance: 3, famille: 'choc' },
  'joueur-touche': { niveau: -28, portee: 3, importance: 6, famille: 'voix' },
  'joueur-mort': { niveau: -18, portee: 1, importance: 8, aSoi: true },
  'joueur-chute': { niveau: -18, portee: 1, importance: 8, aSoi: true },
  'barricade-coup': { niveau: -27, portee: 5, importance: 4, famille: 'choc' },
  'barricade-casse': { niveau: -23, portee: 6, importance: 5, famille: 'choc' },
  'mur-pose': { niveau: -32, portee: 3, importance: 4, famille: 'choc' },
  'mur-coup': { niveau: -28, portee: 5, importance: 4, famille: 'choc' },
  'mur-casse': { niveau: -23, portee: 6, importance: 5, famille: 'choc' },
  demontage: { niveau: -32, portee: 3, importance: 4, famille: 'choc' },
  'tourelle-claquoir': { niveau: -42, portee: 3, importance: 2, famille: 'choc' },
  'tourelle-coup': { niveau: -28, portee: 5, importance: 4, famille: 'choc' },
  'tourelle-chute': { niveau: -25, portee: 6, importance: 5, famille: 'choc' },
  'tourelle-reprise': { niveau: -33, portee: 3, importance: 4, famille: 'choc' },
  'bidon-meche': { niveau: -30, portee: 5, importance: 8, famille: 'choc' },
  'bidon-explosion': { niveau: -16, portee: 10, importance: 8, famille: 'tir' },
  'panier-monte': { niveau: -34, portee: 6, importance: 5, famille: 'choc' },
  'panier-descend': { niveau: -34, portee: 6, importance: 5, famille: 'choc' },
  'papier-crayon': { niveau: -38, portee: 2, importance: 3, famille: 'pas' },
  'achat-refuse': { niveau: -36, portee: 2, importance: 4, famille: 'choc' },
  'livraison-prise': { niveau: -34, portee: 2, importance: 4, famille: 'pas' },
  'menu-bois': { niveau: -40, portee: 1, importance: 3 },
  'menu-tampon': { niveau: -29, portee: 1, importance: 3 },
  'menu-crayon': { niveau: -38, portee: 1, importance: 3 },
  'menu-page': { niveau: -34, portee: 1, importance: 3 },
  'grenade-cordon': { niveau: -38, portee: 2, importance: 5, famille: 'pas' },
  'grenade-meche': { niveau: -38, portee: 3, importance: 7, famille: 'choc' },
  'grenade-rebond': { niveau: -31, portee: 4, importance: 4, famille: 'choc' },
  'grenade-plouf': { niveau: -33, portee: 4, importance: 5, famille: 'choc' },
  'grenade-explosion': { niveau: -17, portee: 9, importance: 8, famille: 'tir' },
  'cocktail-brise': { niveau: -24, portee: 6, importance: 7, famille: 'choc' },
  // Un feu au sol, tant qu'il brûle : on l'entend autour de lui ; plusieurs ensemble peuvent couvrir un râle, pas un cri.
  'fond-feu': { niveau: -36, portee: 4, importance: 0 },
  tyrolienne: { niveau: -30, portee: 2, importance: 5, famille: 'choc' },
  geste: { niveau: -38, portee: 2, importance: 3, famille: 'pas' },
  'mailloche-goule': { niveau: -28, portee: 3, importance: 5, famille: 'choc' },
  'chute-corps': { niveau: -32, portee: 3, importance: 3, famille: 'choc' },
  'fond-vent': { niveau: -54, portee: 1, importance: 0 },
  'fond-eau': { niveau: -45, portee: 4, importance: 0 },
  // Les haut-parleurs du quartier, musique ou souffle : net dans un tiers du quartier, encore audible dans la moitié (porteur, 2026-12-28 ; essai dans jeu.test.ts). Le côté et les murs le situent. Il couvre les pas des goules, leur râle et leur arrivée au loin, jamais le cri de celle qui va frapper : plus fort que -33, il s'en approcherait trop quand un mur étouffe le cri.
  'fond-radio': { niveau: -33, portee: 20, importance: 0 },
  'travail-bois': { niveau: -42, portee: 4, importance: 0, famille: 'choc' },
  'travail-tole': { niveau: -44, portee: 4, importance: 0, famille: 'choc' },
  'rare-choc': { niveau: -33, portee: 6, importance: 0, famille: 'choc' },
  'rare-grincement': { niveau: -35, portee: 6, importance: 0, famille: 'choc' },
  'rare-animal': { niveau: -35, portee: 6, importance: 0, famille: 'voix' },
  'rare-orage': { niveau: -34, portee: 20, importance: 0 },
  // L'écho de la place est dans le fichier : le même d'où qu'on l'entende.
  'vague-debut': { niveau: -23, portee: 10, importance: 8 },
  'vague-fin': { niveau: -34, portee: 1, importance: 8 },
  victoire: { niveau: -28, portee: 10, importance: 8 },
} as const satisfies Record<string, Son>

export type NomSon = keyof typeof SONS
export const NOMS = Object.keys(SONS) as NomSon[]

export interface Prise {
  adresse: string
  /** Sa sonie telle qu'enregistrée ; le moteur l'amène à celle que le son doit avoir dans le jeu. */
  sonie: number
}

/** Range les fichiers par son, puis par candidat : `{ 'pas-bois': { a: [prise, …], b: […] }, … }`. */
export function ranger(fichiers: Record<string, string>, sonies: Record<string, number>): Record<NomSon, Record<string, Prise[]>> {
  const banque = Object.fromEntries(NOMS.map((nom) => [nom, {}])) as Record<NomSon, Record<string, Prise[]>>
  for (const [chemin, adresse] of Object.entries(fichiers).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const [, fichier = '', nom, candidat] = /(([a-z-]+)-([a-z])\d+)\.ogg$/.exec(chemin) ?? []
    const sonie = sonies[fichier]
    if (!nom || !candidat || !(nom in banque) || sonie === undefined) throw new Error(`Son inconnu : ${chemin}`)
    ;(banque[nom as NomSon][candidat] ??= []).push({ adresse, sonie })
  }
  return banque
}

export const BANQUE = ranger(FICHIERS, SONIES)
/** Les sons que le porteur n'a pas encore tranchés. */
export const A_CHOISIR = NOMS.filter((nom) => Object.keys(BANQUE[nom]).length > 1)

/** Le candidat retenu pour chaque son : A tant que le porteur n'a pas choisi. */
export type Choix = Record<NomSon, string>
export const CHOIX_DE_DEPART = Object.fromEntries(NOMS.map((nom) => [nom, 'a'])) as Choix
