import { expect, test } from 'vitest'
import { TOUCHES, axes, tourner } from './touches.ts'

test('les touches de déplacement sont lues par position (codes physiques)', () => {
  expect(TOUCHES).toMatchObject({ KeyW: 'avancer', KeyS: 'reculer', KeyA: 'gauche', KeyD: 'droite' })
})

test('les touches tenues donnent les axes de déplacement', () => {
  expect(axes(new Set(['KeyW']))).toEqual({ avant: 1, droite: 0 })
  expect(axes(new Set(['KeyS', 'KeyD']))).toEqual({ avant: -1, droite: 1 })
  expect(axes(new Set(['KeyW', 'KeyS', 'KeyA']))).toEqual({ avant: 0, droite: -1 })
  expect(axes(new Set(['KeyZ']))).toEqual({ avant: 0, droite: 0 })
})

test('la vue tourne à gauche quand la souris va à gauche, et le regard s’arrête à la verticale', () => {
  const vue = tourner({ lacet: 0, tangage: 0 }, -100, 0, 1)
  expect(vue.lacet).toBeGreaterThan(0)
  expect(tourner({ lacet: 0, tangage: 0 }, 0, -1e6, 1).tangage).toBeLessThanOrEqual(Math.PI / 2)
  expect(tourner({ lacet: 0, tangage: 0 }, 0, 1e6, 1).tangage).toBeGreaterThanOrEqual(-Math.PI / 2)
})
