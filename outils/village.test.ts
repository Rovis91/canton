// Les décors du village flottant et du temple suivent la carte dont ils sont tirés : un pont déplacé dans la partie sans être refait dans Blender serait un pont invisible.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { MUSIQUE } from '../src/objets/musiqueDuVillage.ts'
import { PLAN_DU_TEMPLE } from '../src/partie/temple.ts'
import { PLAN_DU_VILLAGE } from '../src/partie/village.ts'

const lire = (f: string) => JSON.parse(readFileSync(f, 'utf8'))

test.each([['village', { musique: MUSIQUE, ...PLAN_DU_VILLAGE }], ['temple', PLAN_DU_TEMPLE]])('la carte donnée à Blender est celle de la partie : sinon `npm run village`, puis fabriquer.py --niveau %s', (nom, carte) => {
  expect(lire(`outils/blender/decor/${nom}.json`)).toEqual(JSON.parse(JSON.stringify(carte, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v))))
})

test.each(['village', 'temple'])('deux poses du décor (%s) ne partagent aucun pixel de lumière, et chaque modèle est posé', (nom) => {
  const v = lire(`src/objets/modeles/${nom}.json`)
  expect(new Set(v.poses.map((p: number[]) => p[0])).size).toBe(Object.keys(v.objets).length)
  const cases = new Set<string>()
  for (const p of v.poses) {
    const cle = p.slice(9, 11).join()
    expect(cases.has(cle), cle).toBe(false)
    cases.add(cle)
  }
})
