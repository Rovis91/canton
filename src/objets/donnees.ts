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
  /** Les trouées de lumière et les points d'eau où la verdure prend : x, z, rayon. */
  zones: [number, number, number][]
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
  { nom: 'Façade de brique grise', temps: 'avant, pendant, après', pourquoi: 'Des boutiques sous des logements : brique grise blanchie à la chaux, piliers carrés, toit de tuiles, fenêtres à petits verres de couleur. Le bout tourné vers le port est ouvert par le souffle ; les pillards ont arraché les planches de fermeture.', modeles: ['travee-planches', 'travee-porte', 'travee-ouverte', 'pilier'], oeil: [0.5, 2.6, -7.2], cible: [0.5, 4.2, 5] },
  { nom: 'Porte en trois couches', temps: 'avant, après', pourquoi: 'L’entrée des logements : des battants bas, une grille de rondins qui laisse passer l’air, une porte pleine pour la nuit. Forcée par les pillards.', modeles: ['travee-porte'], oeil: [-0.7, 1.65, 5.2], cible: [-1.5, 1.45, 8] },
  { nom: 'Herboristerie', temps: 'avant, après', pourquoi: 'La boutique du bout : un mur de petits tiroirs à remèdes. Les pillards les ont vidés un par un.', modeles: ['travee-ouverte'], oeil: [6.6, 1.75, 5.0], cible: [5.9, 1.3, 10] },
  { nom: 'Auvent de toile', temps: 'avant, pendant', pourquoi: 'Le marchand y sortait ses paniers les jours de pluie ; une perche de bambou a lâché, la toile pend.', modeles: ['auvent'], oeil: [4.6, 2.1, -0.6], cible: [2, 3.3, 4.4] },
  { nom: 'Enseigne pendue', temps: 'avant, pendant', pourquoi: 'Le nom de la boutique, lisible depuis le quai. La peinture est partie ; aucun mot chinois avant relecture.', modeles: ['enseigne'], oeil: [-0.8, 3.2, -1.2], cible: [-4, 6.0, 4.4] },
  { nom: 'Passerelle et garde-corps', temps: 'avant, pendant', pourquoi: 'Le chemin des porteurs au-dessus des rues ; le fer est tordu du côté du port.', modeles: ['passerelle'], oeil: [-5.6, 6.2, -2.4], cible: [-10, 4.7, 4] },
  { nom: 'Étal de poissonnier', temps: 'avant, pendant', pourquoi: 'Des planches en pente, des baquets pour le poisson vivant, une balance à fléau ; quitté un matin de marché, les couteaux sont restés.', modeles: ['etal'], oeil: [-3.4, 2.0, -4.4], cible: [-1.4, 0.9, 0.4] },
  { nom: 'Cuisine ambulante', temps: 'avant, pendant', pourquoi: 'Un marchand de soupe la portait sur l’épaule, le fourneau à un bout de la perche, les tiroirs et les bols à l’autre. Posée là ce matin-là.', modeles: ['cuisine'], oeil: [3.2, 1.6, -1.6], cible: [4.0, 0.5, 1.6] },
  { nom: 'Pile de caisses et de sacs', temps: 'avant, après', pourquoi: 'Déposée par les porteurs pour l’entrepôt, avec leur perche et leurs hottes, jamais rentrée ; ouverte par les pillards.', modeles: ['caisses'], oeil: [10.4, 2.1, -1.4], cible: [7.4, 0.5, -4.6] },
  { nom: 'Cyclo-pousse', temps: 'avant, pendant', pourquoi: 'Il attendait un client au pied de la passerelle ; couché par le souffle, une roue plus loin.', modeles: ['cyclo'], oeil: [-5.2, 1.7, -1.4], cible: [-7.5, 0.5, 1.8] },
  { nom: 'Jarres à eau', temps: 'avant', pourquoi: 'La réserve d’eau de la maison, sous la descente du toit : elles se remplissent encore, d’où la mousse.', modeles: ['jarres'], oeil: [-6.5, 1.5, 1.7], cible: [-5.0, 0.4, 4.3] },
  { nom: 'Mât de levage du quai', temps: 'avant, après', pourquoi: 'Des troncs et des bambous ligaturés, un treuil à bras : il vidait les bateaux. Il tient maintenant le câble.', modeles: ['grue'], oeil: [4.5, 2.2, 2.6], cible: [-6.2, 8.2, -8] },
  { nom: 'Câble', temps: 'après', pourquoi: 'Le seul lien avec les tiens, sur l’autre rive ; c’est par lui que tu arrives.', modeles: ['cable'], oeil: [-4.6, 2.3, -6.4], cible: [-7.3, 3.4, -11] },
  { nom: 'Panier marqué d’orange', temps: 'après', pourquoi: 'Les tiens l’envoient d’en face avec ta commande. Avec son câble, la seule chose neuve du quartier.', modeles: ['panier'], oeil: [-5.5, 1.9, -5.6], cible: [-7, 1.45, -7.1] },
  { nom: 'Bornes d’amarrage', temps: 'avant', pourquoi: 'On y attachait les bateaux.', modeles: ['borne', 'bord'], oeil: [-0.4, 1.6, -5.6], cible: [-2, 0.5, -7.4] },
  { nom: 'Poteaux électriques et fils', temps: 'avant, pendant', pourquoi: 'Ils éclairaient les boutiques ; penchés par le souffle, un fil au sol.', modeles: ['poteau', 'fils'], oeil: [1.6, 2.6, -4.6], cible: [8.6, 4.6, 2.4] },
  { nom: 'Tas de gravats', temps: 'pendant', pourquoi: 'C’est le mur qui manque au-dessus : même brique grise, mêmes tuiles, une fenêtre de l’étage.', modeles: ['gravats'], oeil: [7.0, 1.9, 1.2], cible: [9.3, 0.6, 5] },
  { nom: 'Jeune figuier', temps: 'après', pourquoi: 'Une graine du grand banian de la cour, tombée dans la brèche ; il a muté, ses feuilles sont trop grandes.', modeles: ['figuier'], oeil: [6.2, 2.4, -1.6], cible: [7.9, 4.4, 4.8] },
  { nom: 'Verdure du bord de l’eau', temps: 'après', pourquoi: 'Mousse, lianes, bambous et jeunes arbres partent du canal et des trouées de lumière ; ailleurs, c’est sec et presque nu.', modeles: ['arbuste', 'bambou', 'liane', 'herbe', 'fougere'], oeil: [0.6, 2.2, -11.2], cible: [6.4, 0.6, -6.6] },
]
/** Ce sur quoi les objets sont posés : les dalles et la vase, jugées avec les matières. */
export const SOL = ['dalles-a', 'dalles-b']

export const VUES = {
  'Vue d’ensemble': { oeil: [-7.5, 5.6, -17], cible: [0.4, 2.4, 1] },
  'À hauteur d’homme': { oeil: [2.6, 1.65, -6.4], cible: [-0.6, 2.5, 5] },
  'Sous l’arcade': { oeil: [6.9, 1.65, 6.3], cible: [-3, 1.5, 6.3] },
  'Vers l’autre rive': { oeil: [3.0, 1.65, -1.6], cible: [-5.2, 3.2, -14] },
} satisfies Record<string, { oeil: [number, number, number]; cible: [number, number, number] }>
