// Le moteur sous Node, avec un faux navigateur qui ne fait que noter : ce que les règles pures décident est bien appliqué.
import { beforeEach, expect, test, vi } from 'vitest'
import { ACOUSTIQUES, bruitDePas, ECHO, NATURES, PAS, VOIX_AU_PLUS, type Endroit } from './acoustique.ts'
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
  partie = false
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
  start() {
    this.partie = true
  }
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

// Des candidats fictifs : le porteur a tranché, la vraie banque n'a plus qu'une prise ou un candidat pour ces sons.
BANQUE['fond-vent'].b = [{ adresse: '/fond-vent-b1.ogg', sonie: -20 }]
BANQUE['goule-touchee'].b = [-20, -26, -31, -23].map((sonie, i) => ({ adresse: `/goule-touchee-b${i + 1}.ogg`, sonie }))

let noeuds: Noeud[] = []
let reglages = 0
const contexte = { currentTime: 0, sampleRate: 8000, state: 'running', destination: {} }
beforeEach(() => ((noeuds = []), (contexte.currentTime = 0)))
const crees = (classe: typeof Noeud) => noeuds.filter((n) => n instanceof classe)
const lus = () => crees(Source).filter((s) => s.partie).map((s) => s.buffer)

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
    const nom = NATURES[nature].acoustique
    expect(ouvertes(), nature).toEqual([nom])
    const { value } = entrees[Object.keys(ACOUSTIQUES).indexOf(nom)]!.gain
    expect(value, nature).toBeCloseTo(ACOUSTIQUES[nom].niveau * NATURES[nature].echo)
  }
  // Tout l'écho passe par un seul réglage.
  const [envoi, ...autres] = crees(Gain).filter((g) => entrees.every((e) => g.vers.includes(e)))
  expect(autres).toEqual([])
  expect(envoi!.gain.value).toBe(ECHO)
  moteur.doserEcho(0)
  expect(envoi!.gain.value).toBe(0)
  expect(envoi!.vers).toHaveLength(entrees.length)
  // Une petite pièce dans la halle : même lieu, même nature, seule l'acoustique change.
  moteur.ecouter(oreilles, HALLE)
  moteur.ecouter(oreilles, { ...HALLE, acoustique: 'petite pièce' })
  expect(ouvertes()).toEqual(['petite pièce'])
})

test('écho : un dixième de la force d’origine ; la voix n’y va que par le réglage, le son direct jamais', () => {
  expect(ECHO).toBe(0.1)
  const moteur = creer()
  const envoi = crees(Gain).find((g) => g.gain.value === ECHO)!
  const reverberations = crees(Reverberation)
  noeuds = []
  moteur.jouer('tir-pistolet')
  const [direct, echo] = crees(Gain)
  // La voix arrive à sa part d'écho, à la force que donne `placer` ; chaque réverbération arrive à la sortie.
  expect(crees(Filtre)[0]!.vers).toEqual([direct, echo])
  expect(echo!.gain.value).toBe(direct!.gain.value)
  expect(echo!.vers).toEqual([envoi])
  expect(reverberations.every((r) => r.vers[0] === crees(Cote)[0]!.vers[0])).toBe(true)
  expect(direct!.vers).toEqual(crees(Cote))
  expect(crees(Cote)[0]!.vers).not.toContain(envoi)
  // De loin, l'écho baisse moins que le son direct.
  noeuds = []
  moteur.jouer('goule-attaque', { position: { x: 9, y: 0, z: 0 } })
  const [directLoin, echoLoin] = crees(Gain)
  expect(echoLoin!.gain.value).toBeGreaterThan(directLoin!.gain.value * 1.1)
})

test('une foulée entière à chaque pied posé par l’animation : un bruit à chaque fois', () => {
  const poser = creer().creerMarcheur('goule')
  noeuds = []
  for (let i = 1; i <= 10; i++) {
    poser(PAS.goule, 'pierre', { position })
    expect(crees(Source)).toHaveLength(i)
  }
})

test('un danger annoncé par le jeu fait taire les bruits rares', () => {
  const moteur = creer()
  moteur.fond(true)
  ecouterLeFond(moteur, 0, 600, () => moteur.danger())
  expect(combien('rare')).toBe(0)
})

test('la brute marche comme la goule, plus lentement et plus fort', () => {
  const pas = (lecture = {}) => {
    noeuds = []
    creer(() => 0.5).creerMarcheur('goule')(1, 'pierre', { position, ...lecture })
    return [crees(Source)[0]!.playbackRate, crees(Gain).at(-2)!.gain.value] as const
  }
  const [vitesse, volume] = pas()
  const [vitesseBrute, volumeBrute] = pas({ vitesse: 0.75, plus: 3 })
  expect(vitesseBrute / vitesse).toBeCloseTo(0.75)
  expect(volumeBrute / volume).toBeCloseTo(10 ** (3 / 20))
})

test('le candidat choisi est celui qui joue', () => {
  const moteur = creer()
  moteur.choisir({ 'tir-pistolet': 'b' })
  moteur.jouer('tir-pistolet')
  expect(lus()).toEqual([expect.stringContaining('/tir-pistolet-b')])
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
    // Dix secondes plus tard, tout ce qui ne boucle pas est fini.
    for (const source of crees(Source)) source.onended?.()
  }
}
const combien = (nom: string) => lus().filter((l) => l.includes(`/${nom}-`)).length

test.each(['tir-pistolet', 'tir-pompe', 'tir-assaut', 'goule-repos', 'goule-alerte', 'goule-attaque', 'goule-mort'] as const)('%s remet à zéro le silence des bruits rares, et le temps du menu ne compte pas', (danger) => {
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

test.each(['pierre', 'bois', 'eau', 'sable', 'verre'] as const)('une goule qui marche (%s) fait taire les bruits rares, pas le joueur', (sol) => {
  const marcher = (qui: 'goule' | 'joueur') => {
    noeuds = []
    contexte.currentTime = 0
    const moteur = creer()
    moteur.fond(true)
    const un = moteur.creerMarcheur(qui)
    ecouterLeFond(moteur, 0, 600, () => un(2, sol, { position }))
    return combien('rare')
  }
  expect(marcher('goule')).toBe(0)
  expect(marcher('joueur')).toBeGreaterThan(0)
})

/** Le chemin du vent : ses deux côtés, leur filtre commun, son volume. */
function leVent() {
  const cotes = crees(Source).filter((s) => s.buffer.includes('/fond-vent-'))
  const aigus = ((cotes[0]!.vers[0] as Noeud).vers[0] as Noeud).vers[0] as Noeud
  return { cotes, aigus: aigus.frequency, volume: (aigus.vers[0] as Noeud).gain }
}

test('le vent est celui de l’endroit, pour chacune des cinq natures, et il se tait avec le reste', () => {
  const moteur = creer()
  moteur.fond(true)
  const { cotes, aigus, volume } = leVent()
  expect(cotes.map((c) => c.partie)).toEqual([true, true])
  const rue = volume.value
  expect(rue).toBeGreaterThan(0)
  for (const nature of Object.keys(NATURES) as Endroit['nature'][]) {
    moteur.ecouter(oreilles, { lieu: 'm', nature })
    expect(volume.value / rue, nature).toBeCloseTo(NATURES[nature].vent / NATURES.rue.vent)
    expect(aigus.value, nature).toBe(NATURES[nature].aigusDuVent)
  }
  moteur.avancer()
  expect(volume.value, 'une rafale').toBeGreaterThan(0)
  moteur.taire()
  expect(volume.value).toBe(0)
})

test('le vent choisi est celui qui souffle, même changé en marche', () => {
  const moteur = creer()
  moteur.choisir({ 'fond-vent': 'b' })
  moteur.fond(true)
  expect(lus()).toEqual(Array.from({ length: 2 }, () => expect.stringContaining('/fond-vent-b')))
  moteur.choisir({ 'fond-vent': 'a' })
  expect(lus().slice(2)).toEqual(Array.from({ length: 2 }, () => expect.stringContaining('/fond-vent-a')))
  expect(moteur.etat.fond).toBe(true)
})

test('un bruit qui se déplace change de côté, de force et d’écho', () => {
  const moteur = creer()
  noeuds = []
  const voix = moteur.jouer('goule-repos', { position })!
  const [direct, echo] = crees(Gain).map((g) => g.gain) as [Reglage, Reglage]
  const cote = crees(Cote)[0]!.pan
  const avant = { direct: direct.value, echo: echo.value }
  expect(cote.value).toBeGreaterThan(0.5)
  expect(crees(Gain)[1]!.vers.length).toBe(1)
  voix.placer({ ...position, x: -30 })
  expect(cote.value).toBeLessThan(-0.5)
  expect(direct.value).toBeLessThan(avant.direct)
  expect(echo.value).toBeGreaterThan(0)
  expect(echo.value).not.toBe(avant.echo)
})
