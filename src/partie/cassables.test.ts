// Les objets cassables et les bidons explosifs (spec E4, « Objets cassables » : C27 à C30, C48), par l'interface de la partie.
// Les valeurs de sensation (solidités, mèche, rayon et dégâts du bidon) se lisent dans le code.
import { expect, test, vi } from 'vitest'
import { arriverPar, imposer } from './arrivees.ts'
import { ARMES } from './arme.ts'
import { garnir } from './caisses.ts'
import { distanceAuVolume, type Decor, type Pave } from './decor.ts'
import { DECORS } from './decors.ts'
import { sansDegat } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { mesurerJournaux } from './journal.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, PAS, creerPartie, type Commandes, type Evenement, type Partie } from './partie.ts'
import { enPas } from './pas.ts'
import { XIGUAN } from './xiguan.ts'

vi.mock('./apparition.ts', async (vrai) => imposer(await vrai()))

const { B } = DECORS.xiguan.difficultes
const [NORD, OUEST, EST] = [0, Math.PI / 2, -Math.PI / 2]
const PAS_DE_MECHE = enPas(B.bidon.meche)
const avancer = (partie: Partie, secondes: number, commandes: Partial<Commandes> = {}) => {
  for (let pas = 0; pas < Math.round(secondes / PAS); pas++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
/** Le pistolet tire coup par coup : un clic un pas sur deux, droit devant, la vue baissée de ce tangage. */
const tirer = (partie: Partie, secondes: number, tangage: number) => {
  for (let pas = 0; pas < Math.round(secondes / PAS); pas++) partie.avancer({ ...COMMANDES_NEUTRES, tir: pas % 2 === 0, tangage })
}
const du = <T extends Evenement['type']>(partie: Partie, type: T) => partie.etat.evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type)
const emplacement = (partie: Partie, nom: string) => partie.etat.emplacements.find((e) => e.nom === nom)!
const bidon = (partie: Partie, nom: string) => partie.etat.bidons.find((b) => b.nom === nom)!
/** Sans dispersion : chaque balle part où la vue regarde. */
const DROIT = { hasard: () => 0 }

// --- Dans le quartier : chaque cassable, à 3 m devant le joueur, et le point de l'autre côté ---

const CASSABLES = [
  ['tasDuQuai', 'tas', { x: 30, z: 16 }, NORD],
  ['tasDeLaPlace', 'tas', { x: 54, z: 100 }, OUEST],
  ['tasDeLaCour', 'tas', { x: 22, z: 74 }, NORD],
  ['tasDeLaRue', 'tas', { x: 80, z: 60 }, EST],
] as const
const versLAvant = (lacet: number) => ({ x: -Math.sin(lacet), z: -Math.cos(lacet) })
/** De combien le joueur a avancé depuis ce point, dans cette direction. */
const avancee = (partie: Partie, ici: { x: number; z: number }, lacet: number) => (partie.etat.joueur.x - ici.x) * versLAvant(lacet).x + (partie.etat.joueur.z - ici.z) * versLAvant(lacet).z

test('le quartier a quatre tas de caisses et son mobilier debout, et ses bidons posés ; une nouvelle partie les remet tous', async () => {
  const mobilier = Object.keys(XIGUAN.cassables!).filter((nom) => XIGUAN.cassables![nom] === 'mobilier')
  expect(Object.keys(XIGUAN.cassables!)).toEqual([...CASSABLES.map(([nom]) => nom), ...mobilier])
  expect(mobilier.length).toBeGreaterThan(20)
  for (const essai of [1, 2]) {
    const partie = await creerPartie({ decor: XIGUAN, ennemis: [] })
    for (const [nom, sorte] of [...CASSABLES, ...mobilier.map((nom) => [nom, 'mobilier'] as const)]) expect(emplacement(partie, nom), `${nom}, partie ${essai}`).toMatchObject({ cassable: sorte, etat: 'intacte', solidite: B.cassables[sorte] })
    expect(partie.etat.bidons.map((b) => b.etat)).toEqual(Object.keys(XIGUAN.bidons!).map(() => 'pose'))
    // Aucun emplacement fixe : le joueur pose ses barricades où il veut.
    expect(partie.etat.emplacements.filter((e) => !e.cassable)).toEqual([])
    // La première partie casse un tas et fait exploser un bidon : la seconde n'en garde rien.
    if (essai === 1) {
      const quai = await creerPartie({ decor: XIGUAN, depart: { x: 30, z: 16 }, ennemis: [], ...DROIT })
      tirer(quai, 4, -0.3)
      expect(emplacement(quai, 'tasDuQuai').etat).toBe('vide')
      quai.liberer()
    }
    partie.liberer()
  }
})

test.for(CASSABLES)('C27, %s : debout il arrête le joueur et une balle ; sous les balles il est abîmé puis détruit, et le joueur passe', async ([nom, sorte, ici, lacet]) => {
  const partie = await creerPartie({ decor: XIGUAN, depart: ici, ennemis: [], ...DROIT })
  // Le joueur marche droit dessus : il s'arrête contre lui, à moins de 3 m de son départ.
  avancer(partie, 2, { avant: 1, lacet })
  expect(avancee(partie, ici, lacet)).toBeLessThan(3)
  // Pas d'invite : on n'y pose ni n'y répare rien.
  expect(partie.etat.invite).toBeNull()
  // Une balle s'arrête sur lui et lui retire ses dégâts.
  const tangage = sorte === 'tas' ? -0.4 : 0
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, lacet, tangage })
  expect(emplacement(partie, nom)).toMatchObject({ solidite: B.cassables[sorte] - ARMES.pistolet.degats, touche: true })
  const [impact] = du(partie, 'impact')
  expect(Math.hypot(impact!.point[0] - partie.etat.joueur.x, impact!.point[2] - partie.etat.joueur.z)).toBeLessThan(1.2)
  // Sous les balles : abîmé à la moitié de sa solidité, puis détruit.
  const etats: string[] = []
  for (let pas = 0; pas < 8 / PAS && emplacement(partie, nom).etat !== 'vide'; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, tir: pas % 2 === 0, lacet, tangage })
    if (etats.at(-1) !== emplacement(partie, nom).etat) etats.push(emplacement(partie, nom).etat)
  }
  expect(etats).toEqual(['intacte', 'abimee', 'vide'])
  expect(du(partie, 'chute')).toEqual([{ type: 'chute', emplacement: nom }])
  // C30 : le journal de la vague le porte parmi les objets cassés, avec ce qui l'a cassé ; ce n'est pas une barricade détruite.
  expect(partie.etat.journal.vagues[0]).toMatchObject({ casses: [{ nom, cause: 'balle' }], detruites: [] })
  // Détruit, il a disparu : le joueur passe.
  avancer(partie, 2, { avant: 1, lacet })
  expect(avancee(partie, ici, lacet)).toBeGreaterThan(5)
  partie.liberer()
})

test('C27 : fermé aux ennemis tant qu’il est debout, chaque passage se rouvre à sa destruction sans régénérer le maillage', async () => {
  const navigation = await creerNavigation(XIGUAN)
  for (const [nom, , ici, lacet] of CASSABLES) {
    const de = { x: ici.x, y: 0, z: ici.z }
    const vers = { x: ici.x + 6 * versLAvant(lacet).x, y: 0, z: ici.z + 6 * versLAvant(lacet).z }
    navigation.fermer(nom, true)
    const ferme = navigation.chemin(de, vers)
    navigation.fermer(nom, false)
    const ouvert = navigation.chemin(de, vers)
    expect(ouvert, nom).toBeLessThan(6.5)
    expect(ferme ?? Infinity, nom).toBeGreaterThan(ouvert! + 0.5)
  }
  navigation.liberer()
})

test('C28 : le seul passage fermé par un tas, la goule le casse ; un autre passage tout près, elle fait le tour', async () => {
  const mur = (x: number, large: number): Pave => ({ type: 'mur', centre: [x, 2, 0], taille: [large, 4, 0.4] })
  const terrain = (murs: Pave[]): Decor => ({
    paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 20] }, ...murs],
    depart: { x: 0, z: 4 },
    emplacements: { tas: { centre: [0, 0.6, 0], taille: [2, 1.2, 2] } },
    cassables: { tas: 'tas' },
    surfaces: { tas: { min: [-1.7, -0.5, -1.7], max: [1.7, 2, 1.7] } },
  })
  const jouer = async (decor: Decor) => {
    const partie = await creerPartie({ decor, difficulte: B, ennemis: [{ type: 'goule', x: 0, z: -4 }] })
    let coup = false
    for (let pas = 0; pas < 40 / PAS && !coup && emplacement(partie, 'tas').etat !== 'vide'; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      coup = du(partie, 'coup').length > 0
    }
    const { etat } = emplacement(partie, 'tas')
    const { casses } = partie.etat.journal.vagues[0]!
    partie.liberer()
    return { coup, etat, casses }
  }
  expect(await jouer(terrain([mur(-5.5, 9), mur(5.5, 9)]))).toMatchObject({ etat: 'vide', casses: [{ nom: 'tas', cause: 'ennemi' }] })
  expect(await jouer(terrain([mur(-5.5, 9), mur(7, 6)]))).toMatchObject({ coup: true, etat: 'intacte', casses: [] })
})

test('C30 : un cassable détruit ne revient pas à l’intermède suivant', async () => {
  // La vague 1 est vide : finie au pas où elle commence.
  const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: { ...B, vagues: [{ goules: 0, brutes: 0, cadence: 1 }, ...B.vagues] }, depart: { x: 30, z: 16 }, ...DROIT })
  tirer(partie, 4, -0.3)
  expect(emplacement(partie, 'tasDuQuai').etat).toBe('vide')
  avancer(partie, 0.6, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede' })
  expect(emplacement(partie, 'tasDuQuai')).toMatchObject({ etat: 'vide', solidite: 0 })
  expect(partie.etat.journal.vagues.map((v) => v.casses)).toEqual([[{ nom: 'tasDuQuai', cause: 'balle' }], []])
  partie.liberer()
})

test.for(Object.entries(XIGUAN.bidons!))('C48, %s : en terrain ouvert, de quoi passer pour une brute tout autour, et les ennemis en font le tour ; chaque cassable est sur leur sol', { timeout: 60_000 }, async ([nom, { centre: [x, , z], taille }]) => {
  const navigation = await creerNavigation(garnir(XIGUAN))
  const pres = { x: 0.05, y: 0.5, z: 0.05 }
  // Rien d'autre que le sol sous lui et autour de lui.
  const libre = taille[0] + 4 * TYPES.brute.rayon
  const dedans = XIGUAN.paves.filter((p) => p.centre[1] + p.taille[1] / 2 > 0.01 && p.centre[1] - p.taille[1] / 2 < 2.2 && Math.abs(x - p.centre[0]) < (p.taille[0] + libre) / 2 && Math.abs(z - p.centre[2]) < (p.taille[2] + libre) / 2)
  expect(dedans, nom).toEqual([])
  for (let k = 0; k < 16; k++) {
    const [sin, cos] = [Math.sin((k * Math.PI) / 8), Math.cos((k * Math.PI) / 8)]
    expect(navigation.sol({ x: x + 0.5 * sin, y: 0, z: z + 0.5 * cos }, pres), nom).toBeNull()
    expect(navigation.sol({ x: x + 1.7 * sin, y: 0, z: z + 1.7 * cos }, pres), nom).not.toBeNull()
    const tout_droit = 5, tour = navigation.chemin({ x: x - 2.5 * sin, y: 0, z: z - 2.5 * cos }, { x: x + 2.5 * sin, y: 0, z: z + 2.5 * cos })!
    expect(tour, nom).toBeGreaterThan(tout_droit)
    expect(tour, nom).toBeLessThan(tout_droit + 1.5)
  }
  // Personne ne naît contre lui, même la brute, et une pièce posée contre lui ou dessus ne rend pas son sol.
  expect(Math.min(...navigation.places.filter((p) => p.y < 1).map((p) => distanceAuVolume(p, XIGUAN.bidons![nom]!))), nom).toBeGreaterThanOrEqual(TYPES.brute.rayon - 0.05)
  for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) for (const lacet of [0, Math.PI / 4, Math.PI / 2]) {
    navigation.refaire({ piece: { centre: [x + dx, 1.5, z + dz], taille: [3, 3, 0.4], lacet } })
    for (let k = 0; k < 16; k++) expect(navigation.sol({ x: x + 0.5 * Math.sin((k * Math.PI) / 8), y: 0, z: z + 0.5 * Math.cos((k * Math.PI) / 8) }, pres), `${nom}, pièce en ${dx} ${dz}, ${lacet}`).toBeNull()
  }
  navigation.refaire({})
  for (const [tas] of CASSABLES) {
    const [a, , c] = XIGUAN.emplacements![tas]!.centre
    expect(navigation.sol({ x: a, y: 0, z: c }, { x: 0.3, y: 0.5, z: 0.3 }), tas).not.toBeNull()
  }
  navigation.liberer()
})

test('dans le quartier, goules et brutes lancées droit sur un bidon le contournent sans s’arrêter, debout ou explosé, et rejoignent le joueur', async () => {
  for (const [nom, { centre: [x, , z] }] of Object.entries(XIGUAN.bidons!)) for (const explose of [false, true]) {
    // Le joueur d'un côté, les ennemis de l'autre, le bidon entre eux.
    // La rue de l'auberge n'a que 10 m de large : là, ils viennent dans sa longueur.
    const la = (loin: number, cote: number) => (nom === 'bidonDeLaRue' ? { x: x + cote, z: z + loin } : { x: x + loin, z: z + cote })
    const partie = await creerPartie({ decor: XIGUAN, depart: la(-6, 0), ennemis: [{ type: 'goule', ...la(6, 0) }, { type: 'brute', ...la(8, 0.5) }, { type: 'goule', ...la(7.5, -1) }], ...DROIT })
    if (explose) partie.etat.bidons.find((b) => b.nom === nom)!.etat = 'explose'
    const arrives = new Set<number>()
    for (let pas = 0; pas < 60 * 15 && arrives.size < 3; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      partie.etat.vie = 100
      for (const e of partie.etat.ennemis) {
        expect(distanceAuVolume(e, XIGUAN.bidons![nom]!), `${nom}, ${e.type} dans le bidon`).toBeGreaterThan(0.3)
        if (Math.hypot(e.x - partie.etat.joueur.x, e.z - partie.etat.joueur.z) < 2.5) arrives.add(e.id)
      }
    }
    expect(arrives.size, `${nom}, explosé : ${explose}`).toBe(3)
    partie.liberer()
  }
})

test.each(['echafaudeur', 'chien'] as const)('%s : il fait aussi le tour des bidons, d’où qu’il vienne, sans grimper ni traverser', async (type) => {
  for (const [nom, { centre: [x, , z] }] of Object.entries(XIGUAN.bidons!)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 5 * dx, z: z - 5 * dz }, ennemis: [{ type, x: x + 5 * dx, z: z + 5 * dz }], ...DROIT })
    let pres = false
    for (let pas = 0; pas < 60 * 15 && !pres; pas++) {
      partie.avancer(COMMANDES_NEUTRES)
      partie.etat.vie = 100
      const e = partie.etat.ennemis[0]!
      expect(distanceAuVolume(e, XIGUAN.bidons![nom]!), `${nom}, depuis ${dx} ${dz}`).toBeGreaterThan(0.3)
      pres = Math.hypot(e.x - partie.etat.joueur.x, e.z - partie.etat.joueur.z) < 2.5
    }
    expect(pres, `${nom}, depuis ${dx} ${dz}`).toBe(true)
    partie.liberer()
  }
}, 60_000)

test('dans le quartier, une balle allume le bidon de la rue de l’auberge : il explose une seconde plus tard et ne revient pas', async () => {
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: 81, z: 80 }, ennemis: [], ...DROIT })
  const [x, , z] = XIGUAN.bidons!.bidonDeLaRue!.centre
  const j = partie.etat.joueur
  const viser = { lacet: Math.atan2(j.x - x, j.z - z), tangage: Math.atan2(0.45 - HAUTEUR_YEUX, Math.hypot(j.x - x, j.z - z)) }
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, ...viser })
  expect(bidon(partie, 'bidonDeLaRue').etat).toBe('allume')
  avancer(partie, 2)
  expect(bidon(partie, 'bidonDeLaRue').etat).toBe('explose')
  expect(partie.etat.bidons.filter((b) => b.etat === 'pose')).toHaveLength(Object.keys(XIGUAN.bidons!).length - 1)
  // À 14 m, le joueur n'a rien ; il passe là où le bidon se tenait.
  expect(partie.etat.vie).toBe(100)
  expect(partie.etat.journal.vagues[0]!.casses).toEqual([{ nom: 'bidonDeLaRue', cause: 'balle' }])
  partie.liberer()
})

// --- Un terrain de test : une salle de 24 m sur 16, un bout de mur nord-sud en x = 0, de z = −8 à z = −1 ---

const bloc = (type: Pave['type'], x: [number, number], y: [number, number], z: [number, number]): Pave => ({
  type,
  centre: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  taille: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
})
/**
 * Le bidon A en (2 ; 0), le bidon B à 3,5 m au nord de A, un tas de caisses à 3,5 m au sud, une barricade à 3,4 m à l'est, tous
 * en vue de A ; un second tas derrière le bout de mur, à moins de 5 m de A.
 */
const TERRAIN: Decor = {
  paves: [
    ...[-12, -8, -4, 0, 4, 8].flatMap((x) => [-8, -4, 0, 4].map((z) => bloc('sol', [x, x + 4], [-1, 0], [z, z + 4]))),
    bloc('mur', [-13, -12], [0, 4], [-9, 9]),
    bloc('mur', [12, 13], [0, 4], [-9, 9]),
    bloc('mur', [-12, 12], [0, 4], [-9, -8]),
    bloc('mur', [-12, 12], [0, 4], [8, 9]),
    bloc('mur', [-0.2, 0.2], [0, 4], [-8, -1]),
  ],
  depart: { x: -6, z: 0 },
  bidons: { A: { centre: [2, 0.45, 0], taille: [0.6, 0.9, 0.6] }, B: { centre: [2, 0.45, -3.5], taille: [0.6, 0.9, 0.6] } },
  emplacements: {
    tas: { centre: [2, 0.6, 3.5], taille: [2, 1.2, 2] },
    planches: { centre: [6, 1.5, 3], taille: [0.4, 3, 2] },
    abrite: { centre: [-2.5, 0.6, -4], taille: [2, 1.2, 2] },
  },
  cassables: { tas: 'tas', abrite: 'tas' },
  surfaces: {
    tas: { min: [0.3, -0.5, 1.8], max: [3.7, 2, 5.2] },
    planches: { min: [5.1, -0.5, 2], max: [6.9, 2, 4] },
    abrite: { min: [-4.2, -0.5, -5.7], max: [-0.8, 2, -2.3] },
  },
}
/** Depuis le départ, la visée du milieu d'un bidon. */
const surLeBidon = (partie: Partie, nom: 'A' | 'B') => {
  const [x, y, z] = TERRAIN.bidons![nom]!.centre
  const j = partie.etat.joueur
  return { lacet: Math.atan2(j.x - x, j.z - z), tangage: Math.atan2(y - (j.pieds + HAUTEUR_YEUX), Math.hypot(j.x - x, j.z - z)) }
}

test('de loin, une balle qui frôle un bidon l’allume ; à bout portant ou loin de lui, non', async () => {
  const [bx, by, bz] = XIGUAN.bidons!.bidonDeLaPlace!.centre
  for (const [loin, ecart, attendu] of [[18, 0.9, true], [18, 2.2, false], [3, 0.9, false]] as const) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: B, ennemis: [], ouvert: true, depart: { x: bx, z: bz + loin } })
    partie.avancer(COMMANDES_NEUTRES)
    const { x, z, pieds, yeux } = partie.etat.joueur
    partie.avancer({ ...COMMANDES_NEUTRES, viser: true, tir: true, lacet: Math.atan2(x - bx, z - bz) + Math.atan2(ecart, loin), tangage: Math.atan2(by - pieds - yeux, loin) })
    expect(partie.etat.bidons.find((b) => b.nom === 'bidonDeLaPlace')!.etat === 'allume', `${loin} m, à ${ecart} m`).toBe(attendu)
    partie.liberer()
  }
})

test('C29 : un bidon touché donne son signal une seconde entière, puis explose ; une autre balle ne change rien', async () => {
  const partie = await creerPartie({ decor: TERRAIN, difficulte: B, ennemis: [], ...DROIT })
  expect(partie.etat.bidons).toEqual([expect.objectContaining({ nom: 'A', x: 2, z: 0, pieds: 0, etat: 'pose' }), expect.objectContaining({ nom: 'B', etat: 'pose' })])
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(partie, 'A') })
  expect(du(partie, 'allumage')).toEqual([{ type: 'allumage', bidon: 'A' }])
  // L'état le montre allumé pendant toute la mèche, celui-ci compris, avant le moindre dégât.
  for (let pas = 1; pas < PAS_DE_MECHE; pas++) {
    expect(bidon(partie, 'A').etat, `pas ${pas}`).toBe('allume')
    partie.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(partie, 'A') })
    expect(du(partie, 'explosion')).toEqual([])
    expect(du(partie, 'allumage')).toEqual([])
  }
  expect(bidon(partie, 'A').etat).toBe('allume')
  expect(emplacement(partie, 'tas').solidite).toBe(B.cassables.tas)
  partie.avancer(COMMANDES_NEUTRES)
  expect(bidon(partie, 'A').etat).toBe('explose')
  expect(du(partie, 'explosion')).toEqual([{ type: 'explosion', bidon: 'A', point: [2, expect.closeTo(0.95), 0], rayon: B.bidon.rayon, degats: 0 }])
  // Le joueur, à 8 m, n'a rien.
  expect(partie.etat.vie).toBe(100)
  partie.liberer()
})

test('C29 : l’explosion blesse cassable et barricade en vue dans son rayon, rien derrière un mur, et allume le bidon voisin', async () => {
  const partie = await creerPartie({ decor: TERRAIN, difficulte: B, ennemis: [], barricades: ['planches'], ...DROIT })
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(partie, 'A') })
  avancer(partie, B.bidon.meche)
  expect(bidon(partie, 'A').etat).toBe('explose')
  expect(emplacement(partie, 'tas')).toMatchObject({ solidite: B.cassables.tas - B.bidon.degats, etat: 'abimee', touche: true })
  expect(emplacement(partie, 'planches').solidite).toBe(B.barricade.solidite - B.bidon.degats)
  // Derrière le bout de mur, à moins de 5 m : intact.
  expect(emplacement(partie, 'abrite').solidite).toBe(B.cassables.tas)
  // Le voisin s'allume à l'explosion, et explose à son tour une seconde plus tard (le tas, à 6 m de B, n'en reçoit rien).
  expect(bidon(partie, 'B').etat).toBe('allume')
  avancer(partie, B.bidon.meche - PAS)
  expect(bidon(partie, 'B').etat).toBe('allume')
  partie.avancer(COMMANDES_NEUTRES)
  expect(bidon(partie, 'B').etat).toBe('explose')
  expect(partie.etat.journal.vagues[0]!.casses).toEqual([
    { nom: 'A', cause: 'balle' },
    { nom: 'B', cause: 'explosion' },
  ])
  partie.liberer()
})

test('C29 : l’explosion tue la goule et entame la brute à sa portée, blesse le joueur en vue, épargne celui que le mur abrite ; aucun dégât sans signal', async () => {
  // Le joueur tire de 3 m, à découvert, puis ne bouge pas : la goule et la brute viennent à lui en longeant le bidon.
  const expose = await creerPartie({ decor: TERRAIN, difficulte: sansDegat(B), depart: { x: -1.2, z: 0 }, ennemis: [{ type: 'brute', x: 3.5, z: -0.8 }, { type: 'goule', x: 4.5, z: 0.8 }], ...DROIT })
  expose.avancer(COMMANDES_NEUTRES)
  expose.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(expose, 'A') })
  expect(bidon(expose, 'A').etat).toBe('allume')
  const argent = expose.etat.argent
  avancer(expose, B.bidon.meche - PAS)
  const goule = expose.etat.ennemis.find((e) => e.type === 'goule')!
  expose.avancer(COMMANDES_NEUTRES)
  expect(du(expose, 'explosion')).toEqual([expect.objectContaining({ bidon: 'A', degats: B.bidon.degats })])
  expect(expose.etat.vie).toBe(100 - B.bidon.degats)
  expect(expose.etat.compteurs.tues).toBe(1)
  // Sa mort est dite au pas de l'explosion, avec sa cause : l'animation et le râle partent de là.
  // La goule est le second ennemi posé (id 1) : son id et le point de ses pieds, à un pas près, pas ceux d'un autre.
  const morts = du(expose, 'mort') as Extract<Evenement, { type: 'mort' }>[]
  expect(morts).toEqual([{ type: 'mort', ennemi: 1, sorte: 'goule', point: [expect.any(Number), 0, expect.any(Number)], cause: 'explosion', zone: null, direction: expect.any(Array) }])
  // Le souffle la pousse loin du bidon.
  const [bx, , bz] = (du(expose, 'explosion')[0] as Extract<Evenement, { type: 'explosion' }>).point
  expect((goule.x - bx) * morts[0]!.direction[0] + (goule.z - bz) * morts[0]!.direction[2]).toBeGreaterThan(0)
  expect(Math.hypot(morts[0]!.point[0] - goule.x, morts[0]!.point[2] - goule.z)).toBeLessThan(0.1)
  expect(expose.etat.argent).toBe(argent + B.ennemis.goule.gain)
  expect(expose.etat.ennemis).toEqual([expect.objectContaining({ type: 'brute', vie: B.ennemis.brute.vie - B.bidon.degats, touche: true })])
  // Le journal porte le dégât avec la mèche entière pour signal : rien « sans signal » (GDD § 6, bidons compris).
  expect(expose.etat.journal.vagues[0]!.degats).toContainEqual({ points: B.bidon.degats, signal: PAS_DE_MECHE })
  expect(mesurerJournaux([expose.etat.journal]).degatsSansSignal).toBe(0)
  expose.liberer()

  // Le même tir, puis le joueur recule derrière le bout de mur : à moins de 5 m du bidon, il n'a rien.
  const abrite = await creerPartie({ decor: TERRAIN, difficulte: B, depart: { x: -1.2, z: 0 }, ennemis: [], ...DROIT })
  abrite.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(abrite, 'A') })
  for (let pas = 1; pas < PAS_DE_MECHE; pas++) abrite.avancer({ ...COMMANDES_NEUTRES, avant: abrite.etat.joueur.z > -3 ? 1 : 0, lacet: NORD })
  const { x, z, pieds } = abrite.etat.joueur
  expect(Math.hypot(x - 2, pieds + TYPES.goule.hauteur / 2 - 0.95, z)).toBeLessThan(B.bidon.rayon)
  abrite.avancer(COMMANDES_NEUTRES)
  expect(du(abrite, 'explosion')).toEqual([expect.objectContaining({ degats: 0 })])
  expect(abrite.etat.vie).toBe(100)
  abrite.liberer()
})

// --- Ajouts de la relecture du ticket #52 ---
test('C30 : un cassable soufflé par un bidon entre au journal avec la cause « explosion »', async () => {
  // Le tas devient une cloison fine (60) : le souffle de A (80) la fait tomber d'un coup.
  const partie = await creerPartie({ decor: { ...TERRAIN, cassables: { ...TERRAIN.cassables, tas: 'cloison' } }, difficulte: B, ennemis: [], ...DROIT })
  partie.avancer({ ...COMMANDES_NEUTRES, tir: true, ...surLeBidon(partie, 'A') })
  avancer(partie, B.bidon.meche)
  expect(emplacement(partie, 'tas').etat).toBe('vide')
  expect(du(partie, 'chute')).toEqual([{ type: 'chute', emplacement: 'tas' }])
  expect(partie.etat.journal.vagues[0]).toMatchObject({ casses: [{ nom: 'A', cause: 'balle' }, { nom: 'tas', cause: 'explosion' }], detruites: [] })
  partie.liberer()
})

test('C27 : détruit, un cassable n’arrête plus la balle ni ne s’offre à la pose ; explosé, un bidon non plus', async () => {
  // Le joueur à 3 m au sud du tas, face au nord ; derrière le tas, le bidon A puis le mur nord.
  const partie = await creerPartie({ decor: { ...TERRAIN, pointsDAchat: undefined }, difficulte: B, depart: { x: 2, z: 6.5 }, ennemis: [], ...DROIT })
  const impact = () => du(partie, 'impact')[0]?.point[2]
  for (let pas = 0; pas < 8 / PAS && emplacement(partie, 'tas').etat !== 'vide'; pas++) partie.avancer({ ...COMMANDES_NEUTRES, tir: pas % 2 === 0, lacet: NORD, tangage: -0.4 })
  expect(emplacement(partie, 'tas').etat).toBe('vide')
  // Devant le cassable détruit, à l'intermède : aucune invite.
  avancer(partie, 1)
  expect(partie.etat).toMatchObject({ moment: 'intermede', invite: null })
  // La balle suivante, à hauteur de bidon, passe où le tas était et allume A ; A explosé, elle va au mur du fond.
  let vu: number | undefined
  for (let pas = 0; pas < 2 / PAS && vu === undefined; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, tir: pas % 2 === 0, lacet: NORD, tangage: -0.2 })
    vu = impact()
  }
  expect(vu).toBeLessThan(1)
  expect(bidon(partie, 'A').etat).toBe('allume')
  avancer(partie, B.bidon.meche + 1)
  expect(bidon(partie, 'A').etat).toBe('explose')
  vu = undefined
  for (let pas = 0; pas < 2 / PAS && vu === undefined; pas++) {
    partie.avancer({ ...COMMANDES_NEUTRES, tir: pas % 2 === 0, lacet: NORD, tangage: -0.2 })
    vu = impact()
  }
  expect(vu).toBeLessThan(-1)
  partie.liberer()
})

test.for(CASSABLES)('C27, %s : debout, il arrête une goule venue de l’autre côté, elle n’entre pas dans son volume', async ([nom, , ici, lacet]) => {
  // La goule à 7 m devant le joueur, le cassable entre eux ; ses coups ne retirent rien : il reste debout.
  const goule = { type: 'goule' as const, x: ici.x + 7 * versLAvant(lacet).x, z: ici.z + 7 * versLAvant(lacet).z }
  const partie = await creerPartie({ decor: XIGUAN, difficulte: sansDegat(B), depart: ici, ennemis: [goule] })
  const { centre, taille } = XIGUAN.emplacements![nom]!
  let auPlusPres = Infinity
  for (let pas = 0; pas < 12 / PAS; pas++) {
    partie.avancer(COMMANDES_NEUTRES)
    for (const e of partie.etat.ennemis) auPlusPres = Math.min(auPlusPres, Math.hypot(Math.max(0, Math.abs(e.x - centre[0]) - taille[0] / 2), Math.max(0, Math.abs(e.z - centre[2]) - taille[2] / 2)))
  }
  expect(emplacement(partie, nom).etat).toBe('intacte')
  expect(auPlusPres).toBeGreaterThan(0.2)
  partie.liberer()
})

test('le souffle qui tue au même pas le dernier ennemi et le joueur finit la partie dans sa vague : ni prime, ni vague suivante au journal', async () => {
  // Une vague d'une seule goule, un bidon qui retire toute la vie ; le joueur l'allume quand la goule est à moins de 3 m du bidon.
  const mortel = { ...sansDegat(B), bidon: { ...B.bidon, degats: 100 }, vagues: [{ goules: 1, brutes: 0, cadence: 1 }, ...B.vagues] }
  arriverPar({ x: 9, z: 6, pieds: 0 })
  const partie = await creerPartie({ decor: TERRAIN, difficulte: mortel, depart: { x: -1.2, z: 0 }, hasard: () => 0 })
  const { etat } = partie
  for (let pas = 0; pas < 60 / PAS && !etat.finie; pas++) {
    const proche = etat.ennemis.some((e) => Math.hypot(e.x - 2, e.z) < 3)
    partie.avancer({ ...COMMANDES_NEUTRES, ecourter: etat.moment === 'intermede', ...(proche && bidon(partie, 'A').etat === 'pose' ? { tir: true, ...surLeBidon(partie, 'A') } : {}) })
    expect(du(partie, 'prime')).toEqual([])
  }
  expect(etat).toMatchObject({ finie: true, vie: 0, vague: 1, moment: 'vague', ennemis: [] })
  expect(etat.compteurs.tues).toBe(1)
  expect(etat.journal).toMatchObject({ vagueDeMort: 1, vagues: [{ numero: 1 }] })
  expect(etat.journal.vagues).toHaveLength(1)
  partie.liberer()
})

test('une corbeille du marché arrête le joueur ; sous ses balles elle cède, et il passe où elle était', async () => {
  const nom = 'objet_corbeilles_97'
  const { centre: [x, , z], taille } = XIGUAN.emplacements![nom]!
  const partie = await creerPartie({ decor: XIGUAN, depart: { x: x - 4, z }, ennemis: [], ...DROIT })
  const marcher = (pas: number) => { for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: EST }) }
  marcher(90)
  expect(partie.etat.joueur.x).toBeLessThan(x - taille[0] / 2)
  for (let n = 0; n < 600 && emplacement(partie, nom).etat !== 'vide'; n++) partie.avancer({ ...COMMANDES_NEUTRES, tir: n % 2 === 0, lacet: EST, tangage: -0.6 })
  expect(emplacement(partie, nom)).toMatchObject({ etat: 'vide', solidite: 0 })
  marcher(60)
  expect(partie.etat.joueur.x).toBeGreaterThan(x)
  partie.liberer()
})
