// Le monde physique du jeu, un par décor : les goules y couchent leurs morts, les objets y jettent leurs débris, et ils se touchent.
import { Euler, Quaternion } from 'three'
import { garnir } from '../partie/caisses.ts'
import type { Decor, Pave, Volume } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import { creerMonde, type Monde, type Solide } from './monde.ts'
import type { Triplet } from './chute.ts'

type Bloc = Volume & Partial<Pick<Pave, 'pente' | 'penteNord'>>
const enSolide = ({ centre, taille, lacet = 0, pente = 0, penteNord = 0 }: Bloc): Solide => ({
  centre,
  demi: taille.map((t) => t / 2) as Triplet,
  rotation: new Quaternion().setFromEuler(new Euler(penteNord, lacet, pente)).toArray() as Solide['rotation'],
})

type EtatDuDecor = Pick<Etat, 'emplacements' | 'bidons'> & { ouvertures?: Pick<Etat['ouvertures'], 'fermetures' | 'passages'> }
export interface MondeDuJeu extends Omit<Monde, 'avancer'> {
  /** Goules et débris l'appellent à chaque image ; le premier venu le fait avancer pour les deux, l'autre peut manquer. `avance` : hors d'une image, il avance toujours. */
  avancer(dt: number, qui: 'goules' | 'debris' | 'avance'): void
  /** Dresse ce qui est debout dans la partie en ce moment : barricades, cassables, bidons, fermetures, passages refaits ; ôte le reste, et ce qui s'y appuyait tombe. */
  accorder(etat: EtatDuDecor): void
}

const mondes = new WeakMap<Decor, MondeDuJeu>()

/** À n'appeler qu'une fois `preparerChute` attendu. */
export function mondeDe(decor: Decor): MondeDuJeu {
  const deja = mondes.get(decor)
  if (deja) return deja
  const monde = creerMonde((garnir(decor).paves as Bloc[]).map(enSolide))
  const dresses = new Map<string, () => void>()
  let pilote: 'goules' | 'debris' | null = null
  const neuf: MondeDuJeu = {
    ...monde,
    avancer(dt, qui) {
      if (qui === 'avance' || (pilote ??= qui) === qui) monde.avancer(dt)
    },
    accorder({ emplacements, bidons, ouvertures }) {
      const debout = new Map<string, Volume>()
      // Son volume dans son nom : déplacé, ce n'est plus le même solide.
      const garder = (nom: string, v: Volume) => debout.set(`${nom} ${v.centre} ${v.taille} ${v.lacet ?? 0}`, v)
      for (const e of emplacements) if (e.solidite > 0) garder(e.nom, e.volume)
      for (const b of bidons) if (b.etat !== 'explose') garder(b.nom, decor.bidons![b.nom]!)
      for (const f of ouvertures?.fermetures ?? []) if (f.etat !== 'ouverte') garder(f.nom, f.volume)
      for (const p of ouvertures?.passages ?? []) if (p.fait) garder(p.nom, p.volume)
      for (const [nom, volume] of debout) if (!dresses.has(nom)) dresses.set(nom, monde.dresser(enSolide(volume)))
      for (const [nom, oter] of dresses) if (!debout.has(nom)) (dresses.delete(nom), oter())
    },
  }
  mondes.set(decor, neuf)
  return neuf
}
