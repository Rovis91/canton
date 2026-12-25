import { expect, test } from 'vitest'
import { NOMS } from './banque.ts'
import { QUESTIONS, relire, texteReponses, TITRES, VIDE } from './reponses.ts'
import { direction } from './situations.ts'

test('le texte copié reprend chaque son et chaque question, répondus ou non', () => {
  const vide = texteReponses(VIDE)
  for (const nom of NOMS) expect(vide).toContain(`${TITRES[nom]} : —`)
  for (const { question } of QUESTIONS) expect(vide).toContain(`${question} —`)
  expect(vide).not.toContain('Remarques')

  const texte = texteReponses({ sons: { 'tir-pistolet': 'b', 'fond-vent': 'aucun' }, questions: { fond: 'juste' }, remarques: ' trop de vent ' })
  expect(texte).toContain('Tir de pistolet : B')
  expect(texte).toContain('Vent : AUCUN')
  expect(texte).toContain('Le fond du monde est : juste')
  expect(texte).toContain('Remarques : trop de vent')
})

test('les réponses gardées se relisent ; un contenu illisible repart de zéro', () => {
  const reponses = { sons: { 'pas-eau': 'b' }, questions: { mur: 'juste' }, remarques: 'a' }
  expect(relire(JSON.stringify(reponses))).toEqual(reponses)
  for (const casse of [null, '', '{', 'null', '3']) expect(relire(casse)).toEqual(VIDE)
})

test('la direction de la goule, le joueur regardant vers le nord', () => {
  expect(direction({ x: -14, z: 2 })).toBe('14 m, à ta gauche')
  expect(direction({ x: 9, z: 1 })).toBe('9 m, à ta droite')
  expect(direction({ x: 0, z: -5 })).toBe('5 m, devant toi')
  expect(direction({ x: 1, z: 6 })).toBe('6 m, derrière toi')
})
