// Les zones de la carte de Xiguan (E4), chacune avec son type d'écho : la taille de l'espace et la matière de ses surfaces. Les tailles
// viennent des dimensions du plan (docs/carte/Xiguan.json, E4), les matières de docs/EPOQUE.md, § 2.
import type { TypeEcho } from './acoustique.ts'

export interface Groupe extends TypeEcho {
  nom: string
  /** Leurs noms sur le plan. */
  zones: string[]
}

export const GROUPES: Groupe[] = [
  { nom: 'Le quai', taille: 'dehors', matiere: 'dur', zones: ['quai', 'street_0', 'street_1'] },
  { nom: 'L’entrepôt', taille: 'salle', matiere: 'doux', zones: ['depot'] },
  { nom: 'La halle aux poissons', taille: 'salle', matiere: 'dur', zones: ['poisson'] },
  { nom: 'Les ateliers', taille: 'salle', matiere: 'dur', zones: ['atelier'] },
  { nom: 'Les logements', taille: 'salle', matiere: 'bois', zones: ['logis'] },
  { nom: 'Les logements hauts', taille: 'salle', matiere: 'bois', zones: ['etage'] },
  { nom: 'La cour au banian', taille: 'cour', matiere: 'dur', zones: ['cour'] },
  { nom: 'Le marché couvert', taille: 'halle', matiere: 'dur', zones: ['marche'] },
  { nom: 'La mezzanine', taille: 'halle', matiere: 'bois', zones: ['mezz'] },
  { nom: 'La place du marché', taille: 'dehors', matiere: 'dur', zones: ['place'] },
  { nom: 'Le restaurant', taille: 'salle', matiere: 'bois', zones: ['resto'] },
  { nom: 'L’auberge', taille: 'salle', matiere: 'bois', zones: ['hotel'] },
  { nom: 'Les chambres de l’auberge', taille: 'salle', matiere: 'doux', zones: ['chambres', 'palier'] },
  { nom: 'Les rues', taille: 'rue', matiere: 'dur', zones: [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `street_${n}`) },
  { nom: 'Les terrasses et les ponts', taille: 'dehors', matiere: 'dur', zones: ['toit', 'terrasse', 'balcon', 'Ouest', 'Est', 'Nord'] },
]

/** Le groupe de chaque zone du plan. */
export const ZONES: Record<string, Groupe> = Object.fromEntries(GROUPES.flatMap((groupe) => groupe.zones.map((zone) => [zone, groupe])))
