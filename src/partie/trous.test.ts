// Les petits trous au bas des murs (#91) : qui y passe, à quelle allure, et qu'on n'y est pas à l'abri.
import { expect, test } from 'vitest'
import { DIFFICULTES, sansDegat } from './difficulte.ts'
import { TYPES, type EtatEnnemi, type TypeEnnemi } from './ennemis.ts'
import { COMMANDES_NEUTRES, PAS, creerPartie } from './partie.ts'
import { creerNavigation } from './navigation.ts'
import { RAYON_JOUEUR } from './physique.ts'
import { PIECE } from './pose.ts'
import { XIGUAN } from './xiguan.ts'

const B = sansDegat(DIFFICULTES.B)
const TROUS = XIGUAN.trous!
type Trou = (typeof TROUS)[number]
/** Un point à cette distance du milieu du mur, de ce côté, décalé d'autant le long du mur. */
const pres = ({ x, z, axe }: Trou, sens: number, recul: number, cote = 0) => (axe === 'x' ? { x: x + sens * recul, z: z + cote } : { x: x + cote, z: z + sens * recul })

test('la sprinteuse, l’échafaudeur et le chien passent les six trous dans les deux sens, elle un peu ralentie ; la goule et la brute font le tour', { tags: ['long'] }, async () => {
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
    const [vive, basse, chien] = [await passer('sprinteuse', 5), await passer('echafaudeur', 5), await passer('chien', 5)]
    expect([chien.vus, chien.signal], ou).toEqual([['trou'], true])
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

test('le joueur accroupi dans un trou ou devant barre la sprinteuse et l’échafaudeur : ils s’arrêtent contre lui et le frappent', { tags: ['long'] }, async () => {
  for (const trou of TROUS) for (const sens of [-1, 1]) for (const type of ['sprinteuse', 'echafaudeur'] as const) for (const recul of [0, 0.3, 0.8, 1.2]) {
    const partie = await creerPartie({ decor: XIGUAN, difficulte: DIFFICULTES.B, depart: pres(trou, sens, 1.7), ennemis: [{ type, ...pres(trou, -sens, 5), pieds: 0 }] })
    const lacet = trou.axe === 'x' ? (sens * Math.PI) / 2 : sens > 0 ? 0 : Math.PI
    const milieu = () => (trou.axe === 'x' ? partie.etat.joueur.x - trou.x : partie.etat.joueur.z - trou.z) * sens
    let [coups, ecart] = [0, Infinity]
    for (let n = 0; n < 4 / PAS; n++) {
      partie.avancer({ ...COMMANDES_NEUTRES, accroupi: true, avant: milieu() > recul + 0.05 ? 1 : 0, lacet })
      coups += partie.etat.evenements.filter((e) => e.type === 'coup').length
      const e = partie.etat.ennemis[0]!
      ecart = Math.min(ecart, Math.hypot(e.x - partie.etat.joueur.x, e.z - partie.etat.joueur.z))
    }
    const ou = JSON.stringify([trou, sens, type, recul])
    expect(ecart, ou).toBeGreaterThan(TYPES[type].rayon + RAYON_JOUEUR - 0.06)
    expect(coups, ou).toBeGreaterThan(0)
    partie.liberer()
  }
})

test('à plusieurs dans le même trou, ils attendent l’un derrière l’autre contre le joueur ; il s’écarte, ils passent tous', async () => {
  for (const trou of TROUS) for (const sens of [-1, 1]) {
    const ennemis = [0, 1, 2, 3].map((n) => ({ type: n % 2 ? ('echafaudeur' as const) : ('sprinteuse' as const), ...pres(trou, -sens, 4 + (n >> 1), n % 2 ? 0.5 : -0.5), pieds: 0 }))
    const partie = await creerPartie({ decor: XIGUAN, ouvert: true, difficulte: B, depart: pres(trou, sens, 1.7), ennemis })
    const lacet = trou.axe === 'x' ? (sens * Math.PI) / 2 : sens > 0 ? 0 : Math.PI
    const milieu = () => (trou.axe === 'x' ? partie.etat.joueur.x - trou.x : partie.etat.joueur.z - trou.z) * sens
    let ecart = Infinity
    for (let n = 0; n < 10 / PAS; n++) {
      const part = n > 5 / PAS
      partie.avancer({ ...COMMANDES_NEUTRES, accroupi: !part, avant: part ? -1 : milieu() > 0.85 ? 1 : 0, lacet })
      const dedans = partie.etat.ennemis.filter((e) => e.passage === 'trou' && Math.abs((trou.axe === 'x' ? e.x - trou.x : e.z - trou.z)) < 0.3)
      for (const [i, a] of dedans.entries()) for (const b of dedans.slice(i + 1)) ecart = Math.min(ecart, Math.hypot(a.x - b.x, a.z - b.z))
    }
    expect(ecart, JSON.stringify([trou, sens])).toBeGreaterThan(0.4)
    expect(partie.etat.ennemis.map((e) => ((trou.axe === 'x' ? e.x - trou.x : e.z - trou.z) * sens > 0 ? 'passé' : 'resté')), JSON.stringify([trou, sens])).toEqual(Array(4).fill('passé'))
    expect(partie.etat.compteurs.replacements).toBe(0)
    partie.liberer()
  }
})

test('un kit posé devant bouche le trou, d’un côté ou de l’autre ; retiré, on y repasse', { tags: ['long'] }, async () => {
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

test('la foule ne freine pas dans le trou : douze sprinteuses y passent à la file, aucune ne s’y traîne', async () => {
  const trou = TROUS.reduce((a, b) => (Math.hypot(a.x - 8, a.z - 21) < Math.hypot(b.x - 8, b.z - 21) ? a : b))
  const ennemis = Array.from({ length: 12 }, (_, i) => ({ type: 'sprinteuse' as const, ...pres(trou, -1, 3 + 0.9 * Math.floor(i / 3), ((i % 3) - 1) * 0.9), pieds: 0 }))
  const partie = await creerPartie({ decor: XIGUAN, difficulte: B, depart: pres(trou, 1, 5), ennemis })
  const dedans = new Map<number, number>()
  for (let n = 0; n < 12 / PAS; n++) {
    partie.avancer(COMMANDES_NEUTRES)
    for (const e of partie.etat.ennemis) if (e.passage === 'trou') dedans.set(e.id, (dedans.get(e.id) ?? 0) + PAS)
  }
  partie.liberer()
  expect(dedans.size).toBeGreaterThan(3)
  expect(Math.max(...dedans.values())).toBeLessThan(1.5)
})

test('se glisser dans un trou coûte deux fois ce que coûte le même pas sur le sol', async () => {
  const navigation = await creerNavigation(XIGUAN)
  const { allure } = TYPES.sprinteuse
  for (const trou of TROUS) {
    const [de, vers] = [-1, 1].map((sens) => ({ ...pres(trou, sens, 1.5), y: 0 })) as [{ x: number; y: number; z: number }, { x: number; y: number; z: number }]
    const [longueur, cout] = [navigation.chemin(de, vers, false, allure)!, navigation.cout(de, vers, allure)!]
    expect(longueur).toBeLessThan(5)
    expect(cout).toBeGreaterThan(longueur + 0.4)
  }
  navigation.liberer()
})
