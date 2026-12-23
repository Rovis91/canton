// Critères C4, C5 et C6 de la spec E1 : le robot sur circuit, sans affichage.
import { expect, test } from 'vitest'
import { TRAVEES } from './decor.ts'
import { DEPLACEMENTS } from './deplacement.ts'
import { creerPartie } from './partie.ts'
import { CIRCUIT, PAS_AVANT_BLOCAGE, creerRobot, type Point } from './robot.ts'

async function parcourir(deplacement: number, tours: number, circuit?: Point[], pasMax = 20_000) {
  const partie = await creerPartie()
  const robot = creerRobot(circuit)
  while (robot.tours < tours && partie.etat.pas < pasMax) partie.avancer({ ...robot.commandes(partie.etat), deplacement })
  const etat = structuredClone(partie.etat)
  partie.liberer()
  return { etat, tours: robot.tours, blocages: robot.blocages }
}

test.for(DEPLACEMENTS.map((p, i) => [p.nom, i] as const))('%s : trois tours de circuit, 0 blocage, 0 mur traversé', async ([, i]) => {
  const { etat, tours, blocages } = await parcourir(i, 3)
  expect(tours).toBe(3)
  expect(blocages).toBe(0)
  expect(etat.compteurs).toMatchObject({ mursTraverses: 0, sorties: 0 })
})

test('le circuit monte sur l’estrade par la rampe et par un saut, et sur la dalle sans sauter', () => {
  expect(CIRCUIT.filter((p) => p.pieds === 1).map((p) => p.saut ?? false)).toEqual([false, true])
  expect(CIRCUIT.some((p) => p.pieds === 0.25 && !p.saut)).toBe(true)
  expect(CIRCUIT.filter((p) => p.pousser && p.sprint)).toHaveLength(4)
})

test('le circuit passe sous les trois travées', () => {
  expect(TRAVEES).toHaveLength(3)
  for (const [x, z] of TRAVEES) expect(CIRCUIT.some((p) => p.x === x && p.z === z)).toBe(true)
})

test('le même circuit joué deux fois donne le même état final', async () => {
  const a = await parcourir(0, 1)
  const b = await parcourir(0, 1)
  expect(a).toEqual(b)
  expect(a.tours).toBe(1)
})

test('un point de circuit inatteignable donne un blocage au bout de 10 s', async () => {
  // Le second point est dans le mur intérieur.
  const circuit = [{ x: 0, z: 6 }, { x: -6, z: 2 }]
  const avant = await parcourir(0, 1, circuit, PAS_AVANT_BLOCAGE - 60)
  expect(avant.blocages).toBe(0)
  const apres = await parcourir(0, 1, circuit, PAS_AVANT_BLOCAGE + 300)
  expect(apres.blocages).toBe(1)
  expect(apres.etat.compteurs.mursTraverses).toBe(0)
})
