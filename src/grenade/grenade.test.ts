// Les grenades (issue #67, G1 à G5), par l'interface du module. Les valeurs de sensation se lisent dans `GRENADE`.
import { expect, test } from 'vitest'
import { COINS_DU_QUARTIER } from '../partie/arrivees.ts'
import { STAND_DE_TIR, type Decor, type Pave } from '../partie/decor.ts'
import { PAS, enPas } from '../partie/pas.ts'
import type { Triplet } from '../partie/physique.ts'
import { XIGUAN } from '../partie/xiguan.ts'
import { GRENADE, creerGrenades, degatsA, type EtatGrenade, type EvenementGrenade, type Grenades, type PasDesGrenades } from './grenade.ts'

const mur = (centre: Triplet, taille: Triplet): Pave => ({ type: 'mur', centre, taille })
/** Un grand sol nu, et ce qu'on y pose. */
const terrain = (paves: Pave[] = [], plus: Partial<Decor> = {}): Decor => ({ paves: [mur([0, -0.5, 0], [80, 1, 80]), ...paves], depart: { x: 0, z: 0 }, ...plus })
const PAS_NEUTRE: PasDesGrenades = { lancer: false, yeux: [0, 1.65, 0], lacet: 0, tangage: 0, vitesse: [0, 0, 0], ennemis: [], debout: () => true }

/** Le point qui suit la parabole : 6 cm du milieu vers la tête, plus lourde que le manche. */
const centreDeGravite = ({ position: [x, y, z], rotation: [a, b, c, w] }: EtatGrenade): Triplet => [x + 0.0586 * 2 * (a * b - w * c), y + 0.0586 * (1 - 2 * (a * a + c * c)), z + 0.0586 * 2 * (b * c + w * a)]

/** Lance une grenade et suit la partie jusqu'à l'explosion comprise : chaque pas, ses événements et la place de la grenade. */
function lancer(grenades: Grenades, plus: Partial<PasDesGrenades> = {}) {
  const suite: { evenements: EvenementGrenade[]; position?: Triplet; centre?: Triplet }[] = []
  for (let pas = 0; pas < enPas(GRENADE.delai) + 5; pas++) {
    const evenements = grenades.avancer({ ...PAS_NEUTRE, ...plus, lancer: pas === 0 }) as EvenementGrenade[]
    const [g] = grenades.etat()
    suite.push({ evenements, position: g?.position, centre: g && centreDeGravite(g) })
    if (evenements.some((e) => e.type === 'explosion' || e.type === 'plouf')) break
  }
  const tous = suite.flatMap((s) => s.evenements)
  return { suite, tous, places: suite.flatMap((s) => (s.position ? [s.position] : [])), explosion: tous.find((e) => e.type === 'explosion') }
}

test('G1 : elle part après le geste, dans la direction du regard, retombe selon la pesanteur, rebondit et explose près du sol, presque arrêtée', async () => {
  const grenades = await creerGrenades(terrain())
  const { suite, places, tous } = lancer(grenades, { lacet: Math.PI / 2 }) // vers l'ouest
  expect(new Set(tous.map((e) => e.grenade)).size).toBe(1) // du cordon à l'explosion, le même numéro
  expect(suite.findIndex((s) => s.evenements.some((e) => e.type === 'lancer'))).toBe(enPas(GRENADE.geste))
  const sol = places.findIndex((p) => p[1] < 0.15)
  // Avant de toucher le sol : une parabole, à 3 cm près.
  const vol = suite.flatMap((s) => (s.centre ? [s.centre] : [])).slice(0, sol - 1)
  const [x0, y0, z0] = vol[0]!
  for (const [i, [x, y, z]] of vol.entries()) {
    const t = i * PAS
    expect(x).toBeCloseTo(x0 - GRENADE.vitesse * t, 1)
    expect(Math.abs(y - (y0 + (GRENADE.levee - 9.81 * PAS) * t - (9.81 * t * t) / 2))).toBeLessThan(0.03)
    expect(z).toBeCloseTo(z0, 1)
  }
  expect(tous.filter((e) => e.type === 'rebond').length).toBeGreaterThan(1)
  expect(Math.max(...places.slice(sol + 2).map((p) => p[1]))).toBeGreaterThan(0.2) // elle a rebondi
  // Quand elle explose, elle avance encore, bien plus lentement qu'au lâcher.
  const [avant, fin] = [places.at(-20)!, places.at(-1)!]
  expect(Math.hypot(fin[0] - avant[0], fin[2] - avant[2])).toBeLessThan((GRENADE.vitesse * 19 * PAS) / 3)
  expect(fin[1]).toBeGreaterThan(0)
  expect(fin[1]).toBeLessThan(1)
  grenades.liberer()
})

test('G1 : l’élan du joueur s’ajoute au lancer', async () => {
  const grenades = await creerGrenades(terrain())
  const arret = lancer(grenades).places[20]!
  const course = lancer(grenades, { vitesse: [0, 0, -11] }).places[20]!
  expect(arret[2] - course[2]).toBeCloseTo((11 * 21) / 60, 1) // le 21e pas après le lâcher
  grenades.liberer()
})

test.for([
  ['un mur', terrain([mur([0, 2, -6], [10, 4, 0.2])]), PAS_NEUTRE],
  ['une barricade debout', terrain([], { emplacements: { b: { centre: [0, 2, -6], taille: [10, 4, 0.2] } } }), PAS_NEUTRE],
  ['un bidon', terrain([], { bidons: { f: { centre: [0, 2, -6], taille: [10, 4, 0.2] } } }), PAS_NEUTRE],
  ['une goule', terrain(), { ...PAS_NEUTRE, tangage: -0.1, ennemis: [{ id: 3, type: 'goule', x: 0.25, z: -6, pieds: 0 }] }],
] as const)('G2 : elle rebondit sur %s', async ([, decor, pas]) => {
  const grenades = await creerGrenades(decor as Decor)
  const { places, tous } = lancer(grenades, pas as PasDesGrenades)
  const choc = tous.find((e) => e.type === 'rebond')!
  expect(choc.point[2]).toBeGreaterThan(-6)
  expect(choc.point[2]).toBeLessThan(-5)
  expect(choc.force).toBeGreaterThan(0.5)
  if (!pas.ennemis.length) expect(Math.min(...places.map((p) => p[2]))).toBeGreaterThan(-6)
  grenades.liberer()
})

test('G2 : lancée en courant, elle parcourt 45 cm par pas ; une planche de 2 cm l’arrête, où que tombe le pas', async () => {
  const grenades = await creerGrenades(terrain([mur([0, 2, -8], [10, 4, 0.02])]))
  for (let recul = 0; recul < 0.45; recul += 0.05)
    for (const [, , z] of lancer(grenades, { yeux: [0, 1.65, recul], vitesse: [0, 0, -11] }).places) expect(z, `recul ${recul}`).toBeGreaterThan(-8)
  grenades.liberer()
})

test('G2 : une barricade abattue la laisse passer', async () => {
  const grenades = await creerGrenades(terrain([], { emplacements: { b: { centre: [0, 2, -6], taille: [10, 4, 0.2] } } }))
  expect(Math.min(...lancer(grenades, { debout: () => false }).places.map((p) => p[2]))).toBeLessThan(-8)
  grenades.liberer()
})

test('G2 : le nez contre un mur mince, elle reste du côté du joueur', async () => {
  // Tourné d'un huitième de tour, le bras droit pointe vers le mur : tendu, il tiendrait la grenade de l'autre côté.
  const grenades = await creerGrenades(terrain([mur([0, 2, -0.37], [10, 4, 0.02])]))
  for (const tangage of [-1.2, 0, 0.7]) for (const lacet of [0, 0.62]) for (const [, , z] of lancer(grenades, { tangage, lacet }).places) expect(z).toBeGreaterThan(-0.37)
  grenades.liberer()
})

test('G2 : dans le quartier, de partout et dans tous les sens, aucune ne finit dans un mur ni sous le sol', async () => {
  const grenades = await creerGrenades(XIGUAN)
  const pleins = XIGUAN.paves.filter((p) => !p.pente && !p.penteNord && XIGUAN.dessin!.includes(p))
  let explosions = 0
  for (const [rang, { x, z, pieds }] of COINS_DU_QUARTIER.entries())
    for (let sens = 0; sens < 4; sens++) {
      const ennemis = [{ id: rang * 4 + sens, type: 'brute' as const, x: x - 1.5 * Math.sin((sens * Math.PI) / 2), z: z - 1.5 * Math.cos((sens * Math.PI) / 2), pieds }]
      const { explosion, places } = lancer(grenades, { yeux: [x, pieds + 1.65, z], lacet: (sens * Math.PI) / 2, tangage: [-0.8, 0, 0.4, 0.9][(rang + sens) % 4]!, ennemis })
      if (!explosion) continue // à l'eau
      explosions++
      const [px, py, pz] = places.at(-1)!
      expect(py, `coin ${rang}, sens ${sens}`).toBeGreaterThan(-0.05)
      const dedans = pleins.find(({ centre: c, taille: t }) => Math.abs(px - c[0]) < t[0] / 2 - 0.02 && Math.abs(py - c[1]) < t[1] / 2 - 0.02 && Math.abs(pz - c[2]) < t[2] / 2 - 0.02)
      expect(dedans, `coin ${rang}, sens ${sens}`).toBeUndefined()
    }
  expect(explosions).toBeGreaterThan(20)
  grenades.liberer()
})

test('lancée du quai vers le canal, elle passe le mur que personne ne voit et se perd dans l’eau', async () => {
  const grenades = await creerGrenades(XIGUAN)
  const { tous } = lancer(grenades, { yeux: [30, 1.65, 6] })
  expect(tous.at(-1)!.type).toBe('plouf')
  expect(grenades.etat()).toEqual([])
  grenades.liberer()
})

test('G3 : elle explose une fois, au délai compté depuis le cordon ; pendant le geste, une autre demande est sans effet', async () => {
  const grenades = await creerGrenades(terrain())
  const types: string[][] = []
  for (let pas = 0; pas < enPas(GRENADE.delai) + 60; pas++) types.push(grenades.avancer({ ...PAS_NEUTRE, lancer: pas <= 5 }).map((e) => e.type))
  const quand = (type: string) => types.flatMap((t, pas) => t.filter((u) => u === type).map(() => pas))
  expect(quand('cordon')).toEqual([0])
  expect(quand('explosion')).toEqual([enPas(GRENADE.delai)])
  expect(grenades.etat()).toEqual([])
  grenades.liberer()
})

test('G4 : les dégâts baissent avec la distance, et rien ne passe le rayon', async () => {
  expect(degatsA(0)).toBe(GRENADE.degats)
  expect(degatsA(GRENADE.plein)).toBe(GRENADE.degats)
  expect(degatsA((GRENADE.plein + GRENADE.rayon) / 2)).toBeCloseTo(GRENADE.degats / 2)
  expect(degatsA(GRENADE.rayon)).toBe(0)
  const grenades = await creerGrenades(terrain())
  const { point, souffle } = lancer(grenades).explosion!
  const a = (d: number) => souffle([point[0] + d, point[1], point[2]])
  expect([0, 1, 3, 5, GRENADE.rayon + 0.01].map(a)).toEqual([0, 1, 3, 5, 99].map(degatsA))
  grenades.liberer()
})

test('G4 : un mur et une barricade debout arrêtent le souffle ; ni un ennemi, ni une barricade abattue', async () => {
  const decor = terrain([mur([3, 2, -3], [0.2, 4, 20])], { emplacements: { b: { centre: [-3, 2, -3], taille: [0.2, 4, 20] } } })
  const grenades = await creerGrenades(decor)
  const [x, , z] = lancer(grenades, { tangage: -1.2 }).explosion!.point
  const ennemis = [{ id: 0, type: 'brute' as const, x, z: z - 1.5, pieds: 0 }]
  for (const debout of [true, false]) {
    const { point, souffle } = lancer(grenades, { tangage: -1.2, ennemis, debout: () => debout }).explosion!
    expect(Math.abs(point[0])).toBeLessThan(2)
    expect(souffle([3.5, 0.9, point[2]])).toBe(0)
    expect(souffle([-3.5, 0.9, point[2]]) > 0).toBe(!debout)
    expect(souffle([-2.9, 0.9, point[2]])).toBeGreaterThan(0) // la face de la barricade elle-même
    expect(souffle([x, 0.9, z - 3])).toBeGreaterThan(0) // derrière la brute
  }
  grenades.liberer()
})

test('G5 : mêmes demandes, même vol, au bit près', async () => {
  const [a, b] = [await creerGrenades(STAND_DE_TIR), await creerGrenades(STAND_DE_TIR)]
  const ennemis = [{ id: 0, type: 'goule' as const, x: 0, z: -5, pieds: 0 }]
  expect(lancer(a, { ennemis, tangage: 0.2 }).places).toEqual(lancer(b, { ennemis, tangage: 0.2 }).places)
  a.liberer()
  b.liberer()
})

test('un cocktail part du même geste, se brise au premier choc et dit où est le sol ; une goule l’arrête, l’eau l’éteint', async () => {
  const briser = async (decor: Decor, plus: Partial<PasDesGrenades> = {}) => {
    const grenades = await creerGrenades(decor)
    const tous: ReturnType<Grenades['avancer']> = []
    for (let pas = 0; pas < enPas(6) && !tous.some((e) => e.type === 'plouf' || (e.type === 'cocktail' && e.etape === 'brise')); pas++) {
      tous.push(...grenades.avancer({ ...PAS_NEUTRE, ...plus, cocktail: pas === 0 }))
      expect(grenades.etat()).toEqual([]) // ce n'est pas une grenade
    }
    expect(grenades.etat('cocktail')).toEqual([])
    grenades.liberer()
    return tous
  }
  const [allume, lance, brise, ...reste] = await briser(terrain())
  expect([allume, lance]).toMatchObject([{ type: 'cocktail', etape: 'allume', cocktail: 0 }, { type: 'cocktail', etape: 'lance', cocktail: 0 }])
  expect([brise, reste]).toMatchObject([{ type: 'cocktail', etape: 'brise', cocktail: 0, sol: expect.closeTo(0, 2) }, []])
  // Contre un mur, le feu prend à son pied, du côté du lanceur.
  expect((await briser(terrain([mur([0, 2, -6], [10, 4, 0.2])]))).at(-1)).toMatchObject({ point: [expect.any(Number), expect.toSatisfy((y: number) => y > 0.5), expect.closeTo(-5.8, 0)], sol: expect.closeTo(0, 2) })
  expect((await briser(terrain(), { tangage: -0.1, ennemis: [{ id: 3, type: 'goule', x: 0.25, z: -6, pieds: 0 }] })).at(-1)).toMatchObject({ etape: 'brise', point: [expect.any(Number), expect.any(Number), expect.toSatisfy((z: number) => z > -6)] })
  // Sous un plafond, il prend au sol, ni dans la dalle ni à l'étage, même quand la bouteille la touche à plat.
  const etage = terrain([mur([0, 4.34, 0], [80, 0.32, 80])])
  for (let tangage = 0.2; tangage < 0.8; tangage += 0.05) expect((await briser(etage, { tangage })).at(-1)).toMatchObject({ etape: 'brise', sol: expect.closeTo(0, 2) })
  const canal: Decor = { paves: [mur([0, -0.5, 0], [80, 1, 4])], dessin: [mur([0, -0.5, 0], [80, 1, 4]), { type: 'eau', centre: [0, -1.5, -20], taille: [80, 1, 36] }], depart: { x: 0, z: 0 } }
  expect((await briser(canal)).at(-1)).toMatchObject({ type: 'plouf' })
})
