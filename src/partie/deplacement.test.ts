// Critères C6 (sortie de salle) et C7 de la spec E1 : chaque préréglage de déplacement, mesuré par l'interface de la partie.
import { expect, test } from 'vitest'
import { DEPLACEMENTS } from './deplacement.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie, type Commandes, type Partie } from './partie.ts'

// Le tableau de la spec E1, recopié à la main : un préréglage changé dans le code doit faire rougir ces tests.
const TABLEAU = [
  { nom: 'A « posé »', marche: 5, sprint: 7.5, tempsAccel: 0.15, controleAir: 0.3, saut: 1.25, gravite: 22 },
  { nom: 'B « vif »', marche: 6, sprint: 8.5, tempsAccel: 0, controleAir: 1, saut: 1.4, gravite: 25 },
  { nom: 'C « lourd »', marche: 4.2, sprint: 6.3, tempsAccel: 0.4, controleAir: 0.1, saut: 1.1, gravite: 20 },
]
const CAS = TABLEAU.map((p, i) => [p.nom, i, p] as const)

test('les préréglages portent les noms du tableau, dans l’ordre', () => {
  expect(DEPLACEMENTS.map((p) => p.nom)).toEqual(TABLEAU.map((p) => p.nom))
})

/** Avance d'un pas et rend la vitesse horizontale du joueur, en m/s. */
function vitesse(partie: Partie, commandes: Partial<Commandes>) {
  const { x, z } = partie.etat.joueur
  partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  return Math.hypot(partie.etat.joueur.x - x, partie.etat.joueur.z - z) / PAS
}

async function partieAuSol(deplacement: number) {
  const partie = await creerPartie({ depart: { x: 0, z: 10 } })
  for (let i = 0; i < 30; i++) partie.avancer({ ...COMMANDES_NEUTRES, deplacement })
  expect(partie.etat.joueur.auSol).toBe(true)
  return partie
}

test.for(CAS)('%s : vitesses de marche et de sprint à 2 %% près', async ([, i, p]) => {
  const partie = await partieAuSol(i)
  let v = 0
  for (let n = 0; n < 60; n++) v = vitesse(partie, { avant: 1 })
  expect(Math.abs(v - p.marche) / p.marche).toBeLessThan(0.02)
  for (let n = 0; n < 60; n++) v = vitesse(partie, { avant: 1, sprint: true })
  expect(Math.abs(v - p.sprint) / p.sprint).toBeLessThan(0.02)
  partie.liberer()
})

test.for(CAS)('%s : le sprint n’agit qu’en avançant', async ([, i, p]) => {
  for (const commandes of [{ avant: -1 }, { droite: 1 }, { avant: 0 }]) {
    const partie = await partieAuSol(i)
    let v = 0
    for (let n = 0; n < 60; n++) v = vitesse(partie, { ...commandes, sprint: true })
    expect(v).toBeLessThan(p.marche * 1.02)
    partie.liberer()
  }
})

test.for(CAS)('%s : temps pour atteindre la vitesse de marche et pour s’arrêter, à 2 pas près', async ([, i, p]) => {
  const partie = await partieAuSol(i)
  const attendu = Math.ceil(p.tempsAccel / PAS)
  let pas = 0
  while (vitesse(partie, { avant: 1 }) < p.marche * 0.99) if (++pas > 200) break
  expect(Math.abs(pas + 1 - Math.max(1, attendu))).toBeLessThanOrEqual(2)
  pas = 0
  while (vitesse(partie, {}) > p.marche * 0.01) if (++pas > 200) break
  expect(Math.abs(pas + 1 - Math.max(1, attendu))).toBeLessThanOrEqual(2)
  partie.liberer()
})

test.for(CAS)('%s : en terrain libre, aucun pas sans déplacement, et l’arrêt tient le tableau quel que soit le pas où la touche est lâchée', async ([, i, p]) => {
  // Des allers et retours de 30 à 70 pas dans le couloir dégagé de l'est (x = 8, z de -4 à 3).
  const partie = await creerPartie({ depart: { x: 8, z: 3 } })
  for (let n = 0; n < 30; n++) partie.avancer({ ...COMMANDES_NEUTRES, deplacement: i })
  const attendu = Math.max(1, Math.ceil(p.tempsAccel / PAS))
  for (let tenue = 30; tenue <= 70; tenue++) {
    const avant = tenue % 2 ? -1 : 1
    for (let n = 0; n < tenue; n++) {
      const v = vitesse(partie, { avant })
      if (n >= attendu + 2) expect(Math.abs(v - p.marche) / p.marche).toBeLessThan(0.02)
    }
    let pas = 0
    while (vitesse(partie, {}) > p.marche * 0.01) if (++pas > 200) break
    expect(Math.abs(pas + 1 - attendu)).toBeLessThanOrEqual(2)
  }
  expect(Math.abs(partie.etat.joueur.x - 8)).toBeLessThan(0.01)
  // De même en pas de côté, le long de l'axe est-ouest (aucun déplacement nord-sud) : tant que la touche est tenue, la vitesse
  // ne baisse jamais d'un pas au suivant.
  for (let tenue = 20; tenue <= 30; tenue++) {
    let precedente = 0
    for (let n = 0; n < tenue; n++) {
      const v = vitesse(partie, { droite: tenue % 2 ? -1 : 1 })
      expect(v).toBeGreaterThan(precedente - 0.01)
      precedente = v
    }
    for (let n = 0; n < 30; n++) vitesse(partie, {})
  }
  partie.liberer()
})

// Faces au bord desquelles on pose le joueur : un point de la face, la direction qui s'en éloigne, la hauteur du pavé.
const BORDS = [
  ['la face nord de l’estrade', { x: -10, z: 8 }, { x: 0, z: -1 }, 1],
  ['la face nord de la dalle', { x: 10, z: 8 }, { x: 0, z: -1 }, 0.25],
  ['la face ouest de la dalle', { x: 8, z: 10 }, { x: -1, z: 0 }, 0.25],
  ['le flanc nord de la rampe, là où elle fait 0,5 m', { x: -6, z: 9 }, { x: 0, z: -1 }, 0.5],
] as const

test.for(BORDS)('posé au-delà de %s, le joueur immobile descend au sol au lieu de rester tenu par l’arête', async ([, face, vers, hauteur]) => {
  // De 20 à 60 cm au-delà du bord, le centre du joueur n'a plus le pavé sous lui (son rayon est de 35 cm).
  for (const deplacement of [0, 1, 2])
    for (const ecart of [0.2, 0.25, 0.3, 0.35, 0.45, 0.6]) {
      const partie = await creerPartie({ depart: { x: face.x + vers.x * ecart, z: face.z + vers.z * ecart, pieds: hauteur } })
      for (let n = 0; n < 300; n++) partie.avancer({ ...COMMANDES_NEUTRES, deplacement })
      expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
      expect(partie.etat.joueur.auSol).toBe(true)
      partie.liberer()
    }
})

test.for(CAS)('%s : en longeant un pavé touche tenue, le centre au-delà de son bord, le joueur descend au sol', async ([, i]) => {
  // Le long de la face nord de l'estrade, vers l'est, de 20 à 34 cm au-delà du bord : au sol en moins de 2 s.
  for (const ecart of [0.2, 0.25, 0.3, 0.34]) {
    const partie = await creerPartie({ depart: { x: -11.5, z: 8 - ecart, pieds: 1 } })
    for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: -Math.PI / 2, deplacement: i })
    expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
    partie.liberer()
  }
  // Le long de la face nord de la dalle (0,25 m) : à 5 cm du sol au plus tant que la touche est tenue (limite notée dans
  // DECISIONS.md), au sol dès qu'elle est lâchée.
  for (const ecart of [0.2, 0.25, 0.3, 0.34]) {
    const partie = await creerPartie({ depart: { x: 8.5, z: 8 - ecart, pieds: 0.25 } })
    for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: n < 60 ? 1 : 0, lacet: -Math.PI / 2, deplacement: i })
    expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
    for (let n = 0; n < 120; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, avant: n < 60 ? -1 : 0, lacet: -Math.PI / 2 })
      if (n >= 45) expect(partie.etat.joueur.pieds).toBeLessThan(0.06)
    }
    partie.liberer()
  }
})

test.for(BORDS)('en quittant %s et en lâchant la touche, le joueur ne finit jamais entre le pavé et le sol', async ([, face, vers, hauteur]) => {
  const lacet = Math.atan2(-vers.x, -vers.z)
  for (const deplacement of [0, 1, 2])
    for (let tenue = 4; tenue <= 40; tenue += 2) {
      // Parti du pavé, à 40 cm en retrait du bord.
      const partie = await creerPartie({ depart: { x: face.x - vers.x * 0.4, z: face.z - vers.z * 0.4, pieds: hauteur } })
      for (let n = 0; n < 20; n++) partie.avancer({ ...COMMANDES_NEUTRES, deplacement })
      for (let n = 0; n < 360; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: n < tenue ? 1 : 0, lacet })
      // Resté sur le pavé (jusqu'à 5 cm sous son dessus, posé sur l'arête), ou descendu au sol.
      const { pieds } = partie.etat.joueur
      expect(pieds > hauteur - 0.05 || pieds < 0.01).toBe(true)
      partie.liberer()
    }
})

test.for(CAS)('%s : hauteur de saut à 2 cm près, durée du saut à 2 pas près', async ([, i, p]) => {
  const partie = await partieAuSol(i)
  const sol = partie.etat.joueur.pieds
  partie.avancer({ ...COMMANDES_NEUTRES, saut: true })
  let sommet = 0
  let pas = 1
  while (!partie.etat.joueur.auSol && pas < 300) {
    sommet = Math.max(sommet, partie.etat.joueur.pieds - sol)
    partie.avancer(COMMANDES_NEUTRES)
    pas++
  }
  expect(Math.abs(sommet - p.saut)).toBeLessThan(0.02)
  // Durée d'un saut de hauteur h sous la gravité g : 2 √(2h / g).
  expect(Math.abs(pas - (2 * Math.sqrt((2 * p.saut) / p.gravite)) / PAS)).toBeLessThanOrEqual(2)
  partie.liberer()
})

test.for(CAS)('%s : en l’air, la vitesse verticale baisse de la gravité à chaque pas, à 2 %% près', async ([, i, p]) => {
  const partie = await partieAuSol(i)
  partie.avancer({ ...COMMANDES_NEUTRES, saut: true })
  const hauteurs: number[] = []
  for (let n = 0; n < 12; n++) {
    partie.avancer(COMMANDES_NEUTRES)
    hauteurs.push(partie.etat.joueur.pieds)
  }
  expect(partie.etat.joueur.auSol).toBe(false)
  const vitesseVerticale = (n: number) => (hauteurs[n]! - hauteurs[n - 1]!) / PAS
  const baisseParPas = (vitesseVerticale(1) - vitesseVerticale(11)) / 10
  expect(Math.abs(baisseParPas - p.gravite * PAS) / (p.gravite * PAS)).toBeLessThan(0.02)
  partie.liberer()
})

test.for(CAS)('%s : contrôle en l’air à 5 %% près', async ([, i, p]) => {
  const partie = await partieAuSol(i)
  partie.avancer({ ...COMMANDES_NEUTRES, saut: true })
  for (let n = 0; n < 3; n++) partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.joueur.auSol).toBe(false)
  if (p.tempsAccel === 0) {
    // Immédiat au sol, et la part vaut 1 : immédiat en l'air aussi.
    expect(vitesse(partie, { avant: 1 })).toBeGreaterThan(p.marche * 0.98)
  } else {
    let v = 0
    for (let n = 0; n < 10; n++) v = vitesse(partie, { avant: 1 })
    expect(partie.etat.joueur.auSol).toBe(false)
    const accelEnAir = v / (10 * PAS)
    const accelAuSol = p.marche / p.tempsAccel
    expect(Math.abs(accelEnAir / accelAuSol - p.controleAir) / p.controleAir).toBeLessThan(0.05)
  }
  partie.liberer()
})

/** Une partie où le joueur est arrêté contre la face nord de l'estrade, tourné vers elle. */
async function colleALEstrade(deplacement: number) {
  const partie = await creerPartie({ depart: { x: -10, z: 6.5 } })
  for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, deplacement })
  expect(vitesse(partie, { avant: 1, lacet: Math.PI })).toBeLessThan(0.05)
  expect(partie.etat.joueur.z).toBeCloseTo(7.6, 2)
  expect(partie.etat.joueur.pieds).toBeLessThan(0.01)
  return partie
}

test.for(CAS)('%s : Espace tenu contre l’estrade ne donne qu’un saut', async ([, i, p]) => {
  for (const tenue of [1, 6, 10]) {
    const partie = await colleALEstrade(i)
    let sommet = 0
    for (let n = 0; n < 30; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, saut: n < tenue })
      sommet = Math.max(sommet, partie.etat.joueur.pieds)
    }
    // Le bas arrondi du joueur glisse sur l'arête : une dizaine de centimètres de plus que le saut en terrain libre.
    expect(sommet).toBeLessThan(p.saut + 0.15)
    partie.liberer()
  }
})

test.for(CAS)('%s : un saut pris collé à l’estrade y monte', async ([, i]) => {
  const partie = await colleALEstrade(i)
  for (let n = 0; n < 90; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, saut: n === 0 })
  expect(partie.etat.joueur.pieds).toBeCloseTo(1, 2)
  expect(partie.etat.joueur.z).toBeGreaterThan(8)
  partie.liberer()
})

test.for(CAS)('%s : après 1,5 s contre un mur, le joueur repart en arrière sans délai', async ([, i, p]) => {
  // Contre le mur nord (la vitesse retenue est sur l'axe z), puis contre le mur est (sur l'axe x).
  for (const [depart, lacet] of [[{ x: 6, z: -10 }, 0], [{ x: 10, z: 0 }, -Math.PI / 2]] as const)
    for (const sprint of [false, true]) {
      const partie = await creerPartie({ depart })
      for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet, sprint, deplacement: i })
      expect(vitesse(partie, { avant: 1, lacet, sprint })).toBeLessThan(0.05)
      expect(lacet ? partie.etat.joueur.x : -partie.etat.joueur.z).toBeCloseTo(11.6, 2)
      expect(vitesse(partie, { avant: -1, lacet })).toBeGreaterThan(0)
      let pas = 1
      while (vitesse(partie, { avant: -1, lacet }) < p.marche * 0.99) if (++pas > 200) break
      expect(Math.abs(pas + 1 - Math.max(1, Math.ceil(p.tempsAccel * 60)))).toBeLessThanOrEqual(2)
      partie.liberer()
    }
})

test('changer de préréglage par les commandes agit au pas suivant', async () => {
  const partie = await partieAuSol(1) // B : immédiat
  expect(partie.etat.prereglages.deplacement).toBe(1)
  expect(vitesse(partie, { avant: 1 })).toBeCloseTo(DEPLACEMENTS[1]!.marche, 1)
  expect(vitesse(partie, { avant: 1, deplacement: 2 })).toBeLessThan(DEPLACEMENTS[1]!.marche)
  expect(partie.etat.prereglages.deplacement).toBe(2)
  partie.liberer()
})

test('sorti de la salle, le joueur est remis au centre et c’est compté', async () => {
  const partie = await creerPartie({ depart: { x: 20, z: 0 } })
  partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.compteurs.sorties).toBe(1)
  expect(partie.etat.compteurs.mursTraverses).toBe(1)
  expect(partie.etat.joueur).toMatchObject({ x: 0, z: 0 })
  for (let n = 0; n < 60; n++) partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.compteurs.sorties).toBe(1)
  expect(partie.etat.joueur.auSol).toBe(true)
  partie.liberer()
})
