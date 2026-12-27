// Ticket #12 : les cotes de l'arène (spec E2, « Arène »), le critère C7, les sauts sous le pont et sous le palier de l'escalier A.
// Les cotes ne sont pas des valeurs de sensation : elles sont recopiées de la spec. Le saut se lit dans le code.
import { expect, test } from 'vitest'
import { ARENE, EMPLACEMENTS, ENTREES_ARENE, ETAGE, HAUTEUR_GARDE_CORPS, HAUTEUR_MUR, LIAISONS, POINTS_D_ACHAT, ZONES, type Surface } from './arene.ts'
import type { Decor, Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { COMMANDES_NEUTRES, PAS, RAYON_JOUEUR, creerPartie, type Commandes, type Partie } from './partie.ts'

/** Vrai si ce point est à l'intérieur d'un pavé de l'arène, à plus d'un millimètre de ses faces. */
function plein(x: number, y: number, z: number): boolean {
  return ARENE.paves.some(({ centre, taille, pente = 0 }) => {
    const dx = x - centre[0]
    const dy = y - centre[1]
    const lx = dx * Math.cos(pente) + dy * Math.sin(pente)
    const ly = dy * Math.cos(pente) - dx * Math.sin(pente)
    return Math.abs(lx) < taille[0] / 2 - 1e-3 && Math.abs(ly) < taille[1] / 2 - 1e-3 && Math.abs(z - centre[2]) < taille[2] / 2 - 1e-3
  })
}
/** Les valeurs de a à b, tous les `pas`. */
const de = (a: number, b: number, pas: number) => Array.from({ length: Math.floor((b - a) / pas + 1e-9) + 1 }, (_, i) => a + i * pas)
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const enArene = (depart: { x: number; z: number; pieds?: number }) => creerPartie({ decor: ARENE, depart, ennemis: [] })

test('les cinq zones, les sept liaisons, les trois emplacements, les cinq entrées et les deux points d’achat ont les cotes de la spec', () => {
  expect(ZONES).toEqual({
    halle: { x: [0, 24], z: [0, 16], niveau: 0 },
    mezzanine: { x: [0, 24], z: [0, 16], niveau: 4, vide: { x: [4, 20], z: [4, 12] } },
    rue: { x: [24, 32], z: [8, 16], niveau: 0 },
    terrasse: { x: [32, 44], z: [8, 16], niveau: 4 },
    place: { x: [0, 44], z: [16, 40], niveau: 0 },
  })
  expect(LIAISONS).toEqual({
    porteSudOuest: { entre: ['halle', 'place'], x: [4, 8], z: [16, 16], niveau: 0 },
    porteSudEst: { entre: ['halle', 'place'], x: [16, 20], z: [16, 16], niveau: 0 },
    porteEst: { entre: ['halle', 'rue'], x: [24, 24], z: [8, 12], niveau: 0 },
    escalierA: { entre: ['halle', 'mezzanine'], x: [8, 16], z: [8, 12], niveau: 0, palier: { x: [16, 20], z: [8, 12], niveau: 4 } },
    pont: { entre: ['mezzanine', 'terrasse'], x: [24, 32], z: [12, 16], niveau: 4 },
    escalierB: { entre: ['terrasse', 'place'], x: [32, 40], z: [16, 20], niveau: 0, palier: { x: [40, 44], z: [16, 20], niveau: 4 } },
    debouche: { entre: ['rue', 'place'], x: [24, 32], z: [16, 16], niveau: 0 },
  })
  // Le volume d'une barricade : la largeur du passage, 3 m de haut, 0,4 m d'épaisseur.
  expect(EMPLACEMENTS).toEqual({
    pont: { centre: [24, 5.5, 14], taille: [0.4, 3, 4] },
    porteSudOuest: { centre: [6, 1.5, 16], taille: [4, 3, 0.4] },
    porteEst: { centre: [24, 1.5, 10], taille: [0.4, 3, 4] },
  })
  expect(ENTREES_ARENE).toEqual({
    E1: { x: [26, 30], z: [8, 12], niveau: 0 },
    E2: { x: [0, 4], z: [26, 30], niveau: 0 },
    E3: { x: [20, 24], z: [36, 40], niveau: 0 },
    E4: { x: [4, 8], z: [0, 4], niveau: 0 },
    E5: { x: [0, 4], z: [6, 10], niveau: 4 },
  })
  expect(POINTS_D_ACHAT).toEqual({
    armurerie: { x: [0, 4], z: [36, 40], niveau: 0 },
    infirmerie: { x: [40, 44], z: [8, 12], niveau: 4 },
  })
  // Le joueur commence au milieu de la place.
  expect(ARENE.depart).toEqual({ x: 22, z: 28 })
})

test('les pavés suivent les cotes : sols, dalles de l’étage, murs de 8 m, portes de 3 m, garde-corps d’un mètre', () => {
  // Chaque zone a son sol, au ras de son niveau ; la mezzanine a son vide, l'auberge est pleine sous la terrasse.
  for (const zone of Object.values<Surface>(ZONES))
    for (const x of de(zone.x[0] + 0.5, zone.x[1], 1))
      for (const z of de(zone.z[0] + 0.5, zone.z[1], 1)) {
        const { vide } = ZONES.mezzanine
        const dansLeVide = zone === ZONES.mezzanine && x > vide.x[0] && x < vide.x[1] && z > vide.z[0] && z < vide.z[1]
        if (!dansLeVide) expect(plein(x, zone.niveau - 0.1, z), `sol en ${x}, ${z}, niveau ${zone.niveau}`).toBe(true)
        if (zone === ZONES.terrasse) expect(plein(x, 1, z)).toBe(true)
      }
  // Le vide de la halle est vide, hors de l'escalier A ; on passe sous son palier, sous les galeries et sous le pont.
  for (const [x, z] of [[6, 6], [12, 6], [18, 6], [6, 10], [18, 10], [2, 8], [12, 2], [22, 8], [12, 14], [28, 14], [28, 16]])
    for (const y of de(0.1, ETAGE - 0.5, 0.2)) expect(plein(x!, y, z!), `passage en ${x}, ${y}, ${z}`).toBe(false)
  // Dalles de 0,4 m : le dessous du pont et du palier de l'escalier A est à 3,6 m.
  for (const [x, z] of [[27, 14], [18, 10], [2, 7]]) expect([plein(x!, 3.55, z!), plein(x!, 3.65, z!)]).toEqual([false, true])

  // Murs du pourtour : pleins du sol à 8 m, tout le long.
  const pourtour: [number, number][] = [
    ...de(0.25, 40, 0.5).map((z): [number, number] => [-0.5, z]), // ouest
    ...de(0.25, 24, 0.5).map((x): [number, number] => [x, -0.5]), // nord de la halle
    ...de(0.25, 8, 0.5).map((z): [number, number] => [24, z]), // est de la halle, au nord de la rue
    ...de(24.75, 44, 0.5).map((x): [number, number] => [x, 7.5]), // nord de la rue et de la terrasse
    ...de(8.25, 40, 0.5).map((z): [number, number] => [44.5, z]), // est
    ...de(0.25, 44, 0.5).map((x): [number, number] => [x, 40.5]), // sud
  ]
  for (const [x, z] of pourtour) for (const y of [0.1, 2, 3.9, 4.1, 6, HAUTEUR_MUR - 0.1]) expect(plein(x, y, z), `pourtour en ${x}, ${y}, ${z}`).toBe(true)
  // Les murs de la halle montent à 8 m ; rien d'autre ne dépasse 8 m.
  for (const x of [2, 12, 22]) expect(plein(x, HAUTEUR_MUR - 0.1, 16)).toBe(true)
  for (const z of [13, 15]) expect(plein(24, HAUTEUR_MUR - 0.1, z)).toBe(true)
  for (const { centre, taille, pente } of ARENE.paves) if (!pente) expect(centre[1] + taille[1] / 2).toBeLessThanOrEqual(HAUTEUR_MUR)

  // Les trois portes et le bout du pont : ouverts sur 4 m de large et 3 m de haut (le pont : sur le mur sud de la halle, 0,2 m de moins), fermés au-dessus et de part et d'autre.
  const ouvertures: [string, 'x' | 'z', number, number, number, number][] = [
    ['porte sud-ouest', 'x', 16, 4, 8, 0],
    ['porte sud-est', 'x', 16, 16, 20, 0],
    ['porte est', 'z', 24, 8, 12, 0],
    ['bout du pont', 'z', 24, 12, 15.8, ETAGE],
  ]
  for (const [nom, axe, ligne, debut, fin, niveau] of ouvertures) {
    const en = (le: number, y: number) => (axe === 'x' ? plein(le, y, ligne) : plein(ligne, y, le))
    for (const le of de(debut + 0.1, fin - 0.1, 0.1)) {
      for (const y of de(niveau + 0.1, niveau + 2.9, 0.2)) expect(en(le, y), `${nom}, ouverte en ${le}, ${y}`).toBe(false)
      for (const y of de(niveau + 3.1, HAUTEUR_MUR - 0.1, 0.4)) expect(en(le, y), `${nom}, fermée en ${le}, ${y}`).toBe(true)
    }
    for (const y of de(niveau + 0.1, niveau + 2.9, 0.4)) expect([en(debut - 0.1, y), en(fin + 0.1, y)], `${nom}, montants à ${y}`).toEqual([true, true])
  }
  // Le débouché de la rue : ouvert sur 8 m, sous le pont.
  for (const x of de(24.3, 31.9, 0.2)) for (const y of de(0.1, 3.5, 0.2)) expect(plein(x, y, 16)).toBe(false)
  // Le mur sud de la halle n'a pas d'autre porte.
  for (const x of de(0.25, 23.75, 0.5)) if (!(x > 4 && x < 8) && !(x > 16 && x < 20)) expect(plein(x, 1, 16)).toBe(true)

  // Garde-corps d'un mètre au bord de tout vide intérieur ; aucun là où un palier ou le pont rejoint une dalle.
  const gardeCorps: [number, number][] = [
    ...de(4.5, 19.5, 1).map((x): [number, number] => [x, 3.9]), // tour du vide de la halle
    ...de(4.5, 11.5, 1).map((z): [number, number] => [3.9, z]),
    ...de(4.5, 7.5, 1).map((z): [number, number] => [20.1, z]),
    ...de(4.5, 15.5, 1).map((x): [number, number] => [x, 12.1]),
    ...de(16.5, 19.5, 1).map((x): [number, number] => [x, 8.1]), // nord du palier de l'escalier A
    ...de(24.5, 31.5, 1).flatMap((x): [number, number][] => [[x, 12.1], [x, 15.9]]), // les deux côtés du pont
    ...de(8.5, 11.5, 1).map((z): [number, number] => [32.1, z]), // ouest de la terrasse
    ...de(32.5, 39.5, 1).map((x): [number, number] => [x, 15.9]), // sud de la terrasse
    ...de(40.5, 43.5, 1).map((x): [number, number] => [x, 19.9]), // sud du palier de l'escalier B
  ]
  for (const [x, z] of gardeCorps) expect([plein(x, ETAGE + 0.9, z), plein(x, ETAGE + 1.1, z)], `garde-corps en ${x}, ${z}`).toEqual([true, false])
  for (const [x, z] of [[20.1, 10], [18, 12.1], [24, 14], [32.1, 14], [42, 15.9], [42, 16.1]]) expect(plein(x!, ETAGE + 0.5, z!), `passage en ${x}, ${z}`).toBe(false)
})

test('escaliers : des rampes de 4 m sur 8 m, pleines dessous comme le palier de l’escalier B, garde-corps d’un côté, la rampe A fermée au sud jusqu’à la galerie', () => {
  for (const { x, z, palier } of [LIAISONS.escalierA, LIAISONS.escalierB]) {
    const milieu = (z[0] + z[1]) / 2
    for (const a of de(x[0] + 0.13, x[1] - 0.1, 0.25)) {
      const dessus = (a - x[0]) / 2
      // Le dessus monte d'un demi-mètre par mètre, vers l'est ; au-dessus, rien.
      expect([plein(a, dessus - 0.05, milieu), plein(a, dessus + 0.05, milieu)], `dessus en ${a}`).toEqual([true, false])
      // Plein dessous, d'un bord à l'autre, à quelques centimètres près sous le pavé incliné.
      for (const c of [z[0] + 0.3, milieu, z[1] - 0.3]) for (const y of de(0.05, dessus - 0.6, 0.1)) expect(plein(a, y, c), `dessous en ${a}, ${y}, ${c}`).toBe(true)
    }
    // Le palier est de plain-pied avec l'étage.
    expect([plein(palier.x[0] + 2, ETAGE - 0.1, milieu), plein(palier.x[0] + 2, ETAGE + 0.1, milieu)]).toEqual([true, false])
  }
  // Sous le palier de l'escalier B : plein jusqu'au sol. Sous celui de l'escalier A : on passe.
  for (const x of de(40.2, 43.8, 0.4)) for (const z of de(16.2, 19.8, 0.4)) for (const y of de(0.1, 3.9, 0.2)) expect(plein(x, y, z)).toBe(true)
  for (const y of de(0.1, 3.5, 0.2)) expect(plein(18, y, 10)).toBe(false)
  // Garde-corps inclinés : au nord de la rampe A, au sud de la rampe B, un mètre au-dessus de la rampe.
  for (const [x, z, debut] of [[12, 8.1, 8], [36, 19.9, 32]]) expect([plein(x!, (x! - debut!) / 2 + 0.9, z!), plein(x!, (x! - debut!) / 2 + 1.3, z!)]).toEqual([true, false])
  // Le côté sud de la rampe A : fermé du sol à la galerie sud par un mur, puis par la dalle et le garde-corps de la galerie.
  for (const x of de(8.1, 15.9, 0.2)) for (const y of de(0.1, ETAGE + 0.9, 0.2)) expect(plein(x, y, 12.1), `côté sud en ${x}, ${y}`).toBe(true)
})

test('étals de la place : un mètre de haut, à 1,5 m au moins les uns des autres et des murs, hors du milieu, des entrées, de l’armurerie et du circuit', () => {
  const etals = ARENE.paves.filter((p) => p.type === 'etal')
  expect(etals.length).toBeGreaterThan(0)
  const bornes = ({ centre, taille }: Pave) => ({ x: [centre[0] - taille[0] / 2, centre[0] + taille[0] / 2], z: [centre[2] - taille[2] / 2, centre[2] + taille[2] / 2] })
  /** Distance au sol entre deux rectangles ; 0 s'ils se recoupent. */
  const ecart = (a: { x: number[]; z: number[] }, b: { x: number[]; z: number[] }) =>
    Math.hypot(Math.max(0, a.x[0]! - b.x[1]!, b.x[0]! - a.x[1]!), Math.max(0, a.z[0]! - b.z[1]!, b.z[0]! - a.z[1]!))
  const point = ({ x, z }: { x: number; z: number }) => ({ x: [x, x], z: [z, z] })
  const { place } = ZONES
  for (const etal of etals) {
    expect([etal.centre[1] - etal.taille[1] / 2, etal.centre[1] + etal.taille[1] / 2]).toEqual([0, 1])
    const e = bornes(etal)
    // Dans la place, à 1,5 m de ses quatre bords (le mur sud de la halle dépasse de 0,2 m) et de l'escalier B.
    expect(e.x[0]! - place.x[0]).toBeGreaterThanOrEqual(1.5)
    expect(place.x[1] - e.x[1]!).toBeGreaterThanOrEqual(1.5)
    expect(e.z[0]! - place.z[0] - 0.2).toBeGreaterThanOrEqual(1.5)
    expect(place.z[1] - e.z[1]!).toBeGreaterThanOrEqual(1.5)
    expect(ecart(e, { x: [32, 44], z: [16, 20] })).toBeGreaterThanOrEqual(1.5)
    for (const autre of etals) if (autre !== etal) expect(ecart(e, bornes(autre))).toBeGreaterThanOrEqual(1.5)
    for (const carre of [...Object.values(ENTREES_ARENE), ...Object.values(POINTS_D_ACHAT)]) expect(ecart(e, carre)).toBeGreaterThan(0)
    expect(ecart(e, point(ARENE.depart))).toBeGreaterThanOrEqual(1.5)
    // Le circuit, des deux tours : chaque trajet entre deux points passe à 1,5 m au moins.
    for (const tour of [0, 1]) {
      const points = ARENE.circuit!(tour)
      for (const [i, a] of points.entries()) {
        const b = points[(i + 1) % points.length]!
        for (const t of de(0, 1, 0.01)) expect(ecart(e, point({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }))).toBeGreaterThanOrEqual(1.5)
      }
    }
  }
  // Une borne au milieu de chaque point d'achat, posée à son niveau.
  const bornesDAchat = ARENE.paves.filter((p) => p.type === 'borne').map(({ centre, taille }) => [centre[0], Math.round((centre[1] - taille[1] / 2) * 1000) / 1000, centre[2]])
  expect(bornesDAchat).toEqual([[2, 0, 38], [42, 4, 10]])
})

// C7. Contre chaque mur du pourtour : départ, hauteur des pieds, cap (0 = nord, π/2 = ouest).
const NORD = 0
const OUEST = Math.PI / 2
const SUD = Math.PI
const EST = -Math.PI / 2
const POURTOUR: [string, { x: number; z: number; pieds?: number }, number][] = [
  ['place, mur ouest', { x: 3, z: 24 }, OUEST],
  ['place, mur sud', { x: 30, z: 37 }, SUD],
  ['place, mur est', { x: 41, z: 30 }, EST],
  ['halle, mur ouest', { x: 3, z: 14 }, OUEST],
  ['halle, mur nord', { x: 12, z: 3 }, NORD],
  ['halle, mur est', { x: 21, z: 4 }, EST],
  ['rue du canal, mur nord', { x: 28, z: 11 }, NORD],
  ['mezzanine, mur ouest', { x: 2.5, z: 8, pieds: ETAGE }, OUEST],
  ['mezzanine, mur nord', { x: 12, z: 2.5, pieds: ETAGE }, NORD],
  ['mezzanine, mur est', { x: 22, z: 4, pieds: ETAGE }, EST],
  ['terrasse, mur nord', { x: 38, z: 11, pieds: ETAGE }, NORD],
  ['terrasse, mur est', { x: 41, z: 14, pieds: ETAGE }, EST],
  ['palier de l’escalier B, mur est', { x: 42, z: 18, pieds: ETAGE }, EST],
  ['du dessus du garde-corps ouest de la terrasse, mur nord', { x: 32.1, z: 9, pieds: ETAGE + HAUTEUR_GARDE_CORPS }, NORD],
  ['du dessus du garde-corps du palier de l’escalier B, mur est', { x: 43, z: 19.9, pieds: ETAGE + HAUTEUR_GARDE_CORPS }, EST],
]

/** Dans l'arène : en deçà des murs du pourtour, de tout le rayon du joueur. */
function dedans({ x, z }: { x: number; z: number }): boolean {
  const r = RAYON_JOUEUR
  return x > r && x < 44 - r && z > r && z < 40 - r && !(x > 23.8 - r && z < 8 + r)
}

test.for(POURTOUR)('%s : 10 s de poussée puis des sauts répétés, 0 mur traversé, jamais les pieds au-dessus de 8 m', async ([, depart, lacet]) => {
  const partie = await enArene(depart)
  for (const saut of [false, true]) {
    for (let n = 0; n < 600; n++) {
      avancer(partie, 1, { avant: 1, lacet, saut })
      expect(dedans(partie.etat.joueur)).toBe(true)
      expect(partie.etat.joueur.pieds).toBeLessThanOrEqual(HAUTEUR_MUR)
    }
    // Les sauts partent de là où la poussée a commencé : du sol, de l'étage ou du dessus du garde-corps.
    if (!saut) {
      expect(partie.etat.joueur.auSol).toBe(true)
      expect(partie.etat.joueur.pieds).toBeCloseTo(depart.pieds ?? 0, 2)
    }
  }
  expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  partie.liberer()
})

/** Marche jusqu'à ce point, par les commandes, tout droit. */
function marcherVers(partie: Partie, x: number, z: number) {
  for (let n = 0; n < 1200; n++) {
    const j = partie.etat.joueur
    const reste = Math.hypot(x - j.x, z - j.z)
    if (reste < 1e-3) return
    avancer(partie, 1, { lacet: Math.atan2(j.x - x, j.z - z), avant: Math.min(1, reste / (DEPLACEMENT.marche * PAS)) })
  }
  throw new Error(`Point (${x} ; ${z}) non atteint.`)
}

// Revue du ticket #12 : contre le flanc d'une rampe, la physique disait le joueur « au sol » en l'air, il ressautait et passait le
// garde-corps incliné. Depuis le départ normal : le trajet à pied jusqu'au pied du flanc, puis le cap vers lui.
const FLANCS: [string, [number, number][], number][] = [
  ['sud de la rampe B, là où elle fait 2 m', [[30, 21.6], [36, 21.6]], NORD],
  ['sud de la rampe B, là où elle fait 1,25 m', [[30, 21.6], [34.5, 21.6]], NORD],
  ['nord de la rampe A, là où elle fait 2 m', [[18, 20], [18, 6], [12, 6]], SUD],
  ['nord de la rampe A, là où elle fait 1 m', [[18, 20], [18, 6], [10, 6]], SUD],
]

test.for(FLANCS)('4 s de sauts répétés contre le flanc %s : le joueur ne monte pas plus haut que son saut', async ([, trajet, lacet]) => {
  const partie = await creerPartie({ decor: ARENE, ennemis: [] })
  for (const [x, z] of trajet) marcherVers(partie, x, z)
  for (let n = 0; n < 240; n++) {
    avancer(partie, 1, { avant: 1, lacet, saut: true })
    // 5 cm de marge : un saut se reprend dès que le sol est à 5 cm sous les pieds.
    expect(partie.etat.joueur.pieds).toBeLessThan(DEPLACEMENT.saut + 0.1)
  }
  expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  partie.liberer()
})

test('retenu par le bord du corps sur l’arête d’un garde-corps, le joueur tombe au lieu d’y glisser au ralenti', async () => {
  // Lâché au-dessus du garde-corps nord du vide de la halle, il marche vers l'ouest, un peu vers le vide (revue du ticket #12).
  const partie = await enArene({ x: 15, z: 3.7, pieds: ETAGE + HAUTEUR_GARDE_CORPS + 1 })
  avancer(partie, 120, { avant: 1, lacet: OUEST + 0.075 })
  expect(partie.etat.joueur).toMatchObject({ auSol: true })
  expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
  partie.liberer()
})

// Chutes : départ à l'étage, cap vers le garde-corps, quand il est franchi de tout le corps, puis ce qu'il y a dessous (la hauteur
// du sol où le joueur se pose).
type Joueur = { x: number; z: number }
// Franchi : le corps entier a passé le bord de la dalle, que longe le garde-corps.
const { mezzanine, terrasse } = ZONES
const { pont } = LIAISONS
const CHUTES: [string, Joueur, number, (j: Joueur) => boolean, (x: number) => number][] = [
  ['de la mezzanine dans la halle', { x: 12, z: 2 }, SUD, (j) => j.z > mezzanine.vide.z[0] + RAYON_JOUEUR, () => 0],
  ['de la mezzanine sur la rampe de l’escalier A', { x: 10, z: 14 }, NORD, (j) => j.z < mezzanine.vide.z[1] - RAYON_JOUEUR, (x) => (x - 8) / 2],
  ['du pont dans la rue du canal', { x: 28, z: 14 }, NORD, (j) => j.z < pont.z[0] - RAYON_JOUEUR, () => 0],
  ['de la terrasse dans la rue du canal', { x: 34, z: 10 }, OUEST, (j) => j.x < terrasse.x[0] - RAYON_JOUEUR, () => 0],
  ['de la terrasse sur la rampe de l’escalier B', { x: 36, z: 14 }, SUD, (j) => j.z > terrasse.z[1] + RAYON_JOUEUR, (x) => (x - 32) / 2],
]

test.for(CHUTES)('chute %s : le joueur saute le garde-corps et se pose dessous, sans rien traverser et sans dégât', async ([, depart, lacet, franchi, dessous]) => {
  const partie = await enArene({ ...depart, pieds: ETAGE })
  // Il saute en avançant jusqu'à avoir franchi le garde-corps, puis ne fait plus rien : il tombe droit.
  let pas = 0
  while (!franchi(partie.etat.joueur) && pas++ < 600) avancer(partie, 1, { avant: 1, lacet, saut: true })
  expect(franchi(partie.etat.joueur)).toBe(true)
  avancer(partie, 120)
  const { joueur, compteurs } = partie.etat
  expect(joueur.auSol).toBe(true)
  // Sur une rampe, les pieds se lisent 5 cm au-dessus du pavé : le bas arrondi du corps (docs/recherche/bibliotheques.md, « Rapier »).
  expect(Math.abs(joueur.pieds - dessous(joueur.x))).toBeLessThan(0.1)
  expect(compteurs).toMatchObject({ mursTraverses: 0, sorties: 0, coupsRecus: 0 })
  partie.liberer()
})

test('le joueur saute sous le pont et sous le palier de l’escalier A sans se cogner : aussi haut qu’à découvert', async () => {
  async function sommet(depart: { x: number; z: number }) {
    const partie = await enArene(depart)
    avancer(partie, 5)
    let haut = 0
    for (let n = 0; n < 60; n++) {
      avancer(partie, 1, { saut: n < 3 })
      haut = Math.max(haut, partie.etat.joueur.pieds)
    }
    expect(partie.etat.compteurs.mursTraverses).toBe(0)
    partie.liberer()
    return haut
  }
  const aDecouvert = await sommet(ARENE.depart)
  expect(aDecouvert).toBeCloseTo(DEPLACEMENT.saut, 1)
  expect(await sommet({ x: 28, z: 14 })).toBeCloseTo(aDecouvert, 3)
  expect(await sommet({ x: 18, z: 10 })).toBeCloseTo(aDecouvert, 3)
})

test('sorti de l’arène, le joueur recommence au milieu de la place et c’est compté', async () => {
  // Au nord de la rue du canal : hors de l'arène, bien que dans son rectangle.
  const partie = await enArene({ x: 30, z: 4 })
  avancer(partie, 1)
  expect(partie.etat.compteurs).toMatchObject({ sorties: 1, mursTraverses: 1 })
  expect(partie.etat.joueur).toMatchObject(ARENE.depart)
  avancer(partie, 60)
  expect(partie.etat.compteurs.sorties).toBe(1)
  expect(partie.etat.joueur.auSol).toBe(true)
  partie.liberer()
})

test('une rampe qui monte vers le nord se monte comme une rampe qui monte vers l’est', async () => {
  // Le même décor dans les deux sens : 8 m de sol, une rampe d'un mètre de montée sur 4 m, une estrade d'un mètre au bout.
  const angle = Math.atan2(1, 4)
  const longueur = Math.hypot(4, 1)
  const [dx, dy] = [0.1 * Math.sin(angle), 0.1 * Math.cos(angle)]
  const versLEst: Decor = {
    depart: { x: -6, z: 0 },
    paves: [
      ...[-6, -2, 2, 6].map((x): Pave => ({ type: 'sol', centre: [x, -0.5, 0], taille: [4, 1, 4] })),
      { type: 'rampe', taille: [longueur, 0.2, 4], centre: [2 + dx, 0.5 - dy, 0], pente: angle },
      { type: 'estrade', centre: [6, 0.5, 0], taille: [4, 1, 4] },
    ],
  }
  const versLeNord: Decor = {
    depart: { x: 0, z: 6 },
    paves: [
      ...[6, 2, -2, -6].map((z): Pave => ({ type: 'sol', centre: [0, -0.5, z], taille: [4, 1, 4] })),
      { type: 'rampe', taille: [4, 0.2, longueur], centre: [0, 0.5 - dy, -2 - dx], penteNord: angle },
      { type: 'estrade', centre: [0, 0.5, -6], taille: [4, 1, 4] },
    ],
  }
  const trajets: number[][] = []
  for (const [decor, lacet] of [[versLEst, EST], [versLeNord, NORD]] as const) {
    const partie = await creerPartie({ decor, ennemis: [] })
    const hauteurs: number[] = []
    for (let n = 0; n < 110; n++) {
      avancer(partie, 1, { avant: 1, lacet })
      hauteurs.push(partie.etat.joueur.pieds)
    }
    expect(partie.etat.joueur).toMatchObject({ auSol: true })
    expect(partie.etat.joueur.pieds).toBeCloseTo(1, 2)
    expect(partie.etat.compteurs.mursTraverses).toBe(0)
    trajets.push(hauteurs)
    partie.liberer()
  }
  // Pas à pas, la même hauteur au centimètre près.
  for (const [n, hauteur] of trajets[0]!.entries()) expect(Math.abs(trajets[1]![n]! - hauteur), `pas ${n}`).toBeLessThan(0.01)
  expect(Math.max(...trajets[0]!)).toBeGreaterThan(0.9)
})

test('un décor dont le départ est à l’étage y pose le joueur, et l’y remet quand il sort du décor', async () => {
  // Le milieu de la terrasse : au sol, ce point est sous sa dalle.
  const depart = { x: 36, z: 12, pieds: ETAGE }
  const decor = { ...ARENE, depart }
  const partie = await creerPartie({ decor, ennemis: [] })
  avancer(partie, 60)
  expect(partie.etat.joueur.pieds).toBeCloseTo(ETAGE, 1)
  partie.liberer()

  const sorti = await creerPartie({ decor, depart: { x: 30, z: 4 }, ennemis: [] })
  avancer(sorti, 60)
  expect(sorti.etat.compteurs.sorties).toBe(1)
  expect(sorti.etat.joueur).toMatchObject({ x: 36, z: 12, auSol: true })
  expect(sorti.etat.joueur.pieds).toBeCloseTo(ETAGE, 1)
  sorti.liberer()
})
