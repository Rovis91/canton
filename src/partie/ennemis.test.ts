// Critères C5 et C12 à C17 de la spec E1 : l'ennemi rapide, par l'interface de la partie.
import { expect, test } from 'vitest'
import { ENTREES, STAND_DE_TIR, type Pave } from './decor.ts'
import { aPortee, departsAuxEntrees, entreeLaPlusEloignee } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes, type Partie } from './partie.ts'
import { creerRobot } from './robot.ts'

const auSol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const avancer = (partie: Partie, pas: number, commandes: Partial<Commandes> = {}) => {
  for (let n = 0; n < pas; n++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
}

/** Vise le milieu du premier ennemi, en retranchant ce qu'il reste du recul : la balle part alors droit sur lui. */
function viser(partie: Partie) {
  const { joueur, ennemis, arme } = partie.etat
  const e = ennemis[0]!
  return {
    lacet: Math.atan2(joueur.x - e.x, joueur.z - e.z),
    tangage: Math.atan2(e.pieds + 0.8 - (joueur.pieds + HAUTEUR_YEUX), auSol(joueur, e)) - (arme.recul * Math.PI) / 180,
  }
}

const JOUEURS: [string, { x: number; z: number; pieds?: number }][] = [
  ['au centre', { x: 0, z: 0 }],
  ['sur l’estrade', { x: -10, z: 10, pieds: 1 }],
  ['au bord de l’estrade', { x: -10, z: 8.45, pieds: 1 }],
  ['sur la dalle', { x: 10, z: 10, pieds: 0.25 }],
  ['sous une travée', { x: -6, z: -10 }],
]

test.for(JOUEURS)('joueur %s : depuis chaque entrée, l’ennemi le rejoint à portée de coup en moins de 10 s', async ([, depart]) => {
  for (const [x, z] of ENTREES) {
    const partie = await creerPartie({ depart, ennemis: [{ x, z }] })
    avancer(partie, 1)
    expect(auSol(partie.etat.ennemis[0]!, { x, z })).toBeLessThan(0.3)
    let pas = 1
    while (!partie.etat.ennemis[0]!.signal && pas < 600) avancer(partie, 1), pas++
    expect(pas).toBeLessThan(600)
    expect(partie.etat.compteurs.replacements).toBe(0)
    partie.liberer()
  }
})

test('sans position donnée, un seul ennemi apparaît au premier pas, à l’entrée la plus éloignée du joueur', async () => {
  for (const [depart, entree] of [[{ x: 0, z: 8 }, { x: 6, z: -11 }], [{ x: 0, z: -8 }, { x: 0, z: 11 }], [{ x: 8, z: 0 }, { x: -11, z: 0 }]] as const) {
    const partie = await creerPartie({ depart })
    expect(partie.etat.ennemis).toHaveLength(0)
    avancer(partie, 1)
    expect(partie.etat.ennemis).toHaveLength(1)
    expect(auSol(partie.etat.ennemis[0]!, entree)).toBeLessThan(0.3)
    partie.liberer()
  }
})

test('l’entrée la plus éloignée ; à égalité, la première dans l’ordre nord, est, sud, ouest', () => {
  expect(entreeLaPlusEloignee({ x: 0, z: 0 })).toEqual([6, -11])
  expect(entreeLaPlusEloignee({ x: 0, z: -8 })).toEqual([0, 11])
  expect(entreeLaPlusEloignee({ x: -5, z: -5 })).toEqual([11, 0]) // est et sud à égale distance
  expect(entreeLaPlusEloignee({ x: 5, z: -5 })).toEqual([0, 11]) // sud et ouest à égale distance
})

test('à portée : 1,6 m au sol, 1,5 m en hauteur, aucun pavé entre les deux centres', () => {
  const libre = () => null
  const ennemi = { x: 0, z: 0, pieds: 0 }
  expect(aPortee(ennemi, { x: 1.6, z: 0, pieds: 0 }, 1.6, libre)).toBe(true)
  expect(aPortee(ennemi, { x: 1.7, z: 0, pieds: 0 }, 1.6, libre)).toBe(false)
  expect(aPortee(ennemi, { x: 1, z: 0, pieds: 1.5 }, 1.6, libre)).toBe(true)
  expect(aPortee(ennemi, { x: 1, z: 0, pieds: 1.51 }, 1.6, libre)).toBe(false)
  expect(aPortee(ennemi, { x: 1, z: 0, pieds: -1.51 }, 1.6, libre)).toBe(false)
  expect(aPortee(ennemi, { x: 1, z: 0, pieds: 0 }, 1.6, () => 0.5)).toBe(false)
  // le coup, lui, porte jusqu'à 2 m
  expect(aPortee(ennemi, { x: 0, z: 2, pieds: 0 }, 2, libre)).toBe(true)
  expect(aPortee(ennemi, { x: 0, z: 2.01, pieds: 0 }, 2, libre)).toBe(false)
})

test('tout coup est précédé de 24 pas de signal ; deux coups sont séparés d’au moins 60 pas ; à portée, pas de replacement', async () => {
  const partie = await creerPartie({ ennemis: [{ x: 3, z: 0 }] })
  const signaux: boolean[] = []
  const coups: number[] = []
  for (let n = 0; n < 500; n++) {
    avancer(partie, 1)
    signaux.push(partie.etat.ennemis[0]!.signal)
    if (partie.etat.evenements.some((e) => e.type === 'coup')) coups.push(n)
  }
  expect(coups.length).toBeGreaterThanOrEqual(5)
  expect(partie.etat.compteurs.coupsRecus).toBe(coups.length)
  for (const [i, n] of coups.entries()) {
    expect(signaux.slice(n - 24, n)).toEqual(Array(24).fill(true))
    expect(signaux[n - 25]).toBe(false)
    expect(signaux[n]).toBe(false)
    if (i > 0) expect(n - coups[i - 1]!).toBe(60) // il reste à portée : il frappe aussi tôt que la règle le permet
  }
  // Arrêté à 1 m du joueur, il ne bouge plus pendant plus de 5 s : à portée de coup, il n'est pas replacé.
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(0.7)
  expect(partie.etat.compteurs.replacements).toBe(0)
  partie.liberer()
})

test('un signal dont la fin trouve le joueur hors de portée ne donne pas de coup', async () => {
  // Joueur au bord de l'estrade, ennemi en bas : à portée. L'ennemi part vers la rampe et s'éloigne pendant son signal.
  const partie = await creerPartie({ depart: { x: -10, z: 8.45, pieds: 1 }, ennemis: [{ x: -9.4, z: 7 }] })
  avancer(partie, 1)
  expect(partie.etat.ennemis[0]!.signal).toBe(true)
  avancer(partie, 24)
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(2)
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  partie.liberer()
})

// Le stand de tir, plus un enclos de quatre murets de 0,5 m autour de (8, -6) : l'ennemi n'en sort pas, mais la ligne entre
// les deux centres passe au-dessus. Les distances se règlent alors au centimètre, par la place du joueur.
const AVEC_ENCLOS: Pave[] = [
  ...STAND_DE_TIR,
  { type: 'mur', centre: [8, 0.25, -7.6], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [8, 0.25, -4.4], taille: [3.4, 0.5, 0.2] },
  { type: 'mur', centre: [6.4, 0.25, -6], taille: [0.2, 0.5, 3.4] },
  { type: 'mur', centre: [9.6, 0.25, -6], taille: [0.2, 0.5, 3.4] },
]
const DANS_L_ENCLOS = { x: 7.47, z: -6.07 }

test.for([1.5, 1.7])('joueur à %s m de l’ennemi retenu par un muret : le signal commence à 1,6 m au sol, pas avant', async (distance) => {
  const partie = await creerPartie({ decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - distance, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
  // L'ennemi glisse lentement le long du muret vers le joueur : à 1,7 m, il met quelques pas à passer sous 1,6 m.
  const distances: number[] = []
  do {
    avancer(partie, 1)
    distances.push(auSol(partie.etat.ennemis[0]!, partie.etat.joueur))
  } while (!partie.etat.ennemis[0]!.signal && distances.length < 150)
  expect(distances.at(-1)).toBeLessThanOrEqual(1.6)
  if (distance > 1.6) expect(distances.at(-2)).toBeGreaterThan(1.6)
  else expect(distances).toHaveLength(1)
  partie.liberer()
})

test.for([[12, 2.05, false], [13, 1.97, true]] as const)('le joueur recule pendant le signal (immobile %i pas) : à %s m à la fin du signal, coup reçu : %s', async ([immobile, distance, coup]) => {
  const partie = await creerPartie({ decor: AVEC_ENCLOS, depart: { x: DANS_L_ENCLOS.x - 1.5, z: DANS_L_ENCLOS.z }, ennemis: [DANS_L_ENCLOS] })
  avancer(partie, 1)
  expect(partie.etat.ennemis[0]!.signal).toBe(true)
  for (let pas = 1; pas <= 24; pas++) avancer(partie, 1, { avant: pas > immobile ? 1 : 0, lacet: Math.PI / 2 })
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeCloseTo(distance, 1.5)
  expect(partie.etat.compteurs.coupsRecus).toBe(coup ? 1 : 0)
  partie.liberer()
})

test('à la fin du signal, un joueur monté à plus de 1,5 m au-dessus de l’ennemi ne reçoit pas le coup', async () => {
  // Un socle de 1,3 m sans rampe : l'ennemi reste en bas, à portée du joueur posé au bord. Le joueur saute pendant le signal.
  const decor: Pave[] = [...STAND_DE_TIR, { type: 'estrade', centre: [6, 0.65, -6], taille: [3, 1.3, 3] }]
  for (const saute of [false, true]) {
    const partie = await creerPartie({ decor, depart: { x: 6, z: -7.1, pieds: 1.3 }, ennemis: [{ x: 6, z: -9 }] })
    let attente = 0
    do avancer(partie, 1)
    while (!partie.etat.ennemis[0]!.signal && ++attente < 300)
    for (let pas = 1; pas <= 24; pas++) avancer(partie, 1, { saut: saute && pas >= 8 && pas <= 10 })
    const { joueur, ennemis, compteurs } = partie.etat
    expect(auSol(ennemis[0]!, joueur)).toBeLessThan(2)
    if (saute) expect(joueur.pieds - ennemis[0]!.pieds).toBeGreaterThan(1.5)
    else expect(joueur.pieds - ennemis[0]!.pieds).toBeLessThan(1.5)
    expect(compteurs.coupsRecus).toBe(saute ? 0 : 1)
    partie.liberer()
  }
})

test('à la fin du signal, un joueur passé derrière un pavé, à moins de 2 m, ne reçoit pas le coup', async () => {
  // Le même enclos ; avec ou sans un écran haut derrière lequel le joueur passe pendant le signal.
  const ecran: Pave = { type: 'mur', centre: [6.4, 2, -6.85], taille: [0.2, 4, 1.7] }
  for (const decor of [AVEC_ENCLOS, [...AVEC_ENCLOS, ecran]]) {
    const partie = await creerPartie({ decor, depart: { x: 5.65, z: -5.5 }, ennemis: [{ x: 7, z: -5.5 }] })
    avancer(partie, 1)
    expect(partie.etat.ennemis[0]!.signal).toBe(true)
    for (let pas = 1; pas <= 24; pas++) avancer(partie, 1, { avant: pas <= 15 ? 1 : 0 })
    expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(2)
    expect(partie.etat.compteurs.coupsRecus).toBe(decor === AVEC_ENCLOS ? 1 : 0)
    partie.liberer()
  }
})

test('derrière un mur, à moins de 1,6 m : ni signal, ni balle reçue ; l’ennemi fait le tour', async () => {
  // Le mur intérieur nord-sud (x de 3,75 à 4,25) sépare le joueur de l'ennemi.
  const partie = await creerPartie({ depart: { x: 3.3, z: 4 }, ennemis: [{ x: 4.8, z: 4 }], hasard: () => 0 })
  avancer(partie, 1)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeLessThan(1.6)
  expect(partie.etat.ennemis[0]!.signal).toBe(false)
  avancer(partie, 1, { ...viser(partie), tir: true })
  expect(partie.etat.evenements.map((e) => e.type)).toEqual(['tir', 'impact'])
  expect(partie.etat.ennemis[0]!.touche).toBe(false)
  let pas = 0
  while (!partie.etat.ennemis[0]!.signal && pas < 600) avancer(partie, 1), pas++
  expect(pas).toBeGreaterThan(20)
  expect(pas).toBeLessThan(600)
  expect(partie.etat.compteurs).toMatchObject({ tues: 0, coupsRecus: 0 })
  partie.liberer()
})

test('un joueur qui marche en ligne droite devant l’ennemi le distance sans recevoir de coup', async () => {
  const partie = await creerPartie({ depart: { x: -10, z: -2 }, ennemis: [{ x: -11.3, z: -2 }] })
  avancer(partie, 120, { avant: 1, lacet: -Math.PI / 2, deplacement: 1 })
  expect(partie.etat.joueur.x).toBeCloseTo(2, 1)
  expect(auSol(partie.etat.ennemis[0]!, partie.etat.joueur)).toBeGreaterThan(5)
  expect(partie.etat.compteurs.coupsRecus).toBe(0)
  partie.liberer()
})

// Le tableau de la spec, recopié à la main.
test.for([['A « sec »', 0, 2], ['B « nerveux »', 1, 3], ['C « lourd »', 2, 1]] as const)('%s : l’ennemi marque le coup, et meurt après le nombre de balles du tableau', async ([, prereglageTir, balles]) => {
  const partie = await creerPartie({ ennemis: [{ x: 0, z: -6 }], hasard: () => 0 })
  avancer(partie, 60, { prereglageTir })
  let tirs = 0
  for (let n = 0; partie.etat.compteurs.tues === 0 && n < 400; n++) {
    avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
    if (partie.etat.evenements.some((e) => e.type === 'tir')) {
      tirs++
      expect(partie.etat.evenements.some((e) => e.type === 'impact')).toBe(false)
      if (tirs < balles) expect(partie.etat.ennemis[0]!.touche).toBe(true)
    }
  }
  expect(tirs).toBe(balles)
  expect(partie.etat.compteurs.tues).toBe(1)
  expect(partie.etat.ennemis).toHaveLength(0)
  partie.liberer()
})

test('tué dix fois de suite, l’ennemi est remplacé 90 pas plus tard à l’entrée la plus éloignée du joueur', async () => {
  // Joueur au nord : l'entrée la plus éloignée est celle du sud.
  const partie = await creerPartie({ depart: { x: 0, z: -8 }, hasard: () => 0 })
  avancer(partie, 1, { prereglageTir: 2 })
  for (let tues = 1; tues <= 10; tues++) {
    for (let n = 0; partie.etat.compteurs.tues < tues && n < 1200; n++) avancer(partie, 1, { ...viser(partie), tir: n % 2 === 0 })
    expect(partie.etat.compteurs.tues).toBe(tues)
    expect(partie.etat.ennemis).toHaveLength(0)
    const mort = partie.etat.pas
    while (partie.etat.ennemis.length === 0 && partie.etat.pas < mort + 200) avancer(partie, 1)
    expect(partie.etat.pas - mort).toBe(90)
    expect(auSol(partie.etat.ennemis[0]!, { x: 0, z: 11 })).toBeLessThan(0.3)
  }
  partie.liberer()
})

// Le stand de tir, plus une cage de quatre murs (4 m × 4 m) autour du point (8, -8) : l'ennemi qui y apparaît ne peut pas en sortir.
const AVEC_CAGE: Pave[] = [
  ...STAND_DE_TIR,
  { type: 'mur', centre: [8, 2, -10.125], taille: [4.5, 4, 0.25] },
  { type: 'mur', centre: [8, 2, -5.875], taille: [4.5, 4, 0.25] },
  { type: 'mur', centre: [5.875, 2, -8], taille: [0.25, 4, 4.5] },
  { type: 'mur', centre: [10.125, 2, -8], taille: [0.25, 4, 4.5] },
]

test('un ennemi enfermé, hors de portée de coup, est replacé au bout de 5 s à l’entrée la plus éloignée', async () => {
  const partie = await creerPartie({ decor: AVEC_CAGE, depart: { x: 0, z: -8 }, ennemis: [{ x: 8, z: -8 }] })
  // Il piétine d'abord dans la cage ; les 5 s (300 pas) comptent depuis le dernier pas où il s'est éloigné de 0,5 m de son repère.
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
  // Sorti de la cage, il rejoint le joueur et n'est plus replacé.
  avancer(partie, 600)
  expect(partie.etat.compteurs.replacements).toBe(1)
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  partie.liberer()
})

test('l’ennemi avance à 4 m/s, moins vite que la marche des trois préréglages, quel que soit le préréglage', async () => {
  const parcourus: number[] = []
  for (const deplacement of [0, 1, 2]) {
    const partie = await creerPartie({ depart: { x: 10, z: -2 }, ennemis: [{ x: -11, z: -2 }] })
    avancer(partie, 20, { deplacement })
    const depart = { ...partie.etat.ennemis[0]! }
    avancer(partie, 60, { deplacement })
    parcourus.push(auSol(depart, partie.etat.ennemis[0]!))
    partie.liberer()
  }
  // Marches du tableau de déplacement : 5, 6 et 4,2 m/s.
  expect(parcourus[0]).toBeLessThan(4.2)
  expect(parcourus[0]).toBeCloseTo(4, 2)
  expect(parcourus).toEqual([parcourus[0], parcourus[0], parcourus[0]])
})

test('le bouton « Ennemi » retire l’ennemi, puis le remet à l’entrée la plus éloignée', async () => {
  const partie = await creerPartie()
  avancer(partie, 30)
  expect(partie.etat.ennemis).toHaveLength(1)
  avancer(partie, 1, { ennemi: false })
  expect(partie.etat.ennemis).toHaveLength(0)
  avancer(partie, 300)
  expect(partie.etat.ennemis).toHaveLength(0)
  expect(partie.etat.compteurs).toMatchObject({ coupsRecus: 0, replacements: 0 })
  avancer(partie, 1, { ennemi: true })
  expect(partie.etat.ennemis).toHaveLength(1)
  expect(auSol(partie.etat.ennemis[0]!, { x: 6, z: -11 })).toBeLessThan(0.3)
  partie.liberer()
})

test('trente ennemis poursuivent le robot pendant 30 s : 0 replacement, 0 blocage, 0 mur traversé', async () => {
  const departs = departsAuxEntrees(30)
  expect(departs).toHaveLength(30)
  const partie = await creerPartie({ ennemis: departs })
  const robot = creerRobot()
  let signaux = 0
  for (let n = 0; n < 30 * 60; n++) {
    partie.avancer({ ...robot.commandes(partie.etat), deplacement: 0 })
    signaux += partie.etat.ennemis.filter((e) => e.signal).length
  }
  expect(partie.etat.ennemis).toHaveLength(30)
  expect(robot.blocages).toBe(0)
  expect(partie.etat.compteurs).toMatchObject({ replacements: 0, mursTraverses: 0, sorties: 0 })
  // Ils le rejoignent vraiment : des signaux et des coups pendant toute la mesure.
  expect(signaux).toBeGreaterThan(1000)
  expect(partie.etat.compteurs.coupsRecus).toBeGreaterThan(30)
  partie.liberer()
})

test('le circuit du robot joué deux fois, ennemi compris, le robot tirant, donne le même état final', async () => {
  async function tour() {
    const partie = await creerPartie()
    const robot = creerRobot()
    const impacts: unknown[] = []
    while (robot.tours < 1 && partie.etat.pas < 10_000) {
      partie.avancer({ ...robot.commandes(partie.etat), tir: true, prereglageTir: 1 })
      impacts.push(...partie.etat.evenements.filter((e) => e.type === 'impact'))
    }
    const fin = { etat: structuredClone(partie.etat), impacts, tours: robot.tours, blocages: robot.blocages }
    partie.liberer()
    return fin
  }
  const a = await tour()
  const b = await tour()
  expect(a).toEqual(b)
  expect(a).toMatchObject({ tours: 1, blocages: 0 })
  expect(a.impacts.length).toBeGreaterThan(50)
  expect(a.etat.ennemis).toHaveLength(1)
  expect(a.etat.compteurs.coupsRecus).toBeGreaterThan(0)
  expect(a.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0, replacements: 0 })
})
