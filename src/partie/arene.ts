// L'arène de E2 : cinq zones, sept liaisons, deux niveaux. Les cotes sont celles de la spec E2, section « Arène », qui fait foi.
// Repère de decor.ts : x vers l'est, z vers le sud, en mètres. Ce fichier ne porte que des données, lues par leur nom.
//
// Ce que la spec ne cote pas, choisi ici : les murs du pourtour sont posés hors des cotes, épais de 1 m ; les murs entre deux
// zones et le mur est de la halle sont à cheval sur leur ligne, épais de 0,4 m comme une barricade ; un garde-corps fait
// 0,2 m d'épaisseur et se pose au bord de sa dalle ; les étals et les bornes.
import type { PointDAchat } from './achats.ts'
import { GRILLE, type Boite, type Decor, type Jalon, type Pave, type Surface, type TypePave, type Volume } from './decor.ts'
import { RAYON_LARGE, type Point } from './navigation.ts'

export type { Surface } from './decor.ts'
type Bornes = [number, number]

/** Hauteur de l'étage. */
export const ETAGE = 4
export const HAUTEUR_MUR = 8
export const HAUTEUR_PORTE = 3
export const HAUTEUR_GARDE_CORPS = 1
/** Épaisseur d'une dalle de l'étage, d'un mur entre deux zones et du volume d'une barricade. */
export const EPAISSEUR = 0.4
const EPAISSEUR_GARDE_CORPS = 0.2

export const ZONES = {
  halle: { x: [0, 24], z: [0, 16], niveau: 0 },
  /** Une galerie de 4 m le long des quatre murs de la halle, autour d'un vide. */
  mezzanine: { x: [0, 24], z: [0, 16], niveau: ETAGE, vide: { x: [4, 20], z: [4, 12] } },
  rue: { x: [24, 32], z: [8, 16], niveau: 0 },
  terrasse: { x: [32, 44], z: [8, 16], niveau: ETAGE },
  place: { x: [0, 44], z: [16, 40], niveau: 0 },
} satisfies Record<string, Surface & { vide?: { x: Bornes; z: Bornes } }>

export type Zone = keyof typeof ZONES

/**
 * Une porte ou le débouché est le segment de son mur (une borne répétée). Un escalier est sa rampe, qui monte vers l'est du sol
 * (`niveau`) à l'étage, et son palier.
 */
export const LIAISONS = {
  porteSudOuest: { entre: ['halle', 'place'], x: [4, 8], z: [16, 16], niveau: 0 },
  porteSudEst: { entre: ['halle', 'place'], x: [16, 20], z: [16, 16], niveau: 0 },
  porteEst: { entre: ['halle', 'rue'], x: [24, 24], z: [8, 12], niveau: 0 },
  escalierA: { entre: ['halle', 'mezzanine'], x: [8, 16], z: [8, 12], niveau: 0, palier: { x: [16, 20], z: [8, 12], niveau: ETAGE } },
  pont: { entre: ['mezzanine', 'terrasse'], x: [24, 32], z: [12, 16], niveau: ETAGE },
  escalierB: { entre: ['terrasse', 'place'], x: [32, 40], z: [16, 20], niveau: 0, palier: { x: [40, 44], z: [16, 20], niveau: ETAGE } },
  debouche: { entre: ['rue', 'place'], x: [24, 32], z: [16, 16], niveau: 0 },
} satisfies Record<string, Surface & { entre: [Zone, Zone]; palier?: Surface }>

/** Le volume d'une barricade debout : la largeur du passage, 3 m de haut, 0,4 m d'épaisseur. */
export const EMPLACEMENTS = {
  pont: { centre: [24, ETAGE + HAUTEUR_PORTE / 2, 14], taille: [EPAISSEUR, HAUTEUR_PORTE, GRILLE] },
  porteSudOuest: { centre: [6, HAUTEUR_PORTE / 2, 16], taille: [GRILLE, HAUTEUR_PORTE, EPAISSEUR] },
  porteEst: { centre: [24, HAUTEUR_PORTE / 2, 10], taille: [EPAISSEUR, HAUTEUR_PORTE, GRILLE] },
} satisfies Record<string, Volume>

/** Les entrées des ennemis : un carré de 4 m contre une porte condamnée. */
export const ENTREES_ARENE = {
  E1: { x: [26, 30], z: [8, 12], niveau: 0 }, // mur nord de la rue du canal, vers le quai
  E2: { x: [0, 4], z: [26, 30], niveau: 0 }, // mur ouest de la place, vers la cour au banian
  E3: { x: [20, 24], z: [36, 40], niveau: 0 }, // mur sud de la place
  E4: { x: [4, 8], z: [0, 4], niveau: 0 }, // mur nord de la halle, vers la rue des porteurs
  E5: { x: [0, 4], z: [6, 10], niveau: ETAGE }, // mur ouest de la mezzanine, vers la passerelle des logis
} satisfies Record<string, Surface>

/** Les points d'achat : un carré de 4 m, une borne en son milieu. */
export const POINTS_D_ACHAT = {
  armurerie: { x: [0, 4], z: [36, 40], niveau: 0 },
  infirmerie: { x: [40, 44], z: [8, 12], niveau: ETAGE },
} satisfies Record<Exclude<PointDAchat, 'panier' | 'atelier'>, Surface>

/** Une surface marquée déborde de part et d'autre de son passage : la demi-épaisseur d'une barricade, plus le rayon du plus large des ennemis. */
const DEBORD = EPAISSEUR / 2 + RAYON_LARGE
/** Une porte, le débouché, le bout d'un pont : le segment du passage, grossi du débord dans son épaisseur, sur 2 m au-dessus de son sol. */
const passage = ({ x, z, niveau }: Surface): Boite => {
  const large = ([a, b]: Bornes): Bornes => (a === b ? [a - DEBORD, b + DEBORD] : [a, b])
  return { min: [large(x)[0], niveau - 0.5, large(z)[0]], max: [large(x)[1], niveau + 2, large(z)[1]] }
}
/** Un escalier : le bas de sa rampe, de 0,5 à 2 m de haut. */
const bas = ({ x, z, niveau }: Surface): Boite => ({ min: [x[0], niveau + 0.5, z[0]], max: [x[1], niveau + 2, z[1]] })

/**
 * Les surfaces marquées du maillage de navigation, une par liaison : la navigation les ferme et les rouvre aux ennemis. Trois
 * d'entre elles sont les emplacements des barricades ; celle du pont est son bout côté halle, là où se pose la barricade.
 * Chacune est bornée en hauteur à son niveau : la porte est et le bout du pont sont voisins en plan.
 */
export const SURFACES = {
  porteSudOuest: passage(LIAISONS.porteSudOuest),
  porteSudEst: passage(LIAISONS.porteSudEst),
  porteEst: passage(LIAISONS.porteEst),
  escalierA: bas(LIAISONS.escalierA),
  pont: passage({ ...LIAISONS.pont, x: [LIAISONS.pont.x[0], LIAISONS.pont.x[0]] }),
  escalierB: bas(LIAISONS.escalierB),
  debouche: passage(LIAISONS.debouche),
} satisfies Record<keyof typeof LIAISONS, Boite>

const bloc = (type: TypePave, x: Bornes, y: Bornes, z: Bornes): Pave => ({
  type,
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})

/** Des pavés de 4 m de côté, jamais un grand pavé d'un seul tenant sous les pieds du joueur (docs/recherche/bibliotheques.md, « Rapier »). */
function pavage(type: TypePave, x: Bornes, y: Bornes, z: Bornes, sauf: (x: number, z: number) => boolean = () => false): Pave[] {
  const paves: Pave[] = []
  for (let a = x[0]; a < x[1]; a += GRILLE)
    for (let c = z[0]; c < z[1]; c += GRILLE) if (!sauf(a, c)) paves.push(bloc(type, [a, a + GRILLE], y, [c, c + GRILLE]))
  return paves
}

const DALLE: Bornes = [ETAGE - EPAISSEUR, ETAGE]
const mur = (x: Bornes, z: Bornes, y: Bornes = [0, HAUTEUR_MUR]) => bloc('mur', x, y, z)
const gardeCorps = (x: Bornes, z: Bornes) => bloc('garde-corps', x, [ETAGE, ETAGE + HAUTEUR_GARDE_CORPS], z)

/** 26,6° : 4 m de montée sur 8 m de long (docs/recherche/bibliotheques.md, « Rapier »). */
const PENTE = Math.atan2(ETAGE, 2 * GRILLE)

/** Un escalier en rampe, qui monte vers l'est du sol à l'étage, plein dessous, avec son garde-corps incliné le long du bord `bord`. */
function rampe(x: Bornes, z: Bornes, bord: Bornes): Pave[] {
  const cos = Math.cos(PENTE)
  const sin = Math.sin(PENTE)
  // Un pavé incliné posé sur la ligne du dessus de la rampe, ou sous elle : `ecart` est la place de son centre, à la perpendiculaire.
  const incline = (type: TypePave, z: Bornes, hauteur: number, ecart: number): Pave => ({
    type,
    centre: [(x[0] + x[1]) / 2 - ecart * sin, ETAGE / 2 + ecart * cos, (z[0] + z[1]) / 2],
    taille: [(x[1] - x[0]) / cos, hauteur, z[1] - z[0]],
    pente: PENTE,
  })
  // La rampe fait 0,5 m d'épaisseur à la verticale : son bout haut reste dans l'épaisseur de la dalle du palier.
  const epaisseur = 0.5 * cos
  const paves = [incline('rampe', z, epaisseur, -epaisseur / 2), incline('garde-corps', bord, HAUTEUR_GARDE_CORPS, HAUTEUR_GARDE_CORPS / 2)]
  // Plein dessous : des tranches d'un mètre, arrêtées 5 cm sous le dessus de la rampe pour qu'aucune arête n'affleure sous les pieds.
  for (let a = x[0] + 1; a < x[1]; a++) paves.push(bloc('rampe', [a, a + 1], [0, (a - x[0]) * Math.tan(PENTE) - 0.05], z))
  return paves
}

const { place } = ZONES
const A = LIAISONS.escalierA
const B = LIAISONS.escalierB
const G = EPAISSEUR_GARDE_CORPS
const M = EPAISSEUR / 2

/** La boucle de l'arène, celle du circuit, chaque point avec la hauteur de son sol. */
const BOUCLE: Point[] = [
  { x: 22, y: 0, z: 28 }, // milieu de la place
  { x: 6, y: 0, z: 18 }, // devant la porte sud-ouest
  { x: 6, y: 0, z: 10 }, // halle, au pied de l'escalier A
  { x: 18, y: ETAGE, z: 10 }, // son palier
  { x: 22, y: ETAGE, z: 14 }, // galerie est de la mezzanine
  { x: 28, y: ETAGE, z: 14 }, // pont
  { x: 36, y: ETAGE, z: 12 }, // terrasse
  { x: 42, y: ETAGE, z: 18 }, // palier de l'escalier B
  { x: 30, y: 0, z: 18 }, // son pied, sur la place
  { x: 28, y: 0, z: 12 }, // rue du canal, sous le pont
  { x: 22, y: 0, z: 10 }, // porte est, halle
  { x: 18, y: 0, z: 14 },
  { x: 18, y: 0, z: 18 }, // porte sud-est, place
]
/** Le recoin du campeur : le coin nord-est de la terrasse, d'où il regarde le bout du pont et le palier de l'escalier B. */
const RECOIN: Point = { x: 43, y: ETAGE, z: 9 }
const REGARD_DU_RECOIN = { x: 34, z: 15 }
/** D'où le campeur pose et répare la barricade du pont : sur le pont, côté terrasse. */
const DEVANT_LE_PONT: Point = { x: 26.5, y: ETAGE, z: 14 }
const ARENE_DEBUT: Jalon[] = [
  { x: 22, z: 28 }, // milieu de la place
  { x: 6, z: 18 },
  { x: 6, z: 14 }, // porte sud-ouest
  { x: 6, z: 10 }, // halle, au pied de l'escalier A
  { x: 18, z: 10, pieds: ETAGE }, // son palier
  { x: 22, z: 10 },
  { x: 22, z: 14 }, // galerie est de la mezzanine
  { x: 28, z: 14, pieds: ETAGE }, // pont
  { x: 36, z: 10, pieds: ETAGE }, // terrasse
]
const ARENE_PAR_B: Jalon[] = [
  { x: 42, z: 14 },
  { x: 42, z: 18, pieds: ETAGE }, // palier de l'escalier B
  { x: 30, z: 18 }, // son pied, sur la place
  { x: 28, z: 18 },
  { x: 28, z: 10 }, // débouché de la rue du canal, sous le pont
]
// Le garde-corps ouest de la terrasse, sauté vers la rue du canal.
const ARENE_PAR_LE_GARDE_CORPS: Jalon[] = [{ x: 28, z: 10, saut: true }]
const ARENE_FIN: Jalon[] = [
  { x: 22, z: 10 }, // porte est, halle
  { x: 18, z: 14 },
  { x: 18, z: 18 }, // porte sud-est, place
]

/** Le circuit de l'arène, dans l'ordre de la spec E2 (« Robots », « Circuit ») ; au deuxième tour, il quitte la terrasse par-dessus son garde-corps ouest. */
export const circuitArene = (tour: number): Jalon[] => [...ARENE_DEBUT, ...(tour === 1 ? ARENE_PAR_LE_GARDE_CORPS : ARENE_PAR_B), ...ARENE_FIN]


export const ARENE: Decor = {
  nom: 'arène',
  // Le milieu de la place du marché.
  depart: { x: (place.x[0] + place.x[1]) / 2, z: (place.z[0] + place.z[1]) / 2 },
  entrees: Object.values(ENTREES_ARENE).map(({ x, z, niveau }) => ({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, pieds: niveau })),
  surfaces: SURFACES,
  emplacements: EMPLACEMENTS,
  pointsDAchat: POINTS_D_ACHAT,
  aLEcran: { titre: 'L’arène', dans: 'l’arène', emplacements: { pont: 'pont de la mezzanine', porteSudOuest: 'porte sud-ouest de la halle', porteEst: 'porte est de la halle' } },
  robots: { boucle: BOUCLE, recoins: [{ ou: RECOIN, regard: REGARD_DU_RECOIN, barricade: 'pont', devant: DEVANT_LE_PONT }] },
  circuit: circuitArene,
  paves: [
    // Le sol passe aussi sous l'auberge ; au nord de la rue et de la terrasse, on est hors de l'arène.
    ...pavage('sol', [0, 44], [-1, 0], [0, 40], (x, z) => x >= 24 && z < 8),

    // Murs du pourtour, hors des cotes.
    mur([-1, 0], [-1, 41]), // ouest
    mur([0, 24 + M], [-1, 0]), // nord de la halle
    mur([24 + M, 45], [7, 8]), // nord de la rue et de la terrasse
    mur([44, 45], [8, 40]), // est
    mur([0, 45], [40, 41]), // sud

    // Mur est de la halle : la porte est au sol (z de 8 à 12), le bout du pont à l'étage (z de 12 à 16).
    mur([24 - M, 24 + M], [0, 8]),
    mur([24 - M, 24 + M], [8, 12], [HAUTEUR_PORTE, HAUTEUR_MUR]),
    mur([24 - M, 24 + M], [12, 16 - M], [0, ETAGE - EPAISSEUR]),
    mur([24 - M, 24 + M], [12, 16 - M], [ETAGE + HAUTEUR_PORTE, HAUTEUR_MUR]),
    // Mur sud de la halle et ses deux portes.
    mur([0, 4], [16 - M, 16 + M]),
    mur([4, 8], [16 - M, 16 + M], [HAUTEUR_PORTE, HAUTEUR_MUR]),
    mur([8, 16], [16 - M, 16 + M]),
    mur([16, 20], [16 - M, 16 + M], [HAUTEUR_PORTE, HAUTEUR_MUR]),
    mur([20, 24 + M], [16 - M, 16 + M]),

    // L'étage : mezzanine autour de son vide, palier de l'escalier A, pont, terrasse sur le bloc plein de l'auberge.
    ...pavage('dalle', [0, 24], DALLE, [0, 16], (x, z) => x >= 4 && x < 20 && z >= 4 && z < 12),
    bloc('dalle', A.palier.x, DALLE, A.palier.z),
    ...pavage('dalle', LIAISONS.pont.x, DALLE, LIAISONS.pont.z),
    mur([32, 44], [8, 16], [0, ETAGE - EPAISSEUR]),
    ...pavage('dalle', [32, 44], DALLE, [8, 16]),

    // Escalier A : garde-corps au nord, et au sud un mur qui monte jusqu'à la galerie, sous son bord.
    ...rampe(A.x, A.z, [8, 8 + G]),
    mur([8, 16], [12, 12 + G], [0, ETAGE - EPAISSEUR]),
    // Escalier B : palier plein jusqu'au sol, garde-corps au sud.
    ...rampe(B.x, B.z, [20 - G, 20]),
    bloc('dalle', B.palier.x, [0, ETAGE], B.palier.z),

    // Garde-corps : le tour du vide de la halle, ouvert là où le palier de l'escalier A touche les galeries est et sud.
    gardeCorps([4 - G, 20 + G], [4 - G, 4]),
    gardeCorps([4 - G, 4], [4, 12]),
    gardeCorps([20, 20 + G], [4, 8]),
    gardeCorps([4 - G, 16], [12, 12 + G]),
    gardeCorps([15.5, 20 + G], [8, 8 + G]), // nord du palier A ; il recouvre le haut du garde-corps incliné
    // les deux côtés du pont
    gardeCorps([24 + M, 32], [12, 12 + G]),
    gardeCorps([24 + M, 32], [16 - G, 16]),
    // la terrasse : à l'ouest jusqu'au pont, au sud jusqu'au palier de l'escalier B
    gardeCorps([32, 32 + G], [8, 12 + G]),
    gardeCorps([32, 40], [16 - G, 16]),
    gardeCorps([39.5, 44], [20 - G, 20]), // sud du palier B

    // Les bornes des deux points d'achat.
    bloc('borne', [1.75, 2.25], [0, 1.2], [37.75, 38.25]),
    bloc('borne', [41.75, 42.25], [ETAGE, ETAGE + 1.2], [9.75, 10.25]),

    // Les étals de la place : loin du milieu, des entrées, de l'armurerie et du circuit, à 1,5 m au moins de tout.
    bloc('etal', [8, 9], [0, 1], [22, 26]),
    bloc('etal', [35, 36], [0, 1], [22, 26]),
    bloc('etal', [12, 16], [0, 1], [32, 33]),
    bloc('etal', [28, 32], [0, 1], [32, 33]),
  ],
}
