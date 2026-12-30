// Critères C6 (sortie de salle) et C7 de la spec E1 : le déplacement, mesuré par l'interface de la partie.
// Les valeurs de sensation se lisent dans le code (`p`) : aucune n'est recopiée ici.
import { expect, test } from 'vitest'
import type { Decor } from './decor.ts'
import { DEPLACEMENT as p } from './deplacement.ts'
import type { Depart } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, PAS, creerPartie, type Commandes, type Partie } from './partie.ts'

/** Avance d'un pas et rend la vitesse horizontale du joueur, en m/s. */
function vitesse(partie: Partie, commandes: Partial<Commandes>) {
  const { x, z } = partie.etat.joueur
  partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  return Math.hypot(partie.etat.joueur.x - x, partie.etat.joueur.z - z) / PAS
}

async function partieAuSol() {
  const partie = await creerPartie({ depart: { x: 0, z: 10 } })
  for (let i = 0; i < 30; i++) partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.joueur.auSol).toBe(true)
  return partie
}

test('vitesses de marche et de sprint à 2 % près', async () => {
  // Une partie par allure : à la suite l'une de l'autre, un joueur plus rapide finirait contre le pilier d'une travée.
  for (const [sprint, attendue] of [[false, p.marche], [true, p.sprint]] as const) {
    const partie = await partieAuSol()
    let v = 0
    for (let n = 0; n < 60; n++) v = vitesse(partie, { avant: 1, sprint })
    expect(Math.abs(v - attendue) / attendue).toBeLessThan(0.02)
    partie.liberer()
  }
})

test('le sprint n’agit qu’en avançant', async () => {
  for (const commandes of [{ avant: -1 }, { droite: 1 }, { avant: 0 }]) {
    const partie = await partieAuSol()
    let v = 0
    for (let n = 0; n < 60; n++) v = vitesse(partie, { ...commandes, sprint: true })
    expect(v).toBeLessThan(p.marche * 1.02)
    partie.liberer()
  }
})

test('temps pour atteindre la vitesse de marche et pour s’arrêter, à 2 pas près', async () => {
  const partie = await partieAuSol()
  const attendu = Math.ceil(p.tempsAccel / PAS)
  let pas = 0
  while (vitesse(partie, { avant: 1 }) < p.marche * 0.99) if (++pas > 200) break
  expect(Math.abs(pas + 1 - Math.max(1, attendu))).toBeLessThanOrEqual(2)
  pas = 0
  while (vitesse(partie, {}) > p.marche * 0.01) if (++pas > 200) break
  expect(Math.abs(pas + 1 - Math.max(1, attendu))).toBeLessThanOrEqual(2)
  partie.liberer()
})

test('en terrain libre, aucun pas sans déplacement, et l’arrêt tient son délai quel que soit le pas où la touche est lâchée', async () => {
  // Des allers et retours de 30 à 70 pas dans le couloir dégagé de l'est (x = 8, z de -4 à 3).
  const partie = await creerPartie({ depart: { x: 8, z: 3 } })
  for (let n = 0; n < 30; n++) partie.avancer(COMMANDES_NEUTRES)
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
  for (const ecart of [0.2, 0.25, 0.3, 0.35, 0.45, 0.6]) {
    const partie = await creerPartie({ depart: { x: face.x + vers.x * ecart, z: face.z + vers.z * ecart, pieds: hauteur } })
    for (let n = 0; n < 300; n++) partie.avancer(COMMANDES_NEUTRES)
    expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
    expect(partie.etat.joueur.auSol).toBe(true)
    partie.liberer()
  }
})

test('en longeant un pavé touche tenue, le centre au-delà de son bord, le joueur descend au sol', async () => {
  // Le long de la face nord de l'estrade, vers l'ouest puis arrêté contre le mur, de 20 à 34 cm au-delà du bord : au sol en
  // moins de 2 s. Vers l'est, un joueur rapide dépasse le bout de l'estrade et tombe même sans la correction de la physique.
  for (const ecart of [0.2, 0.25, 0.3, 0.34]) {
    const partie = await creerPartie({ depart: { x: -8.5, z: 8 - ecart, pieds: 1 } })
    for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI / 2 })
    expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
    partie.liberer()
  }
  // Le long de la face nord de la dalle (0,25 m) : à 5 cm du sol au plus tant que la touche est tenue (limite notée dans
  // DECISIONS.md), au sol dès qu'elle est lâchée.
  for (const ecart of [0.2, 0.25, 0.3, 0.34]) {
    const partie = await creerPartie({ depart: { x: 8.5, z: 8 - ecart, pieds: 0.25 } })
    for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: n < 60 ? 1 : 0, lacet: -Math.PI / 2 })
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
  for (let tenue = 4; tenue <= 40; tenue += 2) {
    // Parti du pavé, à 40 cm en retrait du bord.
    const partie = await creerPartie({ depart: { x: face.x - vers.x * 0.4, z: face.z - vers.z * 0.4, pieds: hauteur } })
    for (let n = 0; n < 20; n++) partie.avancer(COMMANDES_NEUTRES)
    for (let n = 0; n < 360; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: n < tenue ? 1 : 0, lacet })
    // Resté sur le pavé (jusqu'à 5 cm sous son dessus, posé sur l'arête), ou descendu au sol.
    const { pieds } = partie.etat.joueur
    expect(pieds > hauteur - 0.05 || pieds < 0.01).toBe(true)
    partie.liberer()
  }
})

test('hauteur de saut à 2 cm près, durée du saut à 2 pas près', async () => {
  const partie = await partieAuSol()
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

test('en l’air, la vitesse verticale baisse de la gravité à chaque pas, à 2 % près', async () => {
  const partie = await partieAuSol()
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

test('contrôle en l’air à 5 % près', async () => {
  const partie = await partieAuSol()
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
async function colleALEstrade() {
  const partie = await creerPartie({ depart: { x: -10, z: 6.5 } })
  for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI })
  expect(vitesse(partie, { avant: 1, lacet: Math.PI })).toBeLessThan(0.05)
  expect(partie.etat.joueur.z).toBeCloseTo(7.6, 2)
  expect(partie.etat.joueur.pieds).toBeLessThan(0.01)
  return partie
}

test('Espace tenu contre l’estrade ne donne qu’un saut', async () => {
  for (const tenue of [1, 6, 10]) {
    const partie = await colleALEstrade()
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

test('un saut pris collé à l’estrade y monte', async () => {
  const partie = await colleALEstrade()
  for (let n = 0; n < 90; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet: Math.PI, saut: n === 0 })
  expect(partie.etat.joueur.pieds).toBeCloseTo(1, 2)
  expect(partie.etat.joueur.z).toBeGreaterThan(8)
  partie.liberer()
})

test('après 1,5 s contre un mur, le joueur repart en arrière sans délai', async () => {
  // Contre le mur nord (la vitesse retenue est sur l'axe z), puis contre le mur est (sur l'axe x).
  for (const [depart, lacet] of [[{ x: 6, z: -10 }, 0], [{ x: 10, z: 0 }, -Math.PI / 2]] as const)
    for (const sprint of [false, true]) {
      const partie = await creerPartie({ depart })
      for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet, sprint })
      expect(vitesse(partie, { avant: 1, lacet, sprint })).toBeLessThan(0.05)
      expect(lacet ? partie.etat.joueur.x : -partie.etat.joueur.z).toBeCloseTo(11.6, 2)
      expect(vitesse(partie, { avant: -1, lacet })).toBeGreaterThan(0)
      let pas = 1
      while (vitesse(partie, { avant: -1, lacet }) < p.marche * 0.99) if (++pas > 200) break
      expect(Math.abs(pas + 1 - Math.max(1, Math.ceil(p.tempsAccel * 60)))).toBeLessThanOrEqual(2)
      partie.liberer()
    }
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

test('tombé dans une fente un peu plus étroite que lui, le joueur en ressort en sautant', async () => {
  // Le comptoir du restaurant : 1,10 m de haut, à 67 cm du mur, pour un joueur de 70 cm.
  const partie = await creerPartie({
    decor: { nom: 'essai', depart: { x: 0, z: 0, pieds: 1.5 }, paves: [
      { type: 'sol', centre: [0, -0.5, 0], taille: [20, 1, 20] },
      { type: 'mur', centre: [0, 2, -0.535], taille: [8, 4, 0.4] },
      { type: 'caisse', centre: [0, 0.55, 0.665], taille: [2.5, 1.1, 0.66] },
    ] },
    ennemis: [],
    hasard: () => 0,
  })
  for (let pas = 0; pas < 90; pas++) partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.joueur.pieds).toBeGreaterThan(0.5)
  // Il pousse vers le comptoir et tient le saut.
  for (let pas = 0; pas < 120; pas++) partie.avancer({ ...COMMANDES_NEUTRES, lacet: Math.PI, avant: 1, saut: true })
  expect(partie.etat.joueur.z).toBeGreaterThan(1.5)
  partie.liberer()
})

/** Une course de `pas` pas vers l'ouest, sur un sol nu, et la vitesse à chaque pas. */
async function courir(commandes: (n: number) => Partial<Commandes>, pas: number, murs: Decor['paves'] = []) {
  const partie = await creerPartie({ decor: { nom: 'essai', depart: { x: 0, z: 0 }, paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [300, 1, 300] }, ...murs] }, ennemis: [], hasard: () => 0 })
  for (let n = 0; n < 30; n++) partie.avancer(COMMANDES_NEUTRES)
  const vitesses = Array.from({ length: pas }, (_, n) => vitesse(partie, { avant: 1, lacet: Math.PI / 2, ...commandes(n) }))
  return { partie, vitesses }
}

test('les sauts enchaînés prennent de l’élan jusqu’à la limite ; un pas au sol, un arrêt ou un mur le rompt', { tags: ['long'] }, async () => {
  const { partie, vitesses } = await courir((n) => ({ sprint: true, saut: n < 400 }), 440)
  expect(vitesses[10]).toBeCloseTo(p.sprint, 1)
  expect(vitesses[399]).toBeCloseTo(p.elan, 1)
  expect(Math.max(...vitesses)).toBeLessThan(p.elan * 1.02)
  expect(vitesses[439]).toBeCloseTo(p.sprint, 1)
  // Relancé, puis la touche d'avance lâchée en l'air : à la reprise, plus d'élan.
  for (let n = 0; n < 400; n++) vitesse(partie, { avant: 1, lacet: Math.PI / 2, sprint: true, saut: true })
  while (partie.etat.joueur.auSol) vitesse(partie, { avant: 1, lacet: Math.PI / 2, sprint: true, saut: true })
  vitesse(partie, {})
  expect(vitesse(partie, { avant: 1, lacet: Math.PI / 2, sprint: true })).toBeCloseTo(p.sprint, 1)
  partie.liberer()
  // Contre un mur, puis le long de lui.
  const face = await courir((n) => ({ sprint: true, saut: true, lacet: n < 200 ? Math.PI / 2 : 0 }), 201, [{ type: 'mur', centre: [-30, 5, 0], taille: [1, 10, 200] }])
  expect(Math.max(...face.vitesses.slice(0, 150))).toBeGreaterThan(p.sprint * 1.05)
  expect(face.vitesses[200]).toBeCloseTo(p.sprint, 1)
  face.partie.liberer()
})

test('tirer en plein saut ne coupe pas la course', { tags: ['long'] }, async () => {
  const { partie, vitesses } = await courir((n) => ({ sprint: true, saut: n === 20, tir: n > 25 && n < 35 }), 36)
  expect(vitesses[30]).toBeCloseTo(p.sprint, 1)
  partie.liberer()
})

test('accroupi, il marche lentement et ses yeux descendent ; relevé, ils remontent', { tags: ['long'] }, async () => {
  const { partie, vitesses } = await courir(() => ({ sprint: true, accroupi: true }), 60)
  expect(vitesses[59]).toBeCloseTo(p.accroupi, 1)
  expect(partie.etat.joueur.yeux).toBeCloseTo(p.yeuxAccroupi, 5)
  for (let n = 0; n < 30; n++) partie.avancer(COMMANDES_NEUTRES)
  expect(partie.etat.joueur.yeux).toBeCloseTo(HAUTEUR_YEUX, 5)
  partie.liberer()
  // Sauter accroupi ne va pas plus vite.
  const saute = await courir(() => ({ sprint: true, saut: true, accroupi: true }), 200)
  expect(Math.max(...saute.vitesses)).toBeLessThan(p.accroupi * 1.05)
  saute.partie.liberer()
})

test.for([1.84, 1.87, 1.89, 1.92])('sous un plafond à %s m, le joueur qui se relève n’y reste pas coincé', async (haut) => {
  const partie = await creerPartie({ decor: { nom: 'essai', depart: { x: 0, z: 5 }, paves: [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }, { type: 'mur', centre: [0, haut + 1, 0], taille: [40, 2, 6] }] }, ennemis: [] })
  for (let n = 0; n < 100; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, accroupi: true })
  const { z } = partie.etat.joueur
  expect(Math.abs(z)).toBeLessThan(2)
  for (let n = 0; n < 30; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1 })
  expect(z - partie.etat.joueur.z).toBeGreaterThan(1)
  partie.liberer()
})

test('accroupi, le joueur passe sous un mètre, ne s’y relève pas, et une goule l’y frappe ; debout, il bute', async () => {
  // Un mur de 2 m d'épaisseur en travers, percé d'un trou d'un mètre de haut.
  const paves: Decor['paves'] = [{ type: 'sol', centre: [0, -0.5, 0], taille: [40, 1, 40] }, { type: 'mur', centre: [0, 2.5, 0], taille: [40, 3, 2] }]
  const creer = (ennemis: Depart[]) => creerPartie({ decor: { nom: 'essai', depart: { x: 0, z: 3 }, paves }, ennemis, hasard: () => 0 })
  const partie = await creer([])
  for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1 })
  expect(partie.etat.joueur.z).toBeGreaterThan(1.3)
  const dessous = () => Math.abs(partie.etat.joueur.z) < 0.9
  for (let n = 0; n < 300 && !(dessous() && partie.etat.joueur.z < 0.1); n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, accroupi: true })
  expect(dessous()).toBe(true)
  // La touche lâchée, un saut : il reste baissé tant que le mur est au-dessus de lui, puis se relève.
  for (let n = 0; n < 60; n++) partie.avancer({ ...COMMANDES_NEUTRES, saut: true })
  expect(dessous()).toBe(true)
  expect(partie.etat.joueur.yeux).toBeCloseTo(p.yeuxAccroupi, 5)
  for (let n = 0; n < 120; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1 })
  expect(partie.etat.joueur.z).toBeLessThan(-1.3)
  expect(partie.etat.joueur.yeux).toBe(HAUTEUR_YEUX)
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()

  const chasse = await creer([{ type: 'goule', x: 0, z: 12 }])
  for (let n = 0; n < 130; n++) chasse.avancer({ ...COMMANDES_NEUTRES, avant: 1, accroupi: true, ...(chasse.etat.joueur.z < 0.5 && { avant: 0 }) })
  for (let n = 0; n < 900 && chasse.etat.vie === chasse.etat.vieMax; n++) chasse.avancer({ ...COMMANDES_NEUTRES, accroupi: true })
  expect(Math.abs(chasse.etat.joueur.z)).toBeLessThan(0.9)
  expect(chasse.etat.vie).toBeLessThan(chasse.etat.vieMax)
  chasse.liberer()
})
