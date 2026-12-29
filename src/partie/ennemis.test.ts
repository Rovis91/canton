// Ticket #13 : les goules et les brutes, par l'interface de la partie. Critères de la spec E2 : C11 (seconde partie),
// C13, C15, C19, C22 (sans barricade), et le signal avant le coup (C14, sans barricade).
// Les valeurs de sensation (vitesses, points de vie, portées, durées du signal, dégâts) se lisent dans le code.
// Vagues, vie, armure et mort : vagues.test.ts.
// La règle « les ennemis barrent » est aussi essayée seule (`barrer`), contre des physiques fabriquées : les cas que le décor ne
// provoque pas à coup sûr.
import { expect, test } from 'vitest'
import { ARENE, ETAGE, LIAISONS } from './arene.ts'
import { PISTOLET } from './arme.ts'
import { STAND_DE_TIR, type Decor, type Pave } from './decor.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { DIFFICULTES, sansDegat, type Difficulte } from './difficulte.ts'
import { DISTANCE_ARRET, GRILLE_VUE, HATE, PAS_REPOS, PAS_SIGNAL, TYPES, aPortee, barrer, creerEnnemis, departsAuxEntrees, entreCentres, entreeLaPlusEloignee, type EtatEnnemi, type TypeEnnemi } from './ennemis.ts'
import { FILET } from './filet.ts'
import { MAX_ENNEMIS, creerNavigation } from './navigation.ts'
import { COMMANDES_NEUTRES, HAUTEUR_JOUEUR, HAUTEUR_YEUX, JOUEUR, RAYON_JOUEUR, creerPartie as creerPartieDuJeu, type Commandes, type Options, type Partie } from './partie.ts'
import { FACTEUR, MESURES } from './zones.ts'
import { creerHasard } from './pas.ts'
import { creerPhysique } from './physique.ts'

const { B } = DIFFICULTES
/** Sauf demande, les coups de ces essais ne retirent rien : le joueur y tient aussi longtemps qu'il le faut. */
const creerPartie = (options: Options = {}) => creerPartieDuJeu({ difficulte: sansDegat(B), ...options })
/** Un groupe des deux types, à poser aux entrées. */
const MELEE: TypeEnnemi[] = ['goule', 'goule', 'goule', 'brute', 'goule', 'goule', 'goule', 'brute']

const LES_TYPES = Object.keys(TYPES) as TypeEnnemi[]
/** Sans le boss, que son plomb couvre et dont le signal est plus long : boss.test.ts. */
const SANS_PLOMB = LES_TYPES.filter((type) => type !== 'boss')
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
  const partie = await creerPartie({ decor: ARENE, ennemis: [{ type: 'goule', x: 10, z: 30 }, { type: 'brute', ...passerelle! }] })
  expect(partie.etat.ennemis).toHaveLength(0)
  avancer(partie, 1)
  const [goule, brute] = partie.etat.ennemis
  expect(goule).toMatchObject({ type: 'goule', vie: B.ennemis.goule.vie, signal: false, touche: false })
  expect(auSol(goule!, { x: 10, z: 30 })).toBeLessThan(0.1)
  expect(goule!.pieds).toBeCloseTo(0, 2)
  expect(brute).toMatchObject({ type: 'brute', vie: B.ennemis.brute.vie })
  expect(auSol(brute!, passerelle!)).toBeLessThan(0.1)
  expect(brute!.pieds).toBeCloseTo(ETAGE, 2)
  partie.liberer()
})

test('les entrées de l’arène : le centre de chaque carré marqué au sol, à son niveau ; un groupe posé aux entrées s’y répartit tour à tour', () => {
  expect(ARENE.entrees).toEqual([
    { x: 28, z: 10, pieds: 0 },
    { x: 2, z: 28, pieds: 0 },
    { x: 22, z: 38, pieds: 0 },
    { x: 6, z: 2, pieds: 0 },
    { x: 2, z: 8, pieds: ETAGE },
  ])
  // Répartis tour à tour entre les entrées, chacun à moins de 2 m du centre de la sienne : dans son carré.
  const departs = departsAuxEntrees(ARENE.entrees!, MELEE)
  expect(departs.map((d) => d.type)).toEqual(MELEE)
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
  const tous = (nombre: number) => departsAuxEntrees(ARENE.entrees!, Array<TypeEnnemi>(nombre).fill('goule'))
  const pleine = await creerPartie({ decor: ARENE, ennemis: tous(MAX_ENNEMIS) })
  avancer(pleine, 1)
  expect(pleine.etat.ennemis).toHaveLength(MAX_ENNEMIS)
  pleine.liberer()
  const deTrop = await creerPartie({ decor: ARENE, ennemis: tous(MAX_ENNEMIS + 1) })
  expect(() => avancer(deTrop, 1)).toThrow('Apparition refusée')
  deTrop.liberer()
  // Hors de tout sol praticable, aussi : à 8 m au-dessus de la place.
  const enLAir = await creerPartie({ decor: ARENE, ennemis: [{ type: 'goule', x: 22, z: 28, pieds: 8 }] })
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
    // Le pêcheur s'arrête avant, d'où il peut lancer son filet.
    const pret = ({ signal, geste }: EtatEnnemi) => signal || geste === 'balance'
    while (!pret(partie.etat.ennemis[0]!) && partie.etat.pas < limite) avancer(partie, 1)
    const ennemi = partie.etat.ennemis[0]!
    expect(pret(ennemi), `depuis (${x} ; ${z}), arrêté en (${ennemi.x.toFixed(1)} ; ${ennemi.z.toFixed(1)})`).toBe(true)
    expect(auSol(ennemi, partie.etat.joueur)).toBeLessThanOrEqual(type === 'pecheur' ? FILET.portee : signalA(type))
    if (type !== 'pecheur') expect(Math.abs(ennemi.pieds - partie.etat.joueur.pieds)).toBeLessThan(1.5)
    expect(partie.etat.compteurs.replacements).toBe(0)
    partie.liberer()
  }
})

// --- C15 : vitesses et résistance ---

test.for(LES_TYPES)('C15, %s : il avance à la vitesse du code', async (type) => {
  // Assez loin pour que le boss ne s'arrête pas balancer son grappin.
  const partie = await creerPartie({ depart: { x: 11, z: -2 }, ennemis: [{ type, x: -11, z: -2 }] })
  avancer(partie, 20)
  const depart = { ...partie.etat.ennemis[0]! }
  avancer(partie, 60)
  expect(auSol(depart, partie.etat.ennemis[0]!)).toBeCloseTo((B as Difficulte).ennemis[type].vitesse ?? TYPES[type].vitesse, 2)
  partie.liberer()
})

test('C15, S16 : la goule et la brute vont moins vite que la marche du joueur ; la sprinteuse et l’échafaudeur, plus vite que sa marche et moins vite que sa course, même pressés parmi les derniers', () => {
  for (const type of ['goule', 'brute'] as const) expect(TYPES[type].vitesse, type).toBeLessThan(DEPLACEMENT.marche)
  for (const type of ['sprinteuse', 'echafaudeur'] as const) {
    expect(TYPES[type].vitesse, type).toBeGreaterThan(DEPLACEMENT.marche)
    expect(TYPES[type].vitesse, type).toBeLessThan(7.3) // S16
    expect(TYPES[type].vitesse * HATE, type).toBeLessThan(DEPLACEMENT.sprint)
  }
})

test('C15 : la brute est plus lente et plus résistante que la goule ; les tailles sont celles de la spec', () => {
  expect(TYPES.brute.vitesse).toBeLessThan(TYPES.goule.vitesse)
  expect(B.ennemis.brute.vie).toBeGreaterThan(B.ennemis.goule.vie)
  // 0,8 m et 1,4 m de diamètre : fixés par la spec, la navigation et les portes en dépendent.
  expect([TYPES.goule.rayon, TYPES.brute.rayon]).toEqual([0.4, 0.7])
})

test.for([...LES_TYPES.map((type) => [type, type === 'sprinteuse' || type === 'echafaudeur' ? 'court' : 'marche'] as const)])('%s : un joueur qui %s en ligne droite devant lui le distance sans recevoir de coup', async ([type, comment]) => {
  // L'ennemi part derrière lui, juste hors de portée de signal.
  const partie = await creerPartie({ depart: { x: -8, z: -2 }, ennemis: [{ type, x: -8.5 - signalA(type), z: -2 }] })
  avancer(partie, 1)
  const ecart = auSol(partie.etat.ennemis[0]!, partie.etat.joueur)
  avancer(partie, 80, { avant: 1, lacet: EST, sprint: comment === 'court' })
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(ecart)
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  partie.liberer()
})

test('S16 : la sprinteuse gagne sur un joueur qui ne fait que marcher', async () => {
  const partie = await creerPartie({ depart: { x: -8, z: -2 }, ennemis: [{ type: 'sprinteuse', x: -8.5 - signalA('sprinteuse'), z: -2 }] })
  avancer(partie, 1)
  const ecart = auSol(partie.etat.ennemis[0]!, partie.etat.joueur)
  avancer(partie, 60, { avant: 1, lacet: EST })
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(ecart)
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

// Le pêcheur recule de qui l'approche et lance son filet : filet.test.ts.
test.for(SANS_PLOMB.filter((type) => type !== 'pecheur'))('%s : tout coup est précédé du signal complet ; deux coups sont séparés du signal, du repos et d’un pas ; arrêté à portée, pas de replacement', async (type) => {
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
  // Joueur au bord de l'estrade, goule en bas, 3 cm en deçà de sa portée. Elle part vers la rampe et s'éloigne pendant son signal.
  const z = 8.45 - Math.sqrt((signalA('goule') - 0.03) ** 2 - 0.6 ** 2)
  const partie = await creerPartie({ difficulte: B, depart: { x: -10, z: 8.45, pieds: 1 }, ennemis: [{ type: 'goule', x: -9.4, z }] })
  avancer(partie, 1)
  expect(partie.etat.ennemis[0]!.signal).toBe(true)
  avancer(partie, PAS_SIGNAL)
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(coupA('goule'))
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  expect(partie.etat.vie).toBe(JOUEUR.vie)
  partie.liberer()
})

// Le stand de tir, plus un enclos de quatre murets de 0,5 m autour de (8, -6) : la goule n'en sort pas, mais la ligne entre
// les deux centres passe au-dessus. Les distances se règlent alors au centimètre, par la place du joueur.
const avec = (...paves: Pave[]): Decor => ({ ...STAND_DE_TIR, paves: [...STAND_DE_TIR.paves, ...paves] })
const ENCLOS: Pave[] = [
  { type: 'mur', centre: [8, 0.25, -7.6], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [8, 0.25, -4.4], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [6.4, 0.25, -6], taille: [0.2, 0.5, 3.4] },
  { type: 'mur', centre: [9.6, 0.25, -6], taille: [0.2, 0.5, 3.4] },
]
const AVEC_ENCLOS = avec(...ENCLOS)
const DANS_L_ENCLOS = { type: 'goule', x: 7.47, z: -6.07 } as const

test.for([['en deçà', -0.1], ['au-delà', 0.1]] as const)('joueur à 10 cm %s de la portée du signal, face à la goule retenue par un muret : le signal commence à cette portée, pas avant', async ([, ecart]) => {
  const distance = signalA('goule') + ecart
  const partie = await creerPartie({ decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - distance, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
  // La goule glisse lentement le long du muret vers le joueur : partie au-delà de la portée, elle met quelques pas à y entrer.
  const distances: number[] = []
  do {
    avancer(partie, 1)
    distances.push(auSol(partie.etat.ennemis[0]!, partie.etat.joueur))
  } while (!partie.etat.ennemis[0]!.signal && distances.length < 150)
  expect(distances.at(-1)).toBeLessThanOrEqual(signalA('goule'))
  if (ecart > 0) expect(distances.at(-2)).toBeGreaterThan(signalA('goule'))
  else expect(distances).toHaveLength(1)
  partie.liberer()
})

test('le joueur recule pendant le signal : il reçoit le coup si la fin du signal le trouve à portée de frappe, et seulement alors', async () => {
  // Il reste immobile un nombre de pas du signal, de aucun à tous, puis s'éloigne en marchant : d'un cas au suivant, la
  // distance à la fin du signal change d'un pas de marche, et la portée de frappe tombe entre deux cas.
  const fins: { distance: number; coup: boolean }[] = []
  for (let immobile = 0; immobile <= PAS_SIGNAL; immobile++) {
    const partie = await creerPartie({ difficulte: B, decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - signalA('goule') + 0.1, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]!.signal).toBe(true)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { avant: pas > immobile ? 1 : 0, lacet: OUEST })
    expect(partie.etat.ennemis[0]!.signal).toBe(false)
    expect(partie.etat.vie).toBe(JOUEUR.vie - partie.etat.compteurs.coupsRecus * B.ennemis.goule.degats)
    fins.push({ distance: auSol(partie.etat.ennemis[0]!, partie.etat.joueur), coup: partie.etat.compteurs.coupsRecus === 1 })
    partie.liberer()
  }
  for (const { distance, coup } of fins) expect(coup, `à ${distance} m`).toBe(distance <= coupA('goule'))
  expect(fins.map((f) => f.coup)).toContain(true)
  expect(fins.map((f) => f.coup)).toContain(false)
})

test('à la fin du signal, un joueur monté à plus de 1,5 m au-dessus de la goule ne reçoit pas le coup', async () => {
  // Un socle de 1,3 m sans rampe : la goule reste en bas, à portée du joueur posé au bord. Le joueur saute pendant le signal.
  const decor = avec({ type: 'estrade', centre: [6, 0.65, -6], taille: [3, 1.3, 3] })
  for (const saute of [false, true]) {
    const partie = await creerPartie({ difficulte: B, decor, depart: { x: 6, z: -7.1, pieds: 1.3 }, ennemis: [{ type: 'goule', x: 6, z: -9 }] })
    let attente = 0
    do avancer(partie, 1)
    while (!partie.etat.ennemis[0]!.signal && ++attente < 300)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { saut: saute && pas >= 8 && pas <= 10 })
    const { joueur, ennemis, compteurs } = partie.etat
    expect(auSol(ennemis[0]!, joueur)).toBeLessThan(coupA('goule'))
    if (saute) expect(joueur.pieds - ennemis[0]!.pieds).toBeGreaterThan(1.5)
    else expect(joueur.pieds - ennemis[0]!.pieds).toBeLessThan(1.5)
    expect(compteurs.coupsRecus).toBe(saute ? 0 : 1)
    expect(partie.etat.vie).toBe(saute ? JOUEUR.vie : JOUEUR.vie - B.ennemis.goule.degats)
    partie.liberer()
  }
})

test('à la fin du signal, un joueur passé derrière un pavé, à portée de frappe, ne reçoit pas le coup', async () => {
  // Le même enclos ; avec ou sans un écran haut derrière lequel le joueur passe pendant le signal. Les places sont celles du
  // décor (muret, écran) : le montage tient tant que le signal de la goule porte à plus de 1,35 m de son axe.
  const ecran: Pave = { type: 'mur', centre: [6.4, 2, -6.85], taille: [0.2, 4, 1.7] }
  for (const decor of [AVEC_ENCLOS, avec(...ENCLOS, ecran)]) {
    const partie = await creerPartie({ difficulte: B, decor, depart: { x: 5.65, z: -5.5 }, ennemis: [{ type: 'goule', x: 7, z: -5.5 }] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]!.signal).toBe(true)
    for (let pas = 1; pas <= PAS_SIGNAL; pas++) avancer(partie, 1, { avant: pas <= 14 ? 1 : 0 })
    expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(coupA('goule'))
    expect(partie.etat.compteurs.coupsRecus).toBe(decor === AVEC_ENCLOS ? 1 : 0)
    expect(partie.etat.vie).toBe(decor === AVEC_ENCLOS ? JOUEUR.vie - B.ennemis.goule.degats : JOUEUR.vie)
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
  expect(partie.etat.ennemis[0]).toMatchObject({ touche: false, vie: B.ennemis[type].vie })
  let pas = 0
  while (!partie.etat.ennemis[0]!.signal && pas < 600) avancer(partie, 1), pas++
  expect(pas).toBeGreaterThan(20)
  expect(pas).toBeLessThan(600)
  expect(partie.etat.compteurs).toMatchObject({ tues: 0, coupsRecus: 0 })
  partie.liberer()
})

// --- Balles et points de vie (C22, sans barricade) ---

test.for(SANS_PLOMB)('%s : chaque balle lui retire les dégâts du pistolet, il marque le coup, et meurt à zéro point de vie', async (type) => {
  const partie = await creerPartie({ ennemis: [{ type, x: 0, z: -6 }], hasard: () => 0 })
  avancer(partie, 30)
  let reste: number = B.ennemis[type].vie
  for (let n = 0; partie.etat.compteurs.tues === 0 && n < 2000; n++) {
    avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
    if (!partie.etat.evenements.some((e) => e.type === 'tir')) continue
    // La tête compte double : de face, celle de l'échafaudeur, qui va à quatre pattes, cache son corps.
    const { zone, degats } = partie.etat.evenements.find((e) => e.type === 'touche')!
    expect(degats).toBe(PISTOLET.degats * FACTEUR[zone])
    reste -= degats
    // La balle s'arrête dans l'ennemi : pas d'impact sur le décor derrière lui.
    expect(partie.etat.evenements.some((e) => e.type === 'impact')).toBe(false)
    if (reste > 0) expect(partie.etat.ennemis[0]).toMatchObject({ touche: true, vie: reste })
  }
  expect(reste).toBeLessThanOrEqual(0)
  expect(partie.etat.compteurs.tues).toBe(1)
  expect(partie.etat.ennemis).toHaveLength(0)
  // Sa mort est dite au pas où il sort du jeu : qui, quoi, où, par quoi.
  expect(partie.etat.evenements.filter((e) => e.type === 'mort')).toEqual([{ type: 'mort', ennemi: 0, sorte: type, point: [expect.closeTo(0, 1), 0, expect.any(Number)], cause: 'balle', zone: expect.stringMatching(/^(buste|jambes|tete)$/), direction: expect.any(Array) }])
  partie.liberer()
})

test.for(SANS_PLOMB)('%s : la balle touche son corps, pas au-delà de sa largeur', async (type) => {
  const { corps: rayon } = MESURES[type]
  // De quoi survivre à la balle, quel que soit son type.
  const vie = 2 * PISTOLET.degats
  const difficulte = { ...B, ennemis: { ...B.ennemis, [type]: { ...B.ennemis[type], vie } } }
  for (const [part, touche] of [[0.9, true], [1.1, false]] as const) {
    const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type, x: 0, z: 2 }], difficulte, hasard: () => 0 })
    avancer(partie, 1)
    // Visée basse, décalée sur le côté de cette part de sa demi-largeur.
    const { joueur, ennemis } = partie.etat
    const cible = { x: ennemis[0]!.x + part * rayon, z: ennemis[0]!.z }
    const lacet = Math.atan2(joueur.x - cible.x, joueur.z - cible.z)
    const tangage = Math.atan2(ennemis[0]!.pieds + rayon - (joueur.pieds + HAUTEUR_YEUX), auSol(joueur, cible))
    avancer(partie, 1, { lacet, tangage, tir: true })
    expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir', touche ? 'touche' : 'impact'])
    expect(partie.etat.ennemis[0]!.vie, `à ${part} de sa largeur`).toBe(touche ? vie - PISTOLET.degats : vie)
    partie.liberer()
  }
})

test('une balle ne traverse pas un ennemi : de deux goules alignées, seule la première la reçoit', async () => {
  // La seconde est juste derrière la première : la balle tirée des yeux vers elle traverse d'abord le corps de la première.
  const partie = await creerPartie({ depart: { x: 0, z: 8 }, ennemis: [{ type: 'goule', x: 0, z: 4 }, { type: 'goule', x: 0, z: 3.1 }], hasard: () => 0 })
  avancer(partie, 1)
  avancer(partie, 1, { ...viser(partie, 1), tir: true })
  const [devant, derriere] = partie.etat.ennemis
  expect(devant).toMatchObject({ touche: true, vie: B.ennemis.goule.vie - PISTOLET.degats })
  expect(derriere).toMatchObject({ touche: false, vie: B.ennemis.goule.vie })
  expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir', 'touche'])
  partie.liberer()
})

test('tuée, la goule sort du jeu et ne revient pas', async () => {
  const partie = await creerPartie({ depart: { x: 0, z: -8 }, ennemis: [{ type: 'goule', x: 0, z: 11 }], hasard: () => 0 })
  avancer(partie, 1)
  for (let n = 0; partie.etat.compteurs.tues === 0 && n < 1200; n++) avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
  expect(partie.etat.compteurs.tues).toBe(1)
  avancer(partie, 600)
  expect(partie.etat.ennemis).toHaveLength(0)
  expect(partie.etat.compteurs.tues).toBe(1)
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

test('une goule enfermée, hors de portée de coup, est replacée au bout de 5 s à l’entrée la plus éloignée', async () => {
  const partie = await creerPartie({ decor: AVEC_CAGE, depart: { x: 0, z: -8 }, ennemis: [{ type: 'goule', x: 8, z: -8 }] })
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
  expect(partie.etat.journal.vagues.map((vague) => vague.replacements)).toEqual([1])
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  partie.liberer()
})

// Test du sceptique (revue du ticket #23) : la condition « chemin complet » de l'attente de son tour.
test('une goule enfermée, sans chemin, est replacée même quand un autre ennemi attaque le joueur', async () => {
  const partie = await creerPartie({ decor: AVEC_CAGE, depart: { x: 0, z: -8 }, ennemis: [{ type: 'goule', x: 8, z: -8 }, { type: 'goule', x: 1.5, z: -8 }] })
  avancer(partie, 900)
  // L'autre goule frappe le joueur pendant tout l'essai.
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(5)
  expect(partie.etat.compteurs.replacements).toBe(1)
  partie.liberer()
})

// Le stand de tir, plus un cul-de-sac de 1,6 m de large, fermé à l'est : on n'y tient qu'en file.
const CUL_DE_SAC = avec(
  { type: 'mur', centre: [8, 2, -8.925], taille: [4, 4, 0.25] },
  { type: 'mur', centre: [8, 2, -7.075], taille: [4, 4, 0.25] },
  { type: 'mur', centre: [10.125, 2, -8], taille: [0.25, 4, 2.1] },
)

/**
 * Amendement 1 de la spec E2, « attente de son tour » (ticket #23), par les ennemis seuls : le joueur au fond du cul-de-sac, une
 * brute qui le frappe, une goule dans la file derrière elle, trop loin pour frapper. La brute est tuée juste
 * avant le pas où la goule, immobile depuis 5 s, est jugée. Rend les replacements comptés jusqu'à ce jugement, puis jusqu'au suivant.
 */
async function fileDerriereUnEnnemiTue(joueurEnleve: boolean) {
  const navigation = await creerNavigation(CUL_DE_SAC)
  const physique = await creerPhysique(CUL_DE_SAC.paves, CUL_DE_SAC.depart)
  const ennemis = creerEnnemis(navigation, physique.lancerRayon, CUL_DE_SAC.entrees!)
  const joueur = { x: 9.2, z: -8, pieds: 0, lacet: 0 }
  ennemis.ajouter('brute', { x: 7, z: -8 }, 1)
  ennemis.ajouter('goule', { x: 5, z: -8 }, 1)
  const goule = () => ennemis.etat().find((e) => e.type === 'goule')!
  // La mesure des 5 s, refaite ici : les pas depuis le dernier endroit d'où la goule a bougé de 0,5 m.
  let repere = { x: goule().x, z: goule().z }
  let surPlace = 0
  let replacements = 0
  /** Avance jusqu'au pas où la goule est jugée ; `avant` est appelé juste avant ce pas. */
  const jusquAuJugement = (avant = () => {}) => {
    for (let n = 0; n < 1200; n++) {
      if (surPlace === 299) avant()
      const replacee = ennemis.avancer(joueur).replacements > 0
      if (replacee) replacements++
      // Replacée, elle a été jugée à ce pas, là où elle était.
      if (!replacee && auSol(goule(), repere) < 0.5 && ++surPlace < 300) continue
      const juge = replacee || surPlace >= 300
      repere = { x: goule().x, z: goule().z }
      surPlace = 0
      if (juge) return
    }
    throw new Error('la goule n’est jamais restée 5 s sur place')
  }
  jusquAuJugement(() => {
    // Jusque-là, la brute est à portée de coup du joueur : elle l'attaque.
    expect(auSol(ennemis.etat().find((e) => e.type === 'brute')!, joueur)).toBeLessThanOrEqual(signalA('brute'))
    expect(ennemis.tirer([joueur.x, TYPES.brute.rayon, joueur.z], [-1, 0, 0], 10, 1)).toMatchObject({ type: 'brute', mort: true })
    // Enlevé à 6 m du sol, plus haut que la recherche du point au plus près (5 m sous ses pieds, règle « hors d'atteinte » de
    // E4) : plus personne ne peut le frapper, et la goule ira l'attendre là où elle le visait.
    if (joueurEnleve) joueur.pieds = 6
  })
  const premier = { replacements, distance: auSol(goule(), joueur), signal: goule().signal }
  jusquAuJugement()
  navigation.liberer()
  physique.liberer()
  return { premier, replacements }
}

test('attente de son tour : celui qui frappait vient d’être tué, le suivant n’est pas encore à portée au pas du jugement ; l’ennemi de la file n’est pas replacé', async () => {
  const { premier, replacements } = await fileDerriereUnEnnemiTue(false)
  // Au pas du jugement, plus personne n'attaque : la goule n'est pas encore à portée de coup.
  expect(premier.distance).toBeGreaterThan(signalA('goule'))
  expect(premier.signal).toBe(false)
  expect(premier.replacements).toBe(0)
  // Elle prend la place et frappe à son tour : jugée de nouveau 5 s plus tard, elle n'est pas replacée.
  expect(replacements).toBe(0)
})

test('attente de son tour : quand personne n’a attaqué sa cible dans les 5 s, l’ennemi immobile est replacé, même avec un chemin complet', async () => {
  const { premier, replacements } = await fileDerriereUnEnnemiTue(true)
  expect(premier.replacements).toBe(0)
  expect(replacements).toBe(1)
})

test('C11 bis : replacée, la goule ne reparaît pas à une entrée que le joueur voit ; s’il regarde la plus éloignée, elle prend la plus éloignée de celles qu’il ne voit pas', async () => {
  // Tourné vers le sud, un peu à l'ouest, le joueur voit l'entrée sud, à 15 m, et celle de l'ouest ; celles du nord et de l'est
  // sont tout entières hors de l'angle de sa vue, celle de l'est la plus loin (12,6 m).
  const partie = await creerPartie({ decor: AVEC_CAGE, depart: { x: -1, z: -4 }, ennemis: [{ type: 'goule', x: 8, z: -8 }] })
  expect(entreeLaPlusEloignee(ENTREES, partie.etat.joueur)).toMatchObject({ x: 0, z: 11 })
  while (partie.etat.compteurs.replacements === 0 && partie.etat.pas < 900) avancer(partie, 1, { lacet: Math.PI - 0.2 })
  expect(partie.etat.compteurs.replacements).toBe(1)
  expect(auSol(partie.etat.ennemis[0]!, { x: 11, z: 0 })).toBeLessThan(0.3)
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

test('E4 C22 : le joueur qui saute contre une goule ne passe pas au-dessus', async () => {
  // Parti contre elle, il saute en avançant : son saut ne porte pas ses pieds au-dessus d'elle, elle le barre tout du long.
  const partie = await devant('goule', 0.8)
  let plusHaut = 0
  for (let n = 0; n < 90; n++) {
    avancer(partie, 1, { avant: 1, lacet: NORD, saut: n < 3 || (n > 45 && n < 48) })
    const { joueur, ennemis } = partie.etat
    plusHaut = Math.max(plusHaut, joueur.pieds)
    expect(auSol(ennemis[0]!, joueur), `pas ${n}`).toBeGreaterThanOrEqual(contact('goule') - 1e-3)
    expect(joueur.z, `pas ${n}`).toBeGreaterThan(ennemis[0]!.z)
  }
  // Il a bien sauté, et moins haut qu'elle.
  expect(plusHaut).toBeGreaterThan(1)
  expect(plusHaut).toBeLessThan(TYPES.goule.hauteur)
  partie.liberer()
})

test.for(LES_TYPES)('C19, retombé dans une %s : il n’avance pas vers son axe, et en sort en s’éloignant', async (type) => {
  // Tombé sur elle (d'un étage, d'une caisse), à 20 cm de son axe : rien ne le porte, il se pose au sol, dans son corps. Lâché de
  // 1,40 m : plus haut, elle ne le tiendrait plus pour à son niveau et bougerait pendant sa chute.
  const partie = await creerPartie({ depart: { x: 0.2, z: 2, pieds: 1.4 }, ennemis: [{ type, x: 0, z: 2 }] })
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

test('C19 : au sol sous le pont, le joueur n’est pas barré par une goule qui marche sur le pont', async () => {
  const partie = await creerPartie({ decor: ARENE, depart: { x: 28, z: 14.5 }, ennemis: [{ type: 'goule', x: 28, z: 14, pieds: ETAGE }] })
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
  expect(auPlusPres).toBeLessThan(contact('goule')) // il est passé sous elle
  expect(auSol(partie.etat.ennemis[0]!, depart)).toBeGreaterThan(0.5) // et elle marchait
  expect(partie.etat.ennemis[0]!.pieds).toBeGreaterThan(ETAGE - 0.1) // elle s'apprête à sauter vers lui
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
  const partie = await creerPartie({ decor: ARENE, ennemis: departsAuxEntrees(ARENE.entrees!, MELEE) })
  let dedans = Infinity
  let quand = -1
  for (let n = 0; n < 40 * 60; n++) {
    avancer(partie, 1, { avant: n % 300 > 200 ? 0 : 1, lacet: n * tour, sprint })
    const { ennemis, joueur } = partie.etat
    for (const e of ennemis) {
      const ecart = auSol(e, joueur) - contact(e.type)
      if (joueur.pieds < e.pieds + TYPES[e.type].hauteur && joueur.pieds + HAUTEUR_JOUEUR > e.pieds && ecart < dedans) [dedans, quand] = [ecart, n]
    }
  }
  expect(dedans, `au pas ${quand}`).toBeLessThan(0.1) // il est allé au contact
  expect(dedans, `au pas ${quand}`).toBeGreaterThan(-0.0005)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

// Seconde revue du ticket #13 (B2) : la règle se juge sur la position où le déplacement réel mène le joueur. Sur une rampe, la
// physique raccourcit le pas dans le sens de la montée : la demande est déviée jusqu'à ce que le déplacement réel tienne la règle.

/** Les deux rampes de l'arène montent vers l'est, du sol à l'étage. */
const RAMPES = [['A', LIAISONS.escalierA], ['B', LIAISONS.escalierB]] as const
/**
 * Au milieu d'une rampe, une goule. Le joueur part plus près d'elle que sa distance d'arrêt (elle ne bouge donc pas tant qu'il
 * est là), décalé de 35 cm sur le côté, et avance en biais vers elle : en contrebas, il monte ; au-dessus, il descend.
 */
const EN_BIAIS = [
  ['monte', -1, EST - 0.3, -0.35],
  ['descend', 1, OUEST - 0.5, 0.35],
] as const
const SUR_UNE_RAMPE = RAMPES.flatMap(([nom, rampe]) => EN_BIAIS.flatMap(([sens, cote, cap, decalage]) => ALLURES.map(([allure, sprint]) => [`${nom}, le joueur ${sens} ${allure}`, rampe, cote, cap, decalage, sprint] as const)))

test.for(SUR_UNE_RAMPE)('C19 sur la rampe %s, en biais le long d’une goule immobile : il glisse et passe, sans une demi-seconde de plus que sans elle', async ([, rampe, cote, cap, decalage, sprint]) => {
  const hauteur = (x: number) => ((x - rampe.x[0]) * ETAGE) / (rampe.x[1] - rampe.x[0])
  const goule = { x: (rampe.x[0] + rampe.x[1]) / 2, z: (rampe.z[0] + rampe.z[1]) / 2 }
  const recul = Math.sqrt((TYPES.goule.rayon + DISTANCE_ARRET - 0.04) ** 2 - decalage ** 2)
  const depart = { x: goule.x + cote * recul, z: goule.z + decalage }
  /** Nombre de pas que le joueur met à dépasser le milieu de la rampe d'un mètre, et son plus petit écart à la goule. */
  async function passer(ennemis: Options['ennemis']) {
    const partie = await creerPartie({ decor: ARENE, depart: { ...depart, pieds: hauteur(depart.x) + 0.05 }, ennemis })
    avancer(partie, 15) // il se pose sur la rampe, la goule apparaît
    expect(partie.etat.joueur).toMatchObject({ auSol: true })
    let auPlusPres = Infinity
    let pas = 0
    for (; pas < 120 && cote * (partie.etat.joueur.x - goule.x) > -1; pas++) {
      avancer(partie, 1, { avant: 1, lacet: cap, sprint })
      for (const e of partie.etat.ennemis) auPlusPres = Math.min(auPlusPres, auSol(e, partie.etat.joueur))
    }
    expect(partie.etat.compteurs.mursTraverses).toBe(0)
    partie.liberer()
    return { pas, auPlusPres }
  }
  const sansElle = await passer([])
  const avecElle = await passer([{ type: 'goule', ...goule, pieds: hauteur(goule.x) }])
  expect(sansElle.pas).toBeLessThan(60)
  expect(avecElle.pas).toBeLessThan(sansElle.pas + 30)
  // Il l'a longée, à la marge de 5 cm de la spec, sans y entrer.
  expect(avecElle.auPlusPres).toBeGreaterThanOrEqual(contact('goule'))
  expect(avecElle.auPlusPres).toBeLessThan(contact('goule') + 0.06)
})

test('C19 sur la rampe B, là où la sonde de la seconde revue trouvait le joueur gelé : il continue de monter', async () => {
  // La sonde menait le joueur par des points de passage au milieu de la horde ; son trajet change avec le moindre chiffre de la
  // règle, sa situation au pas 410 est donc reprise telle quelle. Le joueur monte la rampe B en marche, contre son garde-corps
  // nord, une goule à 5 mm de la marge sur son côté sud, deux autres qui arrivent : il montait de 3 m en 40 pas avant la première
  // correction, et restait sur place après elle.
  const hauteur = (x: number) => ((x - LIAISONS.escalierB.x[0]) * ETAGE) / (LIAISONS.escalierB.x[1] - LIAISONS.escalierB.x[0])
  const depart = { x: 33.1402, z: 16.6464 }
  const goules = [{ x: 33.1263, z: 17.4515 }, { x: 33.9437, z: 17.3297 }, { x: 32.1686, z: 17.5219 }]
  const partie = await creerPartie({ decor: ARENE, depart: { ...depart, pieds: hauteur(depart.x) + 0.05 }, ennemis: goules.map((b) => ({ type: 'goule', ...b, pieds: hauteur(b.x) })) })
  avancer(partie, 5) // il se pose sur la rampe, les goules apparaissent
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(contact('goule') + 0.06)
  const { x } = partie.etat.joueur
  for (let n = 0; n < 40; n++) avancer(partie, 1, { avant: 1, lacet: Math.atan2(partie.etat.joueur.x - 41, partie.etat.joueur.z - 18) })
  expect(partie.etat.joueur.x - x).toBeGreaterThan(2)
  expect(Math.min(...partie.etat.ennemis.map((e) => auSol(e, partie.etat.joueur)))).toBeGreaterThanOrEqual(contact('goule'))
  partie.liberer()
})

test('C19 sur une rampe, 5 s immobile puis 5 s à pousser droit sur une goule en contrebas : le joueur ne s’en rapproche pas', async () => {
  // Immobile sur une pente, le joueur glisse de quelques centièmes de millimètre par pas vers le bas : la règle le retient aussi.
  const rampe = LIAISONS.escalierA
  const goule = { x: 12, z: 10 }
  const hauteur = (x: number) => ((x - rampe.x[0]) * ETAGE) / (rampe.x[1] - rampe.x[0])
  const depart = { x: goule.x + contact('goule') + 0.02, z: goule.z }
  const partie = await creerPartie({ decor: ARENE, depart: { ...depart, pieds: hauteur(depart.x) }, ennemis: [{ type: 'goule', ...goule, pieds: hauteur(goule.x) }] })
  avancer(partie, 1)
  const ecart = () => auSol(partie.etat.ennemis[0]!, partie.etat.joueur)
  const auDepart = ecart()
  expect(auDepart).toBeLessThan(contact('goule') + 0.05)
  for (let n = 0; n < 600; n++) {
    avancer(partie, 1, n < 300 ? {} : { avant: 1, lacet: OUEST })
    expect(ecart(), `pas ${n}`).toBeGreaterThan(auDepart - 1e-4)
  }
  partie.liberer()
})

test('C19 sur le plat, loin de tout mur : le joueur qui tourne autour d’une goule immobile en la longeant avance à chaque pas', async () => {
  // Revue du ticket #13 (m1) : la physique rend le déplacement demandé à quelques centièmes de millimètre près ; jugé au micron,
  // un pas le long de la goule était refusé de temps à autre, et le joueur restait sur place ce pas-là.
  const goule = { x: 5.2, z: 22.3 }
  for (const [, sprint] of ALLURES)
    for (let k = 0; k < 16; k++) {
      const angle = (k * Math.PI) / 8
      const partie = await creerPartie({ decor: ARENE, depart: { x: goule.x + (contact('goule') + 0.08) * Math.sin(angle), z: goule.z + (contact('goule') + 0.08) * Math.cos(angle) }, ennemis: [{ type: 'goule', ...goule }] })
      avancer(partie, 1)
      for (let n = 0; n < 40; n++) {
        const avant = { ...partie.etat.joueur }
        const e = partie.etat.ennemis[0]!
        // Il vise à 60° de la goule, toujours du même côté.
        avancer(partie, 1, { avant: 1, lacet: Math.atan2(avant.x - e.x, avant.z - e.z) + Math.PI / 3, sprint })
        const allure = sprint ? DEPLACEMENT.sprint : DEPLACEMENT.marche
        expect(auSol(avant, partie.etat.joueur), `${sprint ? 'au sprint' : 'en marche'}, départ ${k}, pas ${n}`).toBeGreaterThan((allure / 60) * 0.8)
        expect(auSol(e, partie.etat.joueur)).toBeGreaterThanOrEqual(contact('goule'))
      }
      partie.liberer()
    }
})

// Le mur intérieur nord-sud du stand de tir : sa face est en x = 4,25, le joueur le touche en x = 4,65.
const CONTRE_LE_MUR = 4.65
/** Le joueur en (x, 5), un ennemi à cette distance de lui dans la direction donnée (angle depuis le nord, vers l'est). */
async function presDuMur(type: TypeEnnemi, x: number, distance: number, angle: number) {
  const partie = await creerPartie({ depart: { x, z: 5 }, ennemis: [{ type, x: x + distance * Math.sin(angle), z: 5 - distance * Math.cos(angle) }] })
  avancer(partie, 1)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeCloseTo(distance, 2)
  return partie
}

test.for(aChaqueAllure('pris entre un mur et une'))('C19, %s immobile, 3 s : le joueur que le mur renvoie vers elle ne bouge pas, et repart en s’éloignant', async ([, type, sprint]) => {
  // Contre le mur, l'ennemi au nord-est dans la marge de 5 cm : il pousse vers le nord-ouest, le mur ne lui laisse que le nord,
  // qui le rapproche de l'ennemi. Dévier et raccourcir n'y changent rien : dernier recours, il ne bouge pas au sol.
  const partie = await presDuMur(type, CONTRE_LE_MUR, contact(type) + 0.03, Math.PI / 4)
  const depart = { ...partie.etat.joueur }
  const ennemi = { ...partie.etat.ennemis[0]! }
  const auDepart = auSol(ennemi, depart)
  for (let n = 0; n < 180; n++) {
    avancer(partie, 1, { avant: 1, lacet: Math.PI / 4, sprint })
    // Au cinquième de millimètre : au sprint, dans les quatre premiers pas, la physique écarte deux fois le joueur du mur sans
    // qu'il l'ait demandé, vers l'ennemi (0,14 mm en tout, mesuré) ; ensuite plus rien.
    expect(auSol(ennemi, partie.etat.joueur), `pas ${n}`).toBeGreaterThanOrEqual(auDepart - 2e-4)
  }
  expect(auSol(depart, partie.etat.joueur)).toBeLessThan(0.001)
  expect(auSol(partie.etat.ennemis[0]!, ennemi)).toBeLessThan(0.001)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  avancer(partie, 10, { avant: 1, lacet: Math.PI }) // vers le sud, le long du mur : à la vitesse de marche
  expect(partie.etat.joueur.z).toBeCloseTo(depart.z + (10 * DEPLACEMENT.marche) / 60, 2)
  partie.liberer()
})

test.for(aChaqueAllure('le long d’un mur vers une'))('C19, %s immobile sur le côté, 3 s : le joueur avance jusqu’à la marge de 5 cm et s’y tient', async ([, type, sprint]) => {
  // L'ennemi à l'est-nord-est, hors de la marge : le joueur glisse vers le nord le long du mur. Dévier ne suffit pas (le mur ne rend
  // presque rien de ce qu'on retire vers l'est) : le pas qui franchirait la marge est raccourci à ce qu'elle permet.
  const partie = await presDuMur(type, CONTRE_LE_MUR, contact(type) + 0.2, 0.3 * Math.PI)
  const ennemi = { ...partie.etat.ennemis[0]! }
  for (let n = 0; n < 180; n++) {
    avancer(partie, 1, { avant: 1, lacet: Math.PI / 6, sprint })
    expect(auSol(ennemi, partie.etat.joueur), `pas ${n}`).toBeGreaterThanOrEqual(contact(type) + 0.05 - 2e-4)
  }
  expect(auSol(ennemi, partie.etat.joueur)).toBeLessThan(contact(type) + 0.05 + 2e-4)
  expect(partie.etat.joueur.x).toBeLessThan(CONTRE_LE_MUR + 0.02)
  expect(auSol(partie.etat.ennemis[0]!, ennemi)).toBeLessThan(0.001)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

test.for(aChaqueAllure('à 2 cm d’un mur, le long d’une'))('C19, %s immobile, 1 s : le joueur glisse le long d’elle jusqu’au mur, sans s’en rapprocher', async ([, type, sprint]) => {
  // L'ennemi à l'est-nord-est, dans la marge : le joueur pousse vers le nord, glisse le long de lui vers le nord-ouest, et le mur
  // le renvoie vers lui au bout de 2 cm. Seul le début de ce trajet tient la règle : le pas est raccourci, de moitié en moitié.
  const partie = await presDuMur(type, CONTRE_LE_MUR + 0.02, contact(type) + 0.03, Math.PI / 3)
  const depart = { ...partie.etat.joueur }
  const ennemi = { ...partie.etat.ennemis[0]! }
  const auDepart = auSol(ennemi, depart)
  for (let n = 0; n < 60; n++) {
    avancer(partie, 1, { avant: 1, lacet: NORD, sprint })
    expect(auSol(ennemi, partie.etat.joueur), `pas ${n}`).toBeGreaterThanOrEqual(auDepart - 1e-9)
  }
  expect(partie.etat.joueur.x).toBeLessThan(CONTRE_LE_MUR + 0.002)
  expect(partie.etat.joueur.z).toBeLessThan(depart.z - 0.005)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

// La règle seule, face à des physiques factices : `barrer` reçoit de la partie de quoi demander à la physique le déplacement
// réel d'une demande.

/** Une physique sans décor : elle rend le déplacement demandé. */
const SANS_DECOR = (x: number, z: number) => ({ x, z })
const UNE_GOULE = (x: number, z: number, id = 0) => ({ id, x, z, pieds: 0, type: 'goule', vie: 1, signal: false, touche: false }) as const
const AU_CENTRE = { x: 0, z: 0, pieds: 0 }
/** Ce dont ce déplacement réel manque à la règle : positif, il amène le joueur trop près d'un ennemi. */
const manque = (reel: { x: number; z: number }, ennemis: { x: number; z: number; type: TypeEnnemi }[]) =>
  Math.max(...ennemis.map((e) => Math.min(Math.hypot(e.x, e.z), contact(e.type) + 0.05 - 1e-4) - Math.hypot(e.x - reel.x, e.z - reel.z)))

test('contre deux goules qui se touchent, le joueur n’avance pas entre elles, et repart librement en arrière', () => {
  // Deux goules côte à côte au nord, le joueur contre les deux, dans la marge de 5 cm.
  const z = -Math.sqrt((contact('goule') + 0.04) ** 2 - 0.5 ** 2)
  const goules = [-0.5, 0.5].map((x, id) => ({ id, x, z, pieds: 0, type: 'goule', vie: 1, signal: false, touche: false }) as const)
  const joueur = { x: 0, z: 0, pieds: 0 }
  // Du pas de 10 cm vers le nord il ne reste presque rien, et ce reste ne le rapproche d'aucune des deux.
  const [dx, dz] = barrer(0, -0.1, joueur, goules, SANS_DECOR)
  expect(Math.hypot(dx, dz)).toBeLessThan(0.02)
  for (const b of goules) expect(dx * b.x + dz * b.z).toBeLessThan(1e-9)
  expect(barrer(0, 0.1, joueur, goules, SANS_DECOR)).toEqual([0, 0.1])
  // Les pieds plus haut que leur sommet, il passe.
  expect(barrer(0, -0.1, { ...joueur, pieds: TYPES.goule.hauteur }, goules, SANS_DECOR)).toEqual([0, -0.1])
})

test('entre deux goules, la demande rendue longe l’une jusqu’à la marge de l’autre, dans quelque ordre qu’elles viennent', () => {
  // Une goule à l'ouest-sud-ouest, le joueur dans sa marge ; une autre au sud, à 2 cm de sa marge ; le joueur pousse au sud-ouest.
  // Retirer d'abord pour celle du sud, la moins gênante, puis pour l'autre, ne laisserait rien.
  const ouest = UNE_GOULE(-0.95 * (contact('goule') + 0.049), 0.312 * (contact('goule') + 0.049), 0)
  const sud = UNE_GOULE(-0.07, contact('goule') + 0.07, 1)
  for (const goules of [[ouest, sud], [sud, ouest]]) {
    const [x, z] = barrer(-0.06, 0.08, AU_CENTRE, goules, SANS_DECOR)
    expect(manque({ x, z }, goules)).toBeLessThanOrEqual(0)
    expect(z).toBeGreaterThan(0.015)
  }
})

test('le long d’un mur, une goule sur le côté : quand dévier ne suffit pas, la demande rendue est la moitié du dernier essai, pas rien', () => {
  // Un mur au sud arrête le joueur 2 cm plus loin ; une goule au nord-ouest, le joueur à un centième de millimètre de sa marge ;
  // il pousse à l'ouest-sud-ouest. Le mur avale ce qui, de chaque correction, y entre : les tours de déviation ne suffisent pas,
  // et la part qui mènerait à la marge en ligne droite est presque nulle.
  const mur = (x: number, z: number) => ({ x, z: Math.min(z, 0.02) })
  const distance = contact('goule') + 0.05 + 1e-5
  const goule = UNE_GOULE(-0.477 * distance, -0.879 * distance)
  const reel = mur(...barrer(-0.09, 0.043, AU_CENTRE, [goule], mur))
  expect(manque(reel, [goule])).toBeLessThanOrEqual(0)
  expect(reel.x).toBeLessThan(-0.015)
})

test('une physique bruitée comme celle du plat ne coûte pas de tour : face à une goule, la demande qui mène à la marge est trouvée à la première déviation', () => {
  const goule = UNE_GOULE(0, -(contact('goule') + 0.05 + 0.03))
  for (let k = 0; k < 20; k++) {
    let consultations = 0
    // Un vingtième de millimètre, qui change avec la demande : le bruit mesuré sur le plat (TOLERANCE_BARRAGE, dans ennemis.ts).
    const bruitee = (x: number, z: number) => (consultations++, { x: x + 5e-5 * Math.sin(1e6 * (x - z) + k), z: z + 5e-5 * Math.sin(1e6 * (x + z) + k) })
    const [x, z] = barrer(0.002 * (k - 10), -0.1, AU_CENTRE, [goule], bruitee)
    expect(consultations, `essai ${k}`).toBe(2)
    expect(manque(bruitee(x, z), [goule])).toBeLessThanOrEqual(0)
    expect(z).toBeLessThan(-0.029)
  }
})

test('contre une goule, sans décor : la demande rendue garde tout ce qui longe la goule, en montant une rampe aussi', () => {
  // En montant une rampe de l'arène vers l'est, la physique ne rend que les quatre cinquièmes de ce qu'on lui demande vers l'est.
  const rampe = (x: number, z: number) => ({ x: x > 0 ? 0.8 * x : x, z })
  for (const prevoir of [SANS_DECOR, rampe])
    for (let k = 0; k < 16; k++) {
      // La goule au contact, dans chaque direction ; le joueur pousse vers l'est et un peu vers le sud.
      const angle = (k * Math.PI) / 8
      const goule = UNE_GOULE(contact('goule') * Math.sin(angle), contact('goule') * Math.cos(angle))
      const voulu = prevoir(0.1, 0.02)
      const reel = prevoir(...barrer(0.1, 0.02, AU_CENTRE, [goule], prevoir))
      expect(manque(reel, [goule]), `goule ${k}`).toBeLessThanOrEqual(0)
      // Ce qui, du déplacement voulu, longe la goule sans s'en approcher.
      const lelong = Math.abs(voulu.x * Math.cos(angle) - voulu.z * Math.sin(angle))
      const approche = voulu.x * Math.sin(angle) + voulu.z * Math.cos(angle)
      expect(Math.hypot(reel.x, reel.z), `goule ${k}`).toBeGreaterThan((approche > 0 ? lelong : Math.hypot(voulu.x, voulu.z)) * 0.8)
    }
})

test('une physique qui ramène tout déplacement vers l’ennemi : aucune demande ne tient la règle, le joueur ne bouge pas', () => {
  // Rien n'est rendu dont le déplacement réel n'a pas été jugé : ni le dernier essai, ni une part de lui.
  const goule = UNE_GOULE(0, -(contact('goule') + 0.03))
  const entonnoir = (x: number, z: number) => ({ x: 0, z: -Math.hypot(x, z) })
  for (const [dx, dz] of [[0.1, 0], [0, -0.1], [-0.05, 0.05]] as const) expect(Math.hypot(...barrer(dx, dz, AU_CENTRE, [goule], entonnoir))).toBeLessThan(1e-9)
})

test('une physique qui fait glisser le joueur immobile vers l’ennemi : faute de mieux, la demande rendue retient cette glissade', () => {
  // Tout déplacement de plus d'un millimètre va vers l'ennemi ; sans demande, le joueur glisse vers lui de 3 centièmes de millimètre.
  const goule = UNE_GOULE(0, -(contact('goule') + 0.03))
  const pente = (x: number, z: number) => (Math.hypot(x, z) > 0.001 ? { x: 0, z: -Math.hypot(x, z) } : { x, z: z - 3e-5 })
  expect(manque(pente(0, 0), [goule])).toBeGreaterThan(0)
  for (const [dx, dz] of [[0, 0], [0.1, 0], [0, -0.1]] as const) expect(manque(pente(...barrer(dx, dz, AU_CENTRE, [goule], pente)), [goule])).toBeLessThanOrEqual(0)
})

test('quels que soient le décor et les ennemis, le déplacement réel de la demande rendue tient la règle, ou la demande est nulle', () => {
  const hasard = creerHasard(13)
  const entre = (a: number, b: number) => a + (b - a) * hasard()
  let rendues = 0
  for (let n = 0; n < 2000; n++) {
    const ennemis = Array.from({ length: 1 + Math.floor(hasard() * 3) }, (_, id) => {
      const [angle, distance] = [entre(0, 2 * Math.PI), contact('goule') + entre(-0.3, 0.3)]
      return UNE_GOULE(distance * Math.sin(angle), distance * Math.cos(angle), id)
    })
    // Une rampe qui monte dans une direction, un mur à quelques centimètres dans une autre, une glissade dans une troisième.
    const [mx, mz, jeu] = [Math.sin(entre(0, 2 * Math.PI)), Math.cos(entre(0, 2 * Math.PI)), entre(0, 0.05)]
    const [px, pz] = [Math.sin(entre(0, 2 * Math.PI)), Math.cos(entre(0, 2 * Math.PI))]
    const rampe = (x: number, z: number) => ({ x: x - 0.2 * Math.max(0, x * px + z * pz) * px, z: z - 0.2 * Math.max(0, x * px + z * pz) * pz })
    const mur = (x: number, z: number) => ({ x: x - Math.max(0, x * mx + z * mz - jeu) * mx, z: z - Math.max(0, x * mx + z * mz - jeu) * mz })
    const glissade = (x: number, z: number) => ({ x: x + 3e-5 * px, z: z + 3e-5 * pz })
    const rampeEtMur = (x: number, z: number) => mur(rampe(x, z).x, rampe(x, z).z)
    const [angle, longueur] = [entre(0, 2 * Math.PI), entre(0, 0.2)]
    for (const prevoir of [SANS_DECOR, rampe, mur, glissade, rampeEtMur]) {
      const [dx, dz] = barrer(longueur * Math.sin(angle), longueur * Math.cos(angle), AU_CENTRE, ennemis, prevoir)
      if (dx === 0 && dz === 0) continue
      rendues++
      expect(manque(prevoir(dx, dz), ennemis), `tirage ${n}`).toBeLessThanOrEqual(1e-12)
    }
  }
  expect(rendues).toBeGreaterThan(5000)
})


// --- C11, seconde partie : trente ennemis sans se fondre les uns dans les autres ---

// Trente ennemis, une brute sur cinq, en six rangs de cinq sur la place ; le joueur est à l'est d'eux.
const TRENTE = Array.from({ length: MAX_ENNEMIS }, (_, i) => ({ type: i % 5 === 4 ? 'brute' : 'goule', x: 8 + (i % 5) * 2.4, z: 26 + Math.floor(i / 5) * 2.4 }) as const)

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

test('la grille de la vue sur une entrée couvre la silhouette du plus gros type d’ennemi, quel qu’il soit', () => {
  const rayon = Math.max(...Object.values(TYPES).map((type) => type.rayon))
  const hauteur = Math.max(...Object.values(TYPES).map((type) => type.hauteur))
  const cotes = GRILLE_VUE.map((point) => point.cote)
  const hauteurs = [...new Set(GRILLE_VUE.map((point) => point.hauteur))].sort((a, b) => a - b)
  expect([Math.min(...cotes), Math.max(...cotes)]).toEqual([-rayon, rayon])
  // Aucune bande de plus de 30 cm sans point, des pieds au sommet.
  for (const [rang, h] of [...hauteurs, hauteur].entries()) expect(h - (hauteurs[rang - 1] ?? 0)).toBeLessThanOrEqual(0.3 + 1e-9)
  expect(hauteurs.at(-1)).toBeLessThanOrEqual(hauteur)
  // Le dernier point est au sommet, à 2 cm près : une tête qui dépasse compte.
  expect(hauteurs.at(-1)).toBeGreaterThanOrEqual(hauteur - 0.02)
})
