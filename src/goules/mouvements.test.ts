import { expect, test } from 'vitest'
import { MORT, cadence, etapeA, fondu, programme, rencontre } from './mouvements.ts'

const DUREES = { attente: 3, marche: 1.2, course: 0.6, alerte: 0.8, signal: 0.4, frappe: 0.3, touche: 0.27, casse: 1 }

test('une boucle tourne, l’alerte et le signal tiennent leur pose', () => {
  for (const nom of ['attente', 'marche', 'course', 'alerte', 'signal']) expect(programme(nom, 'attente', DUREES)).toEqual([{ mouvement: nom, duree: Infinity }])
})

test('après la frappe ou un clip inconnu, l’attente ; après un coup reçu, la boucle qu’elle jouait', () => {
  expect(programme('frappe', 'course', DUREES)).toEqual([{ mouvement: 'frappe', duree: 0.3 }, { mouvement: 'attente', duree: Infinity }])
  expect(programme('casse', 'marche', DUREES).map((e) => e.mouvement)).toEqual(['casse', 'attente'])
  expect(programme('touche', 'course', DUREES)).toEqual([{ mouvement: 'touche', duree: 0.27 }, { mouvement: 'course', duree: Infinity }])
})

test('la rencontre type : attente, alerte, course, signal, frappe, coup reçu, mort', () => {
  const etapes = rencontre(DUREES)
  expect(etapes.map((e) => e.mouvement)).toEqual(['attente', 'alerte', 'course', 'signal', 'frappe', 'touche', MORT])
  // Aucun geste n'est coupé avant sa fin ; la frappe part dès que le signal a armé le coup.
  for (const { mouvement, duree } of etapes.slice(0, -1)) if (mouvement in DUREES && mouvement !== 'attente') expect(duree).toBeGreaterThanOrEqual(DUREES[mouvement as keyof typeof DUREES])
  expect(etapes[4]!.duree).toBe(DUREES.frappe)
})

test('l’étape en cours suit le temps, et la dernière ne finit pas', () => {
  const etapes = rencontre(DUREES)
  expect(etapeA(etapes, 0)).toBe(0)
  expect(etapeA(etapes, 1.49)).toBe(0)
  expect(etapeA(etapes, 1.5)).toBe(1)
  expect(etapeA(etapes, 1.5 + 1.2 + 2.5 + 0.1)).toBe(3)
  expect(etapeA(etapes, 1e6)).toBe(6)
  expect(etapeA(programme('marche', 'attente', DUREES), 1e6)).toBe(0)
})

test('le fondu ne mange pas un geste court ; la cadence suit la vitesse', () => {
  expect(fondu(DUREES.attente)).toBe(0.25)
  expect(fondu(DUREES.frappe)).toBeCloseTo(0.075)
  expect(cadence(1.6, 0.8)).toBe(2)
  expect(cadence(1, 0)).toBe(1)
})
