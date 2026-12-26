// Ticket #13, critère C6 : le graphe de l'arène, vérifié sur le maillage de navigation, et les surfaces qui se ferment.
// Le maillage est celui des ennemis (rayon de la goule), plus étroit que le joueur : limite notée dans la spec.
import { expect, test } from 'vitest'
import { ARENE, EMPLACEMENTS, EPAISSEUR, ETAGE, HAUTEUR_MUR, HAUTEUR_PORTE, LIAISONS, POINTS_D_ACHAT, type Surface } from './arene.ts'
import { STAND_DE_TIR, type Decor, type Pave } from './decor.ts'
import { TYPES } from './ennemis.ts'
import { creerNavigation, type Point } from './navigation.ts'

const milieu = ({ x, z, niveau }: Surface): Point => ({ x: (x[0] + x[1]) / 2, y: niveau, z: (z[0] + z[1]) / 2 })

/** Un point de chacune des cinq zones : bande nord de la halle, galerie sud de la mezzanine, rue, terrasse, milieu de la place. */
const ZONES: Record<string, Point> = {
  halle: { x: 12, y: 0, z: 4 },
  mezzanine: { x: 2, y: ETAGE, z: 14 },
  rue: { x: 28, y: 0, z: 11 },
  terrasse: { x: 38, y: ETAGE, z: 12 },
  place: { x: ARENE.depart.x, y: 0, z: ARENE.depart.z },
}
const ACHATS: Record<string, Point> = { armurerie: milieu(POINTS_D_ACHAT.armurerie), infirmerie: milieu(POINTS_D_ACHAT.infirmerie) }
/** Les trois passages entre deux murs de la spec (« Couloir forcé ») : du milieu d'une issue au milieu de la suivante. */
const PASSAGES: Record<string, [Point, Point]> = {
  'rue du canal': [milieu(LIAISONS.debouche), milieu(LIAISONS.porteEst)],
  'bande nord de la halle': [{ x: 8, y: 0, z: 4 }, { x: 16, y: 0, z: 4 }],
  'bande sud de la halle': [{ x: 8, y: 0, z: 14 }, { x: 16, y: 0, z: 14 }],
}
const COULOIR_FORCE = 10

/** Les défauts du graphe d'un décor, chacun précédé de la lettre de sa règle dans C6. */
async function defauts(decor: Decor): Promise<string[]> {
  const navigation = await creerNavigation(decor)
  const trouves: string[] = []
  const place = ZONES.place!

  // (b) Carte nue, chaque liaison fermée seule : un chemin entre toute paire de zones et vers les deux points d'achat.
  const lieux = Object.entries({ ...ZONES, ...ACHATS })
  for (const liaison of Object.keys(LIAISONS)) {
    navigation.fermer(liaison, true)
    for (const [i, [a, de]] of lieux.entries())
      for (const [b, vers] of lieux.slice(i + 1)) if (navigation.chemin(de, vers) === null) trouves.push(`b : ${liaison} fermée, pas de chemin de ${a} à ${b}`)
    navigation.fermer(liaison, false)
  }

  // (c) Aucun couloir forcé.
  for (const [nom, [de, vers]] of Object.entries(PASSAGES)) {
    const longueur = navigation.chemin(de, vers)
    if (longueur === null || longueur > COULOIR_FORCE) trouves.push(`c : ${nom}, ${longueur?.toFixed(1) ?? 'aucun chemin'}`)
  }

  // (a) Toutes barricades posées : les deux points d'achat joignables depuis tout polygone praticable. Praticable : hors des
  // surfaces fermées, et joignable du milieu de la place sur la carte nue (le maillage garde quelques polygones enfermés dans les blocs pleins).
  for (const emplacement of Object.keys(EMPLACEMENTS)) navigation.fermer(emplacement, true)
  const praticables = navigation.polygones().filter((p) => navigation.chemin(place, p, true) !== null)
  if (praticables.length < 200) trouves.push(`a : ${praticables.length} polygones praticables seulement`)
  for (const [nom, achat] of Object.entries(ACHATS)) {
    const coupes = praticables.filter((p) => navigation.chemin(p, achat) === null)
    if (coupes.length > 0) trouves.push(`a : ${nom} hors d’atteinte de ${coupes.length} polygones, dont (${coupes[0]!.x.toFixed(1)} ; ${coupes[0]!.y.toFixed(1)} ; ${coupes[0]!.z.toFixed(1)})`)
  }
  navigation.liberer()
  return trouves
}

test('C6, l’arène : (a) barricades posées, les deux points d’achat joignables de partout ; (b) aucune liaison obligatoire ; (c) aucun couloir forcé', async () => {
  expect(await defauts(ARENE)).toEqual([])
})

test('C6 (c) : les trois passages ont la longueur que donne la spec', async () => {
  const navigation = await creerNavigation(ARENE)
  const longueurs = Object.values(PASSAGES).map(([de, vers]) => navigation.chemin(de, vers)!)
  expect(longueurs[0]).toBeCloseTo(Math.hypot(4, 6), 1) // 7,2 m du milieu du débouché au milieu de la porte est
  expect(longueurs[1]).toBeCloseTo(8, 1)
  expect(longueurs[2]).toBeCloseTo(8, 1)
  navigation.liberer()
})

const M = EPAISSEUR / 2
const mur = (x: [number, number], y: [number, number], z: [number, number]): Pave => ({
  type: 'mur',
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})
const piege = (pave: Pave): Decor => ({ ...ARENE, paves: [...ARENE.paves, pave] })
const lettres = (trouves: string[]) => [...new Set(trouves.map((d) => d[0]))]

test('C6 (d), zone à une seule issue : le pont bouché de son emplacement à la terrasse laisse celle-ci au seul escalier B, et (b) le dit', async () => {
  const trouves = await defauts(piege(mur([25, 32], [ETAGE, HAUTEUR_MUR], [12, 16])))
  expect(lettres(trouves)).toEqual(['b'])
  expect(trouves).toContain('b : escalierB fermée, pas de chemin de terrasse à place')
  expect(trouves).toContain('b : escalierB fermée, pas de chemin de place à infirmerie')
})

test('C6 (d), point d’achat derrière un emplacement : le palier de l’escalier B muré, l’infirmerie n’a plus que le pont, et (a) le dit', async () => {
  const trouves = await defauts(piege(mur([40, 44], [ETAGE, HAUTEUR_MUR], [16 - M, 16 + M])))
  // Barricades posées, la terrasse est coupée du reste : l'infirmerie pour presque toute la carte, l'armurerie pour la terrasse.
  expect(trouves.filter((d) => d.startsWith('a')).map((d) => d.replace(/ de \d+ polygones.*/, ''))).toEqual(['a : armurerie hors d’atteinte', 'a : infirmerie hors d’atteinte'])
  expect(lettres(trouves)).not.toContain('c')
})

test('C6 (d), rue de plus de 10 m : un mur en chicane dans la rue du canal, et (c) le dit', async () => {
  const trouves = await defauts(piege(mur([24 + M, 29.5], [0, HAUTEUR_PORTE], [13 - M, 13 + M])))
  expect(trouves).toHaveLength(1)
  expect(trouves[0]).toMatch(/^c : rue du canal, 1\d\.\d$/)
})

test('une surface fermée détourne le chemin, ou le coupe ; à travers, elle compte comme ouverte ; rouverte, tout revient', async () => {
  const navigation = await creerNavigation(ARENE)
  const { place, halle, terrasse } = ZONES as Record<string, Point>
  const direct = navigation.chemin(place!, halle!)!
  navigation.fermer('porteSudEst', true)
  expect(navigation.chemin(place!, halle!)!).toBeGreaterThan(direct + 1)
  expect(navigation.chemin(place!, halle!, true)).toBeCloseTo(direct, 5)
  navigation.fermer('porteSudOuest', true)
  navigation.fermer('porteEst', true)
  navigation.fermer('pont', true)
  expect(navigation.chemin(place!, halle!)).toBeNull()
  expect(navigation.chemin(place!, halle!, true)).toBeCloseTo(direct, 5)
  // Les polygones d'une surface fermée sortent de la liste.
  const fermes = navigation.polygones().length
  for (const nom of ['porteSudEst', 'porteSudOuest', 'porteEst', 'pont']) navigation.fermer(nom, false)
  expect(navigation.polygones().length).toBeGreaterThan(fermes)
  expect(navigation.chemin(place!, halle!)).toBeCloseTo(direct, 5)
  expect(navigation.chemin(place!, terrasse!)).not.toBeNull()
  expect(() => navigation.fermer('porteNord', true)).toThrow('Surface de navigation inconnue')
  navigation.liberer()
})

test('un ennemi fait le détour d’une surface fermée, et repasse par elle une fois rouverte', async () => {
  const navigation = await creerNavigation(ARENE)
  navigation.fermer('porteSudEst', true)
  // De la place, devant la porte sud-est, vers la halle juste derrière elle.
  const { rayon, vitesse } = TYPES.goule
  const agent = navigation.ajouter(18, 0, 19, rayon, vitesse, TYPES.goule.hauteur)
  agent.viser(18, 0, 13)
  // Le temps de faire, à sa vitesse, les 6 m du trajet par la porte : l'autre porte la plus proche est à plus de 7 m.
  const pas = (6 / vitesse) * 60
  let auPlusPres = Infinity
  for (let n = 0; n < pas; n++) {
    navigation.avancer()
    auPlusPres = Math.min(auPlusPres, Math.hypot(agent.position().x - 18, agent.position().z - 16))
  }
  // Il n'a pas pris la porte fermée : il est parti vers une autre.
  expect(auPlusPres).toBeGreaterThan(1)
  expect(agent.position().z).toBeGreaterThan(16)
  navigation.fermer('porteSudEst', false)
  agent.placer(18, 0, 19)
  agent.viser(18, 0, 13)
  for (let n = 0; n < pas + 30; n++) navigation.avancer() // une demi-seconde de marge
  expect(Math.hypot(agent.position().x - 18, agent.position().z - 13)).toBeLessThan(0.5)
  navigation.liberer()
})

// Ticket #23 : au sol dans la halle, devant la porte sud-est, vers un joueur sur le pont, au-dessus de la rue. Le plus court
// chemin part à l'ouest, par l'escalier A ; à vol d'oiseau, le joueur est à l'est.
test.for([
  ['immobile', 0],
  ['qui a fait un pas sur le pont pendant qu’il venait', 16],
] as const)('un ennemi rejoint par le plus court chemin un joueur d’un autre niveau, %s', async ([, pasAvant]) => {
  const navigation = await creerNavigation(ARENE)
  const { rayon, vitesse } = TYPES.brute
  const depart = { x: 16.6, y: 0, z: 15.3 }
  const joueur = { x: 25.5, y: ETAGE, z: 14 }
  const agent = navigation.ajouter(depart.x, depart.y, depart.z, rayon, vitesse, TYPES.goule.hauteur)
  // Le temps du plus court chemin à sa vitesse, plus un dixième : par l'autre escalier, il lui en faut un tiers de plus.
  const pas = (navigation.chemin(depart, joueur)! / vitesse) * 60 * 1.1
  let arrive = false
  for (let n = 0; n < pas && !arrive; n++) {
    navigation.avancer()
    agent.viser(n < pasAvant ? joueur.x - 0.7 : joueur.x, joueur.y, joueur.z)
    const { x, y, z } = agent.position()
    arrive = Math.hypot(x - joueur.x, z - joueur.z) < 1 && y > ETAGE - 0.5
  }
  expect(arrive).toBe(true)
  navigation.liberer()
})

test('un ennemi placé hors du maillage va au point du maillage le plus proche ; sans sol praticable autour, c’est une erreur', async () => {
  const navigation = await creerNavigation(ARENE)
  const agent = navigation.ajouter(22, 0, 28, TYPES.goule.rayon, TYPES.goule.vitesse, TYPES.goule.hauteur)
  // Dans le mur sud de la place (sa face est en z = 40) : il se retrouve devant le mur, à la même abscisse, sur le maillage.
  agent.placer(30, 0, 40.5)
  const { x, y, z } = agent.position()
  expect(x).toBeCloseTo(30, 1)
  expect(y).toBeLessThan(0.5) // au sol ; le maillage arrondit les hauteurs
  expect(z).toBeLessThan(40 - TYPES.goule.rayon)
  expect(z).toBeGreaterThan(38.5)
  // À 8 m au-dessus de la place : rien à moins de 1,5 m en hauteur. Il reste où il était.
  expect(() => agent.placer(22, 8, 28)).toThrow('Placement refusé')
  expect(agent.position()).toEqual({ x, y, z })
  navigation.liberer()
})

test('chaque surface marquée est bornée en hauteur à son niveau : la fermer ne retire aucun polygone de l’autre niveau', async () => {
  const navigation = await creerNavigation(ARENE)
  const tous = navigation.polygones()
  for (const [nom, { niveau }] of Object.entries(LIAISONS)) {
    navigation.fermer(nom, true)
    const ouverts = new Set(navigation.polygones())
    const fermes = tous.filter((p) => !ouverts.has(p))
    expect(fermes.length, nom).toBeGreaterThan(0)
    // À son niveau, ou au bas de la rampe qui en part : à plus d'un mètre de l'autre niveau.
    for (const p of fermes) expect(Math.abs(p.y - niveau), `${nom}, polygone en (${p.x.toFixed(1)} ; ${p.y.toFixed(1)} ; ${p.z.toFixed(1)})`).toBeLessThan(ETAGE - 1)
    navigation.fermer(nom, false)
  }
  navigation.liberer()
})

test('chaque partie repart de surfaces ouvertes : une surface fermée par la partie précédente ne l’est plus', async () => {
  const avant = await creerNavigation(ARENE)
  const { place, rue } = ZONES as Record<string, Point>
  const direct = avant.chemin(place!, rue!)!
  avant.fermer('debouche', true)
  expect(avant.chemin(place!, rue!)!).toBeGreaterThan(direct + 1)
  avant.liberer()
  const apres = await creerNavigation(ARENE)
  expect(apres.chemin(place!, rue!)).toBeCloseTo(direct, 5)
  apres.liberer()
})

test('à la fin, le groupe de navigation est détruit : 2000 navigations créées et libérées ne font pas grossir la mémoire', async () => {
  // La mémoire de la bibliothèque (WebAssembly) se lit dans celle du processus des tests ; le projet n'a pas les types de Node.
  const memoire = () => (globalThis as unknown as { process: { memoryUsage(): { external: number } } }).process.memoryUsage().external
  for (let n = 0; n < 20; n++) (await creerNavigation(STAND_DE_TIR)).liberer()
  const avant = memoire()
  for (let n = 0; n < 2000; n++) (await creerNavigation(STAND_DE_TIR)).liberer()
  // Mesuré au ticket #16 : sans la destruction du groupe, la mémoire de la bibliothèque grossit ici de 411 Mo ; avec, de 0.
  expect((memoire() - avant) / 2 ** 20).toBeLessThan(50)
})
