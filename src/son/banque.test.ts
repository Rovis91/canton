import { expect, test } from 'vitest'
import { BANQUE, NOMS, ranger } from './banque.ts'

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
