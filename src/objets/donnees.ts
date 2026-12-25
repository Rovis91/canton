// Ce que les scripts Blender écrivent à côté des modèles (outils/blender/decor/), et le classement des fiches montrées au porteur.
export interface Couche {
  nom: string
  /** Largeur du monde couverte par une répétition de l'image. */
  metres: number
  /** Rang de la matière mise à nu par l'usure, et part de la surface qu'elle peut gagner. */
  dessous: number
  nu: number
}
export type Trio = [number, number, number]
export interface Volume {
  centre: Trio
  taille: Trio
}
export interface Fiche {
  nom: string
  /** Les modèles que la fiche montre. */
  modeles: string[]
  lieu: string
  temps: string
  pourquoi: string
  /** `vu` sur une photo d'époque, `décrit` par un texte, ou `supposé`. */
  source: string
  /** Où se met l'œil pour la regarder, et ce qu'il regarde. */
  oeil: Trio
  cible: Trio
}
export interface Quartier {
  destruction: number
  exposition: number
  teintes: (number[] | null)[]
  /** Les trouées de lumière et les points d'eau où la verdure prend : x, z, rayon. */
  zones: Trio[]
  objets: Record<string, { triangles: number; volumes: Volume[] }>
  /** Rang de l'objet ; x, y, z ; cap ; étirement ×3 ; rang de la teinte de l'enduit ; rectangle de lumière (x, y, largeur, hauteur, de 0 à 1). */
  poses: number[][]
  fiches: Fiche[]
}

/** Une pièce d'arme : sa place au repos, et sa course entière (mètres, degrés autour de l'axe x). */
export interface Piece {
  place: Trio
  glisse?: Trio
  pivote?: ['x', number]
}
export interface Arme {
  nom: string
  bouche: Trio
  ejection: Trio
  oeil: Trio
  pieces: Record<string, Piece>
}
export interface Armes {
  exposition: number
  teintes: (number[] | null)[]
  armes: Record<string, Arme>
  fiches: Omit<Fiche, 'oeil' | 'cible'>[]
}

/** Les lieux du quartier, dans l'ordre de la visite. Une fiche va au premier lieu que cite sa ligne « où ». */
const LIEUX: [string, RegExp][] = [
  ['Le quai et le canal', /quai|canal/],
  ['La place et ses boutiques', /place/],
  ['Le marché couvert', /marché|mezzanine/],
  ['La halle aux poissons', /halle/],
  ['L’entrepôt', /entrepôt/],
  ['Les ateliers', /ateliers/],
  ['Les logements', /logements/],
  ['La cour au banian', /cour/],
  ['Le restaurant', /restaurant/],
  ['L’auberge', /auberge/],
  ['Les armes, par le panier', /panier/],
]
const PARTOUT = 'Partout dans le quartier'
export function lieuDe({ lieu }: { lieu: string }) {
  const trouves = LIEUX.map(([nom, mot]) => ({ nom, rang: lieu.search(mot) })).filter((l) => l.rang >= 0)
  return trouves.sort((a, b) => a.rang - b.rang)[0]?.nom ?? PARTOUT
}
export const ORDRE_DES_LIEUX = [...LIEUX.map(([nom]) => nom), PARTOUT]

export const VUES: Record<string, { oeil: Trio; cible: Trio }> = {
  'D’en haut': { oeil: [118, 52, 122], cible: [62, 0, 58] },
  'Le quai': { oeil: [46, 1.65, 15.5], cible: [70, 3.2, 4] },
  'La place': { oeil: [40, 1.65, 108], cible: [66, 3.6, 82] },
  'La cour': { oeil: [21.5, 1.65, 85], cible: [16, 2.6, 70] },
  'Le marché': { oeil: [60, 1.65, 79], cible: [60, 3.6, 50] },
  'Le restaurant': { oeil: [31.5, 1.65, 90], cible: [16, 1.4, 104] },
}

/** Les réglages de départ voulus par le porteur : usure à fond (la destruction, au maximum aussi, est dans les modèles). */
export const DEPART = { usure: 1, vert: 0.5, obscurite: 0.4 }
