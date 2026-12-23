import { expect, test } from 'vitest'
import { DEMI_SALLE } from './decor.ts'
import { COMMANDES_NEUTRES, RAYON_JOUEUR, creerPartie, type Commandes } from './partie.ts'

const PAS_PAR_SECONDE = 60

async function jouer(depart: { x: number; z: number }, commandes: Partial<Commandes>, pas: number) {
  const partie = await creerPartie({ depart })
  for (let i = 0; i < pas; i++) partie.avancer({ ...COMMANDES_NEUTRES, ...commandes })
  const etat = structuredClone(partie.etat)
  partie.liberer()
  return etat
}

test('posé au sol, le joueur ne s’enfonce pas', async () => {
  const etat = await jouer({ x: 0, z: 0 }, {}, PAS_PAR_SECONDE)
  expect(etat.joueur.auSol).toBe(true)
  expect(etat.joueur.pieds).toBeCloseTo(0, 2)
})

test('dès le premier pas, le joueur bute sur un mur auquel il est collé', async () => {
  // Collé à la face sud du mur intérieur est-ouest (z = 2,25), il pousse vers le nord.
  const partie = await creerPartie({ depart: { x: -6, z: 2.25 + RAYON_JOUEUR + 0.06 } })
  for (let i = 0; i < 30; i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, avant: 1 })
    expect(partie.etat.joueur.z).toBeGreaterThan(2.25 + RAYON_JOUEUR)
  }
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

test('le joueur avance dans la direction de sa vue', async () => {
  // lacet 0 : il regarde vers le nord (-z)
  const etat = await jouer({ x: 0, z: 8 }, { avant: 1 }, PAS_PAR_SECONDE)
  expect(etat.joueur.z).toBeLessThan(4)
  expect(Math.abs(etat.joueur.x)).toBeLessThan(0.01)
})

// 10 s à pousser contre chaque obstacle : lacet (radians), puis de quel côté le joueur doit rester.
const OBSTACLES: [string, { x: number; z: number }, number, (j: { x: number; z: number }) => boolean][] = [
  ['mur nord', { x: 8, z: -8 }, 0, (j) => j.z > -DEMI_SALLE + RAYON_JOUEUR],
  ['mur sud', { x: 0, z: 8 }, Math.PI, (j) => j.z < DEMI_SALLE - RAYON_JOUEUR],
  ['mur ouest', { x: -8, z: -6 }, Math.PI / 2, (j) => j.x > -DEMI_SALLE + RAYON_JOUEUR],
  ['mur est', { x: 8, z: 0 }, -Math.PI / 2, (j) => j.x < DEMI_SALLE - RAYON_JOUEUR],
  ['mur intérieur est-ouest', { x: -6, z: 6 }, 0, (j) => j.z > 2.25 + RAYON_JOUEUR],
  ['mur intérieur nord-sud', { x: 0, z: 4 }, -Math.PI / 2, (j) => j.x < 3.75 - RAYON_JOUEUR],
  ['pilier ouest', { x: -4, z: 0 }, 0, (j) => j.z > -3.5 + RAYON_JOUEUR],
  ['pilier est', { x: 4, z: -8 }, Math.PI, (j) => j.z < -4.5 - RAYON_JOUEUR],
  ['mur de fond d’une travée', { x: -6, z: -9 }, 0, (j) => j.z > -11.75 + RAYON_JOUEUR],
  ['pilier d’une travée', { x: -8, z: -6 }, 0, (j) => j.z > -8 + RAYON_JOUEUR],
  ['coin nord-est, en diagonale', { x: 8, z: -8 }, -Math.PI / 4, (j) => j.x < DEMI_SALLE - RAYON_JOUEUR && j.z > -DEMI_SALLE + RAYON_JOUEUR],
]

test.for(OBSTACLES)('10 s contre : %s, sans le traverser', async ([, depart, lacet, duBonCote]) => {
  const partie = await creerPartie({ depart })
  for (let i = 0; i < 10 * PAS_PAR_SECONDE; i++) {
    partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet })
    expect(duBonCote(partie.etat.joueur)).toBe(true)
  }
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  expect(partie.etat.joueur.pieds).toBeCloseTo(0, 2)
  partie.liberer()
})

// Poussées en biais contre un mur extérieur : cas trouvés par la revue du ticket, où le contrôleur de Rapier laissait entrer le joueur.
const DEGRE = Math.PI / 180
const BIAIS: [string, { x: number; z: number }, number][] = [
  ['mur est, à 1° de la perpendiculaire', { x: 9.7, z: 3.4 }, -Math.PI / 2 + DEGRE],
  ['mur nord, à 1°', { x: 5.1, z: -9.4 }, DEGRE],
  ['mur ouest, à 15°', { x: -9, z: -6.3 }, Math.PI / 2 + 15 * DEGRE],
]

test.for(BIAIS)('10 s en biais contre : %s, sans y entrer', async ([, depart, lacet]) => {
  const partie = await creerPartie({ depart })
  for (let i = 0; i < 10 * PAS_PAR_SECONDE; i++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet })
  expect(partie.etat.compteurs.mursTraverses).toBe(0)
  partie.liberer()
})

test('balayage : en biais contre les quatre murs extérieurs, le joueur glisse sans jamais y entrer', async () => {
  // Vers chaque mur (nord, ouest, sud, est), à des angles de 1° à 80° de part et d'autre de la perpendiculaire.
  const departs = [{ x: 9.7, z: 3.4 }, { x: 5.1, z: -6.4 }, { x: -9, z: 5.3 }, { x: 1.3, z: 9.1 }]
  for (const [n, depart] of departs.entries())
    for (const mur of [0, 1, 2, 3])
      for (const biais of [1, 7, 15, 30, 45, 60, 80]) {
        const partie = await creerPartie({ depart })
        const lacet = (mur * Math.PI) / 2 + (n % 2 ? biais : -biais) * DEGRE
        for (let i = 0; i < 5 * PAS_PAR_SECONDE; i++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, lacet })
        expect(partie.etat.compteurs, `départ ${n}, mur ${mur}, biais ${biais}°`).toMatchObject({ mursTraverses: 0, sorties: 0 })
        partie.liberer()
      }
})

test('le détecteur de mur traversé détecte un joueur placé dans un mur', async () => {
  const etat = await jouer({ x: -6, z: 2 }, {}, 1)
  expect(etat.compteurs.mursTraverses).toBeGreaterThan(0)
})

test('deux parties aux mêmes commandes finissent dans le même état', async () => {
  const commandes = { avant: 1, droite: 1, lacet: 0.7 }
  const a = await jouer({ x: 0, z: 8 }, commandes, 5 * PAS_PAR_SECONDE)
  const b = await jouer({ x: 0, z: 8 }, commandes, 5 * PAS_PAR_SECONDE)
  expect(a).toEqual(b)
  expect(a.pas).toBe(5 * PAS_PAR_SECONDE)
})

test('saut tenu dans l’axe d’une travée, contre son mur de fond : aucun mur traversé', async () => {
  for (const depart of [{ x: -6, z: -10.625 }, { x: -2, z: -6 }, { x: -10, z: -9 }]) {
    for (const deplacement of [0, 1, 2]) {
      const partie = await creerPartie({ depart })
      for (let n = 0; n < 400; n++) partie.avancer({ ...COMMANDES_NEUTRES, avant: 1, saut: true, deplacement })
      expect(partie.etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
      partie.liberer()
    }
  }
})
