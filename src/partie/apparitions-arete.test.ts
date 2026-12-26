// Écrit par le sceptique à la vérification limitée du ticket #22 : le montant d'une porte cache le centre d'une entrée, pas le flanc de la goule.
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { DIFFICULTES } from './difficulte.ts'
import { TYPES } from './ennemis.ts'
import { COMMANDES_NEUTRES, HAUTEUR_YEUX, creerPartie, type Commandes } from './partie.ts'
import { creerPhysique, type Triplet } from './physique.ts'

test('départ normal, B, vague 1 : dans la halle en (4,5 ; 13), tourné vers l’entrée ouest par la porte sud-ouest, aucune goule visible n’apparaît à l’entrée regardée', async () => {
  const OUEST = ARENE.entrees![1]!
  const partie = await creerPartie({ decor: ARENE, difficulte: DIFFICULTES.B })
  const physique = await creerPhysique(ARENE.paves, ARENE.depart)
  const jouer = (c: Partial<Commandes>) => partie.avancer({ ...COMMANDES_NEUTRES, ...c })
  const trajets: [Partial<Commandes>, (j: { x: number; z: number }) => boolean][] = [[{ droite: -1 }, (j) => j.x <= 6], [{ avant: 1 }, (j) => j.z <= 13.05], [{ droite: -1 }, (j) => j.x <= 4.55]]
  for (const [commandes, arret] of trajets) for (let n = 0; !arret(partie.etat.joueur) && n < 1500; n++) jouer(commandes)
  for (let n = 0; n < 30; n++) jouer({})
  const j = { ...partie.etat.joueur }
  const lacet = Math.atan2(j.x - OUEST.x, j.z - OUEST.z)
  const yeux: Triplet = [j.x, j.pieds + HAUTEUR_YEUX, j.z]
  const libre = (p: Triplet) => {
    const v: Triplet = [p[0] - yeux[0], p[1] - yeux[1], p[2] - yeux[2]]
    const l = Math.hypot(...v)
    return physique.lancerRayon(yeux, [v[0] / l, v[1] / l, v[2] / l], l) === null
  }
  const vus = new Set<number>()
  const visibles: unknown[] = []
  for (let n = 0; n < 60 * 40; n++) {
    jouer({ ecourter: n < 40, lacet })
    for (const e of partie.etat.ennemis) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      if (Math.max(Math.abs(e.x - OUEST.x), Math.abs(e.z - OUEST.z)) > 2) continue
      const r = TYPES[e.type].rayon
      const d = Math.hypot(e.x - j.x, e.z - j.z)
      const cote = [-(e.z - j.z) / d, (e.x - j.x) / d] as const
      if ([-0.95, 0.95].some((s) => libre([e.x + cote[0] * r * s, e.pieds + r, e.z + cote[1] * r * s]))) visibles.push({ id: e.id, x: e.x, z: e.z })
    }
  }
  expect(vus.size).toBeGreaterThan(0)
  expect(visibles).toEqual([])
  partie.liberer()
  physique.liberer()
})

// Écrit par le sceptique à la vérification limitée n° 2 : le centre de l'entrée sous les pieds comptait « hors de vue ».
test('départ normal, B, vague 1 : debout au centre de l’entrée ouest, aucune goule n’apparaît à cette entrée', async () => {
  const OUEST = ARENE.entrees![1]!
  const partie = await creerPartie({ decor: ARENE, difficulte: DIFFICULTES.B })
  const jouer = (c: Partial<Commandes>) => partie.avancer({ ...COMMANDES_NEUTRES, ...c })
  for (let n = 0; partie.etat.joueur.x > OUEST.x + 0.03 && n < 1500; n++) jouer({ droite: -1 })
  for (let n = 0; n < 30; n++) jouer({})
  const vus = new Set<number>()
  const apparues: { x: number; z: number }[] = []
  for (let n = 0; n < 60 * 10; n++) {
    jouer({ ecourter: n < 40, lacet: Math.PI / 4 })
    for (const e of partie.etat.ennemis) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      if (Math.max(Math.abs(e.x - OUEST.x), Math.abs(e.z - OUEST.z)) <= 2) apparues.push({ x: e.x, z: e.z })
    }
  }
  expect(vus.size).toBeGreaterThan(0)
  expect(apparues).toEqual([])
  partie.liberer()
})

// Écrit par le sceptique à la vérification limitée n° 3 du ticket #22 : sans la règle des 2 m, tous les tests passaient.
test('départ normal, B, vague 1 : debout sur le bord est de l’entrée ouest, dos à l’entrée, aucune goule n’apparaît à cette entrée', async () => {
  const OUEST = ARENE.entrees![1]!
  const partie = await creerPartie({ decor: ARENE, difficulte: DIFFICULTES.B })
  const jouer = (c: Partial<Commandes>) => partie.avancer({ ...COMMANDES_NEUTRES, ...c })
  for (let n = 0; partie.etat.joueur.x > OUEST.x + 1.53 && n < 1500; n++) jouer({ droite: -1 })
  for (let n = 0; n < 30; n++) jouer({})
  const vus = new Set<number>()
  const apparues: { x: number; z: number }[] = []
  for (let n = 0; n < 60 * 10; n++) {
    jouer({ ecourter: n < 40, lacet: -Math.PI / 2 })
    for (const e of partie.etat.ennemis) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      if (Math.max(Math.abs(e.x - OUEST.x), Math.abs(e.z - OUEST.z)) <= 2) apparues.push({ x: e.x, z: e.z })
    }
  }
  expect(vus.size).toBeGreaterThan(0)
  expect(apparues).toEqual([])
  partie.liberer()
})
