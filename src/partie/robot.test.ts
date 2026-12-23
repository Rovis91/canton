// Critères C4, C5 et C6 de la spec E1 : le robot sur circuit, sans affichage.
import { expect, test } from 'vitest'
import { TRAVEES } from './decor.ts'
import { DEPLACEMENTS } from './deplacement.ts'
import { creerPartie, type Commandes, type Etat } from './partie.ts'
import { CIRCUIT, creerRobot, type Point } from './robot.ts'

async function parcourir(deplacement: number, tours: number, circuit?: Point[], pasMax = 20_000, observer?: (commandes: Commandes, etat: Etat) => void) {
  const partie = await creerPartie()
  const robot = creerRobot(circuit)
  while (robot.tours < tours && partie.etat.pas < pasMax) {
    const commandes = robot.commandes(partie.etat)
    observer?.(commandes, partie.etat)
    partie.avancer({ ...commandes, deplacement })
  }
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

test.for(DEPLACEMENTS.map((p, i) => [p.nom, i] as const))('%s : par tour, 1 s de sprint arrêté contre chaque mur, et un saut pris arrêté contre l’estrade', async ([, i]) => {
  // Le joueur (rayon 0,4 m) bute à 11,6 m du centre contre un mur extérieur, et à z = 7,6 contre l'estrade.
  const contact = { nord: 0, est: 0, sud: 0, ouest: 0 }
  const decollages: number[] = []
  let avant = { x: NaN, z: NaN }
  await parcourir(i, 1, undefined, 20_000, ({ sprint, saut }, { joueur }) => {
    const arrete = Math.hypot(joueur.x - avant.x, joueur.z - avant.z) < 0.001
    avant = { x: joueur.x, z: joueur.z }
    if (sprint) {
      if (joueur.z < -11.59) contact.nord++
      if (joueur.x > 11.59) contact.est++
      if (joueur.z > 11.59) contact.sud++
      if (joueur.x < -11.59) contact.ouest++
    }
    if (saut && joueur.auSol && joueur.pieds < 0.01) decollages.push(arrete ? joueur.z : NaN)
  })
  for (const pas of Object.values(contact)) expect(pas).toBeGreaterThanOrEqual(60)
  expect(decollages).toHaveLength(1)
  expect(decollages[0]).toBeGreaterThan(7.59)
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

test('un point de circuit inatteignable donne un blocage au bout de 10 s (600 pas)', async () => {
  // Le seul point du circuit est dans le mur intérieur : le délai court dès le premier pas.
  const circuit = [{ x: -6, z: 2 }]
  const avant = await parcourir(0, 1, circuit, 600)
  expect(avant.blocages).toBe(0)
  const apres = await parcourir(0, 1, circuit, 601)
  expect(apres.blocages).toBe(1)
  expect(apres.etat.compteurs.mursTraverses).toBe(0)
})

test('un point est atteint à moins de 0,4 m, pas à 0,5 m', async () => {
  // Arrêté contre le mur nord, le joueur est à z = -11,6.
  const proche = await parcourir(0, 1, [{ x: 6, z: -6 }, { x: 6, z: -11.95 }], 900)
  expect(proche).toMatchObject({ tours: 1, blocages: 0 })
  const loin = await parcourir(0, 1, [{ x: 6, z: -6 }, { x: 6, z: -12.1 }], 900)
  expect(loin.blocages).toBe(1)
})

test('un point en hauteur n’est pas atteint depuis le sol', async () => {
  const { blocages } = await parcourir(0, 1, [{ x: 0, z: 3 }, { x: 0, z: 6, pieds: 1 }], 900)
  expect(blocages).toBe(1)
})
