import { expect, test } from 'vitest'
import { GRILLE, type Pave } from './decor.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie } from './partie.ts'
import { PLAN, decorDuPlan, type Plan } from './xiguan.ts'

const decor = decorDuPlan(PLAN)
const min = (p: Pave, axe: 0 | 1 | 2) => p.centre[axe] - p.taille[axe] / 2
const volume = (p: Pave) => p.taille[0] * p.taille[1] * p.taille[2]
const dans = (p: Pave, x: number, y: number, z: number) =>
  Math.abs(x - p.centre[0]) <= p.taille[0] / 2 && Math.abs(y - p.centre[1]) <= p.taille[1] / 2 && Math.abs(z - p.centre[2]) <= p.taille[2] / 2
/** Le plan, une retouche faite à ses blocs. */
const retouche = (blocs: (parts: Plan['parts']) => Plan['parts']): Plan => ({ ...PLAN, parts: blocs(structuredClone(PLAN.parts)) })

test('le dessin est celui du plan, bloc pour bloc : mêmes cotes, plus les seuls murs de pourtour', () => {
  for (const [i, bloc] of PLAN.parts.entries()) {
    const p = decor.dessin![i]!
    for (const axe of [0, 1, 2] as const) {
      expect(min(p, axe), bloc.id).toBeCloseTo(bloc.min[axe]!, 9)
      expect(p.taille[axe], bloc.id).toBeCloseTo(bloc.size[axe]!, 9)
    }
  }
  const ajoutes = decor.dessin!.slice(PLAN.parts.length)
  expect(ajoutes.length).toBeGreaterThan(0)
  for (const p of ajoutes) expect(decor.paves, 'un mur de pourtour dessiné est aussi un mur de collision').toContain(p)
})

test('hors des escaliers et de l’eau, les collisions sont les blocs du plan, découpés en pavés de 4 m au plus sous les pieds', () => {
  const marche = (id: string) => PLAN.stairs.some((e) => new RegExp(`^${e.id}_\\d+$`).test(id))
  for (const bloc of PLAN.parts.filter((b) => b.kind !== 'water' && !marche(b.id))) {
    const dedans = (p: Pave) => !p.penteNord && [0, 1, 2].every((a) => min(p, a as 0) >= bloc.min[a]! - 1e-9 && min(p, a as 0) + p.taille[a as 0] <= bloc.min[a]! + bloc.size[a]! + 1e-9)
    if (['wall', 'rail', 'trunk', 'post', 'canopy'].includes(bloc.kind)) {
      // Ce qui ne porte personne : le bloc tel quel (les murs du plan se recouvrent aux angles, d'où la comparaison des volumes).
      expect(decor.paves.some((p) => dedans(p) && Math.abs(volume(p) - bloc.size[0]! * bloc.size[1]! * bloc.size[2]!) < 1e-9), bloc.id).toBe(true)
      continue
    }
    const morceaux = decor.paves.filter((p) => dedans(p) && p.taille[1] === bloc.size[1] && p.type !== 'mur')
    expect(morceaux.reduce((somme, p) => somme + volume(p), 0), bloc.id).toBeCloseTo(bloc.size[0]! * bloc.size[1]! * bloc.size[2]!, 6)
    for (const p of morceaux) expect(Math.max(p.taille[0], p.taille[2]), bloc.id).toBeLessThanOrEqual(GRILLE + 1e-9)
  }
  expect(decor.paves.some((p) => p.type === 'eau'), 'le canal ne porte personne').toBe(false)
})

test('chaque escalier se monte par une rampe posée sur les nez de ses marches, à moins de 30°', () => {
  const rampes = decor.paves.filter((p) => p.penteNord)
  expect(rampes).toHaveLength(PLAN.stairs.length)
  for (const escalier of PLAN.stairs) {
    const marches = PLAN.parts.filter((b) => new RegExp(`^${escalier.id}_\\d+$`).test(b.id))
    expect(marches).toHaveLength(escalier.steps)
    const r = rampes.find((p) => Math.abs(p.centre[0] - (escalier.rect[0]! + escalier.rect[2]! / 2)) < 1e-9 && Math.abs(p.centre[2] - (escalier.rect[1]! + escalier.rect[3]! / 2)) < 3)!
    expect(r, escalier.id).toBeDefined()
    expect(r.penteNord!, escalier.id).toBeLessThan(Math.PI / 6)
    // Le dessus de la rampe : son centre, remonté de la moitié de son épaisseur le long de sa normale.
    const [cos, sin] = [Math.cos(r.penteNord!), Math.sin(r.penteNord!)]
    const dessus = (z: number) => r.centre[1] + (r.taille[1] / 2) * cos - ((z - (r.centre[2] + (r.taille[1] / 2) * sin)) * sin) / cos
    for (const m of marches) expect(dessus(m.min[2]! + m.size[2]!), m.id).toBeCloseTo(m.size[1]!, 3) // au millimètre : le plan arrondit ses cotes
    // Elle s'arrête au nez de la dernière marche, et part du sol.
    const demi = (r.taille[2] / 2) * cos
    expect(dessus(r.centre[2] + (r.taille[1] / 2) * sin + demi), escalier.id).toBeCloseTo(0, 3)
    expect(dessus(r.centre[2] + (r.taille[1] / 2) * sin - demi), escalier.id).toBeCloseTo(escalier.landing[1]!, 3)
    // Rien de plein n'affleure : aucun pavé droit de l'escalier ne dépasse la rampe, sauf la dernière marche, à l'étage.
    for (const p of decor.paves.filter((q) => q.type === 'rampe' && !q.penteNord && Math.abs(q.centre[0] - r.centre[0]) < 1e-9 && Math.abs(q.centre[2] - r.centre[2]) < r.taille[2]))
      expect(p.centre[1] + p.taille[1] / 2).toBeLessThan(dessus(p.centre[2] + p.taille[2] / 2))
  }
})

test('un plan que le chargeur ne sait pas lire l’arrête : sorte inconnue, marche manquante, escalier qui ne monte pas vers le nord', () => {
  expect(() => decorDuPlan(retouche((blocs) => [...blocs, { ...blocs[0]!, id: 'x', kind: 'lave' }]))).toThrow(/sorte inconnue/)
  expect(() => decorDuPlan(retouche((blocs) => blocs.filter((b) => b.id !== 'A_3')))).toThrow(/escalier A/)
  expect(() => decorDuPlan(retouche((blocs) => blocs.map((b) => (b.id === 'C_5' ? { ...b, min: [b.min[0]!, 0, b.min[2]! + 1] } : b))))).toThrow(/C_5/)
})

test('une retouche du plan se reporte : un mur déplacé, une caisse ajoutée', () => {
  const retouchee = decorDuPlan(
    retouche((blocs) => [...blocs.map((b) => (b.id === 'wall_22' ? { ...b, min: [b.min[0]! + 1, b.min[1]!, b.min[2]!] } : b)), { id: 'crate_x', level: 0, kind: 'crate', min: [60, 0, 90], size: [2, 1, 2] }]),
  )
  const mur = PLAN.parts.find((b) => b.id === 'wall_22')!
  expect(retouchee.paves.some((p) => p.type === 'mur' && Math.abs(min(p, 0) - (mur.min[0]! + 1)) < 1e-9 && Math.abs(min(p, 2) - mur.min[2]!) < 1e-9)).toBe(true)
  expect(retouchee.paves.some((p) => p.type === 'caisse' && dans(p, 61, 0.5, 91))).toBe(true)
})

test('le sol n’a aucun bord ouvert : au-delà de chaque dalle il y a une dalle, un mur du plan ou un mur de pourtour', () => {
  const sols = decor.paves.filter((p) => p.type === 'sol')
  const murs = decor.paves.filter((p) => p.type === 'mur')
  for (const s of sols)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [x, z] = [s.centre[0] + dx * (s.taille[0] / 2 + 0.1), s.centre[2] + dz * (s.taille[2] / 2 + 0.1)]
      const ferme = sols.some((p) => dans(p, x, p.centre[1], z)) || murs.some((p) => dans(p, x, 1, z))
      expect(ferme, `bord ouvert en x ${x.toFixed(1)}, z ${z.toFixed(1)}`).toBe(true)
    }
  // Et le plan en laisse : sans le pourtour, ce test échouerait.
  const plan = new Set(decor.dessin)
  expect(murs.some((p) => !plan.has(p) && p.centre[2] < 2), 'le quai est fermé côté canal par un mur qui ne se dessine pas').toBe(true)
})

test('les ennemis vont partout : chaque zone du plan est reliée à la place, étage compris', async () => {
  const navigation = await creerNavigation({ ...decor, depart: { x: 65, z: 97 } })
  const place = PLAN.zones.find((z) => z.id === 'place')!
  const coin = (z: (typeof PLAN.zones)[number]) => ({ x: z.rect[0]! + 2, y: PLAN.levels[z.level]!.y, z: z.rect[1]! + 2 })
  for (const zone of PLAN.zones) expect(navigation.chemin(coin(place), coin(zone)), zone.name).not.toBeNull()
  navigation.liberer()
})

test('sur chacun des quatre escaliers, le joueur monte et descend en marche et au sprint sans décoller, et tient à l’arrêt à mi-pente', async () => {
  const avant = { ...COMMANDES_NEUTRES, avant: 1 }
  for (const escalier of PLAN.stairs)
    for (const sprint of [false, true]) {
      const [x, , z] = escalier.foot
      const partie = await creerPartie({ decor: { ...decor, depart: { x: 65, z: 97 } }, depart: { x: x!, z: z! - 0.5, pieds: 1 }, ennemis: [] }) // lâché sur le bas de la rampe : le pied de D est contre un mur
      const cas = `escalier ${escalier.id}, ${sprint ? 'sprint' : 'marche'}`
      for (let pas = 0; pas < 30; pas++) partie.avancer(COMMANDES_NEUTRES) // le temps de se poser
      let enLAir = 0
      /** Avance vers le nord (lacet 0) ou vers le sud jusqu'à cette hauteur des pieds. */
      const jusqua = (lacet: number, arrive: (pieds: number) => boolean) => {
        for (let pas = 0; !arrive(partie.etat.joueur.pieds); pas++) {
          expect(pas, cas).toBeLessThan(900)
          partie.avancer({ ...avant, lacet, sprint })
          if (!partie.etat.joueur.auSol) enLAir++
        }
      }
      jusqua(0, (pieds) => pieds > escalier.landing[1]! - 0.05)
      jusqua(Math.PI, (pieds) => pieds < escalier.landing[1]! / 2)
      const milieu = { ...partie.etat.joueur }
      for (let pas = 0; pas < 5 / PAS; pas++) partie.avancer(COMMANDES_NEUTRES)
      expect(Math.hypot(partie.etat.joueur.z - milieu.z, partie.etat.joueur.pieds - milieu.pieds), cas).toBeLessThan(0.05)
      expect(partie.etat.joueur.auSol, cas).toBe(true)
      jusqua(Math.PI, (pieds) => pieds < 0.3) // pas jusqu'au sol : le pied de D bute sur un mur, à 1 m (spec E4, question Q4)
      expect(enLAir, cas).toBe(0)
      expect(partie.etat.compteurs.mursTraverses, cas).toBe(0)
      partie.liberer()
    }
})
