// Le corps à corps (porteur, 2026-12-26 : « il manque un bouton d'attaque au corps à corps ») : un coup donné devant soi, sans
// munitions, qui sert aussi à frapper le gong. Valeurs de sensation. Ce que le coup touche, c'est la partie qui le dit.
import { distanceAuVolume, type Volume } from './decor.ts'
import { enPas } from './pas.ts'

/**
 * Le geste, le même partout ; dégâts, portée et délai sont dans la difficulté. `angle` : de part et d'autre du regard, en radians.
 * `arme` : secondes sans tirer ni recharger après un coup.
 */
export const COUP = { arme: 0.35, angle: Math.PI / 5 }
/** La hallebarde du temple (#123) : un coup fauche tous ceux qui sont devant et les repousse (m), sauf les lourds. Sa portée, l'angle de part et d'autre, ce qu'il retire. */
export const HALLEBARDE = { portee: 2.7, angle: Math.PI / 3, degats: 40, recul: 3 }

/** Vrai si ce point est devant : à moins de l'angle du coup, vu de dessus. Collé au joueur, il l'est toujours. */
export function devant(joueur: { x: number; z: number }, lacet: number, cible: { x: number; z: number }, angle = COUP.angle): boolean {
  const [dx, dz] = [cible.x - joueur.x, cible.z - joueur.z]
  const distance = Math.hypot(dx, dz)
  return distance < 0.5 || -Math.sin(lacet) * dx - Math.cos(lacet) * dz >= Math.cos(angle) * distance
}

/** Vrai si le coup atteint ce volume : à portée, et le point de lui le plus proche est devant. */
export function atteintVolume(joueur: { x: number; z: number; pieds: number }, lacet: number, volume: Volume, portee: number): boolean {
  const { centre, taille } = volume
  const proche = (v: number, axe: 0 | 2) => Math.min(Math.max(v, centre[axe] - taille[axe] / 2), centre[axe] + taille[axe] / 2)
  const bas = centre[1] - taille[1] / 2
  return distanceAuVolume(joueur, volume) <= portee && joueur.pieds < bas + taille[1] && joueur.pieds + 1.8 > bas && devant(joueur, lacet, { x: proche(joueur.x, 0), z: proche(joueur.z, 2) })
}

/**
 * Ce qui sonne sous une balle : le disque du gong, ou la cloche, pas le portique où ils pendent. Mesures de `gong_disque` et `cloche_bronze` (outils/blender/decor).
 */
// shortcut: une boîte autour du disque, ses quatre coins sonnent aussi ; à arrondir si le porteur le sent.
export const bronze = ({ centre: [x, y, z], taille, lacet }: Volume, cloche: boolean): Volume =>
  ({ centre: [x, y - taille[1] / 2 + (cloche ? 1.75 : 1.9), z], taille: cloche ? [0.43, 0.46, 0.43] : [1.4, 1.4, 0.15], lacet })

/** Les délais du geste : `delai` secondes d'un coup au suivant. */
export function creerCorpsACorps(delai: number) {
  let attente = 0
  let tenue = false
  return {
    /** Un pas ; vrai si un coup part : un par appui, le délai du précédent passé. */
    avancer(frapper: boolean): boolean {
      attente--
      const part = frapper && !tenue && attente <= 0
      tenue = frapper
      if (part) attente = enPas(delai)
      return part
    },
    /** L'arme à feu attend la fin du geste. */
    occupe: () => attente > enPas(delai - COUP.arme),
  }
}
