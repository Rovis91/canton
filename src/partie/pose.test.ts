// La pose libre (ticket #66, lot 1) : les critères P1 à P6. Les règles de combat des barricades sont essayées dans barricades.test.ts.
import { expect, test } from 'vitest'
import { creerConstruction } from './construction.ts'
import { ETAGE } from './arene.ts'
import { coins, distanceAuRayon, distanceAuVolume, type Decor, type Volume } from './decor.ts'
import { DECORS } from './decors.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { PAS_SIGNAL, TYPES, coupSur, pasPourDetruire, type TypeEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, creerPartie, type Commandes, type Options, type Partie } from './partie.ts'
import { PAS, enPas } from './pas.ts'
import { BARBELE, MINE, PIECE, PIECES_AU_PLUS, POSEES_AU_PLUS, viserLaPose, type RefusDePose } from './pose.ts'
import { XIGUAN } from './xiguan.ts'

const { B } = DIFFICULTES
const QUART = Math.PI / 12
const PLACE: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }, { type: 'mur', centre: [10, 2, 0], taille: [0.4, 4, 12] }],
  depart: { x: 0, z: 0 },
}
/** Regarde le sol à 3 m devant soi. */
const DEVANT = { tangage: -Math.atan(1.65 / 3) }
const creer = (options: Options = {}) => creerPartie({ decor: PLACE, difficulte: B, ennemis: [], kits: 5, ...options })
function jouer(partie: Partie, pas: number, commandes: Partial<Commandes> = {}) {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
const poser = (partie: Partie, x: number, z: number, lacet = 0) => jouer(partie, 1, { apercu: { lacet, ou: { x, z } }, poser: true })
const refus = (partie: Partie, x: number, z: number, lacet = 0): RefusDePose | null => {
  jouer(partie, 1, { apercu: { lacet, ou: { x, z } } })
  return partie.etat.apercu!.refus
}

test('l’objet se voit là où l’on regarde ; un clic le pose contre un kit, tourné comme on l’a voulu', async () => {
  const partie = await creer({ kits: 1 })
  jouer(partie, 1, { ...DEVANT, apercu: { lacet: QUART } })
  const { volume } = partie.etat.apercu!
  expect(partie.etat.apercu!.refus).toBeNull()
  expect(volume.centre[2]).toBeCloseTo(-3, 1)
  expect(volume).toMatchObject({ taille: PIECE, lacet: QUART })
  expect([partie.etat.kits, partie.etat.emplacements]).toEqual([1, []])
  jouer(partie, 1, { ...DEVANT, apercu: { lacet: QUART }, poser: true })
  expect(partie.etat.kits).toBe(0)
  expect(partie.etat.emplacements).toMatchObject([{ etat: 'intacte', posee: true, volume: { lacet: QUART } }])
  expect(partie.etat.evenements).toMatchObject([{ type: 'pose' }])
  // Rangé, plus rien ne se voit.
  jouer(partie, 1)
  expect(partie.etat.apercu).toBeNull()
  partie.liberer()
})

test('refusé sans dépenser de kit : dans un mur ou derrière, sur une autre pièce, sur soi, au bord du vide, sans kit', async () => {
  const partie = await creer({ depart: { x: 7, z: 0 } })
  expect(refus(partie, 9.5, 0)).toBe('encombre')
  expect(refus(partie, 10.9, 0)).toBe('encombre')
  expect(refus(partie, 7, 0.2)).toBe('encombre')
  expect(refus(partie, 7, 3)).toBeNull()
  poser(partie, 7, 3)
  expect(refus(partie, 7, 3.2, 3 * QUART)).toBe('encombre')
  poser(partie, 7, 3.2)
  expect([partie.etat.kits, partie.etat.emplacements.length]).toEqual([4, 1])
  partie.liberer()
  const auBord = await creer({ depart: { x: -18.5, z: 0 } })
  expect(refus(auBord, -19, 2)).toBe('vide')
  auBord.liberer()
  const sans = await creer({ kits: 0 })
  expect(refus(sans, 0, 3)).toBe('sansKit')
  sans.liberer()
})

test('refusé sur un étal ou une caisse, même en y montant ; à côté, non', async () => {
  for (const type of ['etal', 'caisse'] as const) {
    const partie = await creer({ decor: { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 20] }, { type, centre: [0, 0.5, 3], taille: [4, 1, 3] }], depart: { x: 0, z: 0 } } })
    expect([refus(partie, 0, 3), refus(partie, 0, -2)], type).toEqual(['vide', null])
    partie.liberer()
    const dessus = await creer({ decor: { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 20] }, { type, centre: [0, 0.5, 0], taille: [8, 1, 8] }], depart: { x: 0, z: 0, pieds: 1 } } })
    expect(refus(dessus, 0, 2.5), type).toBe('vide')
    dessus.liberer()
  }
})

test('refusé sur un escalier, sur le carré du panier, devant le gong, à moins de 3 m d’une arrivée ; un peu plus loin, non', () => {
  // Un sol plat, une pente de x = 70 à 80, plus loin un palier percé d'un trou de 80 cm en x = 90,75.
  const sol = (x: number) => (Math.abs(x - 90.75) < 0.4 ? -3 : Math.max(0, (Math.min(x, 80) - 70) / 2))
  const sonde = { lancerRayon: ([x, y]: readonly number[], [, dy]: readonly number[]) => (dy === -1 ? y! - sol(x!) : null), encombre: () => false }
  const lieux = { pointsDAchat: { panier: { x: [20, 22] as [number, number], z: [-1, 1] as [number, number], niveau: 0 } }, gong: { centre: [40, 1.5, 0] as [number, number, number], taille: [2, 3, 0.2] as [number, number, number] }, entrees: [{ x: 60, z: 0, pieds: 0 }] }
  const en = (x: number, z: number) => viserLaPose(sonde, lieux, { x, z: z + 3, pieds: sol(x) }, { lacet: 0, tangage: 0 }, 1.65, { lacet: 0, ou: { x, z } }).refus
  expect(en(90, 0)).toBe('vide')
  expect(en(94, 0)).toBeNull()
  expect([en(78, 0), en(21, 1), en(40, 1), en(60, 2.5)]).toEqual(['vide', 'panier', 'gong', 'entree'])
  expect([en(21, 2.5), en(40, 2), en(60, 3.5), en(50, 0)]).toEqual([null, null, null, null])
})

test('au plus trente barricades et vingt murs debout, des tourelles tant que le plan de marche du quartier porte le tout', () => {
  expect(POSEES_AU_PLUS).toEqual({ barricade: 30, mur: 20, tourelle: Infinity, mine: 12, barbele: 12 })
  expect(Object.keys(XIGUAN.surfaces!).length + PIECES_AU_PLUS).toBeLessThanOrEqual(62)
  const debout = Array.from({ length: POSEES_AU_PLUS.barricade }, (_, n) => ({ nom: `pose-${n}`, solidite: 1, posee: true, sorte: 'barricade' }))
  const etat = { moment: 'intermede', kits: 1, kitsMur: 1, emplacements: debout } as never
  const construction = creerConstruction(etat, [], B, { barricade: () => {}, ajouter: () => 0, lancerRayon: () => null }, { fermer: () => {}, refaire: () => {} }, () => {})
  expect(construction.refuser({ sorte: 'barricade' })).toBe('maximum')
  // Les murs ont leur propre compte.
  expect(construction.refuser({ sorte: 'mur' })).toBeNull()
  debout[0]!.solidite = 0
  expect(construction.refuser({ sorte: 'barricade' })).toBeNull()
  // Les tourelles n'ont pas de nombre à elles, mais toutes les pièces ensemble en ont un.
  const tourelle = { nom: 'vigie', solidite: 1, posee: true, sorte: 'tourelle' }
  while (debout.filter((e) => e.solidite).length < PIECES_AU_PLUS - 1) debout.push(tourelle)
  Object.assign(etat, { kitsTourelle: 1 })
  expect(construction.refuser({ sorte: 'tourelle' })).toBeNull()
  debout.push(tourelle)
  expect([construction.refuser({ sorte: 'tourelle' }), construction.refuser({ sorte: 'mur' })]).toEqual(['maximum', 'maximum'])
})

test('dans le quartier, elle se pose à terre, à l’étage et sur un pont, sous tous les angles', async () => {
  for (const [ou, depart, [x, z]] of [
    ['la rue', { x: 60.5, z: 10.5, pieds: 0 }, [60.5, 13.5]],
    ['le pont', { x: 85, z: 72, pieds: ETAGE }, [87.5, 72]],
    ['la terrasse', { x: 60.5, z: 25.5, pieds: ETAGE }, [63.5, 25.5]],
  ] as const) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: B, ennemis: [], kits: 1, depart })
    jouer(partie, 5)
    for (let k = 0; k < 12; k++) expect(refus(partie, x, z, k * QUART), `${ou}, ${k * 15} degrés`).toBeNull()
    partie.liberer()
  }
})

test('elle arrête le joueur et la grenade là où elle est, tournée comme on l’a posée', async () => {
  // Tournée d'un quart de tour, elle barre x = 0 ; droite, elle barrerait aussi x = 1.
  const partie = await creer({ depart: { x: 1, z: 0 } })
  poser(partie, 0, -3, 6 * QUART)
  expect(distanceAuVolume({ x: 1, z: -3 }, partie.etat.emplacements[0]!.volume!)).toBeCloseTo(0.8, 5)
  jouer(partie, 1, { lancer: true })
  let loin = 0
  for (let n = 0; n < enPas(2); n++) {
    jouer(partie, 1)
    loin = Math.min(loin, ...partie.etat.grenades.map((g) => g.position[2]))
  }
  expect(loin).toBeLessThan(-5)
  jouer(partie, 120, { avant: 1 })
  expect(partie.etat.joueur.z).toBeLessThan(-5)
  partie.liberer()
})

test('elle n’arrête pas les balles', async () => {
  const partie = await creer({ hasard: () => 0, ennemis: [{ type: 'brute', x: 0, z: -9 }] })
  poser(partie, 0, -2)
  jouer(partie, 1, { tir: true, tangage: -0.05 })
  expect(partie.etat.ennemis[0]).toMatchObject({ touche: true })
  expect(partie.etat.emplacements[0]!.solidite).toBe(B.barricade.solidite)
  partie.liberer()
})

test('le plan de marche se refait une seule fois, au début de la vague, et seulement si les pièces ont changé', () => {
  let refaits = 0
  const etat = { moment: 'intermede', kits: 3, emplacements: [], evenements: [] } as never
  const construction = creerConstruction(etat, [], B, { barricade: () => {}, ajouter: () => 0, lancerRayon: () => null }, { fermer: () => {}, refaire: () => refaits++ }, () => {})
  const volume: Volume = { centre: [0, 1.5, 0], taille: [...PIECE] }
  for (let n = 0; n < 3; n++) construction.poser({ sorte: 'barricade', volume, refus: null })
  expect(refaits).toBe(0)
  construction.dresserLePlan()
  construction.dresserLePlan()
  expect(refaits).toBe(1)
})

test('posée, elle arrête le joueur, et la grenade rebondit dessus', async () => {
  const partie = await creer()
  poser(partie, 0, -3)
  jouer(partie, 120, { avant: 1 })
  expect(partie.etat.joueur.z).toBeGreaterThan(-3)
  partie.liberer()
  const lancee = await creer()
  poser(lancee, 0, -3, QUART)
  jouer(lancee, 1, { lancer: true })
  let loin = 0
  for (let n = 0; n < enPas(4); n++) {
    jouer(lancee, 1)
    loin = Math.min(loin, ...lancee.etat.grenades.map((g) => g.position[2]))
  }
  expect(loin).toBeLessThan(-1)
  expect(loin).toBeGreaterThan(-3.5)
  expect(lancee.etat.emplacements[0]!.solidite).toBeLessThan(B.barricade.solidite)
  lancee.liberer()
})

test('le plan de marche refait ferme la pièce : le chemin la contourne, la percée la nomme, et la tombée se rouvre', async () => {
  const navigation = await creerNavigation(PLACE)
  const [de, vers] = [{ x: 0, y: 0, z: 8 }, { x: 0, y: 0, z: -8 }]
  const droit = navigation.chemin(de, vers)!
  navigation.refaire({ 'pose-1': { centre: [0, 1.5, 0], taille: [...PIECE], lacet: QUART } })
  expect(navigation.chemin(de, vers)!).toBeGreaterThan(droit + 0.3)
  expect(navigation.percee(de, vers)).toMatchObject({ fermees: ['pose-1'] })
  navigation.fermer('pose-1', false)
  expect(navigation.chemin(de, vers)!).toBeCloseTo(droit, 0)
  // Le maillage du décor n'a pas bougé : une autre partie ne voit pas la pièce.
  const autre = await creerNavigation(PLACE)
  expect(autre.chemin(de, vers)!).toBeCloseTo(droit, 5)
  autre.liberer()
  navigation.liberer()
})

test('de deux pièces côte à côte, l’une tombée, on passe par sa moitié et jamais à travers l’autre', async () => {
  const decor: Decor = { ...PLACE, paves: [PLACE.paves[0]!, { type: 'mur', centre: [-11.5, 2, 0], taille: [17, 4, 0.4] }, { type: 'mur', centre: [11.5, 2, 0], taille: [17, 4, 0.4] }] }
  const navigation = await creerNavigation(decor)
  navigation.refaire({ gauche: { centre: [-1.5, 1.5, 0], taille: [...PIECE] }, droite: { centre: [1.5, 1.5, 0], taille: [...PIECE] } })
  for (const [tombee, cote] of [['gauche', -1], ['droite', 1]] as const) {
    navigation.fermer(tombee, false)
    // Il part et arrive en face de celle qui tient : droit devant lui, il la traverserait.
    const points = navigation.trajet({ x: -cote * 0.4, y: 0, z: 6 }, { x: -cote * 0.4, y: 0, z: -6 })!
    const rang = points.findIndex((p) => p.z <= 0)
    const [a, b] = [points[rang - 1]!, points[rang]!]
    const x = b.z === a.z ? b.x : a.x + ((b.x - a.x) * a.z) / (a.z - b.z)
    expect(x * cote, `${tombee} tombée, passage en ${x}`).toBeGreaterThan(-0.4)
    navigation.fermer(tombee, true)
  }
  navigation.liberer()
})

test('des pièces contre les deux faces d’une cloison du quartier : le plan se refait, et la cloison tient quand elles tombent', async () => {
  const navigation = await creerNavigation(XIGUAN)
  for (const nom of ['cloisonDeLAuberge', 'cloisonDesAteliers', 'palissadeDeLaHalle', 'palissadeDesLogis']) {
    const { centre: [x, , z], taille } = XIGUAN.emplacements![nom]!
    const enX = taille[0] > taille[2]
    const la = (long: number, travers: number) => (enX ? { x: x + long, y: 0, z: z + travers } : { x: x + travers, y: 0, z: z + long })
    navigation.fermer(nom, true)
    const detour = navigation.chemin(la(1.5, -4), la(1.5, 4))!
    const pieces = Object.fromEntries([[-1.51, -0.42], [-1.51, 0.42], [1.51, -0.42], [1.51, 0.42]].map(([long, travers], i): [string, Volume] => {
      const p = la(long!, travers!)
      return [`pose-${i}`, { centre: [p.x, 1.5, p.z], taille: [...PIECE], lacet: enX ? 0 : Math.PI / 2 }]
    }))
    navigation.refaire(pieces)
    for (const piece of Object.keys(pieces)) navigation.fermer(piece, false)
    expect(navigation.chemin(la(1.5, -4), la(1.5, 4))!, nom).toBeGreaterThan(detour - 1)
    navigation.fermer(nom, false)
    expect(navigation.chemin(la(1.5, -4), la(1.5, 4))!, nom).toBeLessThan(9)
    navigation.refaire({})
  }
  navigation.liberer()
})

/** Un couloir de 3 m, seul passage entre le joueur et l'entrée. */
const COULOIR: Decor = {
  paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 40] }, { type: 'mur', centre: [-5.75, 2, 0], taille: [8.5, 4, 0.4] }, { type: 'mur', centre: [5.75, 2, 0], taille: [8.5, 4, 0.4] }],
  depart: { x: 0, z: 4 },
  entrees: [{ x: 0, z: -15, pieds: 0 }],
}
/** Les pièces d'avant leur solidité de dix fois : pour les essais où elles tombent. */
const FRAGILES = { ...B, barricade: { ...B.barricade, solidite: 15 * B.ennemis.goule.degats } }
const VAGUES = [{ goules: 3, brutes: 0, entrees: [0], cadence: 1 }, { goules: 1, brutes: 0, entrees: [0], cadence: 1 }]

test('la pièce qui ferme le seul passage est cassée par la vague, qui atteint ensuite le joueur ; tombée, elle reste dans l’état, vide', async () => {
  const partie = await creerPartie({ decor: COULOIR, difficulte: { ...B, vagues: VAGUES }, kits: 1 })
  jouer(partie, 1, { apercu: { lacet: 0, ou: { x: 0, z: 1 } }, poser: true })
  expect(partie.etat.emplacements).toHaveLength(1)
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat.moment).toBe('vague')
  let [tombee, touche] = [false, false]
  for (let n = 0; n < enPas(120) && !touche; n++) {
    jouer(partie, 1)
    tombee ||= partie.etat.evenements.some((e) => e.type === 'chute')
    touche ||= partie.etat.evenements.some((e) => e.type === 'coup')
    if (!tombee) expect(touche).toBe(false)
  }
  expect([tombee, touche, partie.etat.compteurs.replacements]).toEqual([true, true, 0])
  expect(partie.etat.journal.vagues[0]!.detruites).toEqual(['pose-1'])
  expect(partie.etat.emplacements).toMatchObject([{ nom: 'pose-1', etat: 'vide' }])
  partie.liberer()
})

test('nulle part intouchable : ni dans un coin de mur derrière une pièce, ni entre quatre pièces', async () => {
  const coin: Decor = {
    paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [30, 1, 40] }, { type: 'mur', centre: [2, 2, 4.2], taille: [12, 4, 0.4] }, { type: 'mur', centre: [-4.2, 2, 0], taille: [0.4, 4, 8] }],
    depart: { x: -3.4, z: 3.4 },
    entrees: [{ x: 0, z: -15, pieds: 0 }],
  }
  const ouvert: Decor = { ...coin, paves: [coin.paves[0]!], depart: { x: 0, z: 4 } }
  for (const [ou, decor, pieces] of [
    ['le coin', coin, [[-2.7, 2.7, -3 * QUART]]],
    ['quatre pièces', ouvert, [[0, 3.1, 0], [0, 4.9, 0], [-1.75, 4, 6 * QUART], [1.75, 4, 6 * QUART]]],
  ] as [string, Decor, [number, number, number][]][]) {
    const partie = await creerPartie({ decor, difficulte: { ...FRAGILES, vagues: VAGUES }, kits: 4 })
    for (const [x, z, lacet] of pieces) poser(partie, x, z, lacet)
    expect(partie.etat.emplacements, ou).toHaveLength(pieces.length)
    jouer(partie, 40, { ecourter: true })
    let touche = false
    for (let n = 0; n < enPas(60) && !touche; n++) {
      jouer(partie, 1)
      touche = partie.etat.evenements.some((e) => e.type === 'coup')
    }
    expect([touche, partie.etat.compteurs.replacements], ou).toEqual([true, 0])
    partie.liberer()
  }
})

test('à la limite de portée d’une pièce, ou debout sur un objet, la goule arrêtée la casse au lieu d’attendre', async () => {
  // Places du quartier trouvées à la relecture : trois goules y restaient plantées, puis repartaient, sans rien frapper.
  for (const [ou, depart, pieces] of [
    ['à terre', { x: 39.67, z: 66.97, pieds: 0 }, [[40.52, 67.62, -6 * QUART], [38.82, 67.62, 6 * QUART]]],
    ['sur les sacs', { x: 45, z: 23.2, pieds: 0.85 }, [[45.86, 23.2, 6 * QUART]]],
    ['derrière trois pièces de front, celle du milieu tombée la première', { x: 45, z: 20.8, pieds: 0.85 }, [[45.86, 20.8, 6 * QUART], [46.26, 20.8, 6 * QUART], [46.77, 20.8, 6 * QUART]]],
    ['sur les jarres', { x: 107.2, z: 66.5, pieds: 0.9 }, [[108.48, 66.99, -7 * QUART], [106.24, 66.9, 8 * QUART], [109.04, 67.32, -7 * QUART]]],
  ] as [string, { x: number; z: number; pieds: number }, [number, number, number][]][]) {
    const loin = (e: { x: number; z: number }) => Math.hypot(e.x - depart.x, e.z - depart.z)
    const entree = XIGUAN.entrees!.reduce((a, e, i, t) => (loin(e) < loin(t[a]!) ? i : a), 0)
    const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...FRAGILES, vagues: [{ goules: 3, brutes: 0, entrees: [entree], cadence: 1 }] }, kits: 3, depart })
    jouer(partie, 30)
    for (const [x, z, lacet] of pieces) poser(partie, x, z, lacet)
    expect(partie.etat.emplacements.filter((e) => e.posee), ou).toHaveLength(pieces.length)
    jouer(partie, 40, { ecourter: true })
    let touche = false
    for (let n = 0; n < enPas(70) && !touche; n++) {
      jouer(partie, 1)
      touche = partie.etat.evenements.some((e) => e.type === 'coup')
    }
    expect([touche, partie.etat.compteurs.replacements], ou).toEqual([true, 0])
    partie.liberer()
  }
}, 30_000)

test('posée puis soufflée avant la vague, elle ne ferme rien : la vague part et passe', async () => {
  const fragile = { ...B, barricade: { ...B.barricade, solidite: 1 }, vagues: VAGUES }
  const partie = await creerPartie({ decor: COULOIR, difficulte: fragile, kits: 1 })
  jouer(partie, 1, { apercu: { lacet: 0, ou: { x: 0, z: 1 } }, poser: true })
  // La grenade rebondit sur elle : il recule avant l'explosion.
  jouer(partie, 1, { lancer: true })
  jouer(partie, enPas(2), { avant: -1 })
  jouer(partie, enPas(3))
  expect([partie.etat.finie, partie.etat.moment, partie.etat.emplacements[0]!.etat]).toEqual([false, 'intermede', 'vide'])
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat.moment).toBe('vague')
  partie.liberer()
})

test('deux parties de mêmes graine et commandes sont identiques, poses comprises', async () => {
  const jeu = async () => {
    const partie = await creerPartie({ decor: COULOIR, difficulte: { ...B, vagues: VAGUES }, kits: 3, graine: 5 })
    poser(partie, 1.5, 1, QUART)
    poser(partie, -1.5, 2.5, -QUART)
    jouer(partie, 40, { ecourter: true })
    const suite: string[] = []
    for (let n = 0; n < enPas(20); n++) {
      jouer(partie, 1, { tir: n % 30 === 0 })
      suite.push(JSON.stringify([partie.etat.ennemis, partie.etat.emplacements, partie.etat.vie]))
    }
    partie.liberer()
    return suite
  }
  const [une, autre] = [await jeu(), await jeu()]
  expect(une.at(-1)).toContain('pose-2')
  expect(une).toEqual(autre)
})

// --- Le mur plein et le démontage (ticket #70) ---

const poserUnMur = (partie: Partie, x: number, z: number, lacet = 0) => jouer(partie, 1, { apercu: { lacet, sorte: 'mur', ou: { x, z } }, poser: true })

test('S1, S10, S13 : le mur se pose contre son kit à lui, arrête le joueur et les balles, qui ne l’abîment pas ; une grenade, si', async () => {
  const partie = await creer({ kits: 0, kitsMur: 2, hasard: () => 0, ennemis: [{ type: 'brute', x: 0, z: -9 }] })
  expect(refus(partie, 0, -2)).toBe('sansKit')
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'mur', ou: { x: 0, z: -3 } } })
  expect(partie.etat.apercu).toMatchObject({ sorte: 'mur', refus: null, volume: { taille: PIECE, lacet: 0 } })
  poserUnMur(partie, 0, -3)
  expect(partie.etat).toMatchObject({ kits: 0, kitsMur: 1, emplacements: [{ sorte: 'mur', posee: true, etat: 'intacte', solidite: B.mur.solidite }] })
  jouer(partie, 1, { tir: true, tangage: -0.05 })
  expect(partie.etat.evenements).toMatchObject([{ type: 'tir' }, { type: 'impact' }])
  expect(partie.etat.ennemis[0]!.touche).toBe(false)
  jouer(partie, 60, { frapper: true })
  jouer(partie, 90, { avant: 1 })
  expect(partie.etat.joueur.z).toBeGreaterThan(-3)
  jouer(partie, 60, { frapper: true })
  jouer(partie, 60)
  expect(partie.etat.emplacements[0]!.solidite).toBe(B.mur.solidite)
  jouer(partie, 1, { lancer: true })
  jouer(partie, enPas(2), { avant: -1 })
  jouer(partie, enPas(3))
  expect(partie.etat.emplacements[0]!.solidite).toBeLessThan(B.mur.solidite)
  partie.liberer()
})

test('S10 : la goule casse le mur qui ferme le seul passage, puis atteint le joueur', async () => {
  const difficulte = { ...B, mur: { ...B.mur, solidite: 5 * coupSur('mur', 'goule', B.ennemis.goule.degats) }, vagues: VAGUES }
  const partie = await creerPartie({ decor: COULOIR, difficulte, kitsMur: 1 })
  poserUnMur(partie, 0, 1)
  jouer(partie, 40, { ecourter: true })
  const suite: string[] = []
  for (let n = 0; n < enPas(90) && !suite.includes('coup'); n++) {
    jouer(partie, 1)
    suite.push(...partie.etat.evenements.map((e) => e.type))
  }
  expect(suite.filter((type) => type === 'chute' || type === 'coup')).toEqual(['chute', 'coup'])
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test.for(Object.entries(DECORS.xiguan.difficultes))('préréglage %s : un mur tient plus longtemps qu’une barricade, devant une goule comme devant une brute, et coûte plus cher ; seuls la brute et le boss le cassent en deux minutes', ([, { mur, barricade, ennemis }]) => {
  for (const [type, { degats }] of Object.entries(ennemis) as [TypeEnnemi, { degats: number }][]) {
    const minutes = pasPourDetruire(mur.solidite, coupSur('mur', type, degats)) / enPas(60)
    expect(minutes).toBeGreaterThanOrEqual(pasPourDetruire(barricade.solidite, coupSur('barricade', type, degats)) / enPas(60))
    if (type === 'brute' || type === 'boss') expect(minutes).toBeLessThan(2)
    else expect(minutes).toBeGreaterThan(5)
    // Jamais sans fin : le mur finit par céder.
    expect(minutes).toBeLessThan(60)
  }
  expect(mur.prix).toBeGreaterThan(barricade.prix)
})

test('S18 : la brute met plus de temps à casser un mur qu’une barricade, dans les trois difficultés', async () => {
  for (const [nom, d] of Object.entries(DECORS.xiguan.difficultes)) {
    const temps: number[] = []
    for (const sorte of ['barricade', 'mur'] as const) {
      const partie = await creerPartie({ decor: COULOIR, difficulte: { ...d, vagues: [{ goules: 0, brutes: 1, entrees: [0], cadence: 1 }] }, kits: 1, kitsMur: 1 })
      jouer(partie, 1, { apercu: { lacet: 0, sorte, ou: { x: 0, z: 1 } }, poser: true })
      jouer(partie, 40, { ecourter: true })
      let [debut, n] = [0, 0]
      for (; n < enPas(150) && partie.etat.emplacements[0]!.solidite > 0; n++) {
        jouer(partie, 1)
        if (!debut && partie.etat.evenements.some((e) => e.type === 'frappe')) debut = n
      }
      expect(partie.etat.emplacements[0]!.solidite, `${nom}, ${sorte}`).toBe(0)
      temps.push(n - debut)
      partie.liberer()
    }
    expect(temps[1], nom).toBeGreaterThan(1.4 * temps[0]!)
  }
})

test.for(['barricade', 'mur'] as const)('S4 : la touche tenue une seconde démonte la pièce qu’on regarde (%s), le kit est perdu et le passage se rouvre ; un appui bref, un regard ailleurs ou une pièce trop loin ne font rien', async (sorte) => {
  const partie = await creer({ kits: 1, kitsMur: 1 })
  jouer(partie, 1, { apercu: { lacet: QUART, sorte, ou: { x: 0, z: -2 } }, poser: true })
  const avant = [partie.etat.kits, partie.etat.kitsMur]
  jouer(partie, 59, { demonter: true })
  expect(partie.etat.demontage).toMatchObject({ emplacement: 'pose-1', sorte })
  jouer(partie, 1)
  jouer(partie, 59, { demonter: true })
  jouer(partie, 90, { demonter: true, lacet: Math.PI })
  expect([partie.etat.demontage, partie.etat.emplacements.length]).toEqual([null, 1])
  jouer(partie, 59, { demonter: true })
  expect(partie.etat.demontage!.geste).toBeCloseTo(59 / 60)
  jouer(partie, 1, { demonter: true })
  expect(partie.etat.evenements).toMatchObject([{ type: 'demontage', emplacement: 'pose-1', sorte, volume: { lacet: QUART } }])
  expect(partie.etat.journal.vagues[0]!.constructions).toEqual([{ geste: 'pose', sorte, emplacement: 'pose-1', prix: 0 }, { geste: 'demontage', sorte, emplacement: 'pose-1', prix: 0 }])
  expect(partie.etat.emplacements).toEqual([])
  expect([partie.etat.kits, partie.etat.kitsMur]).toEqual(avant)
  // Droit devant : devant une pièce restée là, il glisserait de côté.
  jouer(partie, 120, { avant: 1 })
  expect(partie.etat.joueur.z).toBeLessThan(-4)
  expect(partie.etat.joueur.x).toBeCloseTo(0, 2)
  partie.liberer()
  const bout = await creer()
  poser(bout, 0, -3)
  jouer(bout, 1)
  expect(bout.etat.demontage).toMatchObject({ geste: 0 })
  bout.liberer()
  const loin = await creer()
  poser(loin, 0, -3.8)
  jouer(loin, 90, { demonter: true })
  expect([loin.etat.demontage, loin.etat.emplacements.length]).toEqual([null, 1])
  loin.liberer()
})

test('S4 : passer d’une pièce à l’autre, touche tenue, repart de zéro ; pièce en main, la touche ne démonte rien', async () => {
  const partie = await creer()
  poser(partie, 0, -2)
  poser(partie, 0, 2)
  jouer(partie, 40, { demonter: true })
  jouer(partie, 40, { demonter: true, lacet: Math.PI })
  expect(partie.etat.emplacements).toHaveLength(2)
  jouer(partie, 1)
  jouer(partie, 90, { demonter: true, apercu: { lacet: 0 } })
  expect(partie.etat.emplacements).toHaveLength(2)
  partie.liberer()
})

test('une pièce tournée se vise là où elle est, pas à l’image dans un miroir', () => {
  const volume = { centre: [0, 1, 0] as [number, number, number], taille: [3, 2, 0.4] as [number, number, number], lacet: 2 * QUART }
  const [, a, b] = coins(volume)
  const [x, z] = [(0.9 * (a![0] + b![0])) / 2, (0.9 * (a![1] + b![1])) / 2]
  expect(distanceAuRayon([x, 5, z], [0, -1, 0], volume)).toBeCloseTo(3)
  expect(distanceAuRayon([x, 5, -z], [0, -1, 0], volume)).toBeNull()
})

test.for(['barricade', 'mur'] as const)('S10, S13 : dressée devant une grenade, une pièce (%s) protège du souffle ; abîmée, E ne la répare pas', async (sorte) => {
  // Abîmée au regard de sa solidité, pas de celle de l'autre sorte.
  const difficulte = { ...B, barricade: { ...B.barricade, solidite: 1 }, mur: { ...B.mur, solidite: 1 }, [sorte]: { ...B[sorte], solidite: 140 } }
  const pertes: number[] = []
  for (const kits of [0, 1]) {
    const partie = await creer({ difficulte, kits, kitsMur: kits })
    const total = () => partie.etat.vie + partie.etat.armure
    const avant = total()
    jouer(partie, 1, { lancer: true, tangage: -0.7 })
    jouer(partie, enPas(2), { tangage: -0.7 })
    if (kits) jouer(partie, 1, { apercu: { lacet: 0, sorte, ou: { x: 0, z: -3 } }, poser: true })
    jouer(partie, enPas(2))
    pertes.push(avant - total())
    if (kits) {
      const [piece] = partie.etat.emplacements
      expect([piece!.etat, piece!.solidite < 140]).toEqual(['abimee', true])
      const reste = [piece!.solidite, partie.etat.argent]
      jouer(partie, 40, { avant: 1 })
      jouer(partie, 120, { interagir: true })
      expect(partie.etat.invite).toBeNull()
      expect([partie.etat.emplacements[0]!.solidite, partie.etat.argent]).toEqual(reste)
    }
    partie.liberer()
  }
  expect(pertes[0]).toBeGreaterThan(0)
  expect(pertes[1]).toBe(0)
})

test('détruite, une pièce posée ne se relève pas : ni par E, ni contre de l’argent', async () => {
  const partie = await creer({ difficulte: { ...B, mur: { ...B.mur, solidite: 1 } }, kits: 0, kitsMur: 1 })
  jouer(partie, 1, { lancer: true, tangage: -0.7 })
  jouer(partie, enPas(2), { tangage: -0.7 })
  poserUnMur(partie, 0, -2)
  jouer(partie, enPas(2))
  const { argent } = partie.etat
  expect(partie.etat.emplacements).toMatchObject([{ etat: 'vide' }])
  jouer(partie, 200, { interagir: true })
  expect([partie.etat.emplacements[0]!.etat, partie.etat.argent]).toEqual(['vide', argent])
  partie.liberer()
})

test('S4 : on démonte la plus proche des pièces alignées, jamais à travers un mur du décor, et pendant une vague aussi ; les autres gardent leur place', async () => {
  const partie = await creer({ kitsMur: 1 })
  poserUnMur(partie, 0, -2.5)
  poser(partie, 0, -1.5)
  jouer(partie, 60, { demonter: true })
  expect(partie.etat.emplacements).toMatchObject([{ nom: 'pose-1', sorte: 'mur', etat: 'intacte' }])
  jouer(partie, 120, { avant: 1 })
  expect(partie.etat.joueur.z).toBeGreaterThan(-2.5)
  partie.liberer()
  // Posée par-dessus le bout du mur du décor, puis cachée par lui : le joueur en a longé l'autre face.
  const derriere = await creer({ depart: { x: 10.6, z: 7.5 } })
  poser(derriere, 9, 5.2, Math.PI / 2)
  expect(derriere.etat.emplacements).toHaveLength(1)
  jouer(derriere, 28, { avant: 1 })
  expect(derriere.etat.joueur.z).toBeLessThan(5.5)
  jouer(derriere, 90, { demonter: true, lacet: Math.PI / 2 })
  expect([derriere.etat.demontage, derriere.etat.emplacements.length]).toEqual([null, 1])
  derriere.liberer()
  const enVague = await creerPartie({ decor: COULOIR, difficulte: { ...B, vagues: VAGUES }, kits: 1 })
  poser(enVague, 0, 2)
  jouer(enVague, 40, { ecourter: true })
  jouer(enVague, 90, { demonter: true })
  expect(enVague.etat).toMatchObject({ moment: 'vague', demontage: null, emplacements: [] })
  enVague.liberer()
})

test('S6 : enfermé entre quatre pièces, le joueur se libère en en démontant une ; démontée après une vague, elle ne ferme plus rien aux ennemis', async () => {
  const ouvert: Decor = { paves: [COULOIR.paves[0]!], depart: { x: 0, z: 4 }, entrees: COULOIR.entrees! }
  const partie = await creerPartie({ decor: ouvert, difficulte: { ...B, vagues: [{ goules: 0, brutes: 0, entrees: [0], cadence: 1 }, VAGUES[1]!] }, kits: 2, kitsMur: 2 })
  poserUnMur(partie, 0, 2.4)
  poserUnMur(partie, 0, 5.6)
  poser(partie, -1.75, 4, Math.PI / 2)
  poser(partie, 1.75, 4, Math.PI / 2)
  expect(partie.etat.emplacements).toHaveLength(4)
  jouer(partie, 40, { ecourter: true })
  expect(partie.etat).toMatchObject({ vague: 1, moment: 'intermede' })
  jouer(partie, 60, { avant: 1 })
  expect(partie.etat.joueur.z).toBeGreaterThan(2.4)
  jouer(partie, 60, { demonter: true })
  expect(partie.etat.emplacements).toHaveLength(3)
  // Les autres pièces gardent chacune leur volume : démonter la dernière posée ouvre son côté, pas un autre.
  jouer(partie, 60, { demonter: true, lacet: -Math.PI / 2 })
  expect(partie.etat.emplacements.map((e) => e.nom)).toEqual(['pose-2', 'pose-3'])
  jouer(partie, 40, { avant: 1, lacet: -Math.PI / 2 })
  expect(partie.etat.joueur.x).toBeGreaterThan(2)
  jouer(partie, 40, { ecourter: true })
  let [touche, frappees] = [false, 0]
  for (let n = 0; n < enPas(30) && !touche; n++) {
    jouer(partie, 1)
    touche = partie.etat.evenements.some((e) => e.type === 'coup')
    frappees += partie.etat.evenements.filter((e) => e.type === 'frappe').length
  }
  expect([touche, frappees]).toEqual([true, 0])
  partie.liberer()
})

test.for([['goule', 'barricade', 0], ['goule', 'barricade', 1], ['goule', 'mur', 0], ['brute', 'barricade', 0]] as const)('enclos fermé : %s devant trois murs et une pièce (%s) du côté opposé, le joueur au milieu ou collé au mur (%s) ; la goule va casser la barricade, un mur seulement s’il n’y a qu’eux ; la brute casse le mur devant elle', async ([type, derriere, avance]) => {
  const ouvert: Decor = { paves: [COULOIR.paves[0]!], depart: { x: 0, z: 4 }, entrees: COULOIR.entrees! }
  const partie = await creerPartie({ decor: ouvert, difficulte: { ...B, vagues: [{ goules: +(type === 'goule'), brutes: +(type === 'brute'), entrees: [0], cadence: 1 }] }, kits: 1, kitsMur: 4 })
  poserUnMur(partie, 0, 2.4)
  poserUnMur(partie, -1.75, 4, Math.PI / 2)
  poserUnMur(partie, 1.75, 4, Math.PI / 2)
  jouer(partie, 1, { apercu: { lacet: 0, sorte: derriere, ou: { x: 0, z: 5.6 } }, poser: true })
  expect(partie.etat.emplacements.map((e) => e.sorte)).toEqual(['mur', 'mur', 'mur', derriere])
  jouer(partie, 60, { avant: avance })
  jouer(partie, 40, { ecourter: true })
  const frappes: { emplacement: string; degats: number }[] = []
  for (let n = 0; n < enPas(20) && frappes.length < 3; n++) {
    jouer(partie, 1)
    for (const e of partie.etat.evenements) if (e.type === 'frappe') frappes.push({ emplacement: e.emplacement, degats: e.degats })
  }
  const { degats } = B.ennemis[type]
  const attendu = type === 'goule' && derriere === 'barricade' ? { emplacement: 'pose-4', degats } : { emplacement: 'pose-1', degats: coupSur('mur', type, degats) }
  expect(frappes).toEqual([attendu, attendu, attendu])
  partie.liberer()
})

const OUVERT: Decor = { paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }], depart: { x: 0, z: 0 }, entrees: [{ x: 0, z: -16, pieds: 0 }] }
const UNE_GOULE = { ...B, vagues: [{ goules: 1, brutes: 0, entrees: [0], cadence: 1 }] }

test.for([['entre deux murs de 6 m, elle y entre', 0.75, []], ['un mur et un bâtiment, trop serré : elle tend le bras du bout', 0.75, [{ type: 'mur', centre: [-1.5, 2, 0], taille: [2, 4, 12] }]]] as const)('un passage étroit ouvert aux deux bouts n’est pas un abri : %s', async ([, x, paves]) => {
  const partie = await creerPartie({ decor: { ...OUVERT, paves: [...OUVERT.paves, ...paves] as Decor['paves'], depart: { x: 0, z: 0.5 } }, difficulte: UNE_GOULE, kitsMur: 4 })
  const murs = paves.length ? [[x, 0]] : [[x, -1.51], [x, 1.51], [-x, -1.51], [-x, 1.51]]
  for (const [a, b] of murs) poserUnMur(partie, a!, b!, Math.PI / 2)
  expect(partie.etat.emplacements).toHaveLength(murs.length)
  jouer(partie, 40, { ecourter: true })
  let touche = false
  for (let n = 0; n < enPas(15) && !touche; n++) {
    jouer(partie, 1)
    touche = partie.etat.evenements.some((e) => e.type === 'coup')
  }
  expect(touche).toBe(true)
  partie.liberer()
})

test('une tourelle murée au fond d’une impasse n’attire pas la goule : elle va au joueur', async () => {
  const impasse = [[-2.6, 0, 2, 4], [2.6, 0, 2, 4], [0, -2, 7, 1]].map(([x, z, large, long]) => ({ type: 'mur', centre: [x, 2, z], taille: [large, 4, long] })) as Decor['paves']
  const partie = await creerPartie({ decor: { ...OUVERT, paves: [...OUVERT.paves, ...impasse], depart: { x: 0, z: 3 }, entrees: [{ x: 8, z: 4, pieds: 0 }] }, difficulte: UNE_GOULE, kitsMur: 1, kitsTourelle: 1 })
  jouer(partie, 1, { apercu: { lacet: 0, sorte: 'tourelle', ou: { x: 0, z: 0 } }, poser: true })
  poserUnMur(partie, 0, 1.6)
  expect(partie.etat.emplacements).toHaveLength(2)
  jouer(partie, 100, { avant: 1, lacet: Math.PI / 2 })
  jouer(partie, 40, { ecourter: true })
  let [touche, frappees] = [false, 0]
  for (let n = 0; n < enPas(15) && !touche; n++) {
    jouer(partie, 1)
    touche = partie.etat.evenements.some((e) => e.type === 'coup')
    frappees += partie.etat.evenements.filter((e) => e.type === 'frappe').length
  }
  expect([touche, frappees]).toEqual([true, 0])
  partie.liberer()
})

test('arrêtée devant une pièce, la goule la laisse dès que le joueur en sort : elle va le frapper au lieu de finir de la casser', async () => {
  // Monté sur des sacs, une pièce devant lui : elle ne l'atteint pas et s'en prend à la pièce.
  const depart = { x: 45, z: 23.2, pieds: 0.85 }
  const loin = (e: { x: number; z: number }) => Math.hypot(e.x - depart.x, e.z - depart.z)
  const entree = XIGUAN.entrees!.reduce((a, e, i, t) => (loin(e) < loin(t[a]!) ? i : a), 0)
  const partie = await creerPartie({ decor: XIGUAN, difficulte: { ...B, vagues: [{ goules: 1, brutes: 0, entrees: [entree], cadence: 1 }] }, kits: 2, depart })
  jouer(partie, 30)
  poser(partie, 45.86, 23.2, 6 * QUART)
  jouer(partie, 40, { ecourter: true })
  const attendre = (type: string, secondes: number) => {
    for (let n = 0; n < enPas(secondes); n++) {
      jouer(partie, 1)
      if (partie.etat.evenements.some((e) => e.type === type)) return true
    }
    return false
  }
  expect(attendre('frappe', 40)).toBe(true)
  jouer(partie, 40, { avant: 1, lacet: Math.PI })
  expect(attendre('coup', 8)).toBe(true)
  partie.liberer()
})

/** Un couloir de 6 m de large, fermé aux deux bouts : deux pièces côte à côte le barrent. */
const GALERIE: Decor = {
  paves: [
    { type: 'sol', centre: [0, -0.5, 0], taille: [6, 1, 40] },
    { type: 'mur', centre: [-3.2, 2, 0], taille: [0.4, 4, 40] },
    { type: 'mur', centre: [3.2, 2, 0], taille: [0.4, 4, 40] },
  ],
  depart: { x: 0, z: 8 },
  entrees: [{ x: 0, z: -16, pieds: 0 }],
}

test('pendant une vague aussi : les goules déjà en jeu gardent leur place, voient les pièces et les attaquent ; démontées, elles repassent', async () => {
  const difficulte = { ...B, vagues: [{ goules: 3, brutes: 0, entrees: [0], cadence: 0.5 }] }
  const partie = await creerPartie({ decor: GALERIE, difficulte, kits: 4 })
  const types = (commandes: Partial<Commandes> = {}) => (jouer(partie, 1, commandes), partie.etat.evenements.map((e) => e.type))
  jouer(partie, 40, { ecourter: true })
  jouer(partie, enPas(2.5))
  expect([partie.etat.moment, partie.etat.ennemis.length]).toEqual(['vague', 3])
  const partieDe = (e: { x: number; z: number }) => ({ apercu: { lacet: 0, ou: e } })
  const avant = partie.etat.ennemis.map((e) => ({ ...e }))
  for (const x of [-1.5, 1.5]) jouer(partie, 1, { ...partieDe({ x, z: 5 }), poser: true })
  expect(partie.etat.emplacements.map((e) => e.etat)).toEqual(['intacte', 'intacte'])
  // Deux pas de marche au plus : aucune n'a sauté ailleurs.
  for (const [i, e] of partie.etat.ennemis.entries()) expect([e.id, Math.hypot(e.x - avant[i]!.x, e.z - avant[i]!.z) < 0.3]).toEqual([avant[i]!.id, true])
  const coups: string[] = []
  for (let n = 0; n < enPas(12) && !coups.includes('frappe'); n++) coups.push(...types())
  expect(coups).toContain('frappe')
  expect(coups).not.toContain('coup')
  expect(Math.max(...partie.etat.ennemis.map((e) => e.z))).toBeLessThan(5)
  // Là où se tient une goule, la place est prise.
  jouer(partie, 15, { avant: 1 })
  const devant = partie.etat.ennemis.toSorted((a, b) => b.z - a.z)[0]!
  expect(partie.etat.joueur.z - devant.z).toBeLessThan(3.9)
  expect(refus(partie, devant.x, devant.z)).toBe('encombre')
  expect(refus(partie, devant.x, devant.z + 0.9)).toBeNull()
  // Une pièce de moins : la voie est libre, elles atteignent le joueur.
  const vers = { lacet: Math.atan2(partie.etat.joueur.x + 1.5, partie.etat.joueur.z - 5), tangage: -0.1 }
  const suite: string[] = []
  for (let n = 0; n < enPas(2.5); n++) suite.push(...types({ ...vers, avant: n < 20 ? 1 : 0, demonter: true }))
  expect(suite).toContain('demontage')
  for (let n = 0; n < enPas(8) && !suite.includes('coup'); n++) suite.push(...types())
  expect(suite).toContain('coup')
  partie.liberer()
})

const miner = (partie: Partie, x: number, z: number) => jouer(partie, 1, { apercu: { lacet: 0, sorte: 'mine', ou: { x, z } }, poser: true })

test('une mine se pose contre un kit, pas sur une autre, n’arrête personne et ne saute pas sous le joueur', async () => {
  const partie = await creer({ kitsMine: 3, kitsMur: 1, kitsTourelle: 1 })
  miner(partie, 0, -2)
  expect(partie.etat).toMatchObject({ kitsMine: 2, emplacements: [], mines: [{ x: 0, z: -2, pieds: expect.closeTo(0, 2) }] })
  miner(partie, 0.3, -2)
  expect(partie.etat.apercu!.refus).toBe('encombre')
  expect(partie.etat.kitsMine).toBe(2)
  // Rien ne se dresse dessus : la pièce étoufferait l'explosion.
  for (const sorte of ['barricade', 'mur', 'tourelle'] as const) {
    jouer(partie, 1, { apercu: { lacet: 0, sorte, ou: { x: 0, z: -2.2 } }, poser: true })
    expect(partie.etat.apercu!.refus, sorte).toBe('encombre')
  }
  jouer(partie, enPas(MINE.armement))
  jouer(partie, 60, { avant: 1 })
  expect(partie.etat.joueur.z).toBeLessThan(-4)
  expect([partie.etat.mines.length, partie.etat.vie]).toEqual([1, partie.etat.vieMax])
  partie.liberer()
})

test('la goule qui marche sur une mine armée la fait sauter : elle meurt, celles d’à côté aussi, pas derrière un mur ; le joueur proche en prend une part', async () => {
  const goule = (x: number, z: number) => ({ type: 'goule' as const, x, z })
  // La brute est à moins de 4 m de la mine, le mur entre elles.
  const partie = await creer({ kitsMine: 1, depart: { x: 8, z: 0 }, ennemis: [goule(8, 9), goule(8, 10), { type: 'brute', x: 12, z: 0 }] })
  miner(partie, 8, 3)
  const { vie } = partie.etat.ennemis[2]!
  let explosion
  const declics: number[] = []
  for (let n = 0; n < enPas(20) && !explosion; n++) {
    jouer(partie, 1)
    if (partie.etat.evenements.some((e) => e.type === 'declic')) declics.push(partie.etat.pas)
    explosion = partie.etat.evenements.find((e) => e.type === 'explosion')
  }
  expect(explosion).toMatchObject({ bidon: null, mine: 'mine-1', rayon: MINE.rayon })
  // Un seul déclic, et son signal entier avant le dégât : le cahier n'en veut aucun sans signal.
  expect(declics).toEqual([partie.etat.pas - enPas(MINE.meche)])
  expect(partie.etat.journal.vagues.flatMap((v) => v.degats).map((d) => d.signal >= PAS_SIGNAL)).toEqual([true])
  expect(partie.etat.mines).toEqual([])
  expect(partie.etat.evenements.filter((e) => e.type === 'mort')).toHaveLength(2)
  const [brute, ...autres] = partie.etat.ennemis
  expect([brute!.type, brute!.vie, autres]).toEqual(['brute', vie, []])
  expect(Math.hypot(brute!.x - 8, brute!.z - 3)).toBeLessThan(MINE.rayon - 1)
  expect(brute!.x).toBeGreaterThan(10.2)
  const recus = (explosion as { degats: number }).degats
  expect(recus).toBeGreaterThan(0)
  expect(recus).toBeLessThanOrEqual(MINE.degats * MINE.auPoseur)
  partie.liberer()
})

test('une mine saute quand un ennemi passe juste à côté, pas de l’autre côté d’un mur', async () => {
  for (const mur of [false, true]) {
    // La goule longe la mine à 1,15 m : son corps ne passe pas au-dessus.
    const partie = await creer({ kitsMine: 1, kitsMur: 1, depart: { x: 1.15, z: 0 }, ennemis: [{ type: 'goule', x: 1.15, z: -10 }] })
    miner(partie, 0, -3)
    if (mur) jouer(partie, 1, { apercu: { lacet: Math.PI / 2, sorte: 'mur', ou: { x: 0.55, z: -3 } }, poser: true })
    expect(partie.etat.emplacements).toHaveLength(+mur)
    let [declic, auPlusPres] = [false, Infinity]
    for (let n = 0; n < enPas(6) && !declic && !partie.etat.ennemis[0]?.signal; n++) {
      jouer(partie, 1)
      const [goule] = partie.etat.ennemis
      auPlusPres = Math.min(auPlusPres, Math.hypot(goule!.x, goule!.z + 3))
      declic = partie.etat.evenements.some((e) => e.type === 'declic')
    }
    expect(declic).toBe(!mur)
    if (mur) expect(auPlusPres).toBeLessThan(TYPES.goule.rayon + MINE.declic)
    partie.liberer()
  }
})

test('une mine pas encore armée ne saute pas', async () => {
  const partie = await creer({ kitsMine: 1, ennemis: [{ type: 'goule', x: 0, z: -4 }] })
  jouer(partie, 1)
  miner(partie, 0, -3)
  const declic = () => partie.etat.evenements.some((e) => e.type === 'declic')
  let auPlusPres = Infinity
  for (let n = 0; n < enPas(MINE.armement) - 1; n++) {
    jouer(partie, 1)
    auPlusPres = Math.min(auPlusPres, Math.hypot(partie.etat.ennemis[0]!.x, partie.etat.ennemis[0]!.z + 3))
    expect(declic()).toBe(false)
  }
  expect(auPlusPres).toBeLessThan(0.3)
  partie.liberer()
})

const barbeler = (partie: Partie, x: number, z: number, lacet = 0) => jouer(partie, 1, { apercu: { lacet, sorte: 'barbele', ou: { x, z } }, poser: true })

test('des barbelés se posent contre un kit, rien ne se pose dessus, et le joueur les traverse sans ralentir', async () => {
  const partie = await creer({ kitsBarbele: 3, kitsMine: 1, kitsMur: 1, kitsTourelle: 1 })
  barbeler(partie, 0, -2)
  expect(partie.etat).toMatchObject({ kitsBarbele: 2, emplacements: [], barbeles: [{ nom: 'barbele-1', x: 0, z: -2, lacet: 0, reste: 1 }] })
  expect(partie.etat.evenements).toContainEqual(expect.objectContaining({ type: 'barbele', etape: 'pose', barbele: 'barbele-1' }))
  // En croix, aucun coin de l'un n'est dans l'autre : ils se recouvrent quand même.
  for (const [sorte, lacet] of [['barbele', Math.PI / 2], ['barbele', 0], ['barricade', 0], ['mur', 0], ['tourelle', 0], ['mine', 0]] as const) {
    jouer(partie, 1, { apercu: { lacet, sorte, ou: { x: 0, z: -2.2 } }, poser: true })
    expect(partie.etat.apercu!.refus, sorte).toBe('encombre')
  }
  // Bout à bout, si.
  barbeler(partie, 3, -2)
  expect(partie.etat.barbeles).toHaveLength(2)
  const libre = await creer()
  for (const p of [partie, libre]) jouer(p, 60, { avant: 1 })
  expect(partie.etat.joueur.z).toBeCloseTo(libre.etat.joueur.z, 2)
  for (const p of [partie, libre]) p.liberer()
})

test('un ennemi pris dans des barbelés va bien moins vite, et reprend son allure en sortant', async () => {
  for (const type of ['goule', 'brute', 'boss'] as const) {
    // Un muret devant le joueur : le boss vient à pied, sans grappin.
    const muret = { type: 'mur' as const, centre: [0, 0.3, -1] as [number, number, number], taille: [1, 0.6, 0.2] as [number, number, number] }
    const partie = await creer({ decor: { ...PLACE, paves: [...PLACE.paves, muret] }, kitsBarbele: 1, ennemis: [{ type, x: 0, z: -12 }] })
    barbeler(partie, 0, -4)
    const { rayon } = TYPES[type]
    const allures: { z: number; v: number }[] = []
    for (let n = 0; n < enPas(14) && !partie.etat.signal; n++) {
      const avant = partie.etat.ennemis[0]?.z ?? NaN
      jouer(partie, 1)
      allures.push({ z: partie.etat.ennemis[0]!.z, v: (partie.etat.ennemis[0]!.z - avant) / PAS })
    }
    // Loin des bords : l'agent met quelques pas à changer d'allure.
    const dedans = allures.filter(({ z }) => Math.abs(z + 4) < 0.3).map(({ v }) => v)
    const apres = allures.filter(({ z }) => z > -4 + 0.5 + rayon + 0.4 && z < -1.8).map(({ v }) => v)
    const vitesse = (B as Difficulte).ennemis[type].vitesse ?? TYPES[type].vitesse
    expect(dedans.length, type).toBeGreaterThan(0)
    expect(Math.max(...dedans), type).toBeLessThan(vitesse * BARBELE.frein * 1.1)
    expect(Math.max(...apres), type).toBeGreaterThan(vitesse * 0.9)
    expect(partie.etat.barbeles[0]!.reste).toBeCloseTo(1 - 1 / BARBELE.passages, 6)
    partie.liberer()
  }
})

test('traversés par assez d’ennemis, des barbelés sont écrasés et ne freinent plus', async () => {
  // Un couloir de leur largeur : personne ne les contourne.
  const couloir = [-2, 2].map((x) => ({ type: 'mur' as const, centre: [x, 2, -10] as [number, number, number], taille: [0.4, 4, 20] as [number, number, number] }))
  const partie = await creer({ decor: { ...PLACE, paves: [...PLACE.paves, ...couloir] }, difficulte: sansDegat(B), kitsBarbele: 1, ennemis: Array.from({ length: BARBELE.passages + 6 }, (_, i) => ({ type: 'goule' as const, x: (i % 3) - 1, z: -10 - Math.floor(i / 3) })) })
  barbeler(partie, 0, -4)
  let ecrases = 0
  for (let n = 0; n < enPas(30) && !ecrases; n++) {
    jouer(partie, 1, { avant: partie.etat.joueur.z < 18 ? -1 : 0 }) // Il recule : arrêtés autour de lui, les premiers boucheraient le passage.
    ecrases += partie.etat.evenements.filter((e) => e.type === 'barbele' && e.etape === 'ecrase').length
  }
  expect([ecrases, partie.etat.barbeles]).toEqual([1, []])
  expect(BARBELE.passages).toBe(24) // « augmentent leur vie double » (porteur, 2026-12-28) : ils en tenaient 12.
  partie.liberer()
})
