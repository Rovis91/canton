// Où apparaissent les ennemis (#112) : un mur entre le joueur et eux, à plus de 20 m, derrière lui de préférence ; sinon ils attendent.
import { expect, test } from 'vitest'
import { AU_MOINS, ESSAIS_PAR_PAS, choisirPlace } from './apparition.ts'
import { garnir } from './caisses.ts'
import { distanceAuVolume, type Decor, type Pave, type Volume } from './decor.ts'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { GRILLE_VUE, creerEnnemis } from './ennemis.ts'
import { creerNavigation, type Point } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, SEISME, creerPartie, type Commandes, type Partie } from './partie.ts'
import { creerHasard, enPas } from './pas.ts'
import { creerPhysique } from './physique.ts'
import { XIGUAN } from './xiguan.ts'

const B = sansDegat(DIFFICULTES.B)
const en = (x: number, z: number, y = 0): Point => ({ x, y, z })
const oui = () => true
const non = () => false
type Regard = { x: number; z: number; lacet: number }
const loin = (j: Regard, p: { x: number; z: number }) => Math.hypot(p.x - j.x, p.z - j.z)
/** Devant (positif) ou derrière (négatif) le regard, en mètres. */
const devant = (j: Regard, p: { x: number; z: number }) => -Math.sin(j.lacet) * (p.x - j.x) - Math.cos(j.lacet) * (p.z - j.z)
const NORD = { x: 0, z: 0, lacet: 0 }

// --- La règle seule ---

test('parmi toutes les places, seules celles de derrière à plus de 20 m sortent, et toutes sortent ; à tirage égal, la même suite', () => {
  expect(AU_MOINS).toBe(20)
  const places = [-30, -21, -19, 0, 19, 21, 30].flatMap((x) => [-30, -21, -19, -1, 1, 19, 21, 30].map((z) => en(x, z)))
  for (const lacet of [0, 1, Math.PI / 2, 3, -2]) {
    const joueur = { ...NORD, lacet }
    const tirer = (graine: number) => {
      const hasard = creerHasard(graine)
      return Array.from({ length: 600 }, () => choisirPlace(places, joueur, hasard, oui, non)!)
    }
    const tirees = tirer(4)
    for (const p of tirees) expect([loin(joueur, p) > 20, devant(joueur, p) < 0]).toEqual([true, true])
    expect(new Set(tirees)).toEqual(new Set(places.filter((p) => loin(joueur, p) > 20 && devant(joueur, p) < 0)))
    expect(tirer(4)).toEqual(tirees)
    expect(tirer(5)).not.toEqual(tirees)
  }
})

test('derrière lui sans mur, une place ne sort jamais : la cachée de derrière, sinon la cachée de devant, sinon il attend', () => {
  const [decouvert, abri, devantLui] = [en(0, 25), en(5, 25), en(0, -25)]
  const cent = (...cachees: Point[]) => {
    const hasard = creerHasard(1)
    return new Set(Array.from({ length: 100 }, () => choisirPlace([decouvert, abri, devantLui], NORD, hasard, oui, (p) => !cachees.includes(p))))
  }
  expect(cent(abri, devantLui)).toEqual(new Set([abri]))
  expect(cent(devantLui)).toEqual(new Set([devantLui]))
  expect(cent()).toEqual(new Set([null]))
})

test('une place prise est laissée ; toutes prises derrière, ou aucune : une place cachée devant, jamais une vue ; sinon il attend, jamais à moins de 20 m', () => {
  const [derriere, autre, cachee, vue, pres] = [en(0, 25), en(5, 25), en(0, -25), en(9, -25), en(0, 19.9)]
  const places = [derriere, autre, cachee, vue, pres]
  const hasard = creerHasard(1)
  const cent = (libre: (p: Point) => boolean, parmi = places) => new Set(Array.from({ length: 100 }, () => choisirPlace(parmi, NORD, hasard, libre, (p) => p === vue)))
  expect(cent((p) => p !== derriere)).toEqual(new Set([autre]))
  expect(cent((p) => p !== derriere && p !== autre)).toEqual(new Set([cachee]))
  expect(cent((p) => p === pres || p === vue)).toEqual(new Set([null]))
  expect(cent(oui, [vue, pres])).toEqual(new Set([null]))
  expect(cent(oui, [])).toEqual(new Set([null]))
})

test('mille places autour de lui, toutes vues : la recherche s’étale, quelques-unes par pas, et la seule cachée finit par sortir', () => {
  const places = Array.from({ length: 1000 }, (_, i) => en(i / 100, i % 2 ? -30 : 30))
  let regardees = 0
  const hasard = creerHasard(2)
  let [pas, place] = [0, null as Point | null]
  for (; !place && pas < 5000; pas++) {
    regardees = 0
    place = choisirPlace(places, NORD, hasard, oui, (p) => (regardees++, p !== places[7]))
    expect(regardees).toBeLessThanOrEqual(2 * ESSAIS_PAR_PAS)
  }
  expect(place).toBe(places[7])
})

// --- Dans le quartier ---

test('les places couvrent tout le quartier, étages et escaliers compris ; un ennemi y tient debout, et peut rejoindre le joueur', async () => {
  const navigation = await creerNavigation(garnir(XIGUAN))
  const physique = await creerPhysique(garnir(XIGUAN).paves, XIGUAN.depart)
  const { places } = navigation
  const depart = en(XIGUAN.depart.x, XIGUAN.depart.z)
  // Chaque carré de 20 m du sol en a ; les étages aussi, aux quatre coins.
  for (let x = 0; x < 120; x += 20) for (let z = 0; z < 100; z += 20) expect(places.some((p) => p.x >= x && p.x < x + 20 && p.z >= z && p.z < z + 20), `carré ${x} ; ${z}`).toBe(true)
  for (const ouest of [true, false]) for (const nord of [true, false]) expect(places.filter((p) => p.y > 4 && p.x < 60 === ouest && p.z < 57 === nord).length, `étage ${ouest} ${nord}`).toBeGreaterThan(20)
  expect(places.filter((p) => p.y > 0.5 && p.y < 4).length).toBeGreaterThan(5)
  for (const [i, p] of places.entries()) {
    // Au-dessus des marches et des bordures, rien ne le touche ; le joueur, lui, est à son départ.
    // Large d'une brute, dans les deux sens.
    const brute = [[1.36, 1, 0.2], [0.2, 1, 1.36]].some((taille) => physique.encombre({ centre: [p.x, p.y + 1.3, p.z], taille: taille as [number, number, number] }))
    if (loin({ ...XIGUAN.depart, lacet: 0 }, p) > 2 && brute) expect.fail(`place dans un mur : ${JSON.stringify(p)}`)
    for (const b of Object.values(XIGUAN.bidons!)) if (Math.abs(b.centre[1] - p.y) < 1.5) expect(distanceAuVolume(p, b), JSON.stringify(p)).toBeGreaterThanOrEqual(0.7)
    if (i % 9 === 0) expect(navigation.chemin(p, depart), JSON.stringify(p)).not.toBeNull()
  }
  navigation.liberer()
  physique.liberer()
})

/** Où le joueur peut être : partout sur le sol des ennemis, au pied de chaque caisse, à chaque matériau, dans chaque recoin. */
const LIEUX = [...XIGUAN.robots!.recoins.map(({ ou }) => ou), ...Object.values(XIGUAN.caisses!).map(({ volume: { centre: [x, y, z] } }) => en(x, z, y - 0.3)), ...Object.values(XIGUAN.materiaux!).map(({ x, z, pieds }) => en(x, z, pieds))]

/** Les trois endroits où presque tout se voit (#112) : le milieu de la place du marché, le toit-terrasse, le quai au pied de la grue. */
const DECOUVERTS = [en(60, 97), en(55, 26, 4.5), en(XIGUAN.depart.x, XIGUAN.depart.z)]

test('de tous les coins du quartier et dans tous les sens : caché en entier par un mur, derrière lui aussi, à plus de 20 m ; toujours vite, et par un chemin complet', async () => {
  const navigation = await creerNavigation(garnir(XIGUAN))
  const physique = await creerPhysique(garnir(XIGUAN).paves, XIGUAN.depart)
  let rayons = 0
  const lancer = (...a: Parameters<typeof physique.lancerRayon>) => (rayons++, physique.lancerRayon(...a))
  const ennemis = creerEnnemis(navigation, lancer, creerHasard(3))
  // Le quartier réduit à ses murs, planchers et escaliers : ce qui cache là cache sans aide d'un meuble.
  const murs = await creerPhysique(garnir(XIGUAN).paves.filter(({ type }) => ['mur', 'sol', 'dalle', 'marche', 'rampe'].includes(type)), XIGUAN.depart)
  let [devantLui, etages] = [0, 0]
  for (const [i, lieu] of [...DECOUVERTS, ...LIEUX, ...navigation.places.filter((_, i) => i % 60 === 0)].entries())
    for (let sens = 0; sens < 8; sens++) {
      const joueur = { x: lieu.x, z: lieu.z, pieds: lieu.y, lacet: (sens * Math.PI) / 4 + i }
      const ou = `${JSON.stringify(joueur)}`
      let place = null
      // Une demi-seconde au plus, un dixième aux trois endroits découverts.
      for (let pas = 0; pas < (i < DECOUVERTS.length ? 6 : 30) && !place; pas++) {
        rayons = 0
        place = ennemis.placeLibre('goule', joueur)
        // Le coût d'un pas reste celui de quelques silhouettes, où que soit le joueur.
        expect(rayons, ou).toBeLessThanOrEqual(5 * GRILLE_VUE.length)
      }
      expect(place, ou).not.toBeNull()
      expect(loin(joueur, place!), ou).toBeGreaterThan(20)
      if (place!.pieds > 4) etages++
      if (devant(joueur, place!) >= 0) devantLui++
      // Où qu'il regarde, ses pieds, son buste et sa tête sont cachés : rayons lancés ici, sans passer par la règle.
      for (const haut of [0.2, 0.9, 1.7]) {
        const yeux = [joueur.x, joueur.pieds + HAUTEUR_YEUX, joueur.z] as const
        const v = [place!.x - yeux[0], place!.pieds + haut - yeux[1], place!.z - yeux[2]] as const
        const l = Math.hypot(...v)
        expect(murs.lancerRayon([...yeux], [v[0] / l, v[1] / l, v[2] / l], l), `${ou} vers ${JSON.stringify(place)}`).not.toBeNull()
      }
      const sol = navigation.sol(en(joueur.x, joueur.z, joueur.pieds), { x: 2, y: 1, z: 2 })
      if (sens === 0 && sol) expect(navigation.chemin(en(place!.x, place!.z, place!.pieds), sol), ou).not.toBeNull()
    }
  // Accroupi dans un trou de mur, ses yeux passent sous le linteau : ce qu'il voit de là compte aussi.
  for (const { x, z } of XIGUAN.trous!)
    for (let n = 0; n < 100; n++) {
      const p = ennemis.placeLibre('goule', { x, z, pieds: 0, yeux: 0.8, lacet: n })
      for (const haut of p ? [0.3, 0.9, 1.5] : []) {
        const v = [p!.x - x, p!.pieds + haut - 0.8, p!.z - z] as const
        const l = Math.hypot(...v)
        expect(murs.lancerRayon([x, 0.8, z], [v[0] / l, v[1] / l, v[2] / l], l), `trou ${x} ; ${z}`).not.toBeNull()
      }
    }
  // Les deux cas ont été vus : le dos à un bord du quartier, et le reste.
  expect(devantLui).toBeGreaterThan(5)
  expect(etages).toBeGreaterThan(20)
  murs.liberer()
  navigation.liberer()
  physique.liberer()
})

/** Fait avancer la partie et relève chaque ennemi au pas où il apparaît, avec le regard du joueur à ce pas. */
function naissances(partie: Partie, pas: number, commandes: (n: number) => Partial<Commandes>) {
  const nees: { id: number; type: string; x: number; z: number; pieds: number; joueur: Regard }[] = []
  const vus = new Set<number>()
  for (let n = 0; n < pas; n++) {
    const c = { ...COMMANDES_NEUTRES, ...commandes(n) }
    partie.avancer(c)
    const joueur = { x: partie.etat.joueur.x, z: partie.etat.joueur.z, lacet: c.lacet }
    for (const { id, type, x, z, pieds } of partie.etat.ennemis) if (!vus.has(id) && vus.add(id)) nees.push({ id, type, x, z, pieds, joueur })
  }
  return nees
}

test('une vague et son boss, le joueur qui marche en tournant sur la place : tous naissent à plus de 20 m, presque tous dans son dos, dispersés ; à graine égale, aux mêmes endroits', async () => {
  const jouer = async (graine: number) => {
    const difficulte = { ...B, vagues: [{ goules: 18, brutes: 4, cadence: 0.2, boss: true }] }
    const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte, depart: { x: 60, z: 60 }, graine })
    const nees = naissances(partie, 420 + enPas(SEISME), (n) => ({ ecourter: n < 31, avant: 1, lacet: n / 40 }))
    partie.liberer()
    return nees
  }
  const nees = await jouer(8)
  expect(nees).toHaveLength(23)
  expect(nees.filter((e) => e.type === 'boss')).toHaveLength(1)
  for (const e of nees) {
    // Un pas de marche de chacun entre le tirage et ce relevé.
    expect(loin(e.joueur, e), `${e.type} ${e.id}`).toBeGreaterThan(20 - 0.3)
  }
  expect(nees.filter((e) => devant(e.joueur, e) < 0.3).length).toBeGreaterThan(18)
  expect(new Set(nees.map((e) => `${Math.floor(e.x / 15)} ${Math.floor(e.z / 15)}`)).size).toBeGreaterThan(10)
  expect(await jouer(8)).toEqual(nees)
  expect(await jouer(9)).not.toEqual(nees)
})

// --- Replacement, attente, pièces posées ---

const SOL: Pave = { type: 'sol', centre: [0, -0.5, 0], taille: [80, 1, 80] }
const mur = (x: number, z: number, l: number, p: number): Pave => ({ type: 'mur', centre: [x, 2, z], taille: [l, 4, p] })
/** Un grand terrain nu et une cage de quatre murs sans porte ; deux longs murs, dont on fait le tour, derrière la cage et dans le dos du joueur. */
const [NORD_DU_TERRAIN, SUD_DU_TERRAIN] = [mur(0, -25, 70, 0.25), mur(0, 15, 70, 0.25)]
const CAGE: Decor = { paves: [SOL, mur(0, -12.1, 4.5, 0.25), mur(0, -7.9, 4.5, 0.25), mur(-2.1, -10, 0.25, 4.5), mur(2.1, -10, 0.25, 4.5), NORD_DU_TERRAIN, SUD_DU_TERRAIN], depart: { x: 0, z: 0 } }

test('un ennemi enfermé, le boss compris, est replacé par la même règle : à plus de 20 m, derrière le joueur et derrière un mur', async () => {
  for (const type of ['goule', 'boss'] as const)
    for (const lacet of [0, Math.PI]) {
      const partie = await creerPartie({ decor: CAGE, difficulte: B, ennemis: [{ type, x: 0, z: -10 }] })
      for (let n = 0; n < 1200 && !partie.etat.compteurs.replacements; n++) partie.avancer({ ...COMMANDES_NEUTRES, lacet })
      expect(partie.etat.compteurs.replacements, type).toBe(1)
      const [joueur, { z }] = [{ x: 0, z: 0, lacet }, partie.etat.ennemis[0]!]
      expect(loin(joueur, partie.etat.ennemis[0]!), type).toBeGreaterThan(20 - 0.3)
      expect(lacet ? z < -20 : z > 15, `${type} en z = ${z}`).toBe(true)
      partie.liberer()
    }
})

test('à découvert, personne n’apparaît, même dans son dos : la vague attend, entière ; un mur, et elle vient derrière', async () => {
  const jouer = async (paves: Pave[]) => {
    const partie = await creerPartie({ decor: { paves: [SOL, ...paves], depart: { x: 0, z: 0 } }, difficulte: { ...B, vagues: [{ goules: 5, brutes: 0, cadence: 0.1 }] } })
    const nees = naissances(partie, 200, (n) => ({ ecourter: n < 31 }))
    const { moment, restants } = partie.etat
    partie.liberer()
    return { nees, moment, restants }
  }
  expect(await jouer([])).toEqual({ nees: [], moment: 'vague', restants: 5 })
  const { nees } = await jouer([SUD_DU_TERRAIN])
  expect(nees).toHaveLength(5)
  for (const e of nees) expect(e.z).toBeGreaterThan(15)
})

test('ni étal, ni caisse, ni pilier, ni feuillage, ni barreaux, ni pièce posée ne tient lieu de mur ; un muret non plus pour qui se baisse derrière', async () => {
  const cherche = async (ecran: Pave[], pose: Volume[] = [], yeux = HAUTEUR_YEUX, y = 0) => {
    const decor: Decor = { paves: [{ ...SOL, centre: [0, y - 0.5, 0] }, ...ecran], depart: { x: 0, z: 0, pieds: y } }
    const physique = await creerPhysique(decor.paves, decor.depart)
    for (const piece of pose) for (const plein of [true, false]) physique.barricade(physique.ajouter(piece, plein), true)
    const navigation = await creerNavigation(decor)
    const ennemis = creerEnnemis(navigation, physique.lancerRayon, creerHasard(1))
    const places = Array.from({ length: 60 }, () => ennemis.placeLibre('goule', { x: 0, z: 0, pieds: y, lacet: 0, yeux }))
    navigation.liberer()
    physique.liberer()
    return places.filter(Boolean).length
  }
  const { centre, taille } = SUD_DU_TERRAIN
  expect(await cherche([SUD_DU_TERRAIN])).toBeGreaterThan(50)
  for (const type of ['etal', 'caisse', 'pilier', 'feuillage'] as const) expect(await cherche([{ type, centre, taille }]), type).toBe(0)
  expect(await cherche([{ type: 'garde-corps', centre, taille, ajoure: true }]), 'barreaux').toBe(0)
  expect(await cherche([], [{ centre, taille }]), 'pièce posée').toBe(0)
  // Le même mur à l'étage : ses fenêtres cassées laissent voir.
  expect(await cherche([{ type: 'mur', centre: [0, 6.5, 15], taille: [70, 4, 0.25] }], [], HAUTEUR_YEUX, 4.5), 'fenêtres').toBe(0)
  // Un muret de 1,2 m à un mètre de lui : baissé, il ne verrait personne ; il se relève, il les voit tous.
  expect(await cherche([{ type: 'mur', centre: [0, 0.6, 1], taille: [70, 1.2, 0.25] }], [], 0.9), 'muret').toBe(0)
})

test('personne n’apparaît sur une pièce posée, ni dans un autre ennemi', async () => {
  // Une seule bande de sol à plus de 20 m derrière lui, étroite : trois places, un mur sur celle du milieu.
  const navigation = await creerNavigation({ paves: [{ ...SOL, taille: [3, 1, 52] }], depart: { x: 0, z: 0 } })
  // Tout est caché derrière lui, tout se voit devant.
  const ennemis = creerEnnemis(navigation, (_, [, , z]) => (z > 0 ? 1 : null), creerHasard(1))
  const joueur = { x: 0, z: 0, pieds: 0, lacet: 0 }
  const possibles = () => new Set(Array.from({ length: 200 }, () => ennemis.placeLibre('goule', joueur)).map((p) => p && Math.round(p.z * 10) / 10))
  const toutes = possibles()
  expect(toutes.size).toBeGreaterThan(2)
  const [premiere, ...autres] = [...toutes].toSorted((a, b) => a! - b!) as number[]
  navigation.refaire({ piece: { centre: [0, 1, premiere!], taille: [3, 2, 0.5] } })
  navigation.fermer('piece', true)
  const restent = possibles()
  expect(restent.has(premiere!)).toBe(false)
  expect(restent.size).toBeGreaterThan(0)
  for (const z of autres) if (restent.has(z)) ennemis.ajouter('goule', { x: 0, z }, 100)
  // Tout est pris derrière ; devant, le terrain nu se voit.
  expect(possibles()).toEqual(new Set([null]))
  navigation.liberer()
})
