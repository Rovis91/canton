// Ce que les scripts Blender écrivent à côté des modèles (outils/blender/decor/), et la fiche de chaque objet montrée au porteur.
export interface Couche {
  nom: string
  /** Largeur du monde couverte par une répétition de l'image. */
  metres: number
  /** Rang de la matière mise à nu par l'usure, et part de la surface qu'elle peut gagner. */
  dessous: number
  nu: number
}
export interface Volume {
  centre: [number, number, number]
  taille: [number, number, number]
}
export interface Pose {
  objet: string
  x: number
  z: number
  cap: number
  echelle: number
  /** Place dans l'image de lumière : x, y, largeur, hauteur, de 0 à 1. */
  rect: [number, number, number, number]
}
export interface Maquette {
  etat: Etat
  destruction: number
  exposition: number
  teintes: (number[] | null)[]
  objets: Record<string, { triangles: number; volumes: Volume[] }>
  poses: Pose[]
}
export const ETATS = ['peu', 'moyen', 'beaucoup'] as const
export type Etat = (typeof ETATS)[number]

export interface Fiche {
  nom: string
  temps: string
  pourquoi: string
  /** Les modèles que la fiche montre. */
  modeles: string[]
  /** Où se met l'œil pour la regarder, et ce qu'il regarde. */
  oeil: [number, number, number]
  cible: [number, number, number]
}

/** Une fiche par ligne de docs/OBJETS_3D.md, dans le même ordre. */
export const FICHES: Fiche[] = [
  { nom: 'Façade à arcade', temps: 'avant, pendant, après', pourquoi: 'Une boutique sous un logement. Le bout tourné vers le port est ouvert par le souffle ; les pillards ont forcé les rideaux de fer.', modeles: ['travee-volets', 'travee-balcon', 'travee-ouverte', 'pilier'], oeil: [0.5, 2.6, -7.2], cible: [0.5, 4.0, 5] },
  { nom: 'Auvent de tôle', temps: 'avant, pendant', pourquoi: 'Le marchand y sortait ses paniers les jours de pluie ; une tôle pend depuis le souffle.', modeles: ['auvent'], oeil: [4.6, 2.1, -0.6], cible: [2, 3.3, 4.4] },
  { nom: 'Passerelle et garde-corps', temps: 'avant, pendant', pourquoi: 'Le chemin des porteurs au-dessus des rues ; le fer est tordu du côté du port.', modeles: ['passerelle'], oeil: [-5.6, 6.2, -2.4], cible: [-10, 4.7, 4] },
  { nom: 'Étal de poissonnier', temps: 'avant, pendant', pourquoi: 'On vendait le poisson au déchargement ; quitté un matin de marché, les couteaux sont restés dans la vase.', modeles: ['etal'], oeil: [-3.6, 2.2, -3.6], cible: [-1.4, 0.8, 0.4] },
  { nom: 'Pile de caisses', temps: 'avant, après', pourquoi: 'Déposées par les porteurs pour l’entrepôt, jamais rentrées ; ouvertes par les pillards.', modeles: ['caisses'], oeil: [3.4, 2.1, -1.0], cible: [6.9, 0.8, -4.2] },
  { nom: 'Grue du quai', temps: 'avant, après', pourquoi: 'Elle vidait les bateaux ; elle tient maintenant le câble.', modeles: ['grue'], oeil: [4.5, 2.2, 2.6], cible: [-6.2, 8.2, -8] },
  { nom: 'Câble', temps: 'après', pourquoi: 'Le seul lien avec les tiens, sur l’autre rive ; c’est par lui que tu arrives.', modeles: ['cable'], oeil: [-4.6, 2.3, -6.4], cible: [-7.3, 3.4, -11] },
  { nom: 'Panier marqué d’orange', temps: 'après', pourquoi: 'Les tiens l’envoient d’en face avec ta commande. Avec son câble, la seule chose neuve du quartier.', modeles: ['panier'], oeil: [-5.5, 1.9, -5.6], cible: [-7, 1.45, -7.1] },
  { nom: 'Bornes d’amarrage', temps: 'avant', pourquoi: 'On y attachait les bateaux.', modeles: ['borne', 'bord'], oeil: [-0.4, 1.6, -5.6], cible: [-2, 0.5, -7.4] },
  { nom: 'Poteaux électriques et fils', temps: 'avant, pendant', pourquoi: 'Ils éclairaient les boutiques ; penchés par le souffle, un fil au sol.', modeles: ['poteau', 'fils'], oeil: [1.6, 2.6, -4.6], cible: [8.6, 4.6, 2.4] },
  { nom: 'Tas de gravats', temps: 'pendant', pourquoi: 'C’est le mur qui manque au-dessus : même brique, même enduit, mêmes poutres.', modeles: ['gravats'], oeil: [7.0, 1.9, 1.2], cible: [9.3, 0.6, 5] },
  { nom: 'Jeune figuier', temps: 'après', pourquoi: 'Une graine du grand banian de la cour, tombée dans la brèche ; il a muté, ses feuilles sont trop grandes.', modeles: ['figuier'], oeil: [6.2, 2.4, -1.6], cible: [7.9, 4.4, 4.8] },
  { nom: 'Herbes et fougères', temps: 'après', pourquoi: 'Elles poussent là où l’eau de pluie s’arrête.', modeles: ['herbe', 'fougere'], oeil: [8.4, 1.1, 1.0], cible: [8.7, 0.3, 4.0] },
]
/** Ce sur quoi les objets sont posés : les dalles et la vase, jugées avec les matières. */
export const SOL = ['dalles-a', 'dalles-b']

export const VUES = {
  'Vue d’ensemble': { oeil: [-7.5, 5.6, -17], cible: [0.4, 2.4, 1] },
  'À hauteur d’homme': { oeil: [2.6, 1.65, -6.4], cible: [-0.6, 2.5, 5] },
  'Sous l’arcade': { oeil: [6.9, 1.65, 6.3], cible: [-3, 1.5, 6.3] },
  'Vers l’autre rive': { oeil: [0.4, 1.65, 3.4], cible: [-5.2, 3.2, -14] },
} satisfies Record<string, { oeil: [number, number, number]; cible: [number, number, number] }>
