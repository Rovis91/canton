import { expect, test } from 'vitest'
import { TOUCHES, commandesClavier, tourner } from './touches.ts'

test('les touches sont lues par position (codes physiques)', () => {
  expect(TOUCHES).toMatchObject({ KeyW: 'avancer', KeyS: 'reculer', KeyA: 'gauche', KeyD: 'droite', ShiftLeft: 'sprint', Space: 'saut', KeyR: 'recharger', KeyF: 'ecourter' })
})

test('les touches tenues donnent les commandes du clavier', () => {
  const repos = { sprint: false, saut: false, recharger: false, ecourter: false }
  expect(commandesClavier(new Set(['KeyW']))).toEqual({ avant: 1, droite: 0, ...repos })
  expect(commandesClavier(new Set(['KeyS', 'KeyD']))).toEqual({ avant: -1, droite: 1, ...repos })
  expect(commandesClavier(new Set(['KeyW', 'KeyS', 'KeyA']))).toEqual({ avant: 0, droite: -1, ...repos })
  expect(commandesClavier(new Set(['KeyZ']))).toEqual({ avant: 0, droite: 0, ...repos })
  expect(commandesClavier(new Set(['KeyW', 'ShiftLeft', 'Space']))).toEqual({ avant: 1, droite: 0, sprint: true, saut: true, recharger: false, ecourter: false })
  expect(commandesClavier(new Set(['KeyR'])).recharger).toBe(true)
  expect(commandesClavier(new Set(['KeyF']))).toEqual({ avant: 0, droite: 0, ...repos, ecourter: true })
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
