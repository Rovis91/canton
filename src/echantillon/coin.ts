// Le coin de rue de l'échantillon (E3) : ses collisions, lues par la partie comme n'importe quel décor. Ce qu'on en voit vient
// du modèle `coin.glb`, fabriqué aux mêmes cotes par `outils/blender/coin.py`.
// Repère de la partie : x vers l'est, y vers le haut, z vers le sud ; 1 unité = 1 m ; sol à y = 0.
//
// Vu de dessus (nord en haut) : une rue est-ouest, bordée au nord par une galerie d'arcades de dix travées et ses boutiques ;
// une ruelle part vers le sud entre deux immeubles. Trois boutiques ont une porte, chacune avec sa barricade : neuve, abîmée, cassée.
import { EPAISSEUR, HAUTEUR_MUR, HAUTEUR_PORTE } from '../partie/arene.ts'
import { GRILLE, type Boite, type Decor, type Pave, type TypePave, type Volume } from '../partie/decor.ts'
import type { Depart } from '../partie/ennemis.ts'
import { RAYON_BLINDEE } from '../partie/navigation.ts'

type Bornes = [number, number]

export const RUE = { x: [-20, 20], z: [-4, 4] } satisfies Record<string, Bornes>
export const RUELLE = { x: [-4, 4], z: [4, 20] } satisfies Record<string, Bornes>
export const GALERIE = { x: [-20, 20], z: [-8, -4] } satisfies Record<string, Bornes>
/** L'arrière-boutique, derrière les trois portes : on y entre par la barricade cassée. */
export const BOUTIQUE = { x: [-12, 8], z: [-12, -8] } satisfies Record<string, Bornes>
/** Hauteur sous la galerie et sous le plafond de la boutique : un étage. */
export const ETAGE = 4
/** Les trois portes des boutiques, dans le mur du fond de la galerie (z = -8) : leurs bornes en x. */
export const PORTES = { neuve: [-12, -8], abimee: [-4, 0], cassee: [4, 8] } satisfies Record<string, Bornes>

const bloc = (type: TypePave, x: Bornes, y: Bornes, z: Bornes): Pave => ({
  type,
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})
const mur = (x: Bornes, z: Bornes, y: Bornes = [0, HAUTEUR_MUR]) => bloc('mur', x, y, z)
const M = EPAISSEUR / 2
const FOND = GALERIE.z[0]

/** Le volume d'une barricade debout, comme dans l'arène : la largeur de la porte, 3 m de haut, 0,4 m d'épaisseur. */
const volume = ([a, b]: Bornes): Volume => ({ centre: [(a + b) / 2, HAUTEUR_PORTE / 2, FOND], taille: [b - a, HAUTEUR_PORTE, EPAISSEUR] })
/** La surface marquée d'une porte : son seuil, grossi de la demi-épaisseur d'une barricade et du rayon de la goule blindée. */
const seuil = ([a, b]: Bornes): Boite => ({ min: [a, -0.5, FOND - M - RAYON_BLINDEE], max: [b, 2, FOND + M + RAYON_BLINDEE] })

/** Les deux poteaux électriques : 0,3 m de côté, l'un au coin de la ruelle, l'autre au bout est de la rue. Leurs bornes en x et en z. */
export const POTEAUX: { x: Bornes; z: Bornes }[] = [
  { x: [-4, -3.7], z: [4, 4.3] },
  { x: [19.4, 19.7], z: [3.7, 4] },
]

/** Le centre des trois entrées des goules : les deux bouts de la rue et le fond de la ruelle. */
export const ENTREES = [
  { x: -17, z: 0, pieds: 0 },
  { x: 17, z: 0, pieds: 0 },
  { x: 0, z: 17, pieds: 0 },
]

/**
 * Les trente goules de l'échantillon, dix par entrée : huit goules autour de deux goules blindées. Rangées à 1,4 m en x et
 * 1,5 m en z, aucune ne recoupe sa voisine (rayons de 0,4 m et de 0,7 m).
 */
export const DEPARTS: Depart[] = ENTREES.flatMap(({ x, z }) =>
  [-1.5, 0, 1.5].flatMap((dz) =>
    [-2.1, -0.7, 0.7, 2.1]
      // Les deux coins sud de la rangée restent libres : dix par entrée.
      .filter((dx) => dz < 1.5 || Math.abs(dx) < 1)
      .map((dx): Depart => ({ type: dz === 0 && Math.abs(dx) < 1 ? 'blindee' : 'boule', x: x + dx, z: z + dz })),
  ),
)

export const COIN: Decor = {
  nom: 'coin de rue',
  // Dans la ruelle, face à la galerie : les trois barricades sont dans le champ.
  depart: { x: 0, z: 9 },
  entrees: ENTREES,
  emplacements: { neuve: volume(PORTES.neuve), abimee: volume(PORTES.abimee), cassee: volume(PORTES.cassee) },
  surfaces: { neuve: seuil(PORTES.neuve), abimee: seuil(PORTES.abimee), cassee: seuil(PORTES.cassee) },
  paves: [
    // Le sol : des pavés de 4 m sous la rue, la galerie, la ruelle et la boutique ; rien sous les immeubles.
    ...Array.from({ length: 80 }, (_, i) => [RUE.x[0] + (i % 10) * GRILLE, BOUTIQUE.z[0] + Math.floor(i / 10) * GRILLE] as const)
      .filter(([x, z]) => (z >= RUE.z[1] ? x >= RUELLE.x[0] && x < RUELLE.x[1] : z >= FOND || (x >= BOUTIQUE.x[0] && x < BOUTIQUE.x[1])))
      .map(([x, z]) => bloc('sol', [x, x + GRILLE], [-1, 0], [z, z + GRILLE])),

    // Les bouts de la rue et de la ruelle, fermés.
    mur([RUE.x[0] - 1, RUE.x[0]], [FOND, RUE.z[1]]),
    mur([RUE.x[1], RUE.x[1] + 1], [FOND, RUE.z[1]]),
    mur(RUELLE.x, [RUELLE.z[1], RUELLE.z[1] + 1]),
    // Les deux immeubles au sud de la rue, de part et d'autre de la ruelle.
    mur([RUE.x[0], RUELLE.x[0]], RUELLE.z),
    mur([RUELLE.x[1], RUE.x[1]], RUELLE.z),

    ...POTEAUX.map(({ x, z }) => bloc('pilier', x, [0, HAUTEUR_MUR], z)),

    // La galerie : onze piliers en retrait de la rue, le plancher de l'étage au-dessus, la façade de l'étage au droit de la rue.
    ...Array.from({ length: 11 }, (_, i) => RUE.x[0] + i * GRILLE).map((x) => bloc('pilier', [x - 0.3, x + 0.3], [0, ETAGE], [GALERIE.z[1] - 0.6, GALERIE.z[1]])),
    bloc('dalle', GALERIE.x, [ETAGE - EPAISSEUR, ETAGE], GALERIE.z),
    mur(GALERIE.x, [GALERIE.z[1] - EPAISSEUR, GALERIE.z[1]], [ETAGE, HAUTEUR_MUR]),

    // Le mur du fond de la galerie : plein, sauf les trois portes de 3 m de haut.
    ...([[GALERIE.x[0], PORTES.neuve[0]], [PORTES.neuve[1], PORTES.abimee[0]], [PORTES.abimee[1], PORTES.cassee[0]], [PORTES.cassee[1], GALERIE.x[1]]] as Bornes[]).map((x) => mur(x, [FOND - M, FOND + M], [0, ETAGE])),
    ...Object.values(PORTES).map((x) => mur(x, [FOND - M, FOND + M], [HAUTEUR_PORTE, ETAGE])),

    // L'arrière-boutique : trois murs et un plafond.
    mur([BOUTIQUE.x[0] - EPAISSEUR, BOUTIQUE.x[1] + EPAISSEUR], [BOUTIQUE.z[0] - EPAISSEUR, BOUTIQUE.z[0]], [0, ETAGE]),
    mur([BOUTIQUE.x[0] - EPAISSEUR, BOUTIQUE.x[0]], [BOUTIQUE.z[0], FOND - M], [0, ETAGE]),
    mur([BOUTIQUE.x[1], BOUTIQUE.x[1] + EPAISSEUR], [BOUTIQUE.z[0], FOND - M], [0, ETAGE]),
    bloc('dalle', BOUTIQUE.x, [ETAGE - EPAISSEUR, ETAGE], [BOUTIQUE.z[0], FOND - M]),
  ],
}
