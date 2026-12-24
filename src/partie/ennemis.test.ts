// Ticket #13 : les boules et les boules blindées, par l'interface de la partie. Critères de la spec E2 : C11 (seconde partie),
// C13, C15, C19, C22 (sans barricade), et le signal avant le coup (C14, sans barricade).
// Les valeurs de sensation (vitesses, points de vie, portées, durées du signal, dégâts) se lisent dans le code.
import { expect, test } from 'vitest'
import { ARENE, ETAGE } from './arene.ts'
import { PISTOLET } from './arme.ts'
import { STAND_DE_TIR, type Decor, type Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DISTANCE_ARRET, HORDE, PAS_REPOS, PAS_RETOUR, PAS_SIGNAL, TYPES, aPortee, barrer, departsAuxEntrees, entreCentres, entreeLaPlusEloignee, type TypeEnnemi } from './ennemis.ts'
import { MAX_ENNEMIS } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_JOUEUR, HAUTEUR_YEUX, RAYON_JOUEUR, creerPartie, type Commandes, type Partie } from './partie.ts'
import { CIRCUIT, circuitArene, creerRobot } from './robot.ts'

const LES_TYPES = Object.keys(TYPES) as TypeEnnemi[]
const ENTREES = STAND_DE_TIR.entrees!
const auSol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}
/** Distance entre les axes où un ennemi de ce type donne le signal, puis celle où son coup porte : la portée part de son bord. */
const signalA = (type: TypeEnnemi) => TYPES[type].rayon + TYPES[type].portee
const coupA = (type: TypeEnnemi) => TYPES[type].rayon + TYPES[type].frappe
/** Somme des rayons du joueur et d'un ennemi de ce type : l'écart entre leurs axes ne passe pas dessous. */
const contact = (type: TypeEnnemi) => TYPES[type].rayon + RAYON_JOUEUR
const NORD = 0
const EST = -Math.PI / 2
const OUEST = Math.PI / 2

/** Vise le centre d'un ennemi, en retranchant ce qu'il reste du recul : la balle part alors droit sur lui. */
function viser(partie: Partie, i = 0) {
  const { joueur, ennemis, arme } = partie.etat
  const e = ennemis[i]!
  return {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + TYPES[e.type].rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(joueur, e)) - (arme.recul * Math.PI) / 180,
  }
}

// --- Apparition ---

test('chaque ennemi apparaît au premier pas, là où la partie le place, avec le type et les points de vie du code ; à l’étage, il reçoit sa hauteur', async () => {
  const [, , , , passerelle] = ARENE.entrees!
  expect(passerelle!.pieds).toBe(ETAGE)
  const partie = await creerPartie({ decor: ARENE, ennemis: [{ type: 'boule', x: 10, z: 30 }, { type: 'blindee', ...passerelle! }] })
  expect(partie.etat.ennemis).toHaveLength(0)
  avancer(partie, 1)
  const [boule, blindee] = partie.etat.ennemis
  expect(boule).toMatchObject({ type: 'boule', vie: TYPES.boule.vie, signal: false, touche: false })
  expect(auSol(boule!, { x: 10, z: 30 })).toBeLessThan(0.1)
  expect(boule!.pieds).toBeCloseTo(0, 2)
  expect(blindee).toMatchObject({ type: 'blindee', vie: TYPES.blindee.vie })
  expect(auSol(blindee!, passerelle!)).toBeLessThan(0.1)
  expect(blindee!.pieds).toBeCloseTo(ETAGE, 2)
  partie.liberer()
})

test('les entrées de l’arène : le centre de chaque carré marqué au sol, à son niveau ; la horde d’attente compte les deux types', () => {
  expect(ARENE.entrees).toEqual([
    { x: 28, z: 10, pieds: 0 },
    { x: 2, z: 28, pieds: 0 },
    { x: 22, z: 38, pieds: 0 },
    { x: 6, z: 2, pieds: 0 },
    { x: 2, z: 8, pieds: ETAGE },
  ])
  expect(new Set(HORDE)).toEqual(new Set(LES_TYPES))
  // Répartis tour à tour entre les entrées, chacun à moins de 2 m du centre de la sienne : dans son carré.
  const departs = departsAuxEntrees(ARENE.entrees!, HORDE)
  expect(departs.map((d) => d.type)).toEqual(HORDE)
  for (const [i, depart] of departs.entries()) {
    const entree = ARENE.entrees![i % 5]!
    expect(Math.max(Math.abs(depart.x - entree.x), Math.abs(depart.z - entree.z))).toBeLessThanOrEqual(2)
    expect(depart.pieds).toBe(entree.pieds)
  }
})

test('l’entrée la plus éloignée ; à égalité, la première dans l’ordre nord, est, sud, ouest', () => {
  const laPlusLoin = (joueur: { x: number; z: number }) => entreeLaPlusEloignee(ENTREES, joueur)
  expect(laPlusLoin({ x: 0, z: 0 })).toMatchObject({ x: 6, z: -11 })
  expect(laPlusLoin({ x: 0, z: -8 })).toMatchObject({ x: 0, z: 11 })
  expect(laPlusLoin({ x: -5, z: -5 })).toMatchObject({ x: 11, z: 0 }) // est et sud à égale distance
  expect(laPlusLoin({ x: 5, z: -5 })).toMatchObject({ x: 0, z: 11 }) // sud et ouest à égale distance
  expect(entreeLaPlusEloignee([], { x: 0, z: 0 })).toBeUndefined()
})

test(`au-delà de ${MAX_ENNEMIS} ennemis en jeu, l’apparition suivante est une erreur, jamais un ennemi fantôme`, async () => {
  const tous = (nombre: number) => departsAuxEntrees(ARENE.entrees!, Array<TypeEnnemi>(nombre).fill('boule'))
  const pleine = await creerPartie({ decor: ARENE, ennemis: tous(MAX_ENNEMIS) })
  avancer(pleine, 1)
  expect(pleine.etat.ennemis).toHaveLength(MAX_ENNEMIS)
  pleine.liberer()
  const deTrop = await creerPartie({ decor: ARENE, ennemis: tous(MAX_ENNEMIS + 1) })
  expect(() => avancer(deTrop, 1)).toThrow('Apparition refusée')
  deTrop.liberer()
  // Hors de tout sol praticable, aussi : à 8 m au-dessus de la place.
  const enLAir = await creerPartie({ decor: ARENE, ennemis: [{ type: 'boule', x: 22, z: 28, pieds: 8 }] })
  expect(() => avancer(enLAir, 1)).toThrow('Apparition refusée')
  enLAir.liberer()
})

// --- C13 : rejoindre le joueur partout dans l'arène ---

const JOUEURS_ARENE: [string, { x: number; z: number; pieds?: number }][] = [
  ['dans la halle', { x: 12, z: 4 }],
  ['sur la mezzanine', { x: 12, z: 2, pieds: ETAGE }],
  ['dans la rue du canal', { x: 30.5, z: 13.5 }],
  ['sur la terrasse', { x: 38, z: 12, pieds: ETAGE }],
  ['sur la place', ARENE.depart],
  ['sur le pont', { x: 28, z: 14, pieds: ETAGE }],
]
const CAS_ARENE = JOUEURS_ARENE.flatMap(([ou, depart]) => LES_TYPES.map((type) => [`joueur ${ou}, ${type}`, depart, type] as const))

test.for(CAS_ARENE)('C13, %s : depuis chacune des cinq entrées, l’ennemi le rejoint à portée de coup, sans replacement', async ([, depart, type]) => {
  for (const entree of ARENE.entrees!) {
    const partie = await creerPartie({ decor: ARENE, depart, ennemis: [{ type, ...entree }] })
    avancer(partie, 1)
    expect(partie.etat.joueur.pieds).toBeCloseTo(depart.pieds ?? 0, 1)
    const { x, z } = partie.etat.ennemis[0]!
    // Le plus long trajet de l'arène fait moins de 80 m : le temps de le parcourir à la vitesse du type, et une marge.
    const limite = Math.ceil((80 / TYPES[type].vitesse) * 60) + 600
    while (!partie.etat.ennemis[0]!.signal && partie.etat.pas < limite) avancer(partie, 1)
    const ennemi = partie.etat.ennemis[0]!
    expect(ennemi.signal, `depuis (${x} ; ${z}), arrêté en (${ennemi.x.toFixed(1)} ; ${ennemi.z.toFixed(1)})`).toBe(true)
    expect(auSol(ennemi, partie.etat.joueur)).toBeLessThanOrEqual(signalA(type))
    expect(Math.abs(ennemi.pieds - partie.etat.joueur.pieds)).toBeLessThan(1.5)
    expect(partie.etat.compteurs.replacements).toBe(0)
    partie.liberer()
  }
})

// --- C15 : vitesses et résistance ---

test.for(LES_TYPES)('C15, %s : il avance à la vitesse du code, moins vite que la marche du joueur', async (type) => {
  const partie = await creerPartie({ depart: { x: 10, z: -2 }, ennemis: [{ type, x: -11, z: -2 }] })
  avancer(partie, 20)
  const depart = { ...partie.etat.ennemis[0]! }
  avancer(partie, 60)
  expect(auSol(depart, partie.etat.ennemis[0]!)).toBeCloseTo(TYPES[type].vitesse, 2)
  expect(TYPES[type].vitesse).toBeLessThan(DEPLACEMENT.marche)
  partie.liberer()
})

test('C15 : la boule blindée est plus lente et plus résistante que la boule ; les tailles sont celles de la spec', () => {
  expect(TYPES.blindee.vitesse).toBeLessThan(TYPES.boule.vitesse)
  expect(TYPES.blindee.vie).toBeGreaterThan(TYPES.boule.vie)
  // 0,8 m et 1,4 m de diamètre : fixés par la spec, la navigation et les portes en dépendent.
  expect([TYPES.boule.rayon, TYPES.blindee.rayon]).toEqual([0.4, 0.7])
})

test.for(LES_TYPES)('%s : un joueur qui marche en ligne droite devant lui le distance sans recevoir de coup', async (type) => {
  // L'ennemi part derrière lui, juste hors de portée de signal.
  const partie = await creerPartie({ depart: { x: -8, z: -2 }, ennemis: [{ type, x: -8.5 - signalA(type), z: -2 }] })
  avancer(partie, 1)
  const ecart = auSol(partie.etat.ennemis[0]!, partie.etat.joueur)
  avancer(partie, 120, { avant: 1, lacet: EST })
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(ecart)
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  partie.liberer()
})

// --- Signal et coup ---

test.for(LES_TYPES)('à portée, %s : la portée va du bord de l’ennemi au centre du joueur ; 1,5 m en hauteur ; aucun pavé entre les deux centres', (type) => {
  const libre = () => null
  const { rayon, portee, frappe } = TYPES[type]
  const ennemi = { x: 0, z: 0, pieds: 0 }
  for (const p of [portee, frappe]) {
    expect(aPortee(ennemi, rayon, { x: rayon + p, z: 0, pieds: 0 }, p, libre)).toBe(true)
    expect(aPortee(ennemi, rayon, { x: 0, z: rayon + p + 0.01, pieds: 0 }, p, libre)).toBe(false)
    expect(aPortee(ennemi, rayon, { x: p / 2, z: 0, pieds: 1.5 }, p, libre)).toBe(true)
    expect(aPortee(ennemi, rayon, { x: p / 2, z: 0, pieds: 1.51 }, p, libre)).toBe(false)
    expect(aPortee(ennemi, rayon, { x: p / 2, z: 0, pieds: -1.51 }, p, libre)).toBe(false)
    expect(aPortee(ennemi, rayon, { x: p / 2, z: 0, pieds: 0 }, p, () => 0.5)).toBe(false)
  }
})

test.for(LES_TYPES)('%s : tout coup est précédé du signal complet ; deux coups sont séparés du signal, du repos et d’un pas ; arrêté à portée, pas de replacement', async (type) => {
  const partie = await creerPartie({ ennemis: [{ type, x: 3, z: 0 }] })
  const signaux: boolean[] = []
  const coups: number[] = []
  for (let n = 0; n < 500; n++) {
    avancer(partie, 1)
    signaux.push(partie.etat.ennemis[0]!.signal)
    if (partie.etat.evenements.some((e) => e.type === 'coup')) coups.push(n)
  }
  // Parti à 3 m, il arrive à sa vitesse, puis frappe à chaque tour de signal et de repos : au moins ces coups-là, moins un.
  const arrivee = (3 / TYPES[type].vitesse) * 60
  expect(coups.length).toBeGreaterThanOrEqual(Math.floor((500 - arrivee) / (PAS_SIGNAL + PAS_REPOS + 1)) - 1)
  expect(partie.etat.compteurs.coupsRecus).toBe(coups.length)
  for (const [i, n] of coups.entries()) {
    expect(signaux.slice(n - PAS_SIGNAL, n)).toEqual(Array(PAS_SIGNAL).fill(true))
    expect(signaux[n - PAS_SIGNAL - 1]).toBe(false)
    expect(signaux[n]).toBe(false)
    if (i > 0) expect(n - coups[i - 1]!).toBe(PAS_SIGNAL + PAS_REPOS + 1) // il reste à portée : il frappe aussi tôt que la règle le permet
  }
  // Il s'est arrêté avant le corps du joueur, sans le déplacer, et ne bouge plus pendant plus de 5 s : à portée de coup, il n'est pas replacé.
  const ecart = auSol(partie.etat.ennemis[0]!, partie.etat.joueur)
  expect(ecart).toBeGreaterThan(contact(type))
  expect(ecart).toBeLessThan(TYPES[type].rayon + DISTANCE_ARRET)
  expect(auSol(partie.etat.joueur, { x: 0, z: 0 })).toBeLessThan(0.001)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('un signal dont la fin trouve le joueur hors de portée ne donne pas de coup', async () => {
  // Joueur au bord de l'estrade, boule en bas, 3 cm en deçà de sa portée. Elle part vers la rampe et s'éloigne pendant son signal.
  const z = 8.45 - Math.sqrt((signalA('boule') - 0.03) ** 2 - 0.6 ** 2)
  const partie = await creerPartie({ depart: { x: -10, z: 8.45, pieds: 1 }, ennemis: [{ type: 'boule', x: -9.4, z }] })
  avancer(partie, 1)
  expect(partie.etat.ennemis[0]!.signal).toBe(true)
  avancer(partie, PAS_SIGNAL)
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(coupA('boule'))
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  partie.liberer()
})

// Le stand de tir, plus un enclos de quatre murets de 0,5 m autour de (8, -6) : la boule n'en sort pas, mais la ligne entre
// les deux centres passe au-dessus. Les distances se règlent alors au centimètre, par la place du joueur.
const avec = (...paves: Pave[]): Decor => ({ ...STAND_DE_TIR, paves: [...STAND_DE_TIR.paves, ...paves] })
const ENCLOS: Pave[] = [
  { type: 'mur', centre: [8, 0.25, -7.6], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [8, 0.25, -4.4], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [6.4, 0.25, -6], taille: [0.2, 0.5, 3.4] },
  { type: 'mur', centre: [9.6, 0.25, -6], taille: [0.2, 0.5, 3.4] },
]
const AVEC_ENCLOS = avec(...ENCLOS)
const DANS_L_ENCLOS = { type: 'boule', x: 7.47, z: -6.07 } as const

test.for([['en deçà', -0.1], ['au-delà', 0.1]] as const)('joueur à 10 cm %s de la portée du signal, face à la boule retenue par un muret : le signal commence à cette portée, pas avant', async ([, ecart]) => {
  const distance = signalA('boule') + ecart
  const partie = await creerPartie({ decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - distance, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
  // La boule glisse lentement le long du muret vers le joueur : partie au-delà de la portée, elle met quelques pas à y entrer.
  const distances: number[] = []
  do {
    avancer(partie, 1)
    distances.push(auSol(partie.etat.ennemis[0]!, partie.etat.joueur))
  } while (!partie.etat.ennemis[0]!.signal && distances.length < 150)
  expect(distances.at(-1)).toBeLessThanOrEqual(signalA('boule'))
  if (ecart > 0) expect(distances.at(-2)).toBeGreaterThan(signalA('boule'))
  else expect(distances).toHaveLength(1)
  partie.liberer()
})

test('le joueur recule pendant le signal : il reçoit le coup si la fin du signal le trouve à portée de frappe, et seulement alors', async () => {
  // Il reste immobile un nombre de pas du signal, de aucun à tous, puis s'éloigne en marchant : d'un cas au suivant, la
  // distance à la fin du signal change d'un pas de marche, et la portée de frappe tombe entre deux cas.
  const fins: { distance: number; coup: boolean }[] = []
  for (let immobile = 0; immobile <= PAS_SIGNAL; immobile++) {
    const partie = await creerPartie({ decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - signalA('boule') + 0.1, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]!.signal).toBe(true)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { avant: pas > immobile ? 1 : 0, lacet: OUEST })
    expect(partie.etat.ennemis[0]!.signal).toBe(false)
    fins.push({ distance: auSol(partie.etat.ennemis[0]!, partie.etat.joueur), coup: partie.etat.compteurs.coupsRecus === 1 })
    partie.liberer()
  }
  for (const { distance, coup } of fins) expect(coup, `à ${distance} m`).toBe(distance <= coupA('boule'))
  expect(fins.map((f) => f.coup)).toContain(true)
  expect(fins.map((f) => f.coup)).toContain(false)
})

test('à la fin du signal, un joueur monté à plus de 1,5 m au-dessus de la boule ne reçoit pas le coup', async () => {
  // Un socle de 1,3 m sans rampe : la boule reste en bas, à portée du joueur posé au bord. Le joueur saute pendant le signal.
  const decor = avec({ type: 'estrade', centre: [6, 0.65, -6], taille: [3, 1.3, 3] })
  for (const saute of [false, true]) {
    const partie = await creerPartie({ decor, depart: { x: 6, z: -7.1, pieds: 1.3 }, ennemis: [{ type: 'boule', x: 6, z: -9 }] })
    let attente = 0
    do avancer(partie, 1)
    while (!partie.etat.ennemis[0]!.signal && ++attente < 300)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { saut: saute && pas >= 8 && pas <= 10 })
    const { joueur, ennemis, compteurs } = partie.etat
    expect(auSol(ennemis[0]!, joueur)).toBeLessThan(coupA('boule'))
    if (saute) expect(joueur.pieds - ennemis[0]!.pieds).toBeGreaterThan(1.5)
    else expect(joueur.pieds - ennemis[0]!.pieds).toBeLessThan(1.5)
    expect(compteurs.coupsRecus).toBe(saute ? 0 : 1)
    partie.liberer()
  }
})

test('à la fin du signal, un joueur passé derrière un pavé, à portée de frappe, ne reçoit pas le coup', async () => {
  // Le même enclos ; avec ou sans un écran haut derrière lequel le joueur passe pendant le signal. Les places sont celles du
  // décor (muret, écran) : le montage tient tant que le signal de la boule porte à plus de 1,35 m de son axe.
  const ecran: Pave = { type: 'mur', centre: [6.4, 2, -6.85], taille: [0.2, 4, 1.7] }
  for (const decor of [AVEC_ENCLOS, avec(...ENCLOS, ecran)]) {
    const partie = await creerPartie({ decor, depart: { x: 5.65, z: -5.5 }, ennemis: [{ type: 'boule', x: 7, z: -5.5 }] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]!.signal).toBe(true)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { avant: pas <= 15 ? 1 : 0 })
    expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(coupA('boule'))
    expect(partie.etat.compteurs.coupsRecus).toBe(decor === AVEC_ENCLOS ? 1 : 0)
    partie.liberer()
  }
})

test('derrière un mur, à portée de signal : ni signal, ni balle reçue ; l’ennemi fait le tour', async () => {
  // Le mur intérieur nord-sud (x de 3,75 à 4,25) sépare le joueur, collé à lui, de l'ennemi, que le maillage tient à 60 cm
  // du mur : seul un signal de plus de 1,6 m passe ce mur. C'est le type dont le signal porte le plus loin.
  const type = LES_TYPES.reduce((a, b) => (signalA(b) > signalA(a) ? b : a))
  const partie = await creerPartie({ depart: { x: 3.39, z: 4 }, ennemis: [{ type, x: 4.8, z: 4 }], hasard: () => 0 })
  avancer(partie, 1)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(signalA(type))
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  avancer(partie, 1, { ...viser(partie), tir: true })
  expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir', 'impact'])
  expect(partie.etat.ennemis[0]).toMatchObject({ touche: false, vie: TYPES[type].vie })
  let pas = 0
  while (!partie.etat.ennemis[0]!.signal && pas < 600) avancer(partie, 1), pas++
  expect(pas).toBeGreaterThan(20)
  expect(pas).toBeLessThan(600)
  expect(partie.etat.compteurs).toMatchObject({ tues: 0, coupsRecus: 0 })
  partie.liberer()
})

// --- Balles et points de vie (C22, sans barricade) ---

test.for(LES_TYPES)('%s : chaque balle lui retire les dégâts du pistolet, il marque le coup, et meurt à zéro point de vie', async (type) => {
  const partie = await creerPartie({ ennemis: [{ type, x: 0, z: -6 }], hasard: () => 0 })
  avancer(partie, 30)
  let tirs = 0
  for (let n = 0; partie.etat.compteurs.tues === 0 && n < 2000; n++) {
    avancer(partie, 1, { ...viser(partie), tir: true })
    if (!partie.etat.evenements.some((e) => e.type === 'tir')) continue
    tirs++
    // La balle s'arrête dans l'ennemi : pas d'impact sur le décor derrière lui.
    expect(partie.etat.evenements.some((e) => e.type === 'impact')).toBe(false)
    const reste = TYPES[type].vie - tirs * PISTOLET.degats
    if (reste > 0) expect(partie.etat.ennemis[0]).toMatchObject({ touche: true, vie: reste })
  }
  expect(tirs).toBe(Math.ceil(TYPES[type].vie / PISTOLET.degats))
  expect(partie.etat.compteurs.tues).toBe(1)
  expect(partie.etat.ennemis).toHaveLength(0)
  partie.liberer()
})

test.for(LES_TYPES)('%s : la balle touche sa sphère, pas au-delà de son rayon', async (type) => {
  const { rayon, vie } = TYPES[type]
  for (const [part, touche] of [[0.9, true], [1.1, false]] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type, x: 0, z: 2 }], hasard: () => 0 })
    avancer(partie, 1)
    // Visée à la hauteur de son centre, décalée sur le côté de cette part de son rayon.
    const { joueur, ennemis } = partie.etat
    const cible = { x: ennemis[0]!.x + part * rayon, z: ennemis[0]!.z }
    const lacet = Math.atan2(joueur.x - cible.x, joueur.z - cible.z)
    const tangage = Math.atan2(ennemis[0]!.pieds + rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(joueur, cible))
    avancer(partie, 1, { lacet, tangage, tir: true })
    expect(partie.etat.evenements.map((e) => e.type)).toEqual(touche ? ['tir'] : ['tir', 'impact'])
    expect(partie.etat.ennemis[0]!.vie, `à ${part} rayon`).toBe(touche ? vie - PISTOLET.degats : vie)
    partie.liberer()
  }
})

test('une balle ne traverse pas un ennemi : de deux boules alignées, seule la première la reçoit', async () => {
  // La seconde est juste derrière la première : la balle tirée des yeux vers son centre traverse d'abord la sphère de la première.
  const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type: 'boule', x: 0, z: 4 }, { type: 'boule', x: 0, z: 3.1 }], hasard: () => 0 })
  avancer(partie, 1)
  avancer(partie, 1, { ...viser(partie, 1), tir: true })
  const [devant, derriere] = partie.etat.ennemis
  expect(devant).toMatchObject({ touche: true, vie: TYPES.boule.vie - PISTOLET.degats })
  expect(derriere).toMatchObject({ touche: false, vie: TYPES.boule.vie })
  expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir'])
  partie.liberer()
})

test('tuée dix fois de suite, la boule revient après le délai de retour, à l’entrée la plus éloignée du joueur', async () => {
  // Joueur au nord : l'entrée la plus éloignée est celle du sud.
  const partie = await creerPartie({ depart: { x: 0, z: -8 }, ennemis: [{ type: 'boule', x: 0, z: 11 }], hasard: () => 0 })
  avancer(partie, 1)
  for (let tues = 1; tues <= 10; tues++) {
    for (let n = 0; partie.etat.compteurs.tues < tues && n < 1200; n++) avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
    expect(partie.etat.compteurs.tues).toBe(tues)
    expect(partie.etat.ennemis).toHaveLength(0)
    const mort = partie.etat.pas
    while (partie.etat.ennemis.length === 0 && partie.etat.pas < mort + 200) avancer(partie, 1)
    expect(partie.etat.pas - mort).toBe(PAS_RETOUR)
    expect(auSol(partie.etat.ennemis[0]!, { x: 0, z: 11 })).toBeLessThan(0.3)
    expect(partie.etat.ennemis[0]!.vie).toBe(TYPES.boule.vie)
  }
  partie.liberer()
})

// --- Replacement (règle de E1, gardée telle quelle) ---

// Le stand de tir, plus une cage de quatre murs (4 m × 4 m) autour du point (8, -8) : l'ennemi qui y apparaît ne peut pas en sortir.
const AVEC_CAGE = avec(
  { type: 'mur', centre: [8, 2, -10.125], taille: [4.5, 4, 0.25] },
  { type: 'mur', centre: [8, 2, -5.875], taille: [4.5, 4, 0.25] },
  { type: 'mur', centre: [5.875, 2, -8], taille: [0.25, 4, 4.5] },
  { type: 'mur', centre: [10.125, 2, -8], taille: [0.25, 4, 4.5] },
)

test('une boule enfermée, hors de portée de coup, est replacée au bout de 5 s à l’entrée la plus éloignée', async () => {
  const partie = await creerPartie({ decor: AVEC_CAGE, depart: { x: 0, z: -8 }, ennemis: [{ type: 'boule', x: 8, z: -8 }] })
  // Elle piétine d'abord dans la cage ; les 5 s (300 pas) comptent depuis le dernier pas où elle s'est éloignée de 0,5 m de son repère.
  let repere = { x: 8, z: -8 }
  let dernierDemiMetre = 0
  let pas = 0
  while (partie.etat.compteurs.replacements === 0 && pas < 900) {
    avancer(partie, 1), pas++
    const { x, z } = partie.etat.ennemis[0]!
    if (partie.etat.compteurs.replacements === 0 && auSol({ x, z }, repere) >= 0.5) [repere, dernierDemiMetre] = [{ x, z }, pas]
  }
  expect(Math.abs(pas - dernierDemiMetre - 300)).toBeLessThanOrEqual(3)
  expect(auSol(partie.etat.ennemis[0]!, { x: 0, z: 11 })).toBeLessThan(0.3)
  // Sortie de la cage, elle rejoint le joueur et n'est plus replacée.
  avancer(partie, 600)
  expect(partie.etat.compteurs.replacements).toBe(1)
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  partie.liberer()
})

// --- C19 : les ennemis barrent ---

/**
 * Un ennemi immobile en (0, 2) du stand de tir : le joueur part au sud de lui, plus près que sa distance d'arrêt, et il ne
 * bouge donc pas tant que le joueur reste là. `ecart` : ce qui sépare les deux axes au départ, au-delà de la somme des rayons,
 * en part du jeu qu'il y a entre le contact et la distance d'arrêt.
 */
const JEU = DISTANCE_ARRET - RAYON_JOUEUR
async function devant(type: TypeEnnemi, ecart: number, decalage = 0, pieds = 0) {
  const distance = contact(type) + ecart * JEU
  expect(JEU).toBeGreaterThan(0)
  const partie = await creerPartie({ depart: { x: decalage, z: 2 + Math.sqrt(distance ** 2 - decalage ** 2), pieds }, ennemis: [{ type, x: 0, z: 2 }] })
  avancer(partie, 1) // l'ennemi apparaît
  return partie
}

const ALLURES = [['en marche', false], ['au sprint', true]] as const
const aChaqueAllure = (comment: string) => LES_TYPES.flatMap((type) => ALLURES.map(([allure, sprint]) => [`${allure}, ${comment} ${type}`, type, sprint] as const))
const DROIT_SUR = aChaqueAllure('droit sur une')

test.for(DROIT_SUR)('C19, %s immobile, 3 s : l’écart entre les axes ne passe jamais sous la somme des rayons', async ([, type, sprint]) => {
  // Plusieurs distances de départ : un pas de sprint (18 cm) ne doit pas faire sauter la marge de 5 cm.
  for (const ecart of [0.25, 0.4, 0.55, 0.7, 0.9]) {
    const partie = await devant(type, ecart)
    const ennemi = { ...partie.etat.ennemis[0]! }
    for (let n = 0; n < 180; n++) {
      avancer(partie, 1, { avant: 1, lacet: NORD, sprint })
      expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur), `parti à ${ecart} du jeu, pas ${n}`).toBeGreaterThanOrEqual(contact(type) - 1e-9)
    }
    // Il a avancé jusqu'à la marge de 5 cm de la spec et s'y tient ; l'ennemi n'a pas bougé.
    expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(contact(type) + 0.05 + 1e-5)
    expect(auSol(partie.etat.ennemis[0]!, ennemi)).toBeLessThan(0.001)
    expect(partie.etat.compteurs.mursTraverses).toBe(0)
    partie.liberer()
  }
})

test.for(aChaqueAllure('en biais sur une'))('C19, %s : le joueur glisse le long et passe à côté', async ([, type, sprint]) => {
  const partie = await devant(type, 0.8, 0.3)
  const ennemi = { ...partie.etat.ennemis[0]! }
  let auPlusPres = Infinity
  for (let n = 0; n < 120 && partie.etat.joueur.z > ennemi.z - 1; n++) {
    avancer(partie, 1, { avant: 1, lacet: NORD, sprint })
    auPlusPres = Math.min(auPlusPres, auSol(ennemi, partie.etat.joueur))
  }
  expect(partie.etat.joueur.z).toBeLessThan(ennemi.z - 1) // il est passé, de plus d'un mètre
  expect(auPlusPres).toBeGreaterThanOrEqual(contact(type) - 1e-9)
  expect(auPlusPres).toBeLessThan(contact(type) + 0.06) // en la longeant
  partie.liberer()
})

test('C19 : un saut passe par-dessus une boule', async () => {
  // Parti contre elle, il saute en avançant : barré tant que ses pieds sont sous son sommet, il passe dès qu'ils sont plus haut.
  const partie = await devant('boule', 0.8)
  const ennemi = { ...partie.etat.ennemis[0]! }
  let auDessus = false
  for (let n = 0; n < 60; n++) {
    avancer(partie, 1, { avant: 1, lacet: NORD, saut: n < 3 })
    const { joueur } = partie.etat
    if (auSol(ennemi, joueur) < contact('boule')) {
      auDessus = true
      expect(joueur.pieds, `pas ${n}`).toBeGreaterThan(2 * TYPES.boule.rayon - 0.2) // un pas de chute au plus sous son sommet
    }
  }
  expect(auDessus).toBe(true)
  expect(partie.etat.joueur.z).toBeLessThan(ennemi.z - contact('boule'))
  expect(partie.etat.joueur).toMatchObject({ auSol: true })
  expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
  partie.liberer()
})

test.for(LES_TYPES)('C19, retombé dans une %s : il n’avance pas vers son axe, et en sort en s’éloignant', async (type) => {
  // Lâché au-dessus d'elle, à 20 cm de son axe : rien ne le porte, il se pose au sol, dans la sphère.
  const partie = await creerPartie({ depart: { x: 0.2, z: 2, pieds: 2 * TYPES[type].rayon + 0.05 }, ennemis: [{ type, x: 0, z: 2 }] })
  avancer(partie, 60)
  expect(partie.etat.joueur).toMatchObject({ auSol: true })
  expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeCloseTo(0.2, 2)
  avancer(partie, 30, { avant: 1, lacet: OUEST }) // vers l'axe de l'ennemi
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeCloseTo(0.2, 2)
  avancer(partie, 10, { avant: 1, lacet: EST }) // en s'éloignant : à la vitesse de marche, sans retenue
  expect(partie.etat.joueur.x).toBeCloseTo(0.2 + (10 * DEPLACEMENT.marche) / 60, 2)
  partie.liberer()
})

test('C19 : au sol sous le pont, le joueur n’est pas barré par une boule qui marche sur le pont', async () => {
  const partie = await creerPartie({ decor: ARENE, depart: { x: 28, z: 14.5 }, ennemis: [{ type: 'boule', x: 28, z: 14, pieds: ETAGE }] })
  avancer(partie, 1)
  expect(partie.etat.ennemis[0]!.pieds).toBeCloseTo(ETAGE, 1)
  let auPlusPres = Infinity
  const depart = partie.etat.ennemis[0]!
  for (let n = 1; n <= 20; n++) {
    avancer(partie, 1, { avant: 1, lacet: NORD })
    auPlusPres = Math.min(auPlusPres, auSol(partie.etat.ennemis[0]!, partie.etat.joueur))
    // Chaque pas est un pas de marche entier.
    expect(partie.etat.joueur.z).toBeCloseTo(14.5 - (n * DEPLACEMENT.marche) / 60, 3)
  }
  expect(auPlusPres).toBeLessThan(contact('boule')) // il est passé sous elle
  expect(auSol(partie.etat.ennemis[0]!, depart)).toBeGreaterThan(0.5) // et elle marchait
  expect(partie.etat.ennemis[0]!.pieds).toBeCloseTo(ETAGE, 1)
  partie.liberer()
})

// Revue du ticket #13 (B1) : la règle vaut pour le déplacement réel, celui que la physique rend quand un mur dévie le joueur.

test.for(aChaqueAllure('en biais contre un mur qui le renvoie vers une'))('C19, %s immobile, 3 s : le joueur glisse le long du mur jusqu’à elle et n’y entre pas', async ([, type, sprint]) => {
  // Le mur intérieur nord-sud du stand de tir (face est en x = 4,25). L'ennemi à l'est du mur, le joueur au sud de lui, contre
  // le mur, plus près que sa distance d'arrêt : il pousse vers le nord-ouest, le mur le renvoie plein nord, vers l'ennemi.
  const CONTRE_LE_MUR = 4.65
  const distance = contact(type) + 0.5 * JEU
  const partie = await creerPartie({ depart: { x: CONTRE_LE_MUR, z: 4 + Math.sqrt(distance ** 2 - (5 - CONTRE_LE_MUR) ** 2) }, ennemis: [{ type, x: 5, z: 4 }] })
  avancer(partie, 1)
  const ennemi = { ...partie.etat.ennemis[0]! }
  expect(auSol(ennemi, { x: 5, z: 4 })).toBeLessThan(0.01)
  for (let n = 0; n < 180; n++) {
    avancer(partie, 1, { avant: 1, lacet: Math.PI / 6, sprint })
    expect(auSol(ennemi, partie.etat.joueur), `pas ${n}`).toBeGreaterThanOrEqual(contact(type) - 1e-9)
  }
  // Il est resté contre le mur, et l'a longé jusqu'à la marge de 5 cm ; l'ennemi n'a pas bougé.
  expect(partie.etat.joueur.x).toBeLessThan(CONTRE_LE_MUR + 0.02)
  expect(auSol(ennemi, partie.etat.joueur)).toBeLessThan(contact(type) + 0.05 + 1e-3)
  expect(auSol(partie.etat.ennemis[0]!, ennemi)).toBeLessThan(0.001)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

test.for([
  ['au sprint', 0.013, true],
  ['en marche', 0.02, false],
  ['en marche', 0.01, false],
  // Les deux suivants : c'est l'ennemi qui ne doit pas entrer dans le joueur resté contre un mur. Il s'en approche d'un centième
  // de millimètre par pas ; puis, au bord du maillage, les autres le pressent vers lui.
  ['au sprint', 0.01, true],
  ['au sprint', 0.02, true],
] as const)('C19 dans l’arène, %s en tournant de %s rad par pas au milieu de la horde, 40 s sans sauter : le joueur n’entre dans aucun ennemi et ne traverse aucun mur', async ([, tour, sprint]) => {
  // La sonde de la revue : par les seules commandes, depuis le départ, deux secondes d'avance puis une d'arrêt, en spirale
  // contre les murs, les étals et les rampes.
  const partie = await creerPartie({ decor: ARENE, ennemis: departsAuxEntrees(ARENE.entrees!, HORDE) })
  let dedans = Infinity
  let quand = -1
  for (let n = 0; n < 40 * 60; n++) {
    avancer(partie, 1, { avant: n % 300 > 200 ? 0 : 1, lacet: n * tour, sprint })
    const { ennemis, joueur } = partie.etat
    for (const e of ennemis) {
      const ecart = auSol(e, joueur) - contact(e.type)
      if (joueur.pieds < e.pieds + 2 * TYPES[e.type].rayon && joueur.pieds + HAUTEUR_JOUEUR > e.pieds && ecart < dedans) [dedans, quand] = [ecart, n]
    }
  }
  expect(dedans, `au pas ${quand}`).toBeLessThan(0.1) // il est allé au contact
  expect(dedans, `au pas ${quand}`).toBeGreaterThan(-0.0005)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

test('contre deux boules qui se touchent, le joueur n’avance pas entre elles, et repart librement en arrière', () => {
  // Deux boules côte à côte au nord, le joueur contre les deux, dans la marge de 5 cm.
  const z = -Math.sqrt((contact('boule') + 0.04) ** 2 - 0.5 ** 2)
  const boules = [-0.5, 0.5].map((x) => ({ x, z, pieds: 0, type: 'boule', vie: 1, signal: false, touche: false }) as const)
  const joueur = { x: 0, z: 0, pieds: 0 }
  // Du pas de 10 cm vers le nord il ne reste presque rien, et ce reste ne le rapproche d'aucune des deux.
  const [dx, dz] = barrer(0, -0.1, joueur, boules)
  expect(Math.hypot(dx, dz)).toBeLessThan(0.02)
  for (const b of boules) expect(dx * b.x + dz * b.z).toBeLessThan(1e-9)
  expect(barrer(0, 0.1, joueur, boules)).toEqual([0, 0.1])
  // Les pieds plus haut que leur sommet, il passe.
  expect(barrer(0, -0.1, { ...joueur, pieds: 2 * TYPES.boule.rayon }, boules)).toEqual([0, -0.1])
})

// --- C11, seconde partie : trente ennemis sans se fondre les uns dans les autres ---

// Trente ennemis, une boule blindée sur cinq, en six rangs de cinq sur la place ; le joueur est à l'est d'eux.
const TRENTE = Array.from({ length: MAX_ENNEMIS }, (_, i) => ({ type: i % 5 === 4 ? 'blindee' : 'boule', x: 8 + (i % 5) * 2.4, z: 26 + Math.floor(i / 5) * 2.4 }) as const)

test.for([
  ['dans un coin', { x: 43.5, z: 39.5 }],
  ['contre un mur', { x: 30, z: 39.5 }],
  ['en terrain libre', { x: 26, z: 26 }],
] as const)(`C11, ${MAX_ENNEMIS} ennemis convergent 20 s vers un joueur immobile %s : aucune paire n’a ses centres à moins de la moitié de la somme de ses rayons, aucun n’entre dans le joueur, qui ne bouge pas`, async ([, depart]) => {
  const partie = await creerPartie({ decor: ARENE, depart, ennemis: [...TRENTE] })
  avancer(partie, 1)
  const joueur = { ...partie.etat.joueur }
  let pire = Infinity
  let aPortee = 0
  let dansLeJoueur = Infinity
  for (let n = 0; n < 20 * 60; n++) {
    avancer(partie, 1)
    const { ennemis } = partie.etat
    expect(ennemis).toHaveLength(MAX_ENNEMIS)
    for (const e of ennemis) dansLeJoueur = Math.min(dansLeJoueur, auSol(e, joueur) - contact(e.type))
    for (const [i, a] of ennemis.entries())
      for (const b of ennemis.slice(i + 1)) pire = Math.min(pire, entreCentres({ type: a.type, corps: a }, { type: b.type, corps: b }) / (TYPES[a.type].rayon + TYPES[b.type].rayon))
    aPortee = Math.max(aPortee, ennemis.filter((e) => e.signal).length)
  }
  expect(pire).toBeGreaterThanOrEqual(0.5)
  // Pressé par les autres, aucun n'entre dans le corps du joueur : l'écart entre les axes reste la somme des rayons.
  expect(dansLeJoueur).toBeGreaterThan(-0.001)
  // Ils l'ont rejoint : plusieurs donnent le signal en même temps, et il a reçu des coups. Aucun ne l'a déplacé.
  expect(aPortee).toBeGreaterThanOrEqual(2)
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  expect(auSol(partie.etat.joueur, joueur)).toBeLessThan(0.001)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

// --- La mesure et le rejeu ---

test('la mesure, trente boules et le robot sur le circuit du stand de tir pendant 30 s : trente en jeu, 0 mur traversé, des signaux et des coups', async () => {
  const partie = await creerPartie({ ennemis: departsAuxEntrees(ENTREES, Array<TypeEnnemi>(30).fill('boule')) })
  const robot = creerRobot(CIRCUIT)
  let signaux = 0
  for (let n = 0; n < 30 * 60; n++) {
    partie.avancer(robot.commandes(partie.etat))
    signaux += partie.etat.ennemis.filter((e) => e.signal).length
  }
  expect(partie.etat.ennemis).toHaveLength(30)
  expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
  // Plus d'un signal complet et plus d'un coup par ennemi.
  expect(signaux).toBeGreaterThan(30 * PAS_SIGNAL)
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(30)
  partie.liberer()
})

test('deux parties dans l’arène, la horde aux entrées, le robot du circuit tirant : le même état final, pas après pas', async () => {
  async function jouer() {
    const partie = await creerPartie({ decor: ARENE, ennemis: departsAuxEntrees(ARENE.entrees!, HORDE) })
    const robot = creerRobot(circuitArene)
    const etats: unknown[] = []
    for (let n = 0; n < 30 * 60; n++) {
      // Il tire droit devant lui, et sur le premier ennemi dès qu'il en a un à portée de signal.
      const proche = partie.etat.ennemis.findIndex((e) => e.signal)
      partie.avancer({ ...robot.commandes(partie.etat), ...(proche >= 0 ? viser(partie, proche) : {}), tir: true })
      if (n % 60 === 0) etats.push(structuredClone(partie.etat))
    }
    const fin = { etat: structuredClone(partie.etat), etats }
    partie.liberer()
    return fin
  }
  const a = await jouer()
  const b = await jouer()
  expect(a).toEqual(b)
  // La partie a été mouvementée : des ennemis des deux types, des balles reçues, des coups, des morts et des retours.
  expect(new Set(a.etat.ennemis.map((e) => e.type))).toEqual(new Set(LES_TYPES))
  expect(a.etat.compteurs.tues).toBeGreaterThan(0)
  expect(a.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  expect(a.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
})
