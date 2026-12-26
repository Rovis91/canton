import { expect, test } from 'vitest'
import { BANQUE, NOMS, ranger } from './banque.ts'
import SONIES from './sonies.json'

test('chaque son du moteur a de un à trois candidats, A en tête', () => {
  for (const nom of NOMS) {
    const candidats = Object.keys(BANQUE[nom])
    expect(candidats.length, nom).toBeGreaterThan(0)
    expect(candidats, nom).toEqual(['a', 'b', 'c'].slice(0, candidats.length))
  }
  expect(() => ranger({ './sons/inconnu-a1.ogg': '' }, { 'inconnu-a1': -20 })).toThrow('Son inconnu')
  // Un fichier sans sonie mesurée jouerait à un volume quelconque.
  expect(() => ranger({ './sons/pas-eau-a1.ogg': '' }, {})).toThrow('Son inconnu')
})

test('chaque fichier a sa sonie, plausible, et aucune sonie n’est orpheline', () => {
  const prises = Object.values(BANQUE).flatMap((candidats) => Object.values(candidats).flat())
  expect(Object.keys(SONIES)).toHaveLength(prises.length)
  for (const { adresse, sonie } of prises) {
    expect(sonie, adresse).toBeGreaterThan(-40)
    expect(sonie, adresse).toBeLessThan(-15)
  }
})
