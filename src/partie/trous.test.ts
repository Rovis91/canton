// Les petits trous au bas des murs (#91) : qui y passe, à quelle allure, et qu'on n'y est pas à l'abri.
import { expect, test } from 'vitest'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { TYPES, type EtatEnnemi, type TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie } from './partie.ts'
import { creerNavigation } from './navigation.ts'
import { PIECE } from './pose.ts'
import { XIGUAN } from './xiguan.ts'

const B = sansDegat(DIFFICULTES.B)
const TROUS = XIGUAN.trous!
type Trou = (typeof TROUS)[number]
/** Un point à cette distance du milieu du mur, de ce côté, décalé d'autant le long du mur. */
const pres = ({ x, z, axe }: Trou, sens: number, recul: number, cote = 0) => (axe === 'x' ? { x: x + sens * recul, z: z + cote } : { x: x + cote, z: z + sens * recul })

test('la sprinteuse et l’échafaudeur passent les six trous dans les deux sens, elle un peu ralentie ; la goule et la brute font le tour', async () => {
  for (const trou of TROUS) for (const sens of [-1, 1]) {
    const passer = async (type: TypeEnnemi, secondes: number) => {
      const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: pres(trou, sens, 3), ennemis: [{ type, ...pres(trou, -sens, 3), pieds: 0 }] })
      let dedans = 0
      const vus = new Set<EtatEnnemi['passage']>()
      let signal = false
      for (let n = 0; n < secondes / PAS && !signal; n++) {
        partie.avancer(COMMANDES_NEUTRES)
        const e = partie.etat.ennemis[0]!
        if (e.passage) vus.add(e.passage)
        if (e.passage === 'trou') dedans++
        signal = e.signal
      }
      partie.liberer()
      return { vus: [...vus], signal, allure: dedans ? 1.6 / (dedans * PAS) : 0 }
    }
    const ou = JSON.stringify([trou, sens])
    const [vive, basse] = [await passer('sprinteuse', 5), await passer('echafaudeur', 5)]
    expect([vive.vus, vive.signal, basse.vus, basse.signal], ou).toEqual([['trou'], true, ['trou'], true])
    expect(vive.allure / TYPES.sprinteuse.vitesse, ou).toBeLessThan((basse.allure / TYPES.echafaudeur.vitesse) * 0.8)
    for (const type of ['goule', 'brute'] as const) expect((await passer(type, 3)).vus, `${type} ${ou}`).not.toContain('trou')
  }
})

test('un trou n’est pas un abri : le joueur accroupi dedans se fait frapper par une goule, de chaque côté', async () => {
  for (const trou of TROUS) for (const sens of [-1, 1]) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: DIFFICULTES.B, depart: pres(trou, sens, 1.2), ennemis: [{ type: 'goule', ...pres(trou, -sens, 4), pieds: 0 }] })
    const lacet = trou.axe === 'x' ? (sens * Math.PI) / 2 : sens > 0 ? 0 : Math.PI
    const milieu = () => (trou.axe === 'x' ? partie.etat.joueur.x - trou.x : partie.etat.joueur.z - trou.z) * sens
    let coups = 0
    for (let n = 0; n < 15 / PAS && !coups; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, accroupi: true, avant: milieu() > 0.05 ? 1 : 0, lacet })
      coups += partie.etat.evenements.filter((e) => e.type === 'coup').length
    }
    expect(Math.abs(milieu()), JSON.stringify([trou, sens])).toBeLessThan(0.2)
    expect(coups, JSON.stringify([trou, sens])).toBe(1)
    partie.liberer()
  }
})

test('un kit posé devant bouche le trou, d’un côté ou de l’autre ; retiré, on y repasse', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const ouverts = () => navigation.liens().filter((l) => l.sorte === 'trou').length
  expect(ouverts()).toBe(6)
  for (const trou of TROUS) for (const sens of [-1, 1]) {
    const { x, z } = pres(trou, sens, trou.epaisseur / 2 + PIECE[2] / 2 + 0.05)
    navigation.refaire({ mur: { centre: [x, PIECE[1] / 2, z], taille: [...PIECE], lacet: trou.axe === 'x' ? Math.PI / 2 : 0 } })
    expect(ouverts(), JSON.stringify([trou, sens])).toBe(5)
  }
  navigation.refaire({})
  expect(ouverts()).toBe(6)
  navigation.liberer()
})
