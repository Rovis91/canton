import { expect, test } from 'vitest'
import { compterImages } from '../jeu/mesure.ts'
import { TYPES } from '../partie/ennemis.ts'
import { MAX_ENNEMIS } from '../partie/navigation.ts'
import { RUE, RUELLE } from './coin.ts'
import { DUREE_MESURE, defile, dansLeChamp, texteMesure } from './mesure.ts'

test('le défilé : trente goules dont six blindées, toutes dans le champ en 16/9 pendant toute la mesure, sans se recouper', () => {
  for (let t = 0; t <= DUREE_MESURE / 1000; t += 0.05) {
    const goules = defile(t)
    expect(goules).toHaveLength(MAX_ENNEMIS)
    expect(goules.filter((g) => g.type === 'blindee')).toHaveLength(6)
    for (const [i, a] of goules.entries()) {
      const rayon = TYPES[a.type].rayon
      expect(dansLeChamp({ x: a.x, y: rayon, z: a.z }, rayon), `goule ${a.id} à ${t} s`).toBe(true)
      // Elles restent dans la rue ou la ruelle, à ciel ouvert.
      expect(Math.abs(a.x) + rayon <= RUELLE.x[1] && a.z - rayon >= RUE.z[0] && a.z + rayon <= RUELLE.z[1], `goule ${a.id} à ${t} s`).toBe(true)
      for (const b of goules.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(rayon + TYPES[b.type].rayon)
    }
  }
})

test('chaque goule du défilé avance à la vitesse de son type, tournée vers là où elle va', () => {
  const [avant, apres] = [defile(3), defile(3.01)]
  for (const [i, a] of avant.entries()) {
    const b = apres[i]!
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    // Hors des coins de la boucle, où le cap change d'un coup.
    if (a.cap !== b.cap) continue
    expect(Math.hypot(dx, dz) / 0.01).toBeCloseTo(TYPES[a.type].vitesse)
    expect(Math.hypot(Math.sin(a.cap) - dx / Math.hypot(dx, dz), Math.cos(a.cap) - dz / Math.hypot(dx, dz))).toBeLessThan(1e-6)
  }
})

test('hors du champ : derrière la caméra, trop près, trop sur le côté', () => {
  expect(dansLeChamp({ x: 0, y: 0.4, z: 20 }, 0.4)).toBe(false)
  expect(dansLeChamp({ x: 0, y: 0.4, z: 18 }, 0.4)).toBe(false)
  expect(dansLeChamp({ x: 9, y: 0.4, z: 14 }, 0.4)).toBe(false)
})

test('le texte du résultat dit le traitement, la part, le compte et le seuil', () => {
  const images = Array.from({ length: 101 }, (_, i) => i * 16 + (i > 90 ? (i - 90) * 30 : 0))
  const texte = texteMesure('B', compterImages(images), 'Carte X', new Date(2026, 11, 25))
  expect(texte).toContain('Traitement B — images en retard : 10,0 % (10 sur 100) — seuil 5 % : dépassé')
  expect(texte).toContain('Carte X')
})
