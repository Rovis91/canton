import { expect, test } from 'vitest'
import { cibler, regarder, vie, vivre } from './vivant.ts'

const IMAGE = 1 / 60
/** Joue `secondes` d'une goule tournée vers +z qui se déplace à cette vitesse (m/s). */
const aller = (v: ReturnType<typeof vie>, vx: number, vz: number, secondes: number, plus = {}) => {
  let pire = [0, 0]
  for (let t = 0; t < secondes; t += IMAGE) {
    vivre(v, { dx: vx * IMAGE, dz: vz * IMAGE, cap: 0, subi: false, libre: true, ...plus }, IMAGE)
    pire = pire.map((p, i) => (Math.abs(v.penche[i]!) > Math.abs(p) ? v.penche[i]! : p))
  }
  return pire as [number, number]
}

test('elle penche dans le virage et en arrière au freinage, à peine, et se redresse à allure égale', () => {
  const v = vie()
  aller(v, 0, 4, 2)
  expect(Math.hypot(...v.penche)).toBeLessThan(0.005)
  // Elle part vers sa gauche (+x) : le haut du corps y va, donc tourne autour de z vers les négatifs.
  const [, cote] = aller(v, 4, 0, 0.3)
  expect(cote).toBeLessThan(-0.04)
  aller(v, 0, 4, 2)
  const [frein] = aller(v, 0, 0, 0.5)
  expect(frein).toBeLessThan(-0.04)
  expect(frein).toBeGreaterThanOrEqual(-0.1)
  // Replacée à quarante mètres, elle ne tombe pas à la renverse.
  aller(v, 0, 0, 2)
  vivre(v, { dx: 40, dz: 0, cap: 0, subi: false, libre: true }, IMAGE)
  expect(Math.hypot(...v.penche)).toBeLessThan(0.005)
})

test('repoussée, elle bascule en arrière plus qu’elle ne penche d’elle-même', () => {
  const [recul] = aller(vie(), 0, -9, 0.3, { subi: true })
  expect(recul).toBeLessThan(-0.12)
  expect(recul).toBeGreaterThanOrEqual(-0.25)
})

test('un signal efface tout en un dixième de seconde, et rien ne revient tant qu’il dure', () => {
  const v = vie()
  aller(v, 0, 0, 1)
  expect(v.libre).toBe(1)
  aller(v, 0, 0, 0.1, { libre: false })
  expect(v.libre).toBe(0)
  aller(v, 4, 0, 0.3, { libre: false })
  expect(v.libre).toBe(0)
})

const TETE = { x: 0, y: 1.4, z: 0 }
test('la tête suit de côté, sans dépasser ses angles ni sa vitesse, et lâche celui qui passe dans le dos', () => {
  const v = vie()
  let [avant, vite] = [0, 0]
  const suivre = (cible: typeof TETE | null) => {
    for (let k = 0; k < 60; k++) {
      regarder(v, TETE, 0, cible, IMAGE)
      vite = Math.max(vite, Math.abs(v.regard[0] - avant) / IMAGE)
      avant = v.regard[0]
    }
    return v.regard
  }
  expect(suivre({ x: 2, y: 1.4, z: 2 })[0]).toBeCloseTo(Math.PI / 4)
  expect(suivre({ x: -5, y: 1.4, z: 0.1 })[0]).toBeCloseTo(-0.9)
  expect(suivre({ x: 0, y: 9, z: 1 })).toEqual([0, -0.35])
  expect(suivre({ x: 0.1, y: 1.4, z: -5 })).toEqual([0, 0])
  suivre({ x: 5, y: 1.4, z: 1 })
  expect(suivre(null)).toEqual([0, 0])
  expect(vite).toBeLessThan(4.001)
})

test('elle regarde le plus proche des joueurs ; une grenade posée près d’elle la distrait une fois, un instant', () => {
  const v = vie()
  const [pres, loin] = [{ x: 0, y: 1.6, z: 5 }, { x: 9, y: 1.6, z: 0 }]
  const voir = (grenades: { id: number; position: [number, number, number] }[]) => cibler(v, TETE, 0, [loin, pres], grenades, IMAGE)
  expect(voir([])).toBe(pres)
  // En l'air, ou trop loin, elle ne la remarque pas.
  expect(voir([{ id: 3, position: [1, 2, 0] }, { id: 4, position: [20, 0, 0] }])).toBe(pres)
  const deux = [{ id: 3, position: [1, 0.05, 0] as [number, number, number] }, { id: 4, position: [-1, 0.05, 0] as [number, number, number] }]
  expect(voir(deux.slice(0, 1))).toMatchObject({ id: 3 })
  let vues = 0
  for (let k = 0; k < 300; k++) if (voir(deux) !== pres) vues++
  expect(vues).toBeGreaterThan(40)
  expect(vues).toBeLessThan(2 * 0.9 * 60)
  expect(voir(deux)).toBe(pres)
  expect(cibler(v, TETE, 0, [], [], IMAGE)).toBeNull()
})

test('chez un ami en ligne, où les places arrivent au centimètre un pas sur deux, une goule qui marche ne tremble pas', () => {
  const v = vie()
  const place = (pas: number, vitesse: number) => Math.round(vitesse * pas * IMAGE * 100) / 100
  let pire = 0
  for (let pas = 0; pas < 300; pas++) {
    const [de, vers] = [2 * Math.floor(pas / 2), 2 * Math.floor(pas / 2) + 2]
    const avant = v.penche.slice()
    vivre(v, { dx: (place(vers, 1.13) - place(de, 1.13)) / 2, dz: (place(vers, 0.87) - place(de, 0.87)) / 2, cap: 0.9, subi: false, libre: true }, IMAGE)
    if (pas > 60) pire = Math.max(pire, Math.hypot(v.penche[0] - avant[0]!, v.penche[1] - avant[1]!))
  }
  expect(pire).toBeLessThan(0.001)
})
