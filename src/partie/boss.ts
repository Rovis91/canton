// Le boss, le soldat aux braises (#89) : ses plaques de plomb, qu'on fait sauter une à une. Logique pure.
import type { Zone } from './zones.ts'

export const PLAQUES = ['tete', 'torse', 'dos', 'epauleGauche', 'epauleDroite', 'jambes'] as const
export type Plaque = (typeof PLAQUES)[number]

/** Valeurs de sensation. */
export const BOSS = {
  /** Ce qu'une plaque encaisse avant de sauter. Entière, elle arrête tout. */
  plaque: 100,
  /** La part d'un coup que le plomb reçoit : la balle s'y écrase, la charge du fusil de chasse le déchire ; une explosion et la mailloche y vont en plein. */
  balle: 0.5,
  chasse: 2,
  /** Ce que chaque plaque perdue ajoute à son allure (m/s). Sans plomb, il rattrape le joueur qui marche, jamais celui qui court. */
  parPlaque: 0.75,
  /** Les secondes de son signal : deux fois celui d'une goule. */
  signal: 0.8,
  /** Il entre avant les dernières goules de sa vague : son escorte. */
  escorte: 6,
} as const

/** La plaque qui couvre cette zone, frappée de ce côté : `de`, un point au sol depuis son axe ; `cap`, vers où il est tourné. */
export function plaqueTouchee(zone: Zone, [x, z]: readonly [number, number], cap: number): Plaque {
  if (zone === 'tete' || zone === 'jambes') return zone
  const [avant, droite] = [x * Math.sin(cap) + z * Math.cos(cap), z * Math.sin(cap) - x * Math.cos(cap)]
  if (zone === 'bras') return droite > 0 ? 'epauleDroite' : 'epauleGauche'
  return avant > 0 ? 'torse' : 'dos'
}

/** La plaque qu'une explosion fait sauter : du côté du souffle d'abord, la tête en dernier. */
export function plaqueSoufflee(debout: ReadonlyMap<Plaque, number>, de: readonly [number, number], cap: number): Plaque | undefined {
  const devant = plaqueTouchee('buste', de, cap)
  return ([devant, 'jambes', plaqueTouchee('bras', de, cap), 'epauleGauche', 'epauleDroite', 'torse', 'dos', 'tete'] as const).find((plaque) => debout.has(plaque))
}
