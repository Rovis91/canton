// Le timbre des haut-parleurs, calculé pour de vrai : sous Node, de faux nœuds appliquent les formules de la norme Web Audio.
import { expect, test, vi } from 'vitest'
import { nasillard } from './nasillard.ts'

const CADENCE = 48_000
type Signal = Float64Array<ArrayBuffer>

/** Un nœud qui note ce qu'il est et où il va. */
class Noeud {
  vers: Noeud[] = []
  traiter: (signal: Signal) => Signal
  constructor(_: unknown, traiter = (signal: Signal): Signal => signal) {
    this.traiter = traiter
  }
  connect(cible: Noeud) {
    this.vers.push(cible)
    return cible
  }
}
class Filtre extends Noeud {
  constructor(_: unknown, { type, frequency, Q, gain = 0 }: { type: string; frequency: number; Q: number; gain?: number }) {
    const w = (2 * Math.PI * frequency) / CADENCE
    const c = Math.cos(w)
    const cloche = type === 'peaking'
    const alpha = Math.sin(w) / 2 / (cloche ? Q : 10 ** (Q / 20))
    const A = cloche ? 10 ** (gain / 40) : 1
    const [b0, b1, b2] = cloche ? [1 + alpha * A, -2 * c, 1 - alpha * A] : type === 'lowpass' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    const [a0, a1, a2] = [1 + alpha / A, -2 * c, 1 - alpha / A]
    super(_, (signal) => {
      let [x1, x2, y1, y2] = [0, 0, 0, 0]
      return signal.map((x) => {
        const y = (b0! * x + b1! * x1 + b2! * x2 - a1 * y1 - a2 * y2) / a0
        ;[x2, x1, y2, y1] = [x1, x, y1, y]
        return y
      })
    })
  }
}
class Courbe extends Noeud {
  constructor(_: unknown, { curve }: { curve: Float32Array }) {
    super(_, (signal) => signal.map((x) => curve[Math.round(((Math.min(Math.max(x, -1), 1) + 1) / 2) * (curve.length - 1))]!))
  }
}
class Gain extends Noeud {
  constructor(_: unknown, { gain }: { gain: number }) {
    super(_, (signal) => signal.map((x) => x * gain))
  }
}
for (const [nom, classe] of Object.entries({ BiquadFilterNode: Filtre, WaveShaperNode: Courbe, GainNode: Gain })) vi.stubGlobal(nom, classe)

/** Une seconde passée dans le timbre, sans son début. */
function passer(signal: (t: number) => number) {
  const entree = new Noeud(null)
  const fin = nasillard({} as BaseAudioContext, entree as unknown as AudioNode) as unknown as Noeud
  const brut = Float64Array.from({ length: CADENCE }, (_, i) => signal(i / CADENCE))
  let sortie = brut
  let noeud = entree
  while (noeud.vers.length) {
    // Une seule file : rien ne contourne le timbre.
    expect(noeud.vers).toHaveLength(1)
    noeud = noeud.vers[0]!
    sortie = noeud.traiter(sortie)
  }
  expect(noeud).toBe(fin)
  const force = (s: Signal) => 10 * Math.log10(s.slice(CADENCE / 4).reduce((somme, v) => somme + v * v, 0) / (CADENCE * 0.75) + 1e-12)
  return { entree: force(brut), sortie: force(sortie) }
}
const notes = (hertz: number[], force = 0.1) => (t: number) => hertz.reduce((s, f, i) => s + Math.sin(2 * Math.PI * f * t + i), 0) * force * Math.sqrt(2 / hertz.length)

test('une musique ressort du timbre à peu près aussi forte qu’elle y entre', () => {
  const { entree, sortie } = passer(notes([220, 440, 660, 880, 1320, 1760, 2640]))
  expect(entree).toBeCloseTo(-20, 0)
  expect(Math.abs(sortie - entree)).toBeLessThan(4)
})

test('nasillard : ni graves ni aigus, un silence reste un silence, et la membrane bute au lieu de suivre', () => {
  const milieu = passer(notes([1000])).sortie
  expect(passer(notes([100])).sortie).toBeLessThan(milieu - 20)
  expect(passer(notes([9000])).sortie).toBeLessThan(milieu - 20)
  expect(passer(() => 0).sortie).toBeLessThan(-100)
  expect(passer(notes([1000], 0.4)).sortie).toBeLessThan(milieu + 6)
})
