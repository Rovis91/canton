// Le corps à corps (porteur, 2026-12-26 : « il manque un bouton d'attaque au corps à corps ») : un coup donné devant soi, sans
// munitions, qui sert aussi à frapper le gong. Valeurs de sensation. Ce que le coup touche, c'est la partie qui le dit.
import { distanceAuVolume, type Volume } from './decor.ts'
import { enPas } from './pas.ts'

/**
 * `portee` : du centre du joueur au bord de ce qu'il frappe, au sol, en mètres ; plus que les 1,6 m d'une goule. `angle` : de part et d'autre
 * du regard, en radians. `arme` : secondes sans tirer ni recharger après un coup.
 */
export const COUP = { degats: 30, delai: 0.8, arme: 0.35, portee: 1.9, angle: Math.PI / 5 }

/** Vrai si ce point est devant : à moins de l'angle du coup, vu de dessus. Collé au joueur, il l'est toujours. */
export function devant(joueur: { x: number; z: number }, lacet: number, cible: { x: number; z: number }): boolean {
  const [dx, dz] = [cible.x - joueur.x, cible.z - joueur.z]
  const distance = Math.hypot(dx, dz)
  return distance < 0.5 || -Math.sin(lacet) * dx - Math.cos(lacet) * dz >= Math.cos(COUP.angle) * distance
}

/** Vrai si le coup atteint ce volume : à portée, et le point de lui le plus proche est devant. */
export function atteintVolume(joueur: { x: number; z: number; pieds: number }, lacet: number, volume: Volume): boolean {
  const { centre, taille } = volume
  const proche = (v: number, axe: 0 | 2) => Math.min(Math.max(v, centre[axe] - taille[axe] / 2), centre[axe] + taille[axe] / 2)
  const bas = centre[1] - taille[1] / 2
  return distanceAuVolume(joueur, volume) <= COUP.portee && joueur.pieds < bas + taille[1] && joueur.pieds + 1.8 > bas && devant(joueur, lacet, { x: proche(joueur.x, 0), z: proche(joueur.z, 2) })
}

/** Les délais du geste. */
export function creerCorpsACorps() {
  let attente = 0
  let tenue = false
  return {
    /** Un pas ; vrai si un coup part : un par appui, le délai du précédent passé. */
    avancer(frapper: boolean): boolean {
      attente--
      const part = frapper && !tenue && attente <= 0
      tenue = frapper
      if (part) attente = enPas(COUP.delai)
      return part
    },
    /** L'arme à feu attend la fin du geste. */
    occupe: () => attente > enPas(COUP.delai - COUP.arme),
  }
}
