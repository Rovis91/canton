// La mort du joueur, vue par ses yeux (#83).
import { expect, test } from 'vitest'
import { HAUTEUR_YEUX } from '../partie/partie.ts'
import { CHUTE, tomber } from './mort.ts'

const VUE = { lacet: 1, tangage: -0.6 }

test('la vue part de celle du joueur, tombe sans jamais remonter et finit couchée au ras du sol, avant le noir', () => {
  expect(tomber(0, VUE)).toEqual({ vue: { ...VUE, roulis: 0, baisse: 0 }, noir: 0 })
  let avant = tomber(0, VUE)
  for (let t = 0; t <= CHUTE.ecran + 1; t += 1 / 60) {
    const ici = tomber(t, VUE)
    expect(ici.vue.lacet).toBe(VUE.lacet)
    expect(ici.vue.baisse!).toBeGreaterThanOrEqual(avant.vue.baisse!)
    expect(ici.vue.baisse!).toBeLessThan(HAUTEUR_YEUX - 0.1)
    expect(ici.noir).toBeGreaterThanOrEqual(avant.noir)
    avant = ici
  }
  const { vue, noir } = tomber(CHUTE.auSol, VUE)
  expect(vue.baisse).toBeGreaterThan(1)
  expect(vue.roulis).toBeGreaterThan(1)
  expect(vue.tangage).toBeGreaterThan(0)
  expect(noir).toBe(0)
  expect(tomber(CHUTE.ecran, VUE)).toEqual({ vue, noir: 1 })
})
