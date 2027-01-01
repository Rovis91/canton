// Ce que l'hôte et ses invités se disent (#124), et ce que l'hôte accepte d'un invité : tout ce qui arrive du dehors se relit champ par champ.
import { COMMANDES_NEUTRES, type Commandes, type Geste } from '../partie/partie.ts'
import { SORTES as POSABLES, type SorteDeKit } from '../partie/pose.ts'
import type { Tete, Tetes } from '../partie/zones.ts'
import type { Arbre, Ecart } from './ecart.ts'

/** Une liaison déjà ouverte avec un autre ordinateur : ce qui part arrive, et dans l'ordre. */
export interface Lien {
  envoyer(message: string): void
  /** Ce qui attend encore de partir, en octets. */
  charge(): number
  surMessage: (message: string) => void
  surFin: () => void
  fermer(): void
}

export type DeLInvite =
  | { t: 'bonjour'; version: string; jeton: string; nom: string }
  | { /** Il clique « Commencer » : sa place dans cette partie. */ t: 'entre'; partie: number }
  | { /** Ses derniers gestes, un par pas, chacun par son écart au précédent ; `n` : le numéro du premier. */ t: 'gestes'; partie: number; n: number; g: (Ecart | 0)[] }
export type DeLHote =
  | { t: 'bienvenue'; niveau: 1 | 2 | 3 }
  | { t: 'refus'; raison: 'version' | 'complet' | 'ailleurs' }
  | { /** Une partie est prête ; `commence` : l'hôte y joue déjà. */ t: 'partie'; partie: number; commence: boolean; difficulte: string }
  | { /** L'état vu de sa place : l'écart au précédent. `fait` : le dernier de ses gestes déjà joué. */ t: 'etat'; partie: number; pas: number; fait: number; d: Ecart | 0; e: Arbre[] }
  | { /** Tous au niveau suivant, avec un nouveau code. */ t: 'niveau'; numero: 1 | 2 | 3; code: string }
  | { /** Qui est là, l'hôte d'abord ; `toi` : son rang à lui dans cette liste. */ t: 'joueurs'; joueurs: AuSalon[]; toi: number }
  | { t: 'fin' }
/** Un joueur tel que le salon le montre ; `joue` : il est entré dans la partie. */
export interface AuSalon {
  nom: string
  joue: boolean
}

/** Ce que l'hôte fait d'une commande quand il joue deux gestes d'un coup, ou continue le dernier faute de nouvelles. `tenu` : le dernier geste suffit. `appui` : un appui bref ne se perd pas, et tenu il continue. `une fois` : il ne se perd pas, et ne se répète jamais. */
export const REPRISE = {
  avant: 'tenu', droite: 'tenu', lacet: 'tenu', tangage: 'tenu', sprint: 'tenu', saut: 'tenu', accroupi: 'tenu', viser: 'tenu', ecourter: 'tenu', apercu: 'tenu', demonter: 'tenu',
  tir: 'appui', recharger: 'appui', interagir: 'appui',
  frapper: 'une fois', lancer: 'une fois', cocktail: 'une fois', poser: 'une fois', valider: 'une fois', prendre: 'une fois', acheter: 'une fois', retirer: 'une fois',
} as const satisfies Record<keyof Commandes, 'tenu' | 'appui' | 'une fois'>
export const PLACE = ['x', 'z', 'pieds', 'yeux', 'remis'] as const
const nombre = (v: unknown, de = -1e5, a = 1e5) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(a, Math.max(de, v)) : 0)
const rang = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100 ? (v as number) : null)
const objet = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null)

/** Un nom tel qu'on l'affiche : court, sur une ligne, jamais vide. */
export const nomPropre = (v: unknown) => (typeof v === 'string' ? v.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 16) : '') || 'Sans nom'

/** Un geste reçu ; `vu` : le pas de la partie que son écran montrait. */
export function lireGeste(brut: unknown): Geste & { vu: number } {
  const { c, l, t, vu } = objet(brut) ?? {}
  const lu = objet(c) ?? {}
  const commandes = Object.fromEntries(
    Object.entries(COMMANDES_NEUTRES).map(([cle, neutre]) => [cle, typeof neutre === 'boolean' ? lu[cle] === true : typeof neutre === 'number' ? nombre(lu[cle]) : cle === 'apercu' ? null : rang(lu[cle])]),
  ) as unknown as Commandes
  Object.assign(commandes, { avant: nombre(lu['avant'], -1, 1), droite: nombre(lu['droite'], -1, 1), tangage: nombre(lu['tangage'], -Math.PI / 2, Math.PI / 2), ecourter: false })
  const apercu = objet(lu['apercu'])
  if (apercu) {
    const ou = objet(apercu['ou'])
    commandes.apercu = {
      lacet: nombre(apercu['lacet']),
      ...(POSABLES.includes(apercu['sorte'] as SorteDeKit) && { sorte: apercu['sorte'] as SorteDeKit }),
      ...(typeof apercu['deplace'] === 'string' && { deplace: apercu['deplace'].slice(0, 80) }),
      ...(ou && { ou: { x: nombre(ou['x']), z: nombre(ou['z']) } }),
    }
  }
  const place = objet(l)
  const tetes: Tetes | undefined = Array.isArray(t) ? new Map(t.slice(0, 100).flatMap((b): [number, Tete][] => (Array.isArray(b) ? [[nombre(b[0]), { ecart: [nombre(b[1], -3, 3), nombre(b[2], -3, 3), nombre(b[3], -3, 3)], rayon: nombre(b[4], 0, 0.5) }]] : []))) : undefined
  return {
    commandes, tetes, vu: nombre(vu, 0, 1e9),
    ...(place && { place: { ...(Object.fromEntries(PLACE.map((cle) => [cle, nombre(place[cle])])) as Record<(typeof PLACE)[number], number>), auSol: place['auSol'] === true } }),
  }
}
