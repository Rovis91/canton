// E4 : les deux défauts de navigation mesurés par la revue de code de E2 sur un sol de 120 × 120 m, la taille du quartier.
// Aucun décor de E2 n'a de détour assez long pour les montrer.
import { expect, test } from 'vitest'
import type { Decor, Pave } from './decor.ts'
import { TYPES } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { enPas } from './pas.ts'

/** Un sol de 120 × 120 m, un étal une dalle sur deux : environ 3 200 polygones, comme un quartier encombré. */
const SOL: Pave[] = []
for (let x = 0; x < 120; x += 4)
  for (let z = 0; z < 120; z += 4) {
    SOL.push({ type: 'sol', centre: [x + 2, -0.5, z + 2], taille: [4, 1, 4] })
    if ((x / 4 + z / 4) % 2 === 0) SOL.push({ type: 'etal', centre: [x + 2, 0.5, z + 2], taille: [1.5, 1, 1.5] })
  }
const mur = (x: [number, number], z: number): Pave => ({ type: 'mur', centre: [(x[0] + x[1]) / 2, 2, z], taille: [x[1] - x[0], 4, 0.5] })

test('un chemin de plus de 300 m est trouvé, et non déclaré « sans chemin »', async () => {
  // Cinq murs en chicane : d'un coin à l'autre, le chemin fait près de 500 m et traverse plus de 256 polygones.
  const chicane: Decor = { depart: { x: 2, z: 2 }, paves: [...SOL, ...[1, 2, 3, 4, 5].map((k) => mur(k % 2 ? [0, 100] : [20, 120], k * 20))] }
  const navigation = await creerNavigation(chicane)
  const [de, vers] = [{ x: 3, y: 0, z: 3 }, { x: 117, y: 0, z: 117 }]
  expect(navigation.chemin(de, vers)).toBeGreaterThan(450)
  expect(navigation.trajet(de, vers)?.at(-1)).toMatchObject({ x: expect.closeTo(117, 0), z: expect.closeTo(117, 0) })
  expect(navigation.percee(de, vers)?.longueur).toBeGreaterThan(450)
  navigation.liberer()
})

test('derrière un détour de 137 m au même niveau, trente ennemis rejoignent tous un joueur qui marche', async () => {
  // Un mur de 70 m entre eux et lui ; il va et vient à 6 m/s, et chaque ennemi le vise à chaque pas, comme dans la partie.
  const navigation = await creerNavigation({ depart: { x: 2, z: 2 }, paves: [...SOL, mur([0, 70], 20)] })
  expect(navigation.chemin({ x: 6, y: 0, z: 10 }, { x: 6, y: 0, z: 30 })).toBeGreaterThan(130)
  const agents = Array.from({ length: 30 }, (_, i) => navigation.ajouter(3 + (i % 6) * 1.5, 0, 6 + Math.floor(i / 6) * 1.5, TYPES.goule.rayon, TYPES.goule.vitesse, TYPES.goule.hauteur))
  // De loin aussi, la réponse dit si la cible est sur le maillage : un joueur en l'air à 10 m ne l'est pas.
  expect(agents.map((agent) => agent.viser(6, 0, 30))).not.toContain(false)
  expect(agents.map((agent) => agent.viser(6, 10, 30))).not.toContain(true)
  let x = 3
  let sens = 1
  // Le temps de faire 137 m à la vitesse de l'ennemi (34 s à 4 m/s), et presque autant de marge.
  for (let pas = 0; pas < enPas((137 / TYPES.goule.vitesse) * 1.75); pas++) {
    x += sens * 0.1
    if (x > 12 || x < 3) sens = -sens
    for (const agent of agents) agent.viser(x, 0, 30)
    navigation.avancer()
  }
  expect(agents.filter((agent) => Math.hypot(agent.position().x - x, agent.position().z - 30) < 12).length).toBe(30)
  navigation.liberer()
})

test('un décor de plus de 62 surfaces marquées est refusé à la création du maillage', async () => {
  const surfaces = Object.fromEntries(Array.from({ length: 63 }, (_, i) => [`s${i}`, { min: [10 + i, -0.5, 3.5], max: [11 + i, 2, 4.5] }])) as Decor['surfaces']
  await expect(creerNavigation({ depart: { x: 2, z: 2 }, paves: SOL, surfaces })).rejects.toThrow(/63 surfaces marquées, 62 au plus/)
  const limite = Object.fromEntries(Object.entries(surfaces!).slice(0, 62))
  const navigation = await creerNavigation({ depart: { x: 2, z: 2 }, paves: SOL, surfaces: limite })
  navigation.liberer()
})
