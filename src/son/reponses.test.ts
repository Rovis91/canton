import { expect, test } from 'vitest'
import { ECHO } from './acoustique.ts'
import { A_CHOISIR, BANQUE, NOMS } from './banque.ts'
import { MORCEAUX } from './musiques.ts'
import { ECHO_DE_DEPART, ECHOS, QUESTIONS, relire, texteReponses, TITRES, VIDE } from './reponses.ts'
import { direction } from './situations.ts'

test('le texte copié reprend chaque son à choisir et chaque question, répondus ou non', () => {
  const vide = texteReponses(VIDE)
  for (const nom of A_CHOISIR) expect(vide).toContain(`${TITRES[nom]} : —`)
  for (const { cle, question } of QUESTIONS) expect(vide).toContain(`${question} ${cle === 'echo' ? ECHO_DE_DEPART : '—'}`)
  expect(vide).not.toContain('Remarques')

  const texte = texteReponses({ sons: { 'tir-pistolet': 'b', 'goule-mort': 'aucun' }, questions: { dedans: 'juste' }, remarques: ' trop de vent ' })
  expect(texte).toContain('cartouche du Type 54) : B')
  expect(texte).toContain('Mort d’une goule : AUCUN')
  expect(texte).toContain('Entre dedans et dehors, l’écho change : juste')
  expect(texte).toContain('Remarques : trop de vent')
})

test('la page ne redemande pas un bruit déjà tranché, et part de l’écho du moteur', () => {
  for (const nom of NOMS) expect(A_CHOISIR.includes(nom), nom).toBe('b' in BANQUE[nom])
  expect(ECHOS[ECHO_DE_DEPART]).toBe(ECHO)
})

test('chaque morceau a son fichier et sa question', () => {
  for (const { cle, adresse } of MORCEAUX) {
    expect(adresse, cle).toContain(`${cle}.ogg`)
    expect(QUESTIONS.some((q) => q.cle === cle), cle).toBe(true)
  }
})

test('les réponses gardées se relisent ; un contenu illisible repart de zéro', () => {
  const reponses = { sons: { 'pas-eau': 'b' }, questions: { echo: 'léger', dedans: 'juste' }, remarques: 'a' }
  expect(relire(JSON.stringify(reponses))).toEqual(reponses)
  for (const casse of [null, '', '{', 'null', '3']) expect(relire(casse)).toEqual(VIDE)
})

test('la direction de la goule, le joueur regardant vers le nord', () => {
  expect(direction({ x: -14, z: 2 })).toBe('14 m, à ta gauche')
  expect(direction({ x: 9, z: 1 })).toBe('9 m, à ta droite')
  expect(direction({ x: 0, z: -5 })).toBe('5 m, devant toi')
  expect(direction({ x: 1, z: 6 })).toBe('6 m, derrière toi')
})
