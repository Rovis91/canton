// La coop (#124) : ceux qui jouent ensemble dans une même partie, ce qui les relève, et ce qu'une balle amie leur retire.
import type { Etat } from './partie.ts'
import { MEME_NIVEAU } from './decor.ts'

/**
 * Combien ils peuvent être ; à terre, les secondes qu'on a pour être relevé, celles que dure le geste, à quelle distance (m), et la vie rendue ;
 * celle de qui revient au calme ; la part des dégâts d'une balle ou d'un coup que prend un coéquipier ; la partie gagnée, les secondes où le premier arrivé attend les autres.
 */
export const EQUIPE = { places: 4, secours: 30, geste: 3, portee: 2, releve: 40, retour: 60, partAmie: 0.25, attente: 15 } as const

/** Il est tombé : à terre, on peut le relever pendant `reste` pas, et `releve` est la part du geste déjà faite ; mort, il revient au calme suivant. */
export interface Chute {
  etape: 'aTerre' | 'mort'
  reste: number
  releve: number
}
/** Un des joueurs, tel que les autres le voient. */
export interface Equipier {
  rang: number
  nom: string
  present: boolean
  joueur: Etat['joueur']
  lacet: number
  tangage: number
  vie: number
  vieMax: number
  armure: number
  /** L'arme en main ; null : la mailloche seule. */
  arme: string | null
  vise: boolean
  recharge: boolean
  chute: Chute | null
}

/** Un joueur debout, pour ce qui choisit qui viser. */
export interface Place {
  rang: number
  joueur: Etat['joueur']
  lacet: number
  coupsRecus: number
}
/** Ce que le village et le temple savent de ceux qui jouent. L'état de la partie parle toujours d'un seul joueur à la fois. */
export interface Equipe {
  /** Ceux qui sont debout ; seul, le joueur, toujours. */
  debouts(): readonly Place[]
  /** Celui dont l'état parle. */
  rang(): number
  /** Le temps de ce geste, l'état parle de ce joueur. */
  pour(rang: number, faire: () => void): void
  /** Met là celui dont l'état parle. */
  deplacer(x: number, z: number, pieds?: number): void
  /** Par combien se multiplie la résistance d'un boss. */
  renfort(): number
}

type Ici = { x: number; z: number }
export const lePlusPres = (places: readonly Place[], de: Ici) =>
  places.reduce((a, b) => (Math.hypot(b.joueur.x - de.x, b.joueur.z - de.z) < Math.hypot(a.joueur.x - de.x, a.joueur.z - de.z) ? b : a))

/** Le coéquipier à terre que ce joueur peut relever ; undefined : aucun à portée. */
export function aRelever({ rang, joueur, chute, equipiers }: Pick<Etat, 'rang' | 'joueur' | 'chute' | 'equipiers'>): Equipier | undefined {
  if (chute) return undefined
  const loin = (e: Equipier) => Math.hypot(e.joueur.x - joueur.x, e.joueur.z - joueur.z)
  return equipiers.filter((e) => e.rang !== rang && e.present && e.chute?.etape === 'aTerre' && loin(e) < EQUIPE.portee && Math.abs(e.joueur.pieds - joueur.pieds) < MEME_NIVEAU).sort((a, b) => loin(a) - loin(b))[0]
}
