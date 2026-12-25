// La banque de sons : ce que chaque bruit pèse dans le jeu. Les fichiers viennent de `outils/blender/banque-son.py`, tous au même
// niveau ; leurs sources et leurs licences sont dans docs/SONS.md. Un fichier se nomme « <son>-<candidat><variante>.ogg ».

const FICHIERS = import.meta.glob<string>('./sons/*.ogg', { eager: true, query: '?url', import: 'default' })

export interface Son {
  /** Volume dans le jeu, en décibels. */
  niveau: number
  /** Jusqu'à cette distance, en mètres, le son garde son volume ; au-delà, il baisse de moitié chaque fois que la distance double. */
  portee: number
  /** Quand trop de sons jouent à la fois, le moins important cède. */
  importance: number
  /** Part du volume que la distance et les murs n'enlèvent jamais, à moins de `PRES` mètres. */
  plancher?: number
}

/** Une goule plus proche que ça s'entend toujours (cahier, pilier 4 : on l'entend avant qu'elle frappe). */
export const PRES = 10

export const SONS = {
  'tir-pistolet': { niveau: -3, portee: 4, importance: 5 },
  'tir-pompe': { niveau: -1, portee: 5, importance: 5 },
  'tir-assaut': { niveau: -2, portee: 5, importance: 5 },
  'recharge-pistolet': { niveau: -12, portee: 2, importance: 4 },
  'recharge-pompe': { niveau: -12, portee: 2, importance: 4 },
  'pas-pierre': { niveau: -12, portee: 2, importance: 1 },
  'pas-bois': { niveau: -13, portee: 2, importance: 1 },
  'pas-eau': { niveau: -13, portee: 2, importance: 1 },
  'pas-verre': { niveau: -13, portee: 2, importance: 1 },
  'goule-pas-pierre': { niveau: -8, portee: 3, importance: 2 },
  'goule-pas-bois': { niveau: -8, portee: 3, importance: 2 },
  'goule-repos': { niveau: -8, portee: 3, importance: 4, plancher: 0.3 },
  'goule-alerte': { niveau: -2, portee: 5, importance: 5, plancher: 0.4 },
  'goule-attaque': { niveau: 0, portee: 5, importance: 9, plancher: 0.6 },
  'goule-mort': { niveau: -5, portee: 4, importance: 4 },
  'goule-touchee': { niveau: -5, portee: 4, importance: 3 },
  'joueur-touche': { niveau: -6, portee: 3, importance: 6 },
  'barricade-coup': { niveau: -3, portee: 5, importance: 4 },
  'barricade-casse': { niveau: 0, portee: 6, importance: 5 },
  'chute-corps': { niveau: -8, portee: 3, importance: 1 },
  'fond-vent': { niveau: -20, portee: 1, importance: 0 },
  'fond-eau': { niveau: -16, portee: 4, importance: 0 },
  'travail-bois': { niveau: -18, portee: 4, importance: 0 },
  'travail-tole': { niveau: -20, portee: 4, importance: 0 },
  'rare-choc': { niveau: -8, portee: 6, importance: 0 },
  'rare-grincement': { niveau: -10, portee: 6, importance: 0 },
  'rare-animal': { niveau: -10, portee: 6, importance: 0 },
  'rare-orage': { niveau: -10, portee: 20, importance: 0 },
} as const satisfies Record<string, Son>

export type NomSon = keyof typeof SONS
export const NOMS = Object.keys(SONS) as NomSon[]

/** Range des noms de fichiers par son, puis par candidat : `{ 'pas-bois': { a: [adresse, …], b: […] }, … }`. */
export function ranger(fichiers: Record<string, string>): Record<NomSon, Record<string, string[]>> {
  const banque = Object.fromEntries(NOMS.map((nom) => [nom, {}])) as Record<NomSon, Record<string, string[]>>
  for (const [chemin, adresse] of Object.entries(fichiers).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const [, nom, candidat] = /([a-z-]+)-([a-z])\d+\.ogg$/.exec(chemin) ?? []
    if (!nom || !candidat || !(nom in banque)) throw new Error(`Son inconnu : ${chemin}`)
    ;(banque[nom as NomSon][candidat] ??= []).push(adresse)
  }
  return banque
}

export const BANQUE = ranger(FICHIERS)

/** Le candidat retenu pour chaque son : A tant que le porteur n'a pas choisi. */
export type Choix = Record<NomSon, string>
export const CHOIX_DE_DEPART = Object.fromEntries(NOMS.map((nom) => [nom, 'a'])) as Choix
