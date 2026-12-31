// La tourelle (spec #68, S11 à S15 ; docs/EPOQUE.md, « L'atome ») : à chaque pas, elle compte la radiation des ennemis, se tourne vers le plus
// proche que rien ne masque et tire. Elle ne vise jamais le joueur ; ses balles n'agissent que sur les ennemis.
import type { EtatEnnemi } from './ennemis.ts'
import type { Difficulte } from './difficulte.ts'
import { PAS, enPas, irregulier } from './pas.ts'
import type { Etat } from './partie.ts'
import type { Triplet } from './physique.ts'
import { couche } from './membres.ts'
import { MESURES } from './zones.ts'

/** L'axe de son canon, au-dessus de son pied ; et de combien elle le lève ou l'abaisse au plus, en radians : ceux du modèle. */
export const AXE = 1.242
export const TANGAGE_MAX = 0.7
/** Radians par seconde : un demi-tour en trois quarts de seconde. */
const ROTATION = 4
/** Elle vise le milieu du buste : cette hauteur au-dessus du bassin. */
const AU_BUSTE = 0.15

/** Le plus court angle de `a` vers `b`. */
const ecart = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
/** Avance de `de` vers `vers`, d'un pas de rotation au plus. */
const versLAngle = (de: number, vers: number) => de + Math.max(-ROTATION * PAS, Math.min(ROTATION * PAS, ecart(de, vers)))

/**
 * @param voir Les ennemis en jeu, à l'instant : ceux que la tourelle d'avant vient de tuer n'y sont plus.
 * @param libre Rien, ni décor, ni cassable, ni bidon, sur ce rayon. Une barricade ne compte pas.
 * @param tirer Une balle part, jusqu'à cette distance.
 * @param hasard Sa cadence n'est jamais deux fois la même (porteur, 2026-12-31).
 */
export function creerTourelles(etat: Etat, reglages: Difficulte['tourelle'], voir: () => EtatEnnemi[], libre: (origine: Triplet, direction: Triplet, portee: number) => boolean, tirer: (origine: Triplet, direction: Triplet, portee: number) => void, hasard: () => number) {
  /** Le premier pas où chacune peut tirer de nouveau. */
  const prets = new Map<string, number>()
  return () => {
    for (const e of etat.emplacements) {
      if (!e.regard) continue
      if (e.solidite <= 0) {
        e.proche = null
        continue
      }
      const { centre: [x, y, z], taille } = e.volume
      const origine: Triplet = [x, y - taille[1] / 2 + AXE, z]
      const cibles = voir()
        .map((ennemi) => {
          const [dx, dy, dz] = [ennemi.x - origine[0], ennemi.pieds + (couche(ennemi) ? AU_BUSTE : MESURES[ennemi.type].bassin + AU_BUSTE) - origine[1], ennemi.z - origine[2]]
          const distance = Math.hypot(dx, dy, dz) || 1e-6
          return { boss: ennemi.type === 'boss', distance, direction: [dx / distance, dy / distance, dz / distance] as Triplet, lacet: Math.atan2(-dx, -dz), tangage: Math.asin(dy / distance) }
        })
        .sort((a, b) => a.distance - b.distance)
      e.proche = cibles[0]?.distance ?? null
      // Le boss avant tous les autres : il porte plus de braises qu'eux (#89).
      const enVue = (c: (typeof cibles)[number]) => c.distance <= reglages.portee && Math.abs(c.tangage) <= TANGAGE_MAX && libre(origine, c.direction, c.distance)
      const cible = cibles.find((c) => c.boss && enVue(c)) ?? cibles.find(enVue)
      if (!cible) continue
      e.regard = { lacet: versLAngle(e.regard.lacet, cible.lacet), tangage: versLAngle(e.regard.tangage, cible.tangage) }
      const alignee = Math.abs(ecart(e.regard.lacet, cible.lacet)) < 1e-6 && Math.abs(e.regard.tangage - cible.tangage) < 1e-6
      if (!alignee || etat.pas < (prets.get(e.nom) ?? 0)) continue
      prets.set(e.nom, etat.pas + enPas(reglages.delai * irregulier(hasard)))
      etat.evenements.push({ type: 'tirTourelle', emplacement: e.nom })
      tirer(origine, cible.direction, cible.distance)
    }
  }
}
