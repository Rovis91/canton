import { expect, test } from 'vitest'
import { garnir } from './caisses.ts'
import { distanceAuVolume, seRecouvrent, type Volume } from './decor.ts'
import { creerNavigation } from './navigation.ts'
import { creerPartie } from './partie.ts'
import { creerPhysique } from './physique.ts'
import { XIGUAN } from './xiguan.ts'

const PLACES = Object.entries(XIGUAN.materiaux!)
const SCELLES = Object.entries(XIGUAN.scelles!)

test('les places des matériaux, l’établi et les accès scellés sont libres, sur un sol plat, et se rejoignent à pied', async () => {
  const { depart, bidons = {}, emplacements = {}, entrees = [], atelier } = XIGUAN
  const debout = [...Object.values(emplacements), ...Object.values(bidons)]
  const physique = await creerPhysique(garnir(XIGUAN).paves, depart, debout)
  for (const rang of debout.keys()) physique.barricade(rang, true)
  const navigation = await creerNavigation(garnir(XIGUAN))
  const libre = (nom: string, { centre: [x, , z], taille, lacet }: Volume, pieds: number) => {
    expect(physique.encombre({ centre: [x, pieds + 0.05 + taille[1] / 2, z], taille, lacet }), `${nom} : place prise`).toBe(false)
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      expect(physique.lancerRayon([x + (dx * taille[0]) / 2, pieds + 0.5, z + (dz * taille[2]) / 2], [0, -1, 0], 1), `${nom} : sol`).toBeCloseTo(0.5, 1)
  }
  const aPied = (nom: string, x: number, z: number, pieds: number) => {
    const sol = navigation.sol({ x, y: pieds, z }, { x: 0.9, y: 0.5, z: 0.9 }, true)
    expect(sol && navigation.chemin({ x: depart.x, y: 0, z: depart.z }, sol, true), `${nom} : hors de portée`).not.toBeNull()
  }
  for (const [nom, { x, z, pieds }] of PLACES) {
    libre(nom, { centre: [x, 0, z], taille: [0.9, 0.8, 0.9] }, pieds)
    aPied(nom, x, z, pieds)
    for (const e of entrees) if (Math.abs(e.pieds - pieds) < 1) expect(Math.hypot(e.x - x, e.z - z), nom).toBeGreaterThan(3)
  }
  libre('atelier', atelier!.volume, 0)
  aPied('atelier', atelier!.volume.centre[0], (atelier!.carre.z[0] + atelier!.carre.z[1]) / 2, 0)
  for (const [nom, { sorte, volume, entree }] of SCELLES) {
    if (sorte === 'egout') libre(nom, volume, 0)
    else expect(physique.encombre({ ...volume, centre: [volume.centre[0], volume.centre[1] + 0.05, volume.centre[2]] }), nom).toBe(false)
    // Les neuf places d'où sortent les ennemis, larges d'une brute.
    for (const dx of [-1.5, 0, 1.5]) for (const dz of [-1.5, 0, 1.5]) libre(nom, { centre: [entree.x + dx, 0, entree.z + dz], taille: [1.4, 1.8, 1.4] }, 0)
    aPied(nom, entree.x, entree.z, 0)
    // Une entrée de plus, pas la doublure d'une autre.
    for (const e of [...entrees, ...SCELLES.filter(([autre]) => autre !== nom).map(([, s]) => s.entree)]) if (e.pieds === 0) expect(Math.hypot(e.x - entree.x, e.z - entree.z), nom).toBeGreaterThan(6)
  }
  // L'établi et les portes tournent le dos à un mur, tout contre ; ce qu'on y fait est devant.
  const adosse = (nom: string, { centre: [x, y, z], taille, lacet = 0 }: Volume, devant: { x: number; z: number }) => {
    const [sin, cos] = [Math.sin(lacet), Math.cos(lacet)]
    // Un peu à côté de l'axe : au milieu, le rayon peut passer dans le joint de deux murs.
    expect(physique.lancerRayon([x + 0.3 * cos, y, z - 0.3 * sin], [-sin, 0, -cos], taille[2] / 2 + 0.25), `${nom} : pas dos au mur`).not.toBeNull()
    const loin = (devant.x - x) * sin + (devant.z - z) * cos
    expect(loin, `${nom} : devant`).toBeGreaterThan(taille[2] / 2)
    expect(loin, `${nom} : devant`).toBeLessThan(3)
  }
  const { x, z } = atelier!.carre
  adosse('atelier', atelier!.volume, { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 })
  for (const [nom, { sorte, volume, entree }] of SCELLES) if (sorte === 'porte') adosse(nom, volume, entree)
  navigation.liberer()
  physique.liberer()
})

test('partout : deux places par secteur, des secteurs aux quatre coins et aux deux étages, aucune sur l’atelier ni sur un accès', () => {
  for (const secteur of new Set(PLACES.map(([, p]) => p.secteur))) expect(PLACES.filter(([, p]) => p.secteur === secteur), secteur).toHaveLength(2)
  for (const ouest of [true, false]) for (const nord of [true, false]) {
    const quart = PLACES.filter(([, p]) => p.x < 60 === ouest && p.z < 57 === nord)
    expect(new Set(quart.map(([, p]) => p.secteur)).size).toBeGreaterThanOrEqual(3)
    expect(SCELLES.filter(([, { entree: e }]) => e.x < 60 === ouest && e.z < 57 === nord), 'un accès scellé par coin').toHaveLength(1)
  }
  expect(PLACES.filter(([, p]) => p.pieds > 4)).toHaveLength(8)
  for (const [nom, { x, z, pieds }] of PLACES) {
    if (pieds > 1) continue
    expect(distanceAuVolume({ x, z }, XIGUAN.atelier!.volume), nom).toBeGreaterThan(3)
    for (const [, { volume, entree }] of SCELLES) {
      expect(seRecouvrent(volume, { centre: [x, 0, z], taille: [0.9, 0.8, 0.9] }), nom).toBe(false)
      expect(Math.hypot(entree.x - x, entree.z - z), nom).toBeGreaterThan(3)
    }
  }
})

test('quatre accès scellés, deux bouches d’égout et deux portes, tous fermés au début d’une partie', async () => {
  const partie = await creerPartie({ decor: XIGUAN, ennemis: [] })
  expect(partie.etat.scelles.map(({ nom, sorte, ouvert, force }) => [nom, sorte, ouvert, force])).toEqual(SCELLES.map(([nom, { sorte }]) => [nom, sorte, false, 0]))
  expect(SCELLES.map(([, { sorte }]) => sorte).sort()).toEqual(['egout', 'egout', 'porte', 'porte'])
  partie.liberer()
})
