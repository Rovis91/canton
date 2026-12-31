// De quoi bâtir une carte à la main, en mètres : planchers, murs percés, garde-corps, rampes. Repère de decor.ts.
// shortcut: village.ts a encore sa propre copie de ces gestes ; à lui faire lire ceux-ci quand ses retours en cours seront réunis.
import { GRILLE, type Endroit, type Lieu, type Nature, type Pave, type TypePave } from './decor.ts'

export type Bornes = [number, number]
/** Un bloc de la carte, et son `habit` : ce que Blender en fait. */
export interface Bloc extends Pave {
  habit: string
}

export function creerChantier() {
  const blocs: Bloc[] = []
  const endroits: Endroit[] = []
  const bloc = (habit: string, type: TypePave, x: Bornes, y: Bornes, z: Bornes, plus: Partial<Pave> = {}) =>
    void blocs.push({ habit, type, centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], ...plus })
  /** Un sol, en dalles de 4 m au plus (physique.ts). */
  function plancher(habit: string, x: Bornes, z: Bornes, niveau: number, epais = 0.5, type: TypePave = 'sol') {
    const [nx, nz] = [Math.ceil((x[1] - x[0]) / GRILLE - 1e-9), Math.ceil((z[1] - z[0]) / GRILLE - 1e-9)]
    const [dx, dz] = [(x[1] - x[0]) / nx, (z[1] - z[0]) / nz]
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) bloc(habit, type, [x[0] + i * dx, x[0] + (i + 1) * dx], [niveau - epais, niveau], [z[0] + k * dz, z[0] + (k + 1) * dz])
  }
  /** Un mur droit, `place` sur son axe, percé de portes hautes de `porte` : leurs bords le long du mur ; au-dessus, un linteau. */
  function mur(habit: string, axe: 'x' | 'z', place: number, de: number, a: number, bas: number, haut: number, portes: Bornes[] = [], epais = 0.3, porte = 2.6) {
    const poser = (u: Bornes, y: Bornes, sorte = habit) => u[1] - u[0] > 0.01 && (axe === 'x' ? bloc(sorte, 'mur', u, y, [place - epais / 2, place + epais / 2]) : bloc(sorte, 'mur', [place - epais / 2, place + epais / 2], y, u))
    let u = de
    for (const [p, q] of portes.toSorted((m, n) => m[0] - n[0])) {
      poser([u, p], [bas, bas + haut])
      if (haut > porte + 0.1) poser([p, q], [bas + porte, bas + haut], 'linteau')
      u = q
    }
    poser([u, a], [bas, bas + haut])
  }
  const garde = (axe: 'x' | 'z', place: number, de: number, a: number, niveau: number, habit = 'balustrade') =>
    axe === 'x' ? bloc(habit, 'garde-corps', [de, a], [niveau, niveau + 1], [place - 0.1, place + 0.1], { ajoure: true }) : bloc(habit, 'garde-corps', [place - 0.1, place + 0.1], [niveau, niveau + 1], [de, a], { ajoure: true })
  /** Une rampe, large de `travers`, qui monte de `bas` à `haut` entre `de` et `a` le long de l'axe. */
  function rampe(habit: string, axe: 'x' | 'z', de: number, a: number, travers: Bornes, bas: number, haut: number, epais = 0.2) {
    const long = Math.abs(a - de)
    const angle = Math.atan2(haut - bas, long)
    const [cy, recul] = [(bas + haut) / 2 - (epais / 2) * Math.cos(angle), (epais / 2) * Math.sin(angle)]
    const [milieu, sens] = [(de + a) / 2, Math.sign(a - de)]
    const longueur = Math.hypot(long, haut - bas)
    const bandes = Math.ceil((travers[1] - travers[0]) / GRILLE - 1e-9)
    const large = (travers[1] - travers[0]) / bandes
    for (let i = 0; i < bandes; i++) {
      const t = travers[0] + (i + 0.5) * large
      if (axe === 'x') blocs.push({ habit, type: 'rampe', centre: [milieu + sens * recul, cy, t], taille: [longueur, epais, large], pente: sens * angle })
      // `penteNord` positive : elle monte vers le nord, quand `a` est plus petit que `de`.
      else blocs.push({ habit, type: 'rampe', centre: [t, cy, milieu + sens * recul], taille: [large, epais, longueur], penteNord: -sens * angle })
    }
  }
  const lieuDe = (x: Bornes, z: Bornes, niveau: number, lieu: Lieu, nature: Nature, zone: string) => void endroits.push({ x, z, niveau, lieu, nature, zone })
  return { blocs, endroits, bloc, plancher, mur, garde, rampe, lieuDe }
}
