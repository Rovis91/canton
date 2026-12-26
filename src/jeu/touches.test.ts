import { expect, test } from 'vitest'
import { CHIFFRES, TOUCHES, commandeChiffre, commandeDuTicket, commandesClavier, rangDeMolette, tourner } from './touches.ts'

test('les touches sont lues par position (codes physiques)', () => {
  expect(TOUCHES).toMatchObject({ KeyW: 'avancer', KeyS: 'reculer', KeyA: 'gauche', KeyD: 'droite', ShiftLeft: 'sprint', Space: 'saut', KeyR: 'recharger', KeyF: 'frapper', KeyE: 'interagir' })
})

test('les touches tenues donnent les commandes du clavier', () => {
  const repos = { sprint: false, saut: false, recharger: false, frapper: false, interagir: false }
  expect(commandesClavier(new Set(['KeyW']))).toEqual({ avant: 1, droite: 0, ...repos })
  expect(commandesClavier(new Set(['KeyS', 'KeyD']))).toEqual({ avant: -1, droite: 1, ...repos })
  expect(commandesClavier(new Set(['KeyW', 'KeyS', 'KeyA']))).toEqual({ avant: 0, droite: -1, ...repos })
  expect(commandesClavier(new Set(['KeyZ']))).toEqual({ avant: 0, droite: 0, ...repos })
  expect(commandesClavier(new Set(['KeyW', 'ShiftLeft', 'Space']))).toEqual({ avant: 1, droite: 0, ...repos, sprint: true, saut: true })
  expect(commandesClavier(new Set(['KeyR'])).recharger).toBe(true)
  expect(commandesClavier(new Set(['KeyF']))).toEqual({ avant: 0, droite: 0, ...repos, frapper: true })
  expect(commandesClavier(new Set(['KeyE']))).toEqual({ avant: 0, droite: 0, ...repos, interagir: true })
})

test('les chiffres du haut du clavier sont lus par position : la touche « 1 » a le rang 0, « 0 » vient après « 9 », pour les dix articles du panier', () => {
  expect(CHIFFRES).toEqual({ Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9 })
})

test('une touche chiffre achète tant que la liste d’un point d’achat est affichée, et sinon change d’arme', () => {
  expect(commandeChiffre(1, true)).toEqual({ acheter: 1, prendre: null })
  expect(commandeChiffre(1, false)).toEqual({ acheter: null, prendre: 1 })
  expect(commandeChiffre(null, true)).toEqual({ acheter: null, prendre: null })
  expect(commandeChiffre(null, false)).toEqual({ acheter: null, prendre: null })
})

test('la molette parcourt les armes portées, dans leur ordre vers le bas, à rebours vers le haut, en boucle', () => {
  expect([0, 1, 2].map((enMain) => rangDeMolette(enMain, 3, 1))).toEqual([1, 2, 0])
  expect([0, 1, 2].map((enMain) => rangDeMolette(enMain, 3, -1))).toEqual([2, 0, 1])
  expect([0, 1].map((enMain) => rangDeMolette(enMain, 2, 1))).toEqual([1, 0])
  expect([0, 1].map((enMain) => rangDeMolette(enMain, 2, -1))).toEqual([1, 0])
  // Avec le pistolet seul, il n'y a rien d'autre à prendre.
  expect([1, -1].map((cran) => rangDeMolette(0, 1, cran))).toEqual([0, 0])
})

test('la vue tourne à gauche quand la souris va à gauche, et le regard s’arrête à la verticale', () => {
  const vue = tourner({ lacet: 0, tangage: 0 }, -100, 0, 1)
  expect(vue.lacet).toBeGreaterThan(0)
  expect(tourner({ lacet: 0, tangage: 0 }, 0, -1e6, 1).tangage).toBeLessThanOrEqual(Math.PI / 2)
  expect(tourner({ lacet: 0, tangage: 0 }, 0, 1e6, 1).tangage).toBeGreaterThanOrEqual(-Math.PI / 2)
})

test('la rotation de la vue est proportionnelle à la sensibilité', () => {
  const a = tourner({ lacet: 0, tangage: 0 }, 120, -40, 1)
  for (const sensibilite of [0.2, 0.5, 2, 3]) {
    const b = tourner({ lacet: 0, tangage: 0 }, 120, -40, sensibilite)
    expect(b.lacet).toBeCloseTo(a.lacet * sensibilite, 10)
    expect(b.tangage).toBeCloseTo(a.tangage * sensibilite, 10)
  }
  expect(a.lacet).toBeCloseTo(-0.24, 10) // 0,002 radian par pixel à la sensibilité 1
})

test('devant le panier : la molette parcourt les lignes en boucle, clic gauche ajoute, clic droit enlève, E paie, et l’arme se tait', () => {
  const rien = { cran: 0, chiffre: null, ajoute: false, enleve: false, paie: false }
  const muet = { acheter: null, retirer: null, valider: false, prendre: null, tir: false, viser: false, interagir: false }
  expect(commandeDuTicket(3, 9, rien)).toEqual({ choisi: 3, commandes: muet })
  expect(commandeDuTicket(8, 9, { ...rien, cran: 1 }).choisi).toBe(0)
  expect(commandeDuTicket(0, 9, { ...rien, cran: -1 }).choisi).toBe(8)
  expect(commandeDuTicket(3, 9, { ...rien, ajoute: true }).commandes).toEqual({ ...muet, acheter: 3 })
  expect(commandeDuTicket(3, 9, { ...rien, enleve: true }).commandes).toEqual({ ...muet, retirer: 3 })
  expect(commandeDuTicket(3, 9, { ...rien, paie: true }).commandes).toEqual({ ...muet, valider: true })
  expect(commandeDuTicket(3, 9, { ...rien, chiffre: 0 })).toEqual({ choisi: 0, commandes: { ...muet, acheter: 0 } })
})
