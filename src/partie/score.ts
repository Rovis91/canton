// Le score (#103) : des points par ennemi tué, plus par vague finie, multipliés par les accès scellés ouverts à ce moment-là.
import type { TypeEnnemi } from './ennemis.ts'
import { ACCES, type AccesScelle } from './scelles.ts'

/** Valeurs de départ, à régler en jouant. Une vague finie rapporte `vague` fois son numéro. */
export const POINTS: Record<TypeEnnemi, number> & { vague: number } = { goule: 10, sprinteuse: 15, echafaudeur: 15, pecheur: 20, chien: 20, aquatique: 20, moine: 40, brute: 50, boss: 500, porteur: 15, dragon: 500, vague: 100 }
/** Chaque survivant du temple mis à l'abri (#123). */
export const SAUVE = 200

export const multiplicateur = (scelles: Pick<AccesScelle, 'ouvert'>[]) => 1 + ACCES.score * scelles.filter((a) => a.ouvert).length
