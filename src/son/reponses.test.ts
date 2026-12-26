import { expect, test } from 'vitest'
import { A_CHOISIR, BANQUE, NOMS } from './banque.ts'
import { ECHO_DE_DEPART, FORCES, QUESTIONS, relire, texteReponses, TITRES, VIDE } from './reponses.ts'
import { direction } from './situations.ts'

test('le texte copié reprend chaque son à choisir et chaque question, répondus ou non', () => {
  const vide = texteReponses(VIDE)
  for (const nom of A_CHOISIR) expect(vide).toContain(`${TITRES[nom]} : —`)
  for (const { cle, question } of QUESTIONS) expect(vide).toContain(`${question} ${cle === 'echo' ? ECHO_DE_DEPART : '—'}`)
  expect(vide).not.toContain('Remarques')

  const texte = texteReponses({ sons: { 'recharge-chasse': 'aucun' }, questions: { zones: 'juste' }, zones: { 'Le restaurant': { taille: 'halle', matiere: 'dur' }, 'Les rues': { taille: 'rue', matiere: 'dur' } }, remarques: ' trop de vent ' })
  expect(texte).toContain('Recharger le fusil de chasse : AUCUN')
  expect(texte).toContain('D’une zone à l’autre, l’écho change : juste')
  // Seuls les échos vraiment changés y sont.
  expect(vide).toContain('Échos changés, par zone :\naucun')
  expect(texte).toContain('Échos changés, par zone :\nLe restaurant : halle, dur (avant : salle, bois)\n\n')
  expect(texte).toContain('Remarques : trop de vent')
})

test('la page ne redemande pas un bruit déjà tranché, et part de l’écho du moteur', () => {
  for (const nom of NOMS) expect(BANQUE[nom].a, nom).toBeDefined()
  expect(A_CHOISIR).toEqual(['recharge-chasse', 'sprinteuse-alerte', 'sprinteuse-attaque'])
  expect(FORCES[ECHO_DE_DEPART]).toBe(1)
})

test('les réponses gardées se relisent ; un contenu illisible repart de zéro', () => {
  const reponses = { sons: { 'pas-eau': 'b' }, questions: { echo: 'léger', dedans: 'juste' }, zones: { 'Le quai': { taille: 'cour', matiere: 'bois' } }, remarques: 'a' }
  expect(relire(JSON.stringify(reponses))).toEqual(reponses)
  // Une page d'avant, sans zones ; une taille qui n'existe plus.
  expect(relire('{"questions":{"echo":"aucun"}}').zones).toEqual({})
  expect(relire('{"zones":{"a":{"taille":"grotte","matiere":"dur"},"b":null}}').zones).toEqual({})
  for (const casse of [null, '', '{', 'null', '3']) expect(relire(casse)).toEqual(VIDE)
})

test('la direction de la goule, le joueur regardant vers le nord', () => {
  expect(direction({ x: -14, z: 2 })).toBe('14 m, à ta gauche')
  expect(direction({ x: 9, z: 1 })).toBe('9 m, à ta droite')
  expect(direction({ x: 0, z: -5 })).toBe('5 m, devant toi')
  expect(direction({ x: 1, z: 6 })).toBe('6 m, derrière toi')
})
