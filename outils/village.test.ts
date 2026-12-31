// Le décor du village flottant suit la carte dont il est tiré : un pont déplacé dans la partie sans être refait dans Blender serait un pont invisible.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { PLAN_DU_VILLAGE } from '../src/partie/village.ts'

const lire = (f: string) => JSON.parse(readFileSync(f, 'utf8'))

test('la carte donnée à Blender est celle de la partie : sinon `npm run village`, puis fabriquer.py --niveau village', () => {
  expect(lire('outils/blender/decor/village.json')).toEqual(JSON.parse(JSON.stringify(PLAN_DU_VILLAGE, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v))))
})

test('deux poses du village ne partagent aucun pixel de lumière, et chaque modèle est posé', () => {
  const v = lire('src/objets/modeles/village.json')
  expect(new Set(v.poses.map((p: number[]) => p[0])).size).toBe(Object.keys(v.objets).length)
  const cases = new Set<string>()
  for (const p of v.poses) {
    const cle = p.slice(9, 11).join()
    expect(cases.has(cle), cle).toBe(false)
    cases.add(cle)
  }
})
