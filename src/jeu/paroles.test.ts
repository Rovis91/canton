import { expect, test } from 'vitest'
import { PAROLES, dureeDe, traduire } from './paroles.ts'

test('chaque réplique s’écrit en chinois et se change en français signe par signe, sans attendre la fin, et laisse le temps de se lire', () => {
  for (const [nom, replique] of Object.entries(PAROLES)) {
    const [chinois, francais] = replique
    expect(chinois.startsWith(traduire(replique, 0)), nom).toBe(true)
    const etapes = Array.from({ length: 120 }, (_, i) => traduire(replique, i * 0.05))
    if ([...chinois].length > 4) expect(etapes, nom).not.toContain(chinois)
    // Un moment où les deux se lisent ensemble.
    expect(etapes.some((e) => /\p{Script=Han}/u.test(e) && e[0] === francais[0]), nom).toBe(true)
    expect(traduire(replique, dureeDe(replique) - 1.4 - francais.length / 40 + 0.03), nom).toBe(francais)
    expect(dureeDe(replique), nom).toBeLessThan(7.3)
  }
})
