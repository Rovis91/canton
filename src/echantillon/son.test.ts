import { expect, test } from 'vitest'
import { CANDIDATS, LETTRES, enregistrement, estSonore, suivant, type Choix } from './son.ts'

test('un tir joue l’enregistrement choisi de l’arme en main, et V passe au suivant puis revient au premier', () => {
  let choix: Choix = { pistolet: 0, pompe: 0 }
  expect(enregistrement(choix, 'pistolet')).toBe(CANDIDATS.pistolet[0])
  expect(enregistrement(choix, 'pompe')).toBe(CANDIDATS.pompe[0])
  choix = suivant(choix, 'pompe')
  expect(enregistrement(choix, 'pompe')).toBe(CANDIDATS.pompe[1])
  expect(enregistrement(choix, 'pistolet')).toBe(CANDIDATS.pistolet[0])
  for (let n = 0; n < CANDIDATS.pompe.length - 1; n++) choix = suivant(choix, 'pompe')
  expect(choix).toEqual({ pistolet: 0, pompe: 0 })
  expect(estSonore('pistolet') && estSonore('pompe')).toBe(true)
  expect(estSonore('assaut')).toBe(false)
})

test('trois enregistrements distincts par arme, une lettre chacun', () => {
  for (const fichiers of Object.values(CANDIDATS)) {
    expect(new Set(fichiers).size).toBe(3)
    expect(fichiers.length).toBeLessThanOrEqual(LETTRES.length)
  }
})
