import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Moteur } from './moteur.ts'
import { creerSituations, direction } from './situations.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** Un moteur muet qui note ce qu'on lui demande. */
function carnet() {
  const notes: string[] = []
  const moteur = {
    jouer: (nom: string) => (notes.push(nom), { placer() {}, arreter() {} }),
    ecouter() {},
    fond: (actif: boolean) => void notes.push(actif ? 'fond' : 'fin du fond'),
    taire: () => void notes.push('taire'),
    creerMarcheur: () => () => void notes.push('pas'),
  }
  return { notes, jeu: creerSituations(moteur as unknown as Moteur, () => {}) }
}

test('lancer une situation fait taire la précédente, l’approche de la goule comprise', async () => {
  const { notes, jeu } = carnet()
  void jeu.goule('par moments', () => {})
  await vi.advanceTimersByTimeAsync(3000)
  expect(notes).toContain('goule-repos')
  notes.length = 0
  jeu.fond('halle')
  expect(notes).toEqual(['taire', 'fond-eau', 'fond'])
  await vi.advanceTimersByTimeAsync(30_000)
  expect(notes).not.toContain('goule-attaque')
  // Changer de lieu pendant le fond ne relance rien.
  notes.length = 0
  jeu.fond('pont')
  expect(notes).toEqual(['fond'])
})

test('« Je l’entends » dit où était la goule, et seulement pendant qu’elle approche', async () => {
  const { notes, jeu } = carnet()
  expect(jeu.entendue()).toBeUndefined()
  void jeu.goule('continu', () => {})
  await vi.advanceTimersByTimeAsync(5000)
  expect(jeu.entendue()).toMatch(/^\d+ m, (devant|derrière) toi$|^\d+ m, à ta (gauche|droite)$/)
  await vi.advanceTimersByTimeAsync(30_000)
  expect(notes).not.toContain('goule-attaque')
  expect(direction({ x: -5, z: 1 })).toBe('5 m, à ta gauche')
  expect(direction({ x: 0, z: 3 })).toBe('3 m, derrière toi')
})
