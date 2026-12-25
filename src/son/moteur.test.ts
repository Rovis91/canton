// Le moteur sous Node, avec un faux navigateur qui ne fait que noter : ce que les règles pures décident est bien appliqué.
import { beforeEach, expect, test, vi } from 'vitest'
import { PAS, VOIX_AU_PLUS } from './acoustique.ts'
import { BANQUE } from './banque.ts'
import { creerMoteur } from './moteur.ts'

let sources: { buffer: string }[] = []
let filtres: { frequency: number }[] = []
let reglages = 0
class Noeud {
  constructor(_: unknown, options: Record<string, unknown> = {}) {
    Object.assign(this, options)
    for (const nom of ['gain', 'frequency', 'pan']) Object.assign(this, { [nom]: { value: options[nom], setTargetAtTime: () => void reglages++, setValueAtTime() {} } })
  }
  connect = (cible: unknown) => cible
  disconnect() {}
  start() {}
  stop() {}
  copyToChannel() {}
}
for (const nom of ['GainNode', 'DynamicsCompressorNode', 'ConvolverNode', 'DelayNode', 'StereoPannerNode', 'AudioBuffer']) vi.stubGlobal(nom, Noeud)
vi.stubGlobal('BiquadFilterNode', class extends Noeud { constructor(c: unknown, o: { frequency: number }) { super(c, o); filtres.push(o) } })
vi.stubGlobal('AudioBufferSourceNode', class extends Noeud { constructor(c: unknown, o: { buffer: string }) { super(c, o); sources.push(o) } })

const RUE = { lieu: 'm', nature: 'rue' } as const
const HALLE = { lieu: 'm', nature: 'couvert' } as const
const position = { x: 9, y: 1.6, z: 0 }
const contexte = { currentTime: 0, sampleRate: 8000, state: 'running', destination: {} }
const creer = () => {
  const tampons = new Map(Object.values(BANQUE).flatMap((c) => Object.values(c).flat()).map((p) => [p.adresse, p.adresse as unknown as AudioBuffer]))
  const moteur = creerMoteur(contexte as unknown as BaseAudioContext, { tampons })
  moteur.ecouter({ x: 0, y: 1.6, z: 0, lacet: 0 }, RUE)
  return moteur
}
beforeEach(() => ((sources = []), (filtres = []), (contexte.currentTime = 0)))

test('douze voix au plus : l’attaque d’une goule prend la place d’un tir, un pas ne prend celle de personne', () => {
  const moteur = creer()
  for (let i = 0; i < 20; i++) moteur.jouer('tir-assaut')
  expect(moteur.etat.voix.length).toBe(VOIX_AU_PLUS)
  expect(moteur.jouer('pas-pierre')).toBeUndefined()
  expect(moteur.jouer('goule-attaque', { position, endroit: HALLE })).toBeDefined()
  expect(moteur.etat.voix.length).toBe(VOIX_AU_PLUS)
  expect(moteur.etat.voix).toContain('goule-attaque')
})

test('un marcheur : un bruit par foulée, jamais deux fois la même variante', () => {
  const moteur = creer()
  const marcher = moteur.creerMarcheur('joueur')
  for (let m = 0; m < 200; m += 0.05) {
    marcher(0.05, 'pierre')
    moteur.taire()
  }
  expect(Math.abs(sources.length - 200 / PAS.joueur)).toBeLessThanOrEqual(1)
  for (const [i, s] of sources.entries()) if (i) expect(s.buffer).not.toBe(sources[i - 1]!.buffer)
})

test('un tir remet à zéro le silence des bruits rares, le temps du menu ne compte pas ; un mur étouffe', () => {
  const moteur = creer()
  const rares = () => sources.filter((s) => s.buffer.includes('rare-')).length
  // Dix minutes de menu avant de jouer.
  contexte.currentTime = 600
  moteur.fond(true)
  for (let t = 600; t < 1200; t += 10) {
    contexte.currentTime = t
    moteur.avancer()
    moteur.jouer('tir-pistolet')?.arreter()
  }
  expect(rares()).toBe(0)
  for (let t = 1200; t < 1400; t += 10) {
    contexte.currentTime = t
    moteur.avancer()
  }
  expect(rares()).toBeGreaterThan(0)
  filtres = []
  moteur.jouer('goule-attaque', { position, endroit: HALLE })
  expect(filtres[0]!.frequency).toBeCloseTo(900)
})

test('à importance égale, c’est la force entendue qui compte, pas le gain de la prise', () => {
  const moteur = creer()
  // Les prises de ce candidat ont des sonies très différentes, donc des gains très différents.
  moteur.choisir({ 'goule-touchee': 'b' })
  for (let i = 0; i < VOIX_AU_PLUS; i++) moteur.jouer('goule-touchee', { position })
  for (let i = 0; i < 30; i++) expect(moteur.jouer('goule-touchee', { position: { ...position, x: 10 } })).toBeUndefined()
})

test('replacer une voix coupée ne la rallume pas', () => {
  const moteur = creer()
  const voix = moteur.jouer('goule-repos', { position })!
  reglages = 0
  voix.placer({ ...position, x: 5 })
  expect(reglages).toBeGreaterThan(0)
  voix.arreter()
  reglages = 0
  voix.placer(position)
  expect(reglages).toBe(0)
})
