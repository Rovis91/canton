// Le mobilier du marché qui vole en éclats (#125) : jarres, corbeilles, cages… Debout, ils sont dessinés avec le quartier, chacun à sa pose ;
// qu'un cassable du décor tombe, sa pose s'efface et ses pièces partent (debris.ts).
import * as THREE from 'three'
import type { MondeDuJeu } from '../goules/commun.ts'
import type { Decor } from '../partie/decor.ts'
import type { Etat } from '../partie/partie.ts'
import { creerDebris } from './debris.ts'
import { QUARTIER, type creerQuartier } from './quartier.ts'

const noms = Object.keys(QUARTIER.objets)
/** La pose de chaque meuble cassable : le même modèle, au milieu de son volume. Une erreur si le décor et le dessin ne s'accordent plus. */
export function posesDuMobilier({ cassables = {}, emplacements = {} }: Pick<Decor, 'cassables' | 'emplacements'>): Map<string, number> {
  return new Map(Object.keys(cassables).filter((nom) => cassables[nom] === 'mobilier').map((nom) => {
    const { centre: [x, y, z], taille } = emplacements[nom]!
    const loin = (p: number[]) => (noms[p[0]!] === nom.split('_')[1] ? Math.hypot(p[1]! - x, p[2]! - (y - taille[1] / 2), p[3]! - z) : Infinity)
    const rang = QUARTIER.poses.reduce((mieux, p, i) => (loin(p) < loin(QUARTIER.poses[mieux]!) ? i : mieux), 0)
    if (!(loin(QUARTIER.poses[rang]!) < 0.7)) throw new Error(`Mobilier : rien de dessiné à la place de ${nom}.`)
    return [nom, rang]
  }))
}

export function creerMobilier(quartier: Awaited<ReturnType<typeof creerQuartier>>, scene: THREE.Object3D, decor: Decor, monde: MondeDuJeu) {
  const poses = posesDuMobilier(decor)
  if (!poses.size) return null
  const sortes = [...new Set([...poses.keys()].map((nom) => nom.split('_')[1]!))]
  const debris = creerDebris(scene, quartier.matiereDesPieces(), sortes.map(quartier.modele), null, monde)
  const casses = new Set<string>()
  return {
    exploser: debris.exploser,
    image(etat: Etat, dt: number) {
      for (const { nom, solidite } of etat.emplacements) {
        const rang = poses.get(nom)
        if (rang === undefined || solidite > 0 === !casses.has(nom)) continue
        if (solidite > 0) casses.delete(nom)
        else {
          casses.add(nom)
          debris.briser(quartier.objet(rang), etat)
        }
        quartier.cacher(rang, casses.has(nom))
      }
      debris.image(dt)
    },
    remettre() {
      for (const nom of casses) quartier.cacher(poses.get(nom)!, false)
      casses.clear()
      debris.vider()
    },
  }
}
