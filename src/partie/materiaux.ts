// Les matériaux (#103) : des tas posés dans le quartier, qu'on ramasse en marchant dessus pour fabriquer à l'atelier.
import { MATERIAUX, type Decor, type Materiau } from './decor.ts'

export type Poches = Record<Materiau, number>
export interface Tas {
  /** Celui de sa place (`Decor.materiaux`). */
  nom: string
  sorte: Materiau
  x: number
  z: number
  /** Hauteur du sol dessous. */
  pieds: number
}
/** Combien de tas de chaque matériau attendent dans le quartier au début de la partie, puis après chaque vague. Valeur de départ, à régler en jouant. */
export const TAS_PAR_MATERIAU = 4

/** Les tas d'une vague : un secteur ne sert qu'une fois, pour qu'il y en ait partout ; la place dans le secteur se tire aussi. */
export function repandre(places: NonNullable<Decor['materiaux']>, hasard: () => number): Tas[] {
  const noms = Object.keys(places)
  const secteurs = [...new Set(noms.map((nom) => places[nom]!.secteur))].map((secteur) => ({ secteur, sort: hasard() })).sort((a, b) => a.sort - b.sort)
  return secteurs.slice(0, TAS_PAR_MATERIAU * MATERIAUX.length).map(({ secteur }, rang) => {
    const ici = noms.filter((nom) => places[nom]!.secteur === secteur)
    const nom = ici[Math.floor(hasard() * ici.length)]!
    const { x, z, pieds } = places[nom]!
    return { nom, sorte: MATERIAUX[rang % MATERIAUX.length]!, x, z, pieds }
  })
}
