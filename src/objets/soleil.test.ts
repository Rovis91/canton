import * as THREE from 'three'
import { expect, test, vi } from 'vitest'
import { SOLEIL } from '../style/matiere.ts'
import { oeilDuSoleil } from './soleil.ts'

test('l’œil du soleil voit tout le quartier, et ce qui cache un point est devant lui, au même endroit de l’image', () => {
  const { vers } = oeilDuSoleil()
  for (const x of [0, 122]) for (const y of [-1, 12]) for (const z of [0, 118]) for (const v of new THREE.Vector3(x, y, z).applyMatrix4(vers).toArray()) {
    expect(v).toBeGreaterThan(0)
    expect(v).toBeLessThan(1)
  }
  const sol = new THREE.Vector3(98, 0, 25)
  const cache = sol.clone().addScaledVector(SOLEIL, 3)
  const [a, b] = [sol.applyMatrix4(vers), cache.applyMatrix4(vers)]
  expect([b.x, b.y]).toEqual([expect.closeTo(a.x, 5), expect.closeTo(a.y, 5)])
  expect(b.z).toBeLessThan(a.z)
})

test('au temple aussi, du faubourg au quai', async () => {
  vi.stubGlobal('location', { search: '?niveau=3' })
  vi.resetModules()
  const { vers } = (await import('./soleil.ts')).oeilDuSoleil()
  vi.unstubAllGlobals()
  for (const x of [0, 100]) for (const y of [-1, 14]) for (const z of [0, 214]) for (const v of new THREE.Vector3(x, y, z).applyMatrix4(vers).toArray()) {
    expect(v).toBeGreaterThan(0)
    expect(v).toBeLessThan(1)
  }
})
