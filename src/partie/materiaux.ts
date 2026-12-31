// Les matériaux (#103) : des tas posés dans le quartier, qu'on ramasse d'un appui sur E pour fabriquer à l'atelier.
import { MATERIAUX, type Decor, type Materiau } from './decor.ts'

export type Poches = Record<Materiau, number>
export interface Tas {
  /** Celui de sa place (`Decor.materiaux`). */
  nom: string
  sorte: Materiau
  x: number
  z: number
  /** Hauteur du sol dessous, et du tas au-dessus de ce sol (0 sans elle). */
  pieds: number
  haut?: number
  /** Ce qu'il donne ; 1 sans lui. */
  lot?: number
}
/**
 * Combien de tas de chaque matériau attendent dans le quartier au début de la partie ; pris, aucun ne revient (#109). Valeur de départ, à régler en jouant.
 * Ils y sont toujours tous si une sorte a au moins ce nombre de places, la deuxième le double et la dernière le triple.
 */
export const TAS_PAR_MATERIAU = 16
/** Jusqu'où on prend un tas, en mètres : assez pour le fond d'une table. */
export const PORTEE_DU_TAS = 1.6

/** Les tas de la partie : les réserves de planches, puis le reste au sort : tous ceux qui ont une place. Un secteur n'en reçoit un de plus que si aucun autre, moins servi, n'accepte ce matériau ; le matériau le moins accepté se place d'abord. */
export function repandre(places: NonNullable<Decor['materiaux']>, hasard: () => number): Tas[] {
  const reserves = Object.entries(places).flatMap(([nom, { x, z, pieds, haut = 0, lot }]): Tas[] => (lot ? [{ nom, sorte: 'bois', x, z, pieds, haut, lot }] : []))
  const libres = Object.entries(places).filter(([, { lot }]) => !lot).map(([nom, place]) => ({ nom, ...place, sort: hasard() })).sort((a, b) => a.sort - b.sort)
  const pour = (sorte: Materiau) => libres.filter(({ sortes }) => !sortes || sortes.includes(sorte))
  const combien = Object.fromEntries(MATERIAUX.map((sorte) => [sorte, pour(sorte).length]))
  const servis: Record<string, number> = {}
  return reserves.concat(MATERIAUX.toSorted((a, b) => combien[a]! - combien[b]!).flatMap((sorte) => {
    const tas: Tas[] = []
    while (tas.length < TAS_PAR_MATERIAU) {
      const place = pour(sorte).sort((a, b) => (servis[a.secteur] ?? 0) - (servis[b.secteur] ?? 0))[0]
      if (!place) break
      const { nom, x, z, pieds, haut = 0, secteur } = place
      libres.splice(libres.indexOf(place), 1)
      servis[secteur] = (servis[secteur] ?? 0) + 1
      tas.push({ nom, sorte, x, z, pieds, haut })
    }
    return tas
  }))
}
