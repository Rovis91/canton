// Ticket #16 : les barricades, par l'interface de la partie. Critères de la spec E2 : C16, C17, C14 (avec barricade), C18,
// C22 (à travers une barricade), C25 (fin), C26, C27, C28.
// Les valeurs de sensation (prix, solidité, durée de pose, part de réparation, dégâts, vitesses, portées, durées du signal) se
// lisent dans le code : doubler la solidité d'une barricade ne fait échouer aucun de ces tests (C3).
import { expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import { ARTICLES, ATOUTS } from './achats.ts'
import { ARENE, EMPLACEMENTS, ETAGE, HAUTEUR_GARDE_CORPS, POINTS_D_ACHAT } from './arene.ts'
import { STAND_DE_TIR, distanceAuVolume, type Decor, type Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { PAS_SIGNAL, TYPES, coupSur, pasPourDetruire, type TypeEnnemi } from './ennemis.ts'
import { MAX_ENNEMIS, creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))

const { B } = DIFFICULTES
// L'échafaudeur ne contourne ni ne casse : il passe par-dessus (passages.test.ts).
const LES_TYPES = (Object.keys(TYPES) as TypeEnnemi[]).filter((type) => type !== 'echafaudeur' && type !== 'boss')
const PAS_DE_POSE = enPas(B.barricade.pose)
const NORD = 0
const SUD = Math.PI
const OUEST = Math.PI / 2
const auSol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const du = <T extends Evenement['type']>(partie: Partie, type: T) => partie.etat.evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type)
const emplacement = (partie: Partie, nom: string) => partie.etat.emplacements.find((e) => e.nom === nom)!
/** Le préréglage B avec de quoi payer, et au besoin une autre solidité : rien d'autre ne change. */
const riche = (solidite = B.barricade.solidite): Difficulte => ({ ...B, argentDeDepart: 10 * B.barricade.prix, barricade: { ...B.barricade, solidite } })
/** Vers ce point, en marchant. */
const vers = (partie: Partie, point: { x: number; z: number }) => ({ avant: 1, lacet: Math.atan2(partie.etat.joueur.x - point.x, partie.etat.joueur.z - point.z) })
/** Vise le centre du premier ennemi, en retranchant ce qu'il reste du recul. */
function viser(partie: Partie) {
  const { joueur, ennemis, arme } = partie.etat
  const e = ennemis[0]!
  return {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + TYPES[e.type].rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(joueur, e)) - (arme.recul * Math.PI) / 180,
  }
}

// --- Le décor de test : une salle coupée en deux par un mur nord-sud en x = 0 ---

const bloc = (type: Pave['type'], x: [number, number], y: [number, number], z: [number, number]): Pave => ({
  type,
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})

/**
 * Une salle de 16 m de large, coupée par un mur en x = 0. Dans ce mur, la porte de l'emplacement « porte », autour de z = 0,
 * et, si `detour` est donné, une seconde porte de 2 m, sans emplacement, autour de z = `detour` : plus elle est loin, plus le
 * détour est long. L'ennemi part à l'ouest, le joueur à l'est, chacun à 4 m de la porte.
 */
function salle({ detour, largeur = 4 }: { detour?: number; largeur?: number } = {}): Decor {
  const fond = detour === undefined ? 4 : Math.ceil((detour + 3) / 4) * 4
  const paves: Pave[] = []
  for (let x = -8; x < 8; x += 4) for (let z = -4; z < fond; z += 4) paves.push(bloc('sol', [x, x + 4], [-1, 0], [z, z + 4]))
  const mur = (x: [number, number], z: [number, number]) => paves.push(bloc('mur', x, [0, 4], z))
  mur([-9, -8], [-5, fond + 1])
  mur([8, 9], [-5, fond + 1])
  mur([-8, 8], [-5, -4])
  mur([-8, 8], [fond, fond + 1])
  mur([-0.2, 0.2], [-4, -largeur / 2])
  if (detour === undefined) mur([-0.2, 0.2], [largeur / 2, fond])
  else {
    mur([-0.2, 0.2], [largeur / 2, detour - 1])
    mur([-0.2, 0.2], [detour + 1, fond])
  }
  return {
    paves,
    depart: { x: 4, z: 0 },
    emplacements: { porte: { centre: [0, 1.5, 0], taille: [0.4, 3, largeur] } },
    // Comme dans l'arène : la demi-épaisseur de la barricade plus le rayon de la brute, de chaque côté.
    surfaces: { porte: { min: [-0.2 - TYPES.brute.rayon, -0.5, -largeur / 2], max: [0.2 + TYPES.brute.rayon, 2, largeur / 2] } },
  }
}
const SANS_DETOUR = salle()
const ENNEMI = { x: -4, z: 0 }
const JOUEUR_EST = { x: 4, y: 0, z: 0 }

/** Les secondes qu'un ennemi de ce type met, seul, à détruire une barricade du décor de cette solidité : lues dans le code. */
const tempsDeDestruction = (type: TypeEnnemi, solidite: number) => pasPourDetruire(solidite, coupSur(undefined, type, B.ennemis[type].degats)) * PAS
/** La place de la seconde porte pour un détour de cette longueur, à peu près : le trajet longe les deux montants. */
const porteDuDetour = (longueur: number) => 0.4 + Math.sqrt(Math.max(1, ((longueur - 1.6) / 2) ** 2 - 3.2 ** 2))
/** Les longueurs réelles du détour et de la percée dans ce décor, barricade posée. */
async function trajets(decor: Decor) {
  const navigation = await creerNavigation(decor)
  navigation.fermer('porte', true)
  const depart = { ...ENNEMI, y: 0 }
  const longueurs = { detour: navigation.chemin(depart, JOUEUR_EST), percee: navigation.chemin(depart, JOUEUR_EST, true)! }
  navigation.liberer()
  return longueurs
}

/** Joue jusqu'à ce que l'ennemi casse (un premier coup sur la barricade) ou contourne (il est passé à l'est du mur) ; dit lequel. */
function issue(partie: Partie, limite: number) {
  let auPlusLoin = 0
  for (let n = 0; n < limite; n++) {
    avancer(partie, 1)
    const e = partie.etat.ennemis[0]!
    auPlusLoin = Math.max(auPlusLoin, e.z)
    if (du(partie, 'frappe').length > 0) return { choix: 'casse', auPlusLoin, vise: e.vise }
    if (e.x > 1) return { choix: 'contourne', auPlusLoin, vise: e.vise }
  }
  return { choix: 'rien', auPlusLoin, vise: null }
}

// --- C16 : détour ou destruction ---

test.for(LES_TYPES.filter((type) => type !== 'brute'))('C16, %s : il contourne quand le temps du détour est inférieur ou égal à celui de la percée, et casse sinon ; seule la longueur du détour change', async (type) => {
  const vitesse = (B as Difficulte).ennemis[type].vitesse ?? TYPES[type].vitesse
  const casser = tempsDeDestruction(type, B.barricade.solidite)
  const { percee } = await trajets(SANS_DETOUR)
  // Le détour qui prend autant de temps que la percée ; l'essai court est à neuf dixièmes, l'essai long à onze.
  const egal = percee + casser * vitesse
  for (const [part, attendu] of [[0.9, 'contourne'], [1.1, 'casse']] as const) {
    const decor = salle({ detour: porteDuDetour(egal * part) })
    const longueurs = await trajets(decor)
    expect(longueurs.percee).toBeCloseTo(percee, 1)
    if (attendu === 'contourne') expect(longueurs.detour! / vitesse).toBeLessThanOrEqual(percee / vitesse + casser)
    else expect(longueurs.detour! / vitesse).toBeGreaterThan(percee / vitesse + casser)
    const partie = await creerPartie({ decor, difficulte: B, barricades: ['porte'], ennemis: [{ type, ...ENNEMI }] })
    const { choix, auPlusLoin, vise } = issue(partie, Math.ceil((longueurs.detour! / vitesse) * 60) + 300)
    expect(choix, `détour de ${longueurs.detour!.toFixed(1)} m`).toBe(attendu)
    expect(vise).toBe(attendu === 'casse' ? 'porte' : null)
    // Celui qui casse va droit à la barricade ; celui qui contourne ne lui retire rien.
    if (attendu === 'casse') expect(auPlusLoin).toBeLessThan(2)
    else expect(emplacement(partie, 'porte')).toMatchObject({ solidite: B.barricade.solidite, etat: 'intacte' })
    partie.liberer()
  }
})

test('S18 : la porte ouverte juste à côté, la goule contourne et la brute casse, une barricade comme une cloison du décor', async () => {
  const court = salle({ detour: 4 })
  const { detour, percee } = await trajets(court)
  expect(detour! - percee).toBeLessThan(6)
  for (const decor of [court, { ...court, cassables: { porte: 'cloison' } } satisfies Decor])
    for (const [type, attendu] of [['goule', 'contourne'], ['brute', 'casse']] as const) {
      const partie = await creerPartie({ decor, difficulte: B, barricades: 'cassables' in decor ? [] : ['porte'], ennemis: [{ type, ...ENNEMI }] })
      expect(issue(partie, 1200).choix, type).toBe(attendu)
      partie.liberer()
    }
})

test('S18 : une barricade posée devant un détour court, la goule la contourne et la brute la casse', async () => {
  const { emplacements: _, surfaces: __, ...court } = salle({ detour: 4, largeur: 3.2 })
  for (const [type, attendu] of [['goule', 'contourne'], ['brute', 'casse']] as const) {
    const vagues = [{ goules: +(type === 'goule'), brutes: +(type === 'brute'), cadence: 1 }]
    const partie = await creerPartie({ decor: { ...court, depart: { x: 3, z: 0 } }, difficulte: { ...B, vagues }, kits: 1 })
    arriverPar({ x: -6, z: 0, pieds: 0 })
    avancer(partie, 1, { apercu: { lacet: OUEST, ou: { x: 0, z: 0 } }, poser: true })
    expect(partie.etat.emplacements.map((e) => e.sorte)).toEqual(['barricade'])
    avancer(partie, 40, { ecourter: true })
    expect(issue(partie, 1200).choix, type).toBe(attendu)
    partie.liberer()
  }
})

test('posée par le joueur en travers du seul passage, une goule la frappe mais l’entame dix fois moins qu’une brute à dégâts égaux', async () => {
  const { emplacements: _, surfaces: __, ...ferme } = salle({ largeur: 3.2 })
  for (const [type, part] of [['goule', 0.1], ['brute', 1]] as const) {
    const vagues = [{ goules: +(type === 'goule'), brutes: +(type === 'brute'), cadence: 1 }]
    const partie = await creerPartie({ decor: { ...ferme, depart: { x: 3, z: 0 } }, difficulte: { ...B, vagues }, kits: 1 })
    arriverPar({ x: -6, z: 0, pieds: 0 })
    avancer(partie, 1, { apercu: { lacet: OUEST, ou: { x: 0, z: 0 } }, poser: true })
    avancer(partie, 40, { ecourter: true })
    expect(issue(partie, 1200).choix, type).toBe('casse')
    expect(B.barricade.solidite - partie.etat.emplacements[0]!.solidite, type).toBeCloseTo(B.ennemis[type].degats * part)
    partie.liberer()
  }
})

test('S18 : la brute arrive le long de la pièce où le joueur est collé, de son côté : elle va le frapper sans la casser', async () => {
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte: B, depart: { x: -(0.2 + RAYON_JOUEUR + 0.06), z: 1.6 }, barricades: ['porte'], ennemis: [{ type: 'brute', x: -0.8, z: -3 }] })
  for (let n = 0; n < 900 && partie.etat.compteurs.coupsRecus === 0; n++) avancer(partie, 1)
  expect([partie.etat.compteurs.coupsRecus, emplacement(partie, 'porte').solidite]).toEqual([1, B.barricade.solidite])
  partie.liberer()
})

// --- Les chemins ont un coût (#125) ---

test('la foule arrêtée alourdit le sol qu’elle tient : le détour voisin devient le moins cher, et redevient le second quand elle part', async () => {
  const navigation = await creerNavigation(salle({ detour: 6 }))
  const [de, vers] = [{ x: -4, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }]
  const passe = () => Math.max(...navigation.trajet(de, vers)!.map((p) => p.z))
  const avant = navigation.cout(de, vers)!
  expect(passe()).toBeLessThan(2)
  const bouchon = Array.from({ length: 12 }, (_, i) => ({ x: -0.6 + 0.4 * (i % 4), y: 0, z: -0.8 + 0.8 * Math.floor(i / 4) }))
  for (let n = 0; n < 6; n++) navigation.encombrer(bouchon)
  expect(navigation.cout(de, vers)!).toBeGreaterThan(avant + 2)
  expect(passe()).toBeGreaterThan(5)
  for (let n = 0; n < 12; n++) navigation.encombrer([])
  expect(navigation.cout(de, vers)!).toBeCloseTo(avant, 5)
  // Des morts partout : un pas y coûte deux fois plus.
  const morts = Array.from({ length: 1600 }, (_, i) => ({ x: -10 + 0.5 * (i % 40), y: 0, z: -10 + 0.5 * Math.floor(i / 40) }))
  navigation.encombrer([], morts)
  expect(navigation.cout(de, vers)! / avant).toBeGreaterThan(1.8)
  navigation.liberer()
})

test('une pièce refermée après le passage d’une foule garde son prix', async () => {
  const taille: [number, number, number] = [3, 3, 0.4]
  const mur = (x: number, l: number): Pave => ({ type: 'mur', centre: [x, 5, 0], taille: [l, 10, 0.4] })
  const navigation = await creerNavigation({ paves: [{ type: 'sol', centre: [3, -0.5, 0], taille: [10, 1, 20] }, mur(2, 1), mur(-1.75, 0.5), mur(6.75, 2.5)], depart: { x: 0, z: 6 } })
  navigation.refaire({ chere: { centre: [0, 1.5, 0], taille }, legere: { centre: [4, 1.5, 0], taille } })
  navigation.fermer('chere', false)
  for (let n = 0; n < 6; n++) navigation.encombrer(Array.from({ length: 8 }, (_, i) => ({ x: -1.2 + 0.35 * i, y: 0, z: 0 })))
  navigation.fermer('chere', true)
  for (let n = 0; n < 8; n++) {
    navigation.encombrer([])
    expect(navigation.percee({ x: 0, y: 0, z: -4 }, { x: 0, y: 0, z: 4 }, (nom) => (nom === 'chere' ? 300 : 5))!.fermees).toEqual(['legere'])
  }
  navigation.liberer()
})

test('pressées contre la barricade par celles de devant, celles qui attendent tapent dedans ; seule, une goule qui peut contourner n’y touche pas', async () => {
  const frappeurs = async (combien: number) => {
    const decor = salle({ detour: 5, largeur: 6 })
    // Le joueur dans la seconde porte : une seule goule l’atteint à la fois, les autres s’entassent derrière elle.
    const ennemis = Array.from({ length: combien }, (_, i) => ({ type: 'goule' as const, x: -1 - 0.9 * (i % 3), z: 4 - 0.9 * Math.floor(i / 3) }))
    const partie = await creerPartie({ decor, difficulte: { ...B, vie: 1e6 } as Difficulte, depart: { x: 0.6, z: 5 }, barricades: ['porte'], ennemis })
    const qui = new Set<number>()
    for (let n = 0; n < 1200; n++) {
      partie.etat.vie = 100
      avancer(partie, 1)
      for (const f of du(partie, 'frappe')) qui.add((f as { ennemi: number }).ennemi)
    }
    partie.liberer()
    return qui.size
  }
  expect(await frappeurs(1)).toBe(0)
  expect(await frappeurs(12)).toBeGreaterThan(0)
})

test('C16 : les deux cas se rejouent dans le même décor en changeant seulement la solidité de la barricade', async () => {
  const { vitesse } = B.ennemis.goule
  const { degats } = B.ennemis.goule
  const { percee } = await trajets(SANS_DETOUR)
  // Un détour aussi long en temps que la percée à travers la barricade du préréglage.
  const decor = salle({ detour: porteDuDetour(percee + tempsDeDestruction('goule', B.barricade.solidite) * vitesse) })
  const { detour } = await trajets(decor)
  // Fragile : un seul coup la détruit. Solide : quatre fois celle du préréglage.
  for (const [solidite, attendu] of [[degats, 'casse'], [4 * B.barricade.solidite, 'contourne']] as const) {
    const casser = percee / vitesse + tempsDeDestruction('goule', solidite)
    if (attendu === 'casse') expect(detour! / vitesse).toBeGreaterThan(casser)
    else expect(detour! / vitesse).toBeLessThanOrEqual(casser)
    const partie = await creerPartie({ decor, difficulte: riche(solidite), barricades: ['porte'], ennemis: [{ type: 'goule', ...ENNEMI }] })
    expect(issue(partie, Math.ceil((detour! / vitesse) * 60) + 300).choix, `solidité ${solidite}`).toBe(attendu)
    partie.liberer()
  }
})

test('C16 : sans détour possible, il casse, si solide que soit la barricade', async () => {
  expect((await trajets(SANS_DETOUR)).detour).toBeNull()
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte: riche(100 * B.barricade.solidite), barricades: ['porte'], ennemis: [{ type: 'goule', ...ENNEMI }] })
  expect(issue(partie, 600)).toMatchObject({ choix: 'casse', vise: 'porte' })
  partie.liberer()
})

// --- C17, C14 : le signal et le coup sur une barricade ---

// Le signal du dragon dure le double : temple.test.ts.
test.for(LES_TYPES.filter((type) => type !== 'dragon'))('C17, C14, %s : à portée de la barricade, sa teinte change pendant tout le signal avant chaque coup, le bord de l’écran reste éteint ; la barricade perd la solidité attendue, passe à abîmée à la moitié, tombe à zéro ; il ne la traverse pas debout, et passe une fois tombée', async (type) => {
  const { degats } = B.ennemis[type]
  // Quatre coups la détruisent : le deuxième tombe sur la moitié exacte.
  const solidite = 4 * degats
  // Le joueur est collé à la barricade, de l'autre côté : sans elle, il serait à portée de coup.
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte: riche(solidite), depart: { x: 0.2 + RAYON_JOUEUR + 0.06, z: 0 }, barricades: ['porte'], ennemis: [{ type, ...ENNEMI }] })
  const porte = () => emplacement(partie, 'porte')
  expect(porte()).toMatchObject({ nom: 'porte', solidite, etat: 'intacte', touche: false })
  let reste = solidite
  let signal = 0
  let coups = 0
  let auPlusPres = Infinity
  for (let n = 0; n < 3600 && porte().etat !== 'vide'; n++) {
    avancer(partie, 1)
    const e = partie.etat.ennemis[0]!
    const frappes = du(partie, 'frappe')
    if (frappes.length > 0) {
      // Le signal complet, sans interruption, juste avant le coup.
      expect(signal).toBe(PAS_SIGNAL)
      expect(frappes).toEqual([{ type: 'frappe', emplacement: 'porte', ennemi: e.id, degats }])
      reste = Math.max(0, reste - degats)
      coups++
      expect(porte()).toMatchObject({ nom: 'porte', solidite: reste, etat: reste <= 0 ? 'vide' : reste <= solidite / 2 ? 'abimee' : 'intacte', touche: true })
      expect(du(partie, 'chute')).toEqual(reste <= 0 ? [{ type: 'chute', emplacement: 'porte' }] : [])
    } else expect(porte().solidite).toBe(reste)
    signal = e.signal ? signal + 1 : 0
    if (e.signal) expect(e.vise).toBe('porte')
    // Tant qu'elle est debout : aucun signal pour le joueur, aucun coup, et l'ennemi reste de son côté.
    expect(partie.etat.signal).toBe(false)
    if (reste > 0) expect(e.x).toBeLessThan(-0.2 - TYPES.goule.rayon)
    auPlusPres = Math.min(auPlusPres, auSol(e, partie.etat.joueur))
  }
  expect(coups).toBe(Math.ceil(solidite / degats))
  expect(porte()).toMatchObject({ solidite: 0, etat: 'vide' })
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  // Il s'est arrêté devant elle, à portée de frappe d'elle, sans venir à portée de coup du joueur.
  expect(auPlusPres).toBeGreaterThan(TYPES[type].rayon + TYPES[type].portee)
  // Tombée, elle ne l'arrête plus. Le pêcheur lance son filet par le passage ouvert.
  if (type === 'pecheur') {
    for (let n = 0; n < 300 && !partie.etat.entrave; n++) avancer(partie, 1)
    expect(partie.etat.entrave).toBeGreaterThan(0)
    return partie.liberer()
  }
  // Les autres : il donne le signal au joueur, bord d'écran allumé, et le frappe.
  let allume = false
  for (let n = 0; n < 300 && partie.etat.compteurs.coupsRecus === 0; n++) {
    avancer(partie, 1)
    allume ||= partie.etat.signal && partie.etat.ennemis[0]!.vise === null
  }
  expect(allume).toBe(true)
  expect(partie.etat.compteurs.coupsRecus).toBe(1)
  partie.liberer()
})

test('C17, C18 : devant une porte étroite, un seul frappe et les autres attendent derrière lui sans être replacés ; aucun ne traverse la barricade debout ; elle tombée, tous passent', async () => {
  // Des coups qui laissent le joueur debout le temps que tous passent.
  const degats = 12
  // Assez solide pour tenir plus de deux fois les 5 s du replacement sous les coups de toutes les goules à la fois.
  const decor = salle({ largeur: 1.6 })
  const goules = [0, 1, 2, 3, 4].map((i) => ({ type: 'goule', x: -3 - i, z: 0 }) as const)
  const partie = await creerPartie({ decor, difficulte: { ...riche(60 * degats), ennemis: { ...B.ennemis, goule: { ...B.ennemis.goule, degats } } }, depart: { x: 6, z: 0 }, barricades: ['porte'], ennemis: goules })
  const signaux = new Map<number, number>()
  const places: { id: number; x: number; z: number }[][] = []
  let pas = 0
  for (; pas < 3600 && emplacement(partie, 'porte').etat !== 'vide'; pas++) {
    avancer(partie, 1)
    places.push(partie.etat.ennemis.map(({ id, x, z }) => ({ id, x, z })))
    for (const e of partie.etat.ennemis) {
      if (e.signal) signaux.set(e.id, (signaux.get(e.id) ?? 0) + 1)
      if (emplacement(partie, 'porte').etat !== 'vide') expect(e.x, `ennemi ${e.id}, pas ${pas}`).toBeLessThan(-0.2 - TYPES.goule.rayon)
    }
  }
  expect(emplacement(partie, 'porte').etat).toBe('vide')
  expect(pas).toBeGreaterThan(2 * 5 * 60)
  expect(partie.etat.ennemis).toHaveLength(5)
  // Certains ont frappé, d'autres ont attendu sans jamais donner de signal, immobiles pendant les 5 dernières secondes.
  const attente = partie.etat.ennemis.filter((e) => !signaux.has(e.id))
  expect(signaux.size).toBeGreaterThanOrEqual(1)
  expect(attente.length).toBeGreaterThanOrEqual(1)
  const ilYA5s = places.at(-300)!
  for (const e of attente) expect(auSol(e, ilYA5s.find((a) => a.id === e.id)!), `ennemi ${e.id}`).toBeLessThan(0.5)
  expect(partie.etat.compteurs.replacements).toBe(0)
  // Elle tombée, ceux qui attendaient passent.
  for (let n = 0; n < 900 && partie.etat.ennemis.some((e) => e.x < 1); n++) avancer(partie, 1)
  expect(partie.etat.ennemis.map((e) => e.x > 1)).toEqual([true, true, true, true, true])
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

// Le stand de tir, un enclos de quatre murets de 0,5 m qui retient la goule, et un emplacement dont la barricade se dresse à
// l'ouest de l'enclos, comme un écran : le montage du test « derrière un pavé » de ennemis.test.ts, l'écran étant une barricade.
const AVEC_ECRAN: Decor = {
  ...STAND_DE_TIR,
  paves: [
    ...STAND_DE_TIR.paves,
    { type: 'mur', centre: [8, 0.25, -7.6], taille: [3.4, 0.5, 0.2] },
    { type: 'mur', centre: [8, 0.25, -4.4], taille: [3.4, 0.5, 0.2] },
    { type: 'mur', centre: [6.4, 0.25, -6], taille: [0.2, 0.5, 3.4] },
    { type: 'mur', centre: [9.6, 0.25, -6], taille: [0.2, 0.5, 3.4] },
  ],
  emplacements: { ecran: { centre: [6.4, 2, -6.85], taille: [0.2, 3, 1.7] } },
  surfaces: { ecran: { min: [4.5, -0.5, -7.7], max: [6.2, 2, -6] } },
}

test('C14 : un ennemi séparé du joueur par une barricade debout, à portée de coup, ne lui donne aucun signal ; un joueur passé derrière elle avant la fin du signal ne reçoit pas le coup', async () => {
  for (const barricades of [[], ['ecran']]) {
    // Le joueur est derrière l'écran dès le départ, à portée de coup de la goule : 3 s sans signal ni coup, s'il est debout.
    const abrite = await creerPartie({ difficulte: B, decor: AVEC_ECRAN, depart: { x: 5.85, z: -7 }, barricades, ennemis: [{ type: 'goule', x: 7, z: -7 }] })
    let signaux = 0
    let aPortee = 0
    for (let n = 0; n < 180; n++) {
      avancer(abrite, 1)
      if (abrite.etat.signal) signaux++
      if (auSol(abrite.etat.ennemis[0]!, abrite.etat.joueur) <= TYPES.goule.rayon + TYPES.goule.portee) aPortee++
    }
    expect(aPortee).toBeGreaterThan(170)
    expect(signaux > 0).toBe(barricades.length === 0)
    expect(abrite.etat.compteurs.coupsRecus > 0).toBe(barricades.length === 0)
    abrite.liberer()
    const partie = await creerPartie({ difficulte: B, decor: AVEC_ECRAN, depart: { x: 5.65, z: -5.5 }, barricades, ennemis: [{ type: 'goule', x: 7, z: -5.5 }] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]).toMatchObject({ signal: true, vise: null })
    expect(partie.etat.signal).toBe(true)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { avant: pas <= 14 ? 1 : 0 })
    expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(TYPES.goule.rayon + TYPES.goule.frappe)
    expect(partie.etat.compteurs.coupsRecus).toBe(barricades.length === 0 ? 1 : 0)
    partie.liberer()
  }
})

// --- C22, C25 : balles et munitions lâchées ---

test('C22, C25 : une balle traverse une barricade debout et touche l’ennemi derrière ; la boîte de munitions qu’il lâche de l’autre côté y reste', async () => {
  // Le tirage rend toujours 0 : aucune dispersion, et chaque ennemi tué lâche une boîte.
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte: riche(100 * B.barricade.solidite), barricades: ['porte'], seconde: 'assaut', ennemis: [{ type: 'goule', ...ENNEMI }], hasard: () => 0 })
  avancer(partie, 1)
  const { vie } = partie.etat.ennemis[0]!
  // Le joueur, l'ennemi et la barricade sont alignés : la balle doit la traverser.
  expect(Math.abs(partie.etat.ennemis[0]!.z)).toBeLessThan(0.5)
  avancer(partie, 1, { ...viser(partie), tir: true })
  expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir', 'touche'])
  expect(partie.etat.ennemis[0]!).toMatchObject({ touche: true })
  expect(partie.etat.ennemis[0]!.vie).toBeLessThan(vie)
  for (let n = 0; n < 600 && partie.etat.compteurs.tues === 0; n++) avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
  expect(partie.etat.compteurs.tues).toBe(1)
  expect(partie.etat.boites).toHaveLength(1)
  const [boite] = partie.etat.boites
  expect(boite!.x).toBeLessThan(-0.2)
  // 5 s à pousser contre la barricade, droit sur la boîte : elle reste où elle est, et la barricade est toujours debout.
  for (let n = 0; n < 300; n++) avancer(partie, 1, vers(partie, boite!))
  expect(partie.etat.boites).toEqual([boite])
  expect(partie.etat.joueur.x).toBeGreaterThan(0.2 + RAYON_JOUEUR)
  expect(emplacement(partie, 'porte').etat).not.toBe('vide')
  partie.liberer()
})

// --- C18 : replacement ---

test.for([
  ['dans un coin', { x: 43.5, z: 39.5 }],
  ['en terrain libre', { x: 26, z: 26 }],
] as const)(`C18 : ${MAX_ENNEMIS} goules entourent 20 s un joueur immobile %s, aucune n’est replacée`, async ([, depart]) => {
  const goules = Array.from({ length: MAX_ENNEMIS }, (_, i) => ({ type: 'goule', x: 8 + (i % 5) * 2.4, z: 26 + Math.floor(i / 5) * 2.4 }) as const)
  const partie = await creerPartie({ decor: ARENE, difficulte: sansDegat(B), depart, ennemis: goules })
  avancer(partie, 1)
  // Les rangs arrière : au bout de 20 s, bien plus de goules en jeu qu'il n'y en a à portée de coup.
  let aPortee = MAX_ENNEMIS
  for (let n = 0; n < 20 * 60; n++) {
    avancer(partie, 1)
    aPortee = partie.etat.ennemis.filter((e) => auSol(e, partie.etat.joueur) <= TYPES.goule.rayon + TYPES.goule.portee).length
  }
  expect(aPortee).toBeGreaterThanOrEqual(2)
  expect(aPortee).toBeLessThan(MAX_ENNEMIS / 2)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('hors d’atteinte (E4) : quand le joueur quitte le maillage par une poutre, l’ennemi le suit au plus près, en bas, et le frappe à l’allonge', async () => {
  // Deux socles sans rampe et une poutre : le joueur part du premier (1,2 m, encore rattaché au sol par la navigation), saute
  // sur le second (2,4 m : hors du maillage) et s'éloigne de 8 m le long de la poutre.
  const decor: Decor = {
    ...STAND_DE_TIR,
    paves: [...STAND_DE_TIR.paves, bloc('estrade', [5.5, 6.5], [0, 1.2], [5.5, 6.5]), bloc('estrade', [5.2, 6.8], [0, 2.4], [3.9, 5.5]), bloc('estrade', [5.6, 6.4], [0, 2.4], [-4.5, 3.9])],
  }
  const partie = await creerPartie({ decor, depart: { x: 6, z: 6, pieds: 1.2 }, difficulte: sansDegat(B), ennemis: [{ type: 'goule', x: 10, z: 10 }] })
  avancer(partie, 10)
  for (let n = 0; n < 60 && partie.etat.joueur.z > 4.8; n++) avancer(partie, 1, { avant: 1, lacet: NORD, saut: true })
  for (let n = 0; n < 240 && partie.etat.joueur.z > -3.5; n++) avancer(partie, 1, { avant: 1, lacet: NORD })
  expect(partie.etat.joueur).toMatchObject({ auSol: true })
  expect(partie.etat.joueur.pieds).toBeCloseTo(2.4, 1)
  expect(partie.etat.joueur.z).toBeLessThan(-3.4)
  // À E2 l'ennemi restait au pied des socles, à 8 m : la poutre était un abri. Il vient maintenant sous elle et frappe.
  let allonge = false
  for (let n = 0; n < 600 && !allonge; n++) {
    avancer(partie, 1)
    allonge = partie.etat.evenements.some((e) => e.type === 'coup' && e.allonge)
  }
  expect(allonge).toBe(true)
  const [goule] = partie.etat.ennemis
  expect(goule!.pieds).toBeCloseTo(0, 1)
  expect(auSol(goule!, partie.etat.joueur)).toBeLessThan(2.5)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

// --- C26 : la pose ---

const DEVANT_LA_PORTE = { x: EMPLACEMENTS.porteSudOuest.centre[0], z: 18 }
const prixDePose = (difficulte: Difficulte, rabais = 0) => Math.round(difficulte.barricade.prix * (1 - rabais))

test.for(Object.entries(DIFFICULTES))('C26, préréglage %s : pendant l’intermède, à moins de 3 m, la touche tenue la durée de pose pose la barricade ; le prix part à la fin du geste, pas avant', async ([, reglage]) => {
  const difficulte = { ...reglage, argentDeDepart: 3 * reglage.barricade.prix }
  const pose = enPas(difficulte.barricade.pose)
  const partie = await creerPartie({ decor: ARENE, difficulte, depart: DEVANT_LA_PORTE })
  expect(partie.etat.moment).toBe('intermede')
  expect(partie.etat.emplacements).toEqual(Object.entries(EMPLACEMENTS).map(([nom, volume]) => ({ nom, volume, solidite: 0, etat: 'vide', touche: false })))
  expect(partie.etat.invite).toEqual({ emplacement: 'porteSudOuest', action: 'poser', prix: difficulte.barricade.prix, refus: null, geste: 0 })
  avancer(partie, pose - 1, { interagir: true })
  expect(partie.etat.invite).toMatchObject({ action: 'poser', geste: (pose - 1) / pose })
  expect(partie.etat.argent).toBe(difficulte.argentDeDepart)
  expect(emplacement(partie, 'porteSudOuest').etat).toBe('vide')
  avancer(partie, 1, { interagir: true })
  expect(du(partie, 'pose')).toEqual([{ type: 'pose', emplacement: 'porteSudOuest', prix: difficulte.barricade.prix }])
  expect(partie.etat.argent).toBe(difficulte.argentDeDepart - difficulte.barricade.prix)
  expect(emplacement(partie, 'porteSudOuest')).toMatchObject({ nom: 'porteSudOuest', solidite: difficulte.barricade.solidite, etat: 'intacte', touche: false })
  // Intacte, il n'y a plus rien à y faire : plus d'invite, et la touche encore tenue ne retire rien.
  expect(partie.etat.invite).toBeNull()
  avancer(partie, 2 * pose, { interagir: true })
  expect(partie.etat.argent).toBe(difficulte.argentDeDepart - difficulte.barricade.prix)
  expect(partie.etat.emplacements.filter((e) => e.etat !== 'vide')).toHaveLength(1)
  partie.liberer()
})

test('C26 : relâcher la touche, s’éloigner ou la fin de l’intermède annulent le geste sans rien retirer ; pendant la vague rien ne se pose', async () => {
  const partie = await creerPartie({ decor: ARENE, difficulte: riche(), depart: DEVANT_LA_PORTE })
  const { argent } = partie.etat
  // Relâcher, un seul pas : le geste repart de zéro.
  avancer(partie, PAS_DE_POSE - 1, { interagir: true })
  avancer(partie, 1)
  expect(partie.etat.invite).toMatchObject({ geste: 0 })
  avancer(partie, PAS_DE_POSE - 1, { interagir: true })
  expect(partie.etat).toMatchObject({ argent, invite: { geste: (PAS_DE_POSE - 1) / PAS_DE_POSE } })
  avancer(partie, 1)
  // S'éloigner, la touche toujours tenue : à plus de 3 m l'invite disparaît et le geste est perdu.
  for (let n = 0; n < PAS_DE_POSE; n++) avancer(partie, 1, { interagir: true, avant: 1, lacet: SUD })
  expect(partie.etat.joueur.z).toBeGreaterThan(EMPLACEMENTS.porteSudOuest.centre[2] + 3.2)
  expect(partie.etat.invite).toBeNull()
  expect(partie.etat).toMatchObject({ argent, moment: 'intermede' })
  // Revenu la touche toujours tenue : le geste est reparti de zéro, il en est à son premier pas quand l'invite revient.
  for (let n = 0; n < 600 && !partie.etat.invite; n++) avancer(partie, 1, { interagir: true, avant: 1, lacet: NORD })
  expect(partie.etat).toMatchObject({ argent, invite: { refus: null, geste: 1 / PAS_DE_POSE } })
  // Entré dans le volume, la touche toujours tenue : le refus annule le geste, qui repart de zéro à la sortie.
  for (let n = 0; n < 600 && partie.etat.invite?.refus !== 'dedans'; n++) avancer(partie, 1, { interagir: true, avant: 1, lacet: NORD })
  expect(partie.etat).toMatchObject({ argent, invite: { refus: 'dedans', geste: 0 } })
  for (let n = 0; n < 600 && partie.etat.invite?.refus !== null; n++) avancer(partie, 1, { interagir: true, avant: 1, lacet: SUD })
  expect(partie.etat).toMatchObject({ argent, invite: { refus: null, geste: 1 / PAS_DE_POSE } })
  avancer(partie, 1)
  // Revenu devant l'emplacement : la fin de l'intermède, écourté pendant le geste, l'annule.
  while (partie.etat.joueur.z > DEVANT_LA_PORTE.z) avancer(partie, 1, { avant: 1, lacet: NORD })
  expect(partie.etat.invite).toMatchObject({ refus: null, geste: 0 })
  for (let n = 0; n < PAS_DE_POSE && partie.etat.moment === 'intermede'; n++) avancer(partie, 1, { interagir: true, ecourter: true })
  expect(partie.etat.moment).toBe('vague')
  expect(partie.etat.invite).toEqual({ emplacement: 'porteSudOuest', action: 'poser', prix: B.barricade.prix, refus: 'vague', geste: 0 })
  // Pendant la vague, rien ne se pose.
  avancer(partie, 2 * PAS_DE_POSE, { interagir: true })
  expect(partie.etat).toMatchObject({ argent, moment: 'vague' })
  expect(partie.etat.emplacements.every((e) => e.etat === 'vide')).toBe(true)
  partie.liberer()
})

test('C26 : après une vague traversée la touche tenue, le geste repart de zéro', async () => {
  // Une première vague vide : l'intermède revient aussitôt, la touche n'ayant jamais été relâchée.
  const difficulte = { ...riche(), vagues: [{ ...B.vagues[0]!, goules: 0, brutes: 0 }, ...B.vagues.slice(1)] }
  const partie = await creerPartie({ decor: ARENE, difficulte, depart: DEVANT_LA_PORTE })
  const { argent } = partie.etat
  let tenus = 0
  for (; tenus < PAS_DE_POSE - 1 && du(partie, 'vague').length === 0; tenus++) avancer(partie, 1, { interagir: true, ecourter: true })
  expect(du(partie, 'vague')).toHaveLength(1)
  expect(tenus).toBeGreaterThan(2)
  for (let n = 0; n < 5 && partie.etat.invite?.refus !== null; n++) avancer(partie, 1, { interagir: true })
  expect(partie.etat).toMatchObject({ argent: argent + difficulte.prime, moment: 'intermede', invite: { refus: null, geste: 1 / PAS_DE_POSE } })
  partie.liberer()
})

test('C26 : le joueur debout dans le volume ne pose rien, et l’état le dit ; reculé hors du volume, il pose', async () => {
  const [, , z] = EMPLACEMENTS.porteSudOuest.centre
  const bord = z + EMPLACEMENTS.porteSudOuest.taille[2] / 2 + RAYON_JOUEUR
  for (const [depart, dedans] of [[z, true], [bord - 0.05, true], [bord + 0.1, false]] as const) {
    const partie = await creerPartie({ decor: ARENE, difficulte: riche(), depart: { x: DEVANT_LA_PORTE.x, z: depart } })
    expect(partie.etat.invite, `parti à z = ${depart}`).toMatchObject({ action: 'poser', refus: dedans ? 'dedans' : null })
    avancer(partie, 2 * PAS_DE_POSE, { interagir: true })
    expect(emplacement(partie, 'porteSudOuest').etat).toBe(dedans ? 'vide' : 'intacte')
    expect(partie.etat.argent).toBe(riche().argentDeDepart - (dedans ? 0 : B.barricade.prix))
    expect(partie.etat.compteurs.mursTraverses).toBe(0)
    // Posée au ras du joueur, elle ne le retient pas : il repart.
    if (!dedans) {
      avancer(partie, 30, { avant: 1, lacet: SUD })
      expect(partie.etat.joueur.z).toBeGreaterThan(depart + 2)
      expect(partie.etat.compteurs.mursTraverses).toBe(0)
    }
    partie.liberer()
  }
})

test('C26 : depuis le sol sous le pont, la barricade du pont ne se pose pas ; du pont, à la même distance, elle se pose', async () => {
  // À 1,3 m du volume, en plan, et à plus de 3 m de la porte est.
  const sousLePont = { x: 25.5, z: 15 }
  for (const pieds of [0, ETAGE]) {
    const partie = await creerPartie({ decor: ARENE, difficulte: riche(), depart: { ...sousLePont, pieds } })
    avancer(partie, 1)
    expect(partie.etat.joueur.pieds).toBeCloseTo(pieds, 1)
    if (pieds === 0) expect(partie.etat.invite).toBeNull()
    else expect(partie.etat.invite).toMatchObject({ emplacement: 'pont', action: 'poser', refus: null })
    avancer(partie, 2 * PAS_DE_POSE, { interagir: true })
    expect(partie.etat.emplacements.filter((e) => e.etat !== 'vide').map((e) => e.nom)).toEqual(pieds === 0 ? [] : ['pont'])
    partie.liberer()
  }
})

test('C26 : trop cher, rien ne se pose ; l’atout « Bricoleur » baisse le prix de la part du code', async () => {
  // De quoi payer l'atout, et la barricade au prix du bricoleur seulement.
  const { rabais } = ATOUTS.bricoleur
  expect(prixDePose(B, rabais)).toBeLessThan(B.barricade.prix)
  const difficulte = { ...B, argentDeDepart: B.prix.bricoleur + prixDePose(B, rabais) }
  const { x, z } = POINTS_D_ACHAT.infirmerie
  const partie = await creerPartie({ decor: ARENE, difficulte, depart: { x: x[0] + 1, z: z[1] - 1, pieds: ETAGE } })
  // De l'infirmerie au bout du pont, par la terrasse.
  const aller = (point: { x: number; z: number }) => {
    for (let n = 0; n < 600 && auSol(partie.etat.joueur, point) > 0.3; n++) avancer(partie, 1, vers(partie, point))
  }
  const allerAuPont = () => [{ x: 34, z: 14 }, { x: 25.5, z: 14 }].forEach(aller)
  // Sans l'atout : plein prix, trop cher une fois l'atout payé ; on l'achète d'abord, puis on y va.
  avancer(partie, 1, { acheter: ARTICLES.infirmerie.indexOf('bricoleur') })
  expect(partie.etat).toMatchObject({ rabais, argent: prixDePose(B, rabais) })
  allerAuPont()
  expect(partie.etat.invite).toEqual({ emplacement: 'pont', action: 'poser', prix: prixDePose(B, rabais), refus: null, geste: 0 })
  avancer(partie, PAS_DE_POSE, { interagir: true })
  expect(du(partie, 'pose')).toEqual([{ type: 'pose', emplacement: 'pont', prix: prixDePose(B, rabais) }])
  expect(partie.etat.argent).toBe(0)
  partie.liberer()
  // Le même argent sans acheter l'atout : la barricade plein prix se pose ; avec un sou de moins, l'invite dit « trop cher ».
  for (const manque of [0, 1]) {
    const pauvre = await creerPartie({ decor: ARENE, difficulte: { ...B, argentDeDepart: B.barricade.prix - manque }, depart: { x: 25.5, z: 14, pieds: ETAGE } })
    expect(pauvre.etat.invite).toMatchObject({ prix: B.barricade.prix, refus: manque ? 'tropCher' : null })
    avancer(pauvre, 2 * PAS_DE_POSE, { interagir: true })
    expect(pauvre.etat.argent).toBe(manque ? B.barricade.prix - 1 : 0)
    expect(emplacement(pauvre, 'pont').etat).toBe(manque ? 'vide' : 'intacte')
    pauvre.liberer()
  }
})

// --- C27 : la réparation ---

test('C27 : entamée puis abîmée, le même geste la remet intacte pour la part du prix du code ; détruite, elle se rachète plein prix', async () => {
  const { degats } = B.ennemis.goule
  // Huit coups pour la détruire : entamée au premier, abîmée au quatrième.
  const difficulte = riche(8 * degats)
  const { prix, partReparation, solidite } = difficulte.barricade
  const reparation = Math.round(prix * partReparation)
  expect(reparation).toBeLessThan(prix)
  // Le joueur est à 2 m de la barricade, hors de la vue de la goule qui la frappe de l'autre côté.
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte, depart: { x: 2.2, z: 1 }, barricades: ['porte'], ennemis: [{ type: 'goule', ...ENNEMI }] })
  const porte = () => emplacement(partie, 'porte')
  let argent = difficulte.argentDeDepart
  const jusqua = (fin: () => boolean, commandes: Partial<Commandes> = {}) => {
    for (let n = 0; n < 1800 && !fin(); n++) avancer(partie, 1, commandes)
    expect(fin()).toBe(true)
  }
  expect(partie.etat.invite).toBeNull()
  for (const etat of ['intacte', 'abimee'] as const) {
    // Entamée : elle a perdu de la solidité sans être abîmée. Abîmée : la moitié ou moins.
    jusqua(() => porte().solidite < solidite && porte().etat === etat)
    expect(porte().solidite <= solidite / 2).toBe(etat === 'abimee')
    // L'invite se lit au début du pas : celle du pas suivant voit le coup.
    avancer(partie, 1)
    expect(partie.etat.invite).toEqual({ emplacement: 'porte', action: 'reparer', prix: reparation, refus: null, geste: 0 })
    jusqua(() => du(partie, 'reparation').length > 0, { interagir: true })
    expect(du(partie, 'reparation')).toEqual([{ type: 'reparation', emplacement: 'porte', prix: reparation }])
    expect(partie.etat.argent).toBe((argent -= reparation))
    // Intacte de nouveau, au coup près que la goule a pu lui porter au même pas.
    expect([solidite, solidite - degats]).toContain(porte().solidite)
    expect(porte().etat).toBe('intacte')
  }
  // Détruite : l'emplacement est vide, et la barricade se rachète plein prix.
  jusqua(() => porte().etat === 'vide')
  avancer(partie, 1)
  expect(partie.etat.invite).toMatchObject({ emplacement: 'porte', action: 'poser', prix })
  jusqua(() => du(partie, 'pose').length > 0, { interagir: true })
  expect(du(partie, 'pose')).toEqual([{ type: 'pose', emplacement: 'porte', prix }])
  expect(partie.etat.argent).toBe(argent - prix)
  expect(porte()).toMatchObject({ solidite, etat: 'intacte' })
  partie.liberer()
})

// --- C28 : une barricade debout arrête le joueur ---

type Corps = { x: number; z: number; pieds: number }
/**
 * Ce qu'une barricade debout interdit au corps du joueur, d'un pas au suivant : être dans son volume, ou changer de côté dans
 * son cadre. Faire le tour par une autre porte ou sauter du pont par-dessus le garde-corps n'est pas la franchir.
 */
function franchie(nom: keyof typeof EMPLACEMENTS, avant: Corps, apres: Corps) {
  const volume = EMPLACEMENTS[nom]
  const { centre, taille } = volume
  const [bas, haut] = [centre[1] - taille[1] / 2, centre[1] + taille[1] / 2]
  if (apres.pieds >= haut || apres.pieds + HAUTEUR_JOUEUR <= bas) return false
  // L'axe mince est celui qu'elle barre.
  const [cote, long, large] = taille[0] < taille[2] ? ([(c: Corps) => c.x - centre[0], (c: Corps) => c.z - centre[2], taille[2]] as const) : ([(c: Corps) => c.z - centre[2], (c: Corps) => c.x - centre[0], taille[0]] as const)
  return distanceAuVolume(apres, volume) < RAYON_JOUEUR - 0.001 || (Math.abs(long(apres)) < large / 2 && Math.sign(cote(avant)) !== Math.sign(cote(apres)))
}

/** D'où le joueur pousse contre chaque barricade de l'arène, et vers où. */
const POUSSEES = [
  ['porteSudOuest', { x: 6, z: 18 }, NORD],
  ['porteEst', { x: 26, z: 10 }, OUEST],
  ['pont', { x: 26, z: 14, pieds: ETAGE }, OUEST],
] as const

test.for(POUSSEES)('C28, %s : 10 s de poussée au sprint puis 10 s de sauts répétés, en face et en biais : 0 mur traversé, le joueur ne passe pas', async ([nom, depart, lacet]) => {
  for (const biais of [0, 0.5, -0.5]) {
    const partie = await creerPartie({ decor: ARENE, depart, barricades: [nom], ennemis: [] })
    let auPlusPres = Infinity
    for (let n = 0; n < 1200; n++) {
      const avant = { ...partie.etat.joueur }
      avancer(partie, 1, { avant: 1, lacet: lacet + biais, sprint: true, saut: n >= 600 })
      expect(franchie(nom, avant, partie.etat.joueur), `biais ${biais}, pas ${n}`).toBe(false)
      auPlusPres = Math.min(auPlusPres, distanceAuVolume(partie.etat.joueur, EMPLACEMENTS[nom]))
    }
    // Il est venu buter contre elle, à l'écart que le corps garde avec tout obstacle.
    expect(auPlusPres).toBeLessThan(RAYON_JOUEUR + 0.06)
    expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
    // En face, il y est encore au bout des 20 s, du côté d'où il est parti.
    if (biais === 0) expect(auSol(partie.etat.joueur, depart)).toBeLessThan(2.5)
    partie.liberer()
  }
})

test('C28, pont : des sauts pris du dessus des deux garde-corps, à cinq endroits et sous trois angles, ne font pas passer la barricade', async () => {
  // Les garde-corps bordent le pont au nord (z = 12,1) et au sud (z = 15,9), jusqu'au ras de la barricade (x = 24,2).
  let sautes = 0
  for (const z of [12.1, 15.9])
    for (const x of [24.6, 25, 25.5, 26.2, 27])
      for (const biais of [0, 0.4, -0.4]) {
        const partie = await creerPartie({ decor: ARENE, depart: { x, z, pieds: ETAGE + HAUTEUR_GARDE_CORPS }, barricades: ['pont'], ennemis: [] })
        avancer(partie, 2)
        // Posé sur le garde-corps, un mètre au-dessus du pont.
        expect(partie.etat.joueur).toMatchObject({ auSol: true })
        expect(partie.etat.joueur.pieds).toBeCloseTo(ETAGE + HAUTEUR_GARDE_CORPS, 2)
        let plusHaut = 0
        for (let n = 0; n < 300; n++) {
          const avant = { ...partie.etat.joueur }
          avancer(partie, 1, { avant: 1, lacet: OUEST + biais, sprint: n % 2 === 0, saut: true })
          plusHaut = Math.max(plusHaut, partie.etat.joueur.pieds)
          expect(franchie('pont', avant, partie.etat.joueur), `parti de (${x} ; ${z}), biais ${biais}, pas ${n}`).toBe(false)
        }
        // Parti du garde-corps, il est monté plus haut qu'un saut pris du pont.
        if (plusHaut > ETAGE + HAUTEUR_GARDE_CORPS + DEPLACEMENT.saut - 0.1) sautes++
        expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
        partie.liberer()
      }
  expect(sautes).toBe(30)
})

test('C28 : tombée, la barricade ne gêne plus personne : le joueur passe la porte', async () => {
  const partie = await creerPartie({ decor: SANS_DETOUR, difficulte: riche(15 * B.ennemis.goule.degats), depart: { x: 3, z: 0 }, barricades: ['porte'], ennemis: [{ type: 'goule', ...ENNEMI }], hasard: () => 0 })
  // Debout, elle l'arrête.
  for (let n = 0; n < 120; n++) avancer(partie, 1, { avant: 1, lacet: OUEST })
  expect(partie.etat.joueur.x).toBeGreaterThan(0.2 + RAYON_JOUEUR)
  for (let n = 0; n < 3600 && emplacement(partie, 'porte').etat !== 'vide'; n++) avancer(partie, 1)
  expect(du(partie, 'chute')).toHaveLength(1)
  // La goule tuée, la voie est libre.
  for (let n = 0; n < 600 && partie.etat.compteurs.tues === 0; n++) avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
  expect(partie.etat.compteurs.tues).toBe(1)
  for (let n = 0; n < 240 && partie.etat.joueur.x > -3; n++) avancer(partie, 1, vers(partie, { x: -4, z: 0 }))
  expect(partie.etat.joueur.x).toBeLessThan(-3)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})
