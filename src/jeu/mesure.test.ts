import { expect, test } from 'vitest'
import { compterImages, nomCarte, texteMesure } from './mesure.ts'

/** Horodatages (ms) d'images séparées par ces intervalles. */
function images(intervalles: number[]) {
  let t = 1000
  return [t, ...intervalles.map((i) => (t += i))]
}

test('20 ms pile n’est pas une image en retard, 20,1 ms en est une', () => {
  expect(compterImages(images([20, 20, 20])).enRetard).toBe(0)
  expect(compterImages(images([20, 20.1, 20])).enRetard).toBe(1)
})

test('la part se compte sur les intervalles, et le seuil est tenu à 5 % pile', () => {
  const pile = compterImages(images([...Array(19).fill(16), 30]))
  expect(pile.images).toBe(20)
  expect(pile.enRetard).toBe(1)
  expect(pile.part).toBeCloseTo(0.05)
  expect(pile.seuilTenu).toBe(true)
  const audessus = compterImages(images([...Array(18).fill(16), 30, 30]))
  expect(audessus.part).toBeCloseTo(0.1)
  expect(audessus.seuilTenu).toBe(false)
})

test('la fréquence de l’écran vient de la médiane des intervalles', () => {
  // Écran à 144 Hz avec quelques images lentes : la médiane les ignore.
  expect(compterImages(images([...Array(50).fill(1000 / 144), 40, 40, 40])).frequence).toBe(144)
  expect(compterImages(images(Array(30).fill(1000 / 60))).frequence).toBe(60)
  expect(compterImages(images([10, 10, 20, 30, 30])).frequence).toBe(50)
})

test('sans image, la mesure ne divise pas par zéro', () => {
  expect(compterImages([])).toEqual({ images: 0, enRetard: 0, part: 0, seuilTenu: true, frequence: 0, peuFiable: false })
})

test('une fréquence estimée sous 55 Hz est signalée comme peu fiable', () => {
  expect(compterImages(images(Array(30).fill(1000 / 50))).peuFiable).toBe(true)
  expect(compterImages(images(Array(30).fill(1000 / 54))).peuFiable).toBe(true)
  expect(compterImages(images(Array(30).fill(1000 / 54.6))).peuFiable).toBe(true) // affichée « 55 Hz », mais sous le seuil
  expect(compterImages(images(Array(30).fill(1000 / 55))).peuFiable).toBe(false)
  expect(compterImages(images(Array(30).fill(1000 / 60))).peuFiable).toBe(false)
})

test('le nom de la carte vient de RENDERER s’il nomme une carte, sinon de l’extension, sinon « inconnue »', () => {
  expect(nomCarte('ANGLE (NVIDIA GeForce)', 'autre')).toBe('ANGLE (NVIDIA GeForce)')
  expect(nomCarte('WebKit WebGL', 'ANGLE (Intel UHD)')).toBe('ANGLE (Intel UHD)')
  expect(nomCarte('', 'ANGLE (Intel UHD)')).toBe('ANGLE (Intel UHD)')
  expect(nomCarte('WebKit WebGL', null)).toBe('inconnue')
  expect(nomCarte(null, '  ')).toBe('inconnue')
})

test('le résultat dit la part, le nombre, le seuil, la carte, la fréquence, les deux résolutions et le temps joué', () => {
  const compte = compterImages(images([...Array(19).fill(16), 30]))
  const texte = texteMesure(compte, 'ANGLE (Intel UHD)', [1920, 1080], [1280, 720], 312.4, new Date(2026, 11, 23, 22, 10))
  expect(texte).toContain('Images en retard : 5,0 % (1 sur 20) — seuil 5 % : tenu')
  expect(texte).toContain('Carte graphique : ANGLE (Intel UHD)')
  expect(texte).toContain('63 Hz')
  expect(texte).toContain('Rendu de la mesure : 1920 × 1080 — rendu du jeu : 1280 × 720')
  expect(texte).toContain('Temps joué : 312 s')
  expect(texte).not.toContain('pas fiable')
  const lent = texteMesure(compterImages(images(Array(30).fill(25))), 'inconnue', [1920, 1080], [1280, 720], 0, new Date())
  expect(lent).toContain('seuil 5 % : dépassé')
  expect(lent).toContain('pas fiable')
})
