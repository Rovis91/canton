import { expect, test } from 'vitest'
import { GRILLE, endroit, type Pave } from './decor.ts'
import { RAYON_LARGE, creerNavigation } from './navigation.ts'
import { chercherLiens } from './liens.ts'
import { creerPhysique } from './physique.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie } from './partie.ts'
import { DECORS } from './decors.ts'
import { OBJETS, LIEUX, PLAN, TEINTE_MARCHE, XIGUAN, decorDuPlan, retoucher, type Plan } from './xiguan.ts'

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
  // Les couleurs sont celles du plan, sauf les marches : beiges, l'orange étant réservé aux interactions.
  for (const [i, bloc] of PLAN.parts.entries()) expect(decor.dessin![i]!.teinte, bloc.id).toBe(bloc.kind === 'step' ? TEINTE_MARCHE : (PLAN.colors as Record<string, string>)[bloc.kind])
})

test('les murs de pourtour restent hors du sol et hors des murs du plan, et montent aussi haut que le plus haut mur du plan', () => {
  const duPlan = new Set(decor.dessin!.slice(0, PLAN.parts.length))
  const recoupe = (a: Pave, b: Pave) => Math.abs(a.centre[0] - b.centre[0]) < (a.taille[0] + b.taille[0]) / 2 - 1e-9 && Math.abs(a.centre[2] - b.centre[2]) < (a.taille[2] + b.taille[2]) / 2 - 1e-9
  const sols = decor.paves.filter((p) => p.type === 'sol')
  const mursDuPlan = decor.paves.filter((p) => p.type === 'mur' && duPlan.has(p) && min(p, 1) < 1)
  const ajoutes = decor.paves.filter((p) => p.type === 'mur' && !duPlan.has(p))
  expect(ajoutes.length).toBeGreaterThan(100)
  const sommet = Math.max(...PLAN.parts.filter((b) => b.kind === 'wall').map((b) => b.min[1]! + b.size[1]!))
  for (const m of ajoutes) {
    const ou = `mur ajouté en x ${m.centre[0]}, z ${m.centre[2]}`
    expect(sols.some((s) => recoupe(m, s)), `${ou} : sur le sol, en travers d'un passage`).toBe(false)
    expect(mursDuPlan.some((p) => recoupe(m, p)), `${ou} : dans un mur du plan`).toBe(false)
    expect([min(m, 1), min(m, 1) + m.taille[1]], ou).toEqual([0, sommet])
  }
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
  const rampes = decor.paves.filter((p) => p.type === 'rampe')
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
    // Une rambarde de chaque côté, sur les bords de la rampe et de la même pente.
    const rambardes = decor.paves.filter((p) => p.type === 'garde-corps' && p.penteNord === r.penteNord && Math.abs(p.centre[0] - r.centre[0]) < r.taille[0] / 2)
    expect(rambardes.map((p) => Math.round((Math.abs(p.centre[0] - r.centre[0]) + p.taille[0] / 2) * 1e6) / 1e6), escalier.id).toEqual([r.taille[0] / 2, r.taille[0] / 2])
  }
})

test('un plan que le chargeur ne sait pas lire l’arrête : sorte inconnue, marche manquante, escalier qui ne monte pas vers le nord', () => {
  expect(() => decorDuPlan(retouche((blocs) => [...blocs, { ...blocs[0]!, id: 'x', kind: 'lave' }]))).toThrow(/sorte inconnue/)
  expect(() => decorDuPlan(retouche((blocs) => blocs.filter((b) => b.id !== 'A_3')))).toThrow(/escalier A/)
  // La dernière marche manque : sans elle la rampe s'arrêterait sous l'étage.
  expect(() => decorDuPlan(retouche((blocs) => blocs.filter((b) => b.id !== 'A_23')))).toThrow(/escalier A n'a pas ses 24 marches/)
  expect(() => decorDuPlan(retouche((blocs) => [...blocs, { ...blocs[0]!, id: 'tronque', min: [60, 0] }]))).toThrow(/tronque n'a pas ses six cotes/)
  // Une marche en trop : l'escalier n'a plus le compte que le plan annonce.
  expect(() => decorDuPlan(retouche((blocs) => [...blocs, { ...blocs.find((b) => b.id === 'C_23')!, id: 'C_24' }]))).toThrow(/escalier C n'a pas ses 24 marches/)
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
  // Tout le long de chaque côté de chaque dalle, tous les 10 cm.
  const ouverts: string[] = []
  for (const s of sols)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      for (let t = -0.5 + 1e-3; t < 0.5; t += 0.1 / GRILLE) {
        const [x, z] = [s.centre[0] + dx * (s.taille[0] / 2 + 0.1) + dz * t * s.taille[0], s.centre[2] + dz * (s.taille[2] / 2 + 0.1) + dx * t * s.taille[2]]
        if (!sols.some((p) => dans(p, x, p.centre[1], z)) && !murs.some((p) => dans(p, x, 1, z))) ouverts.push(`x ${x.toFixed(1)}, z ${z.toFixed(1)}`)
      }
  expect(ouverts).toEqual([])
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

test('sur chacun des quatre escaliers, le joueur monte et descend en marche et au sprint sans décoller, et tient à l’arrêt à mi-pente', { tags: ['long'] }, async () => {
  const avant = { ...COMMANDES_NEUTRES, avant: 1 }
  for (const escalier of PLAN.stairs)
    for (const sprint of [false, true]) {
      const [x, , z] = escalier.foot
      const [, nord, , longueur] = escalier.rect as [number, number, number, number]
      const partie = await creerPartie({ decor: { ...decor, depart: { x: 65, z: 97 } }, depart: { x: x!, z: z! - 0.5, pieds: 1 }, ennemis: [] }) // lâché sur le bas de la rampe : le pied de D est contre un mur
      const cas = `escalier ${escalier.id}, ${sprint ? 'sprint' : 'marche'}`
      for (let pas = 0; pas < 30; pas++) partie.avancer(COMMANDES_NEUTRES) // le temps de se poser
      let enLAir = 0
      /** Avance vers le nord (lacet 0) ou vers le sud jusqu'à ce que le joueur soit arrivé. */
      const jusqua = (lacet: number, arrive: (joueur: { z: number; pieds: number }) => boolean) => {
        for (let pas = 0; !arrive(partie.etat.joueur); pas++) {
          expect(pas, cas).toBeLessThan(900)
          partie.avancer({ ...avant, lacet, sprint })
          if (!partie.etat.joueur.auSol) enLAir++
        }
      }
      // Jusque sur l'étage, 1,2 m après le haut de la rampe, puis demi-tour : les deux bouts de la rampe sont franchis.
      jusqua(0, (joueur) => joueur.z < nord - 1.2)
      expect(partie.etat.joueur.pieds, cas).toBeCloseTo(escalier.landing[1]!, 1)
      jusqua(Math.PI, (joueur) => joueur.pieds < escalier.landing[1]! / 2)
      const milieu = { ...partie.etat.joueur }
      for (let pas = 0; pas < 5 / PAS; pas++) partie.avancer(COMMANDES_NEUTRES)
      expect(Math.hypot(partie.etat.joueur.z - milieu.z, partie.etat.joueur.pieds - milieu.pieds), cas).toBeLessThan(0.05)
      expect(partie.etat.joueur.auSol, cas).toBe(true)
      // Jusqu'au sol, 2 m après le pied ; 0,1 m pour D, dont le pied bute sur un mur à 1 m (spec E4, question Q4).
      jusqua(Math.PI, (joueur) => joueur.z > nord + longueur + (escalier.id === 'D' ? 0.1 : 2))
      if (escalier.id !== 'D') expect(partie.etat.joueur.pieds, cas).toBeCloseTo(0, 1) // à D, le joueur bute sur le mur avant le bas de la rampe
      expect(enLAir, cas).toBe(0)
      expect(partie.etat.compteurs.mursTraverses, cas).toBe(0)
      partie.liberer()
    }
})

test('chaque endroit où l’on se tient a son lieu et sa nature, pour le son et la lumière de l’habillage', async () => {
  const ou = (x: number, pieds: number, z: number) => {
    const e = endroit(decor, x, pieds, z)
    return e && `${e.lieu}, ${e.nature}`
  }
  expect(ou(65, 0, 97)).toBe('place du marché, ciel ouvert')
  expect(ou(45, 4.5, 46)).toBe('marché et mezzanine, couvert')
  // Le pont de l'auberge, puis la rue qui passe dessous ; la terrasse ; le milieu de l'escalier A, dans le marché couvert.
  expect(ou(84, 4.5, 72)).toBe('marché et mezzanine, pont')
  expect(ou(84, 0, 72)).toBe('marché et mezzanine, rue')
  expect(ou(95, 4.5, 70)).toBe('place du marché, terrasse')
  expect(ou(60, 2.2, 59)).toBe('marché et mezzanine, couvert')
  expect(ou(60, 0, 10)).toBe('quai et halle aux poissons, ciel ouvert')
  expect(ou(20, 0, 70)).toBe('cour au banian, ciel ouvert')
  expect(ou(-5, 0, 10)).toBeNull()
  // Partout où un ennemi peut aller depuis la place, donc partout où le joueur se tient au sol hors des abris.
  const navigation = await creerNavigation({ ...decor, depart: { x: 65, z: 97 } })
  const relies = navigation.polygones().filter((p) => navigation.chemin({ x: 65, y: 0, z: 97 }, p) !== null)
  expect(relies.length).toBeGreaterThan(1000)
  expect(relies.filter((p) => !endroit(decor, p.x, p.y, p.z))).toEqual([])
  // Les quatre lieux du GDD, et eux seuls : sur le sol relié à la place, puis sur chaque sol du plan (aucun centre de polygone ne tombe sur `street_9`).
  expect([...new Set(decor.endroits!.map((e) => e.lieu))].sort()).toEqual(['cour au banian', 'marché et mezzanine', 'place du marché', 'quai et halle aux poissons'])
  expect([...new Set(relies.map((p) => endroit(decor, p.x, p.y, p.z)!.lieu))].sort()).toEqual(['cour au banian', 'marché et mezzanine', 'place du marché', 'quai et halle aux poissons'])
  navigation.liberer()
  // Un sol que le partage des lieux ne connaît pas arrête le chargement.
  const inconnu = { ...PLAN, parts: [...PLAN.parts, { ...PLAN.parts.find((b) => b.id === 'quai_0')!, id: 'jardin_0' }] }
  expect(() => decorDuPlan(inconnu)).toThrow('jardin_0')
  expect(Object.values(LIEUX).flat()).toHaveLength(new Set(Object.values(LIEUX).flat()).size)
})

test('sur chaque escalier le joueur descend à sa vitesse du plat, à 5 % près, en marche et au sprint', async () => {
  const quartier = { ...decor, depart: { x: 65, z: 97 } }
  for (const sprint of [false, true]) {
    /** Vitesse au sol vers le sud entre deux z, en m/s. */
    const vitesse = async (x: number, z: number, pieds: number, de: number, a: number) => {
      const partie = await creerPartie({ decor: quartier, depart: { x, z, pieds }, ennemis: [] })
      for (let pas = 0; pas < 30; pas++) partie.avancer(COMMANDES_NEUTRES)
      let [t0, z0, t1, z1] = [0, 0, 0, 0]
      for (let pas = 0; pas < 900 && !t1; pas++) {
        partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, sprint })
        const j = partie.etat.joueur
        if (!t0 && j.z >= de) [t0, z0] = [pas, j.z]
        else if (t0 && j.z >= a) [t1, z1] = [pas, j.z]
      }
      partie.liberer()
      expect(t1, 'le bout du tronçon est atteint').toBeGreaterThan(0)
      return (z1 - z0) / ((t1 - t0) * PAS)
    }
    const plat = await vitesse(65, 88, 0.1, 92, 100)
    for (const e of PLAN.stairs) {
      const [x0, nord, largeur, longueur] = e.rect as [number, number, number, number]
      // Le tronçon mesuré est sur les marches : le rectangle de B compte aussi son palier, plat.
      const [haut, bas] = [PLAN.parts.find((m) => m.id === `${e.id}_${e.steps - 1}`)!.min[2]!, nord + longueur]
      const v = await vitesse(x0 + largeur / 2, nord - 1, e.landing[1]! + 0.1, haut + 0.25 * (bas - haut), haut + 0.75 * (bas - haut))
      expect(Math.abs(v - plat) / plat, `${e.id} ${sprint ? 'sprint' : 'marche'}`).toBeLessThan(0.05)
    }
  }
})

test('les escaliers sont étroits et ouverts : une brute monte, le joueur passe dessous, et aucun bord du vide autour d’eux n’est sans garde-corps', async () => {
  const { stairs, parts } = retoucher(PLAN)
  const navigation = await creerNavigation(XIGUAN)
  for (const e of stairs) {
    const [x, nord, large, longueur] = e.rect as [number, number, number, number]
    expect(large, e.id).toBeGreaterThan(2 * RAYON_LARGE + 0.8)
    expect(large, e.id).toBeLessThan(3)
    const milieu = x + large / 2
    // Le milieu de B compte son palier : on vise les marches.
    const [zHaut, zBas] = [parts.find((b) => b.id === `${e.id}_23`)!.min[2]!, nord + longueur]
    const sousLaVolee = zHaut + 0.25 * (zBas - zHaut)
    expect(navigation.chemin({ x: milieu, y: 0, z: zBas + 0.8 }, { x: milieu, y: 4.5, z: zHaut - 0.6 })!, `${e.id}, du pied au haut`).toBeLessThan(longueur + 4)
    expect(navigation.sol({ x: milieu, y: 0, z: sousLaVolee }, { x: 0.3, y: 0.3, z: 0.3 }), `${e.id}, dessous`).not.toBeNull()
    // Le joueur traverse sous la volée, d'un côté à l'autre, au sol.
    const partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 1, z: sousLaVolee }, ennemis: [] })
    for (let pas = 0; pas < 1 / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: -Math.PI / 2 })
    expect(partie.etat.joueur.x, `${e.id}, dessous`).toBeGreaterThan(x + large)
    expect(partie.etat.joueur.pieds).toBeCloseTo(0, 1)
    partie.liberer()
  }
  navigation.liberer()
  // Autour de chaque escalier, à 5 m : chaque bord d'un sol d'étage donne sur un autre sol, un mur, un garde-corps, ou l'escalier.
  const haut = parts.filter((b) => ['floor', 'deck', 'step'].includes(b.kind) && Math.abs(b.min[1]! + b.size[1]! - 4.5) < 1e-6)
  const arret = parts.filter((b) => ['wall', 'rail', 'step'].includes(b.kind) && b.min[1]! + b.size[1]! > 4)
  const couvre = (b: { min: number[]; size: number[] }, px: number, pz: number, marge = 0) => px > b.min[0]! - marge && px < b.min[0]! + b.size[0]! + marge && pz > b.min[2]! - marge && pz < b.min[2]! + b.size[2]! + marge
  const nus: string[] = []
  for (const s of haut)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      for (let t = 0.05; t < (dx ? s.size[2]! : s.size[0]!); t += 0.1) {
        const [px, pz] = [dx ? (dx > 0 ? s.min[0]! + s.size[0]! : s.min[0]!) : s.min[0]! + t, dz ? (dz > 0 ? s.min[2]! + s.size[2]! : s.min[2]!) : s.min[2]! + t]
        const e = stairs.find(({ rect: [x, z, l, p] }) => px > x! - 5 && px < x! + l! + 5 && pz > z! - 5 && pz < z! + p! + 5)
        if (e && !haut.some((b) => couvre(b, px + dx * 0.05, pz + dz * 0.05)) && !arret.some((b) => couvre(b, px, pz, 0.25))) nus.push(`${e.id} : ${s.id} en ${px.toFixed(1)} ; ${pz.toFixed(1)}`)
      }
  expect(nus).toEqual([])
})

test('la retouche raccourcit l’escalier D à 9 m sans toucher son haut ni le fichier du porteur', () => {
  const marches = (plan: Plan) => plan.parts.filter((b) => /^D_\d+$/.test(b.id))
  const retouche = retoucher(PLAN)
  expect(Math.min(...marches(retouche).map((b) => b.min[2]!))).toBeCloseTo(21)
  expect(Math.max(...marches(retouche).map((b) => b.min[2]! + b.size[2]!))).toBeCloseTo(30)
  expect(Math.max(...marches(PLAN).map((b) => b.min[2]! + b.size[2]!))).toBeCloseTo(31)
  expect(marches(retouche).map((b) => b.min[1]! + b.size[1]!)).toEqual(marches(PLAN).map((b) => b.size[1]))
})

test('le quartier du jeu : chaque point d’achat et les deux côtés de chaque barricade sont reliés au départ', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const depart = { x: XIGUAN.depart.x, y: 0, z: XIGUAN.depart.z }
  for (const [nom, s] of Object.entries(XIGUAN.pointsDAchat!))
    expect(navigation.chemin(depart, { x: (s.x[0] + s.x[1]) / 2, y: s.niveau, z: (s.z[0] + s.z[1]) / 2 }), nom).not.toBeNull()
  for (const [nom, { centre, taille }] of Object.entries(XIGUAN.emplacements!)) {
    const [dx, dz] = taille[0] < taille[2] ? [1.5, 0] : [0, 1.5]
    const pieds = centre[1] - taille[1] / 2
    for (const sens of [-1, 1]) expect(navigation.chemin(depart, { x: centre[0] + sens * dx, y: pieds, z: centre[2] + sens * dz }), `${nom}, côté ${sens}`).not.toBeNull()
    // Barricade posée, les ennemis ont encore un détour : aucun emplacement n'enferme quoi que ce soit.
    navigation.fermer(nom, true)
    for (const sens of [-1, 1]) expect(navigation.chemin(depart, { x: centre[0] + sens * dx, y: pieds, z: centre[2] + sens * dz }), `${nom} fermée, côté ${sens}`).not.toBeNull()
    navigation.fermer(nom, false)
  }
  navigation.liberer()
})

test('une partie s’ouvre dans le quartier avec chaque préréglage, et la première vague arrive jusqu’au joueur', async () => {
  for (const difficulte of Object.values(DECORS.xiguan.difficultes)) {
    const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte })
    let vieMin = partie.etat.vie
    for (let pas = 0; pas < 90 / PAS && partie.etat.vie === vieMin; pas++) partie.avancer({ ...COMMANDES_NEUTRES, ecourter: pas < 60 })
    expect(partie.etat.vague, difficulte.nom).toBe(1)
    expect(partie.etat.vie, `${difficulte.nom} : un ennemi a frappé le joueur immobile`).toBeLessThan(vieMin)
    partie.liberer()
  }
}, 60_000)

// Les retouches d'après l'essai du porteur du 2026-12-25. Chaque contrôle est aussi fait sur le plan nu, où il doit trouver le défaut.
type BlocDuPlan = Plan['parts'][number]
const sur = (b: BlocDuPlan, x: number, z: number) => x >= b.min[0]! - 1e-6 && x <= b.min[0]! + b.size[0]! + 1e-6 && z >= b.min[2]! - 1e-6 && z <= b.min[2]! + b.size[2]! + 1e-6
/** Des points tous les 25 cm le long d'un mur, décalés de `decal` dans son épaisseur. */
const lelong = (b: BlocDuPlan, decal = 0): [number, number][] => {
  const enX = b.size[0]! > b.size[2]!
  const n = Math.max(1, Math.round((enX ? b.size[0]! : b.size[2]!) / 0.25))
  return Array.from({ length: n }, (_, i) =>
    enX ? [b.min[0]! + ((i + 0.5) * b.size[0]!) / n, b.min[2]! + b.size[2]! / 2 + decal] : [b.min[0]! + b.size[0]! / 2 + decal, b.min[2]! + ((i + 0.5) * b.size[2]!) / n],
  )
}
const mursDuBas = (plan: Plan) => plan.parts.filter((b) => b.kind === 'wall' && b.min[1] === 0)

test('retouches : un étal carrelé garde sa place, à la taille de son modèle', () => {
  for (const id of ['stall_89', 'stall_92']) {
    const [avant, apres] = [PLAN, retoucher(PLAN)].map((plan) => plan.parts.find((b) => b.id === id)!)
    for (const a of [0, 2]) expect(apres!.min[a]! + apres!.size[a]! / 2).toBeCloseTo(avant!.min[a]! + avant!.size[a]! / 2)
    expect(apres!.size).toEqual([3, 0.92, 1.1])
  }
})

test('retouches : aucun mur d’étage ne vole, chacun porte sur un mur du bas ou sur le linteau d’une porte', () => {
  const volants = (plan: Plan) => {
    const portes = plan.openings.filter((o) => o.level === 0).map((o) => ({
      min: [Math.min(o.fromXZ[0]!, o.toXZ[0]!) - 0.21, 0, Math.min(o.fromXZ[1]!, o.toXZ[1]!) - 0.21],
      size: [Math.abs(o.toXZ[0]! - o.fromXZ[0]!) + 0.42, 0, Math.abs(o.toXZ[1]! - o.fromXZ[1]!) + 0.42],
    })) as BlocDuPlan[]
    const linteaux = plan.parts.filter((b) => b.id.endsWith('_trou'))
    const appuis = [...mursDuBas(plan), ...portes, ...linteaux]
    return plan.parts.filter((b) => b.kind === 'wall' && b.min[1] === 4.5 && lelong(b).some(([x, z]) => !appuis.some((a) => sur(a, x, z)))).map((b) => b.id)
  }
  expect(volants(PLAN)).toEqual(expect.arrayContaining(['wall_248', 'wall_252', 'wall_260', 'wall_265']))
  expect(volants(retoucher(PLAN))).toEqual([])
})

test('retouches : plus de sillon, le dessus de chaque mur du bas est couvert sur toute son épaisseur à la hauteur du plancher', () => {
  // Un éboulement, un mur en travers d'une rue ne portent pas d'étage : on en voit le dessus.
  const nus = (plan: Plan) =>
    mursDuBas(plan).filter((mur) => !/^(eboulement|muraille)/.test(mur.id) && [-0.1, 0.1].some((decal) => lelong(mur, decal).some(([x, z]) => !plan.parts.some((b) => b !== mur && Math.abs(b.min[1]! - 4.18) < 0.02 && sur(b, x, z))))).length
  expect(nus(PLAN)).toBeGreaterThan(40)
  expect(nus(retoucher(PLAN))).toBe(0)
})

test('retouches : chaque pièce a son plafond, à moins de 8,5 m au-dessus de son sol', () => {
  // La trémie d'un escalier n'a pas de plafond : celle de D donne sur le ciel du toit-terrasse.
  const tremie = (x: number, z: number) => PLAN.stairs.some(({ rect }) => x > rect[0]! && x < rect[0]! + rect[2]! && z > rect[1]! && z < rect[1]! + rect[3]!)
  const sansPlafond = (plan: Plan) =>
    plan.zones.filter((zone) => {
      if (zone.kind !== 'floor') return false
      const [x0, z0, large, long] = zone.rect as [number, number, number, number]
      const sol = PLAN.levels[zone.level]!.y
      for (let x = x0 + 1; x < x0 + large; x += 2)
        for (let z = z0 + 1; z < z0 + long; z += 2) if (!tremie(x, z) && !plan.parts.some((b) => b.min[1]! > sol + 2 && b.min[1]! < sol + 8.5 && b.kind !== 'wall' && b.kind !== 'rail' && sur(b, x, z))) return true
      return false
    }).map((zone) => zone.id)
  expect(sansPlafond(PLAN)).toEqual(expect.arrayContaining(['atelier', 'resto', 'poisson', 'mezz', 'etage', 'chambres']))
  expect(sansPlafond(retoucher(PLAN))).toEqual([])
})

test('retouches : de la brèche de l’auberge haute, un saut au sprint n’atteint pas le toit de la halle aux poissons', async () => {
  // Sans le fronton : le toit est atteint pour chacun de ces sauts (z 34, pieds 4,5), et le joueur y est hors d'atteinte.
  for (const quand of [0, 20, 30, 36, 40, 44]) {
    const partie = await creerPartie({ decor: XIGUAN, depart: { x: 98.5, z: 49, pieds: 4.5 }, ennemis: [] })
    for (let pas = 0; pas < 3 / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: pas < 80 ? 1 : 0, sprint: true, saut: pas >= quand, lacet: 0 })
    // Le saut reste tenu : le joueur rebondit dans la ruelle, sous l'étage.
    expect(partie.etat.joueur.pieds, `saut au pas ${quand}`).toBeLessThan(4)
    partie.liberer()
  }
})

test.for(['goule', 'brute'] as const)('retouches : une %s des logements hauts rejoint la mezzanine par la planche', async (type) => {
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 46, z: 55.2, pieds: 4.5 }, ennemis: [{ type, x: 26, z: 55.2, pieds: 4.5 }] })
  // Au-dessus de la rue, à la hauteur de l'étage, il n'y a que la planche.
  const dessus = () => partie.etat.ennemis.some((e) => e.x > 33 && e.x < 39 && Math.abs(e.pieds - 4.5) < 0.2)
  let pas = 0
  while (!dessus() && pas++ < 30 / PAS) partie.avancer(COMMANDES_NEUTRES)
  expect(dessus()).toBe(true)
  partie.liberer()
})

test('retouches : du toit-terrasse et de l’auberge haute, on saute dans la rue par la brèche ; une planche sans poteau relie les logements hauts à la mezzanine', async () => {
  const OUEST = Math.PI / 2
  for (const [nom, depart, lacet, dehors] of [
    ['toit-terrasse', { x: 46, z: 29.5, pieds: 4.5 }, OUEST, (j: { x: number; z: number }) => j.x < 43.5],
    ['auberge haute', { x: 98.5, z: 47, pieds: 4.5 }, 0, (j: { x: number; z: number }) => j.z < 44.5],
  ] as const) {
    const partie = await creerPartie({ decor: XIGUAN, depart, ennemis: [] })
    for (let pas = 0; pas < 4 / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: pas < 1.5 / PAS ? 1 : 0, lacet })
    expect(dehors(partie.etat.joueur), nom).toBe(true)
    expect(partie.etat.joueur.pieds, nom).toBeCloseTo(0, 1)
    partie.liberer()
  }
  const navigation = await creerNavigation(XIGUAN)
  // Les ennemis passent par la planche, de l'appartement à la mezzanine : 16 m en ligne droite.
  expect(navigation.chemin({ x: 28, y: 4.5, z: 55.2 }, { x: 44, y: 4.5, z: 55.2 })).toBeLessThan(17)
  navigation.liberer()
  // Ni balcon, ni poteau, ni garde-corps entre les deux façades : rien d'autre que la planche au-dessus de la rue.
  const dansLaRue = retoucher(PLAN).parts.filter((b) => !OBJETS.includes(b)).filter(({ min, size }) => min[0] < 40.7 && min[0] + size[0] > 31.3 && min[2] < 70 && min[2] + size[2] > 42 && min[1] + size[1] > 0.1)
  expect(dansLaRue.map((b) => b.id)).toEqual(['Ouest_0', 'Ouest_1', 'eboulement_ouest', 'eboulement_cour'])
  expect(retoucher(PLAN).parts.filter((b) => /balcon|galerie|palier_|passerelle/.test(b.id))).toEqual([])
  // Le joueur la traverse en marchant.
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 29, z: 55.2, pieds: 4.5 }, ennemis: [] })
  for (let pas = 0; pas < 4 / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: -Math.PI / 2 })
  expect(partie.etat.joueur.x).toBeGreaterThan(42)
  expect(partie.etat.joueur.pieds).toBeCloseTo(4.5, 1)
  partie.liberer()
})

test('petits trous : accroupi, on passe les six murs dans les deux sens ; debout, aucun', async () => {
  const trous = retoucher(PLAN).parts.filter((b) => b.id.endsWith('_trou'))
  expect(trous).toHaveLength(6)
  for (const { id, min, size } of trous) {
    const enX = size[0]! < size[2]!
    const [x, z] = [min[0]! + size[0]! / 2, min[2]! + size[2]! / 2]
    for (const sens of [-1, 1]) for (const accroupi of [true, false]) {
      const depart = enX ? { x: x - sens * 1.2, z } : { x, z: z - sens * 1.2 }
      const partie = await creerPartie({ decor: XIGUAN, depart, ennemis: [] })
      const lacet = enX ? -sens * Math.PI / 2 : sens < 0 ? 0 : Math.PI
      for (let pas = 0; pas < 1.2 / PAS; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet, accroupi })
      const { joueur } = partie.etat
      expect(((enX ? joueur.x - x : joueur.z - z) * sens) > 0.5, `${id} sens ${sens} accroupi ${accroupi}`).toBe(accroupi)
      partie.liberer()
    }
  }
})

test('objets du décor : solides à la place où ils sont dessinés, et le joueur s’arrête contre le camion du quai', async () => {
  expect(OBJETS.length).toBeGreaterThan(100)
  for (const { id, min, size } of OBJETS) {
    const meuble = XIGUAN.emplacements![id]
    if (meuble) {
      expect(meuble, id).toEqual({ centre: min.map((c, axe) => expect.closeTo(c + size[axe]! / 2, 6)), taille: size.map((t) => expect.closeTo(t, 6)) })
      continue
    }
    const volume = XIGUAN.paves.filter((p) => p.type === 'caisse' && p.centre.every((c, axe) => c - p.taille[axe]! / 2 > min[axe]! - 1e-6 && c + p.taille[axe]! / 2 < min[axe]! + size[axe]! + 1e-6)).reduce((v, p) => v + p.taille[0] * p.taille[1] * p.taille[2], 0)
    expect(volume, id).toBeCloseTo(size[0]! * size[1]! * size[2]!, 3)
  }
  const camion = OBJETS.find(({ id }) => id.includes('camion'))!
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: camion.min[0]! - 3, z: camion.min[2]! + camion.size[2]! / 2 }, ennemis: [] })
  for (let pas = 0; pas < 120; pas++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: -Math.PI / 2 })
  expect(partie.etat.joueur.x).toBeLessThan(camion.min[0]!)
  expect(partie.etat.joueur.x).toBeGreaterThan(camion.min[0]! - 1)
  partie.liberer()
})

test('une balle passe entre les barreaux d’une rambarde, en pente ou droite ; un corps, un coup et un parapet plein ne laissent rien passer', async () => {
  const physique = await creerPhysique(XIGUAN.paves, XIGUAN.depart)
  const gardeCorps = XIGUAN.paves.filter((p) => p.type === 'garde-corps')
  expect(gardeCorps.filter((p) => p.ajoure && p.penteNord)).toHaveLength(2 * PLAN.stairs.length)
  expect(gardeCorps.filter((p) => p.ajoure && !p.penteNord).length).toBeGreaterThan(5)
  expect(gardeCorps.filter((p) => !p.ajoure).length).toBeGreaterThan(5)
  for (const { centre: [x, y, z], taille, ajoure } of gardeCorps) {
    // En travers, par son milieu, de 30 cm d'un côté à 30 cm de l'autre.
    const enX = taille[0] < taille[2]
    const tirer = (obstacles: boolean) => physique.lancerRayon(enX ? [x - 0.3, y, z] : [x, y, z - 0.3], enX ? [1, 0, 0] : [0, 0, 1], 0.6, obstacles) !== null
    expect([tirer(false), tirer(true)], `${x}, ${y}, ${z}`).toEqual([!ajoure, true])
  }
  physique.liberer()
})

/** Joue `secondes` avec cet ennemi, le joueur immobile ; rend la partie. */
const attaque = async (ennemi: { type: 'goule' | 'brute' | 'boss'; x: number; z: number; pieds?: number }, depart: { x: number; z: number; pieds?: number }, secondes: number, commandes = {}) => {
  const partie = await creerPartie({ decor: XIGUAN, depart, ennemis: [ennemi], hasard: () => 0 })
  const vie = partie.etat.vie
  let touche = false
  for (let n = 0; n < secondes / PAS && !touche; n++) {
    partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
    touche = partie.etat.vie < vie
  }
  partie.liberer()
  return touche
}

test('l’estrade de la place n’est pas un refuge : par ses deux côtés, la goule, la brute et le boss montent frapper le joueur ; elle est de la sorte où rien ne se pose', async () => {
  const { centre: [x, y, z], taille } = XIGUAN.gong!
  const pieds = y - taille[1] / 2
  for (const type of ['goule', 'brute', 'boss'] as const)
    for (const cote of [-1, 1]) expect(await attaque({ type, x, z: z + 6.5 * cote }, { x, z: z + 1.6 * cote, pieds }, 12), `${type}, côté ${cote}`).toBe(true)
  expect(XIGUAN.paves.filter((p) => p.type === 'caisse' && dans(p, x, pieds - 0.1, z - 1.5))).not.toEqual([])
}, 60_000)

test('l’estrade se monte en marchant, par devant et par derrière', async () => {
  const { centre: [x, y, z], taille } = XIGUAN.gong!
  for (const [cote, lacet] of [[-1, Math.PI], [1, 0]] as const) {
    const partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 1.6, z: z + 5.5 * cote }, ennemis: [] })
    for (let n = 0; n < 1 / PAS; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet })
    expect(partie.etat.joueur.pieds, `côté ${cote}`).toBeCloseTo(y - taille[1] / 2, 1)
    partie.liberer()
  }
})

test('par les fenêtres ouvertes sur la rue, on grimpe et on ne saute pas ; accroupi sur leur appui, on est encore à portée', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const sol = (p: { x: number; y: number; z: number }) => navigation.sol(p, { x: 0.2, y: 0.4, z: 0.2 })
  const obstacles = [...XIGUAN.paves, ...Object.values(XIGUAN.emplacements!)]
  const fenetres = retoucher(PLAN).parts.filter((b) => /^wall.*_allege$/.test(b.id))
  expect(fenetres).toHaveLength(4)
  for (const { id, min: m, size } of fenetres) {
    const [x, z, enX] = [m[0]! + size[0]! / 2, m[2]! + size[2]! / 2, size[0]! < size[2]!]
    const liens = [-1, 1].flatMap((sens) => (['grimpe', 'saut'] as const).flatMap((allure) => {
      const [dx, dz] = enX ? [sens, 0] : [0, sens]
      const depart = sol({ x: x - 1.05 * dx, y: 4.5, z: z - 1.05 * dz })
      return depart ? chercherLiens([{ ...depart, dx, dz }], obstacles, sol, [allure]).map(() => allure) : []
    }))
    expect(liens, id).toEqual(['grimpe'])
    const dedans = [-1, 1].map((s) => (enX ? { x: x + 1.6 * s, z } : { x, z: z + 1.6 * s })).find((p) => sol({ ...p, y: 4.5 }))!
    expect(await attaque({ type: 'goule', ...dedans, pieds: 4.5 }, { x, z, pieds: 5.4 }, 6, { accroupi: true }), `${id} : sur l’appui`).toBe(true)
  }
  navigation.liberer()
}, 60_000)
