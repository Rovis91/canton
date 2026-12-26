// Critère C5 de la spec E2 : les détecteurs du balayage détectent. Le balayage de l'arène a sa commande, `npm run balayage`.
import { expect, test } from 'vitest'
import { balayer } from './balayage.ts'
import type { Decor, Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'

/** Une salle de 8 m de côté, pavée de dalles de 4 m, fermée par quatre murs de cette hauteur et de cette épaisseur. */
function salle(hauteur: number, epaisseur: number, ...pieges: Pave[]): Decor {
  const bord = 4 + epaisseur / 2
  return {
    depart: { x: 0, z: 0 },
    paves: [
      ...[-2, 2].flatMap((x) => [-2, 2].map((z): Pave => ({ type: 'sol', centre: [x, -0.5, z], taille: [4, 1, 4] }))),
      { type: 'mur', centre: [0, hauteur / 2, -bord], taille: [8 + 2 * epaisseur, hauteur, epaisseur] },
      { type: 'mur', centre: [0, hauteur / 2, bord], taille: [8 + 2 * epaisseur, hauteur, epaisseur] },
      { type: 'mur', centre: [-bord, hauteur / 2, 0], taille: [epaisseur, hauteur, 8] },
      { type: 'mur', centre: [bord, hauteur / 2, 0], taille: [epaisseur, hauteur, 8] },
      ...pieges,
    ],
  }
}
const invariants = async (decor: Decor) => new Set((await balayer(decor, 20)).map((d) => d.invariant))

test('une salle saine : aucun défaut', async () => {
  expect(await balayer(salle(8, 1), 20)).toEqual([])
})

test('décor piégé, un mur fin que le joueur franchit en sautant : « mur traversé »', async () => {
  // Un mur de 0,4 m plus bas que le saut, épais de 0,1 m.
  expect(await invariants(salle(DEPLACEMENT.saut - 0.4, 0.1))).toEqual(new Set(['mur traversé']))
})

test('décor piégé, deux pavés en V où le joueur reste coincé au-dessus du sol : « suspension »', async () => {
  // Deux pavés inclinés à 70°, d'un mur à l'autre, qui se resserrent à 0,2 m l'un de l'autre à 0,5 m du sol.
  const angle = (70 * Math.PI) / 180
  const flanc = (cote: number): Pave => ({
    type: 'rampe',
    centre: [cote * (0.1 + 2 * Math.cos(angle) + 0.1 * Math.sin(angle)), 0.5 + 2 * Math.sin(angle) - 0.1 * Math.cos(angle), 0],
    taille: [4, 0.2, 8],
    pente: cote * angle,
  })
  expect(await invariants(salle(8, 1, flanc(-1), flanc(1)))).toEqual(new Set(['suspension']))
})

test('décor piégé, une barre fine à 0,6 m du sol, entre deux hauteurs sondées : « pas sans déplacement »', async () => {
  // Le détecteur ne sonde le terrain qu'à quatre hauteurs : cette barre arrête le joueur sans être vue, comme le ferait un défaut de la physique.
  expect(await invariants(salle(8, 1, { type: 'mur', centre: [0, 0.6, 0], taille: [8, 0.1, 0.1] }))).toEqual(new Set(['pas sans déplacement']))
})

test('une salle saine coupée par une palissade cassable, avec un bidon : buter contre eux n’est pas un défaut', async () => {
  const decor: Decor = {
    ...salle(8, 1),
    emplacements: { palissade: { centre: [0, 1.5, 0], taille: [6, 3, 0.4] } },
    cassables: { palissade: 'palissade' },
    surfaces: { palissade: { min: [-3.9, -0.5, -1], max: [3.9, 2, 1] } },
    bidons: { fut: { centre: [3.5, 0.45, 2], taille: [0.6, 0.9, 0.6] } },
  }
  expect(await balayer(decor, 40)).toEqual([])
})
