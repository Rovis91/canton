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
  expect(etat.joueur.pieds).toBeGreaterThan(0)
  expect(etat.joueur.pieds).toBeLessThan(0.1)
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
  expect(partie.etat.joueur.pieds).toBeGreaterThan(0)
  partie.liberer()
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
