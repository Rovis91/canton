// Le moteur sous Node, avec un faux navigateur qui ne fait que noter : ce que les règles pures décident est bien appliqué.
import { beforeEach, expect, test, vi } from 'vitest'
import { ACOUSTIQUES, bruitDePas, NATURES, PAS, VOIX_AU_PLUS, type Endroit } from './acoustique.ts'
import { BANQUE } from './banque.ts'
import { creerMoteur } from './moteur.ts'

interface Reglage {
  value: number
}
class Noeud {
  declare buffer: string
  declare gain: Reglage
  declare frequency: Reglage
  declare pan: Reglage
  declare playbackRate: number
  declare onended?: () => void
  vers: unknown[] = []
  constructor(_: unknown, options: Record<string, unknown> = {}) {
    Object.assign(this, options)
    for (const nom of ['gain', 'frequency', 'pan']) {
      const reglage = { value: options[nom], setTargetAtTime: (v: number) => (reglages++, (reglage.value = v)), setValueAtTime: (v: number) => (reglage.value = v) }
      Object.assign(this, { [nom]: reglage })
    }
    noeuds.push(this)
  }
  connect(cible: unknown) {
    this.vers.push(cible)
    return cible
  }
  disconnect() {}
  start() {}
  stop() {}
  copyToChannel() {}
}
class Gain extends Noeud {}
class Reverberation extends Noeud {}
class Filtre extends Noeud {}
class Cote extends Noeud {}
class Source extends Noeud {}
for (const [nom, classe] of Object.entries({
  GainNode: Gain, ConvolverNode: Reverberation, BiquadFilterNode: Filtre, StereoPannerNode: Cote, AudioBufferSourceNode: Source,
  DynamicsCompressorNode: Noeud, DelayNode: Noeud, AudioBuffer: Noeud,
})) vi.stubGlobal(nom, classe)

let noeuds: Noeud[] = []
let reglages = 0
const contexte = { currentTime: 0, sampleRate: 8000, state: 'running', destination: {} }
beforeEach(() => ((noeuds = []), (contexte.currentTime = 0)))
const crees = (classe: typeof Noeud) => noeuds.filter((n) => n instanceof classe)
const lus = () => crees(Source).map((s) => s.buffer)

const RUE: Endroit = { lieu: 'm', nature: 'rue' }
const HALLE: Endroit = { lieu: 'm', nature: 'couvert' }
const oreilles = { x: 0, y: 1.6, z: 0, lacet: 0 }
const position = { x: 9, y: 1.6, z: 0 }
const creer = (hasard?: () => number) => {
  const tampons = new Map(Object.values(BANQUE).flatMap((c) => Object.values(c).flat()).map((p) => [p.adresse, p.adresse as unknown as AudioBuffer]))
  const moteur = creerMoteur(contexte as unknown as BaseAudioContext, { tampons, ...(hasard && { hasard }) })
  moteur.ecouter(oreilles, RUE)
  return moteur
}

test('douze voix au plus, boucles à part : une attaque prend la place du moins important, un pas ne prend celle de personne', () => {
  const moteur = creer()
  moteur.jouer('fond-eau', { position, boucle: true })
  for (let i = 0; i < 11; i++) moteur.jouer('tir-assaut')
  expect(moteur.jouer('pas-pierre')).toBeDefined()
  expect(moteur.etat.voix.length).toBe(VOIX_AU_PLUS + 1)
  expect(moteur.jouer('goule-attaque', { position, endroit: HALLE })).toBeDefined()
  expect(moteur.etat.voix.toSorted()).toEqual(['fond-eau', 'goule-attaque', ...Array.from({ length: 11 }, () => 'tir-assaut')])
  expect(moteur.jouer('pas-pierre')).toBeUndefined()
  // Un son fini rend sa place.
  for (const s of crees(Source)) s.onended?.()
  expect(moteur.etat.voix).toEqual([])
})

test('à importance égale, c’est la force entendue qui compte, pas le gain de la prise, et elle suit la source', () => {
  const moteur = creer()
  // Les prises de ce candidat ont des sonies très différentes, donc des gains très différents.
  moteur.choisir({ 'goule-touchee': 'b' })
  const voix = Array.from({ length: VOIX_AU_PLUS }, () => moteur.jouer('goule-touchee', { position })!)
  const nouvelle = () => moteur.jouer('goule-touchee', { position: { ...position, x: 10 } })
  for (let i = 0; i < 30; i++) expect(nouvelle()).toBeUndefined()
  voix[5]!.placer({ ...position, x: 40 })
  expect(nouvelle()).toBeDefined()
})

test('replacer une voix coupée ne la rallume pas', () => {
  const voix = creer().jouer('goule-repos', { position })!
  voix.arreter()
  reglages = 0
  voix.placer({ ...position, x: 5 })
  expect(reglages).toBe(0)
})

test('un mur étouffe, et l’étouffement suit la source, le joueur et la ligne dégagée', () => {
  const moteur = creer()
  const voix = moteur.jouer('goule-attaque', { position, endroit: HALLE })!
  const coupure = crees(Filtre).at(-1)!.frequency
  expect(coupure.value).toBeCloseTo(900)
  voix.placer(position, HALLE, true)
  const degagee = coupure.value
  expect(degagee).toBeGreaterThan(2000)
  voix.placer(position, HALLE, false)
  expect(coupure.value).toBeLessThan(degagee)
  voix.placer(position, RUE, true)
  expect(coupure.value).toBeGreaterThan(degagee)
  // Le joueur rejoint la halle, où est la goule.
  const autre = creer()
  autre.jouer('goule-attaque', { position, endroit: HALLE })
  const suivie = crees(Filtre).at(-1)!.frequency
  autre.ecouter(oreilles, HALLE)
  expect(suivie.value).toBeGreaterThan(10_000)
})

test('une seule réverbération est ouverte : celle du lieu du joueur', () => {
  const moteur = creer()
  const entrees = crees(Gain).filter((g) => g.vers.some((v) => v instanceof Reverberation))
  const ouvertes = () => Object.keys(ACOUSTIQUES).filter((_, i) => entrees[i]!.gain.value > 0)
  for (const nature of Object.keys(NATURES) as Endroit['nature'][]) {
    moteur.ecouter(oreilles, { lieu: 'm', nature })
    expect(ouvertes(), nature).toEqual([NATURES[nature].acoustique])
  }
  moteur.ecouter(oreilles, { ...HALLE, acoustique: 'petite pièce' })
  expect(ouvertes()).toEqual(['petite pièce'])
})

test('le candidat choisi est celui qui joue', () => {
  const moteur = creer()
  moteur.choisir({ 'tir-pistolet': 'c' })
  moteur.jouer('tir-pistolet')
  expect(lus()).toEqual([expect.stringContaining('/tir-pistolet-c')])
})

test.each(['joueur', 'goule'] as const)('le %s marche sur la matière donnée par le jeu, à sa foulée, sans répéter une prise', (qui) => {
  for (const sol of ['pierre', 'bois', 'eau', 'sable', 'verre'] as const) {
    noeuds = []
    const moteur = creer()
    const marcher = moteur.creerMarcheur(qui)
    for (let m = 0; m < 50; m += 0.05) {
      marcher(0.05, sol, { position })
      moteur.taire()
    }
    const pas = crees(Source)
    const { nom, vitesse } = bruitDePas(qui, sol)
    expect(Math.abs(pas.length - 50 / PAS[qui])).toBeLessThanOrEqual(1)
    for (const [i, { buffer, playbackRate }] of pas.entries()) {
      expect(buffer).toMatch(new RegExp(`/${nom}-a\\d`))
      if (i) expect(buffer).not.toBe(pas[i - 1]!.buffer)
      expect(Math.abs(playbackRate / vitesse - 1)).toBeLessThanOrEqual(0.051)
    }
    expect(crees(Cote).at(-1)!.pan.value, 'à droite, où est le marcheur').toBeGreaterThan(0.5)
  }
})

test('dans l’eau, une goule marche plus fort que le joueur', () => {
  const force = (jouer: (moteur: ReturnType<typeof creer>) => void) => {
    const moteur = creer(() => 0)
    noeuds = []
    jouer(moteur)
    return crees(Gain)[0]!.gain.value
  }
  const goule = force((m) => m.creerMarcheur('goule')(PAS.goule, 'eau', { position }))
  expect(20 * Math.log10(goule / force((m) => m.jouer('pas-eau', { position })))).toBeCloseTo(bruitDePas('goule', 'eau').plus)
})

/** Le fond pendant `duree` secondes, dix par dix, à partir de `debut`. */
function ecouterLeFond(moteur: ReturnType<typeof creer>, debut: number, duree: number, puis = () => {}) {
  for (let t = debut; t < debut + duree; t += 10) {
    contexte.currentTime = t
    moteur.avancer()
    puis()
  }
}
const combien = (nom: string) => lus().filter((l) => l.includes(`/${nom}-`)).length

test.each(['tir-pistolet', 'goule-repos'] as const)('%s remet à zéro le silence des bruits rares, et le temps du menu ne compte pas', (danger) => {
  const moteur = creer()
  // Dix minutes de menu avant de jouer.
  contexte.currentTime = 600
  moteur.fond(true)
  ecouterLeFond(moteur, 600, 600, () => moteur.jouer(danger, { position })?.arreter())
  expect(combien('rare')).toBe(0)
  ecouterLeFond(moteur, 1200, 200)
  expect(combien('rare')).toBeGreaterThan(0)
})

test('le bois et la tôle ne travaillent que sous un toit', () => {
  const moteur = creer()
  moteur.fond(true)
  ecouterLeFond(moteur, 0, 600)
  expect(combien('travail')).toBe(0)
  moteur.ecouter(oreilles, HALLE)
  ecouterLeFond(moteur, 600, 600)
  expect(combien('travail')).toBeGreaterThan(5)
})
