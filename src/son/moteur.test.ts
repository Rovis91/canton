// Le moteur sous Node, avec un faux navigateur qui ne fait que noter : ce que les règles pures décident est bien appliqué.
import { beforeEach, expect, test, vi } from 'vitest'
import { bruitDePas, forceEcho, NATURES, nomEcho, PAS, typeEcho, VOIX_AU_PLUS, type Endroit } from './acoustique.ts'
import { BANQUE, SONS } from './banque.ts'
import { creerMoteur } from './moteur.ts'
import { GROUPES } from './zones.ts'

interface Reglage {
  value: number
}
class Noeud {
  declare buffer: string
  declare gain: Reglage
  declare frequency: Reglage
  declare pan: Reglage
  declare delayTime: Reglage
  declare playbackRate: number
  declare onended?: () => void
  vers: unknown[] = []
  partie = false
  constructor(_: unknown, options: Record<string, unknown> = {}) {
    Object.assign(this, options)
    for (const nom of ['gain', 'frequency', 'pan', 'delayTime']) {
      const reglage = { value: options[nom], setTargetAtTime: (v: number) => (reglages++, (reglage.value = v)), setValueAtTime: (v: number) => (reglage.value = v), cancelScheduledValues: () => void annules++ }
      Object.assign(this, { [nom]: reglage })
    }
    noeuds.push(this)
  }
  connect(cible: unknown) {
    this.vers.push(cible)
    return cible
  }
  disconnect() {
    this.vers = []
  }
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
class Retard extends Noeud {}
for (const [nom, classe] of Object.entries({
  GainNode: Gain, ConvolverNode: Reverberation, BiquadFilterNode: Filtre, StereoPannerNode: Cote, AudioBufferSourceNode: Source, DelayNode: Retard,
  DynamicsCompressorNode: Noeud, AudioBuffer: Noeud,
})) vi.stubGlobal(nom, classe)

// Des candidats fictifs : le porteur a tranché, la vraie banque n'a plus qu'une prise ou un candidat pour ces sons.
BANQUE['fond-vent'].b = [{ adresse: '/fond-vent-b1.ogg', sonie: -20 }]
BANQUE['goule-touchee'].b = [-20, -26, -31, -23].map((sonie, i) => ({ adresse: `/goule-touchee-b${i + 1}.ogg`, sonie }))

let noeuds: Noeud[] = []
let reglages = 0
let annules = 0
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

test('une voix finie ne laisse rien de branché', () => {
  const moteur = creer()
  noeuds = []
  moteur.jouer('goule-repos', { position })
  crees(Source)[0]!.onended!()
  expect([...crees(Cote), ...crees(Gain).slice(1)].flatMap((n) => n.vers)).toEqual([])
})

test('une voix qui a changé de zone ne laisse rien de branché non plus', () => {
  const moteur = creer()
  noeuds = []
  moteur.jouer('goule-repos', { position, endroit: RUE })!.placer(position, HALLE)
  crees(Source)[0]!.onended!()
  expect([...crees(Cote), ...crees(Gain).slice(1)].flatMap((n) => n.vers)).toEqual([])
})

test('au chargement, tous les échos du quartier sont prêts, même si les sons manquent', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }))
  const moteur = creerMoteur(contexte as unknown as BaseAudioContext)
  await moteur.charger()
  const types = new Set([...GROUPES, ...Object.values(NATURES).map((n) => n.echo)].map(nomEcho))
  expect(new Set(moteur.etat.empreintes)).toEqual(types)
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

/** Les empreintes que nourrit la dernière voix jouée, et la part de chacune. */
const parts = (moteur: ReturnType<typeof creer>) => {
  const empreintes = crees(Reverberation)
  const noms = moteur.etat.empreintes
  const derniere = crees(Filtre).at(-1)!
  return Object.fromEntries((derniere.vers as Noeud[]).flatMap((g) => empreintes.flatMap((r, i) => (g.vers.includes(r) && g.gain.value > 0 ? [[noms[i]!, g.gain.value]] : []))))
}

test('l’écho est celui de l’endroit où naît le bruit, où que soit le joueur, et il suit la source', () => {
  const moteur = creer()
  const ouverts = () => Object.keys(parts(moteur))
  const voix = moteur.jouer('goule-alerte', { position, endroit: { ...HALLE, zone: 'marche' } })!
  expect(ouverts()).toEqual(['halle, dur'])
  // Le joueur change de lieu, pas elle.
  moteur.ecouter(oreilles, { lieu: 'm', nature: 'ciel ouvert' })
  expect(ouverts()).toEqual(['halle, dur'])
  voix.placer(position, RUE)
  expect(ouverts()).toEqual(['rue, dur'])
  voix.placer(position, { ...HALLE, zone: 'depot' })
  expect(ouverts()).toEqual(['salle, doux'])
  // Revenue sur ses pas, elle reprend l'écho d'avant sans en brancher un second.
  voix.placer(position, RUE)
  expect(ouverts()).toEqual(['rue, dur'])
  expect(crees(Filtre).at(-1)!.vers).toHaveLength(1 + 3)
  voix.arreter()
  expect(ouverts()).toEqual([])
  // Un bruit du joueur naît là où il est.
  for (const nature of Object.keys(NATURES) as Endroit['nature'][]) {
    moteur.ecouter(oreilles, { lieu: 'm', nature })
    moteur.jouer('pas-pierre')
    expect(ouverts(), nature).toEqual([nomEcho(NATURES[nature].echo)])
  }
})

test('un écho par type, jamais deux : les zones de même taille et de même matière partagent le leur', () => {
  const moteur = creer()
  for (const { zones } of [...GROUPES, ...GROUPES])
    for (const zone of zones) {
      moteur.ecouter(oreilles, { lieu: 'm', nature: 'rue', zone })
      moteur.jouer('pas-pierre')
      moteur.taire()
    }
  expect(crees(Reverberation)).toHaveLength(new Set(GROUPES.map(nomEcho)).size)
})

test.each([['tir-chasse', 'tir'], ['pas-pierre', 'pas'], ['goule-attaque', 'voix'], ['barricade-coup', 'choc']] as const)('%s a la force d’écho de sa famille, « %s », dans chaque zone', (nom, famille) => {
  const moteur = creer()
  for (const { zones } of GROUPES) {
    const endroit: Endroit = { lieu: 'm', nature: 'rue', zone: zones[0]! }
    moteur.ecouter(oreilles, endroit)
    moteur.jouer(nom)
    const direct = (crees(Filtre).at(-1)!.vers[0] as Noeud).gain.value
    expect(parts(moteur)[nomEcho(typeEcho(endroit))]! / direct).toBeCloseTo(forceEcho(famille, endroit))
    moteur.taire()
  }
})

test('chemin de l’écho : après le mur, vers l’empreinte, puis le dosage ; le son direct n’y passe pas, le fond et les vagues non plus', () => {
  const moteur = creer()
  // Deux types d'écho servent : ils passent par le même dosage.
  moteur.jouer('tir-pistolet', { endroit: HALLE })
  moteur.jouer('tir-pistolet')
  const empreintes = crees(Reverberation)
  expect(empreintes).toHaveLength(2)
  const [dosage, ...autres] = [...new Set(empreintes.flatMap((r) => r.vers))] as Noeud[]
  expect(autres).toEqual([])
  expect(dosage!.gain.value).toBe(1)
  noeuds = []
  moteur.jouer('tir-pistolet')
  const [direct, ...echos] = crees(Gain)
  expect(crees(Filtre)[0]!.vers).toEqual([direct, ...echos])
  expect(echos.map((e) => e.vers)).toEqual([[empreintes[1]]])
  expect(direct!.vers).toEqual(crees(Cote))
  expect(crees(Cote)[0]!.vers).toEqual(dosage!.vers)
  moteur.doserEcho(0)
  expect(dosage!.gain.value).toBe(0)
  for (const nom of ['fond-eau', 'vague-debut', 'vague-fin'] as const) {
    noeuds = []
    moteur.jouer(nom)
    expect(crees(Gain).slice(1).map((g) => g.gain.value), nom).toEqual([])
  }
  // De loin, l'écho baisse moins que le son direct.
  const part = (x: number) => {
    noeuds = []
    moteur.jouer('goule-attaque', { position: { x, y: 1.6, z: 0 } })
    const [d, ...e] = crees(Gain).map((g) => g.gain.value as number)
    return Math.max(...e) / d!
  }
  expect(part(40)).toBeGreaterThan(part(4) * 1.5)
})

test('un rechargement finit avec celui de l’arme : la prise s’étire à la durée demandée', () => {
  const moteur = creer()
  for (const tampon of moteur.tampons.keys()) moteur.tampons.set(tampon, { duration: 1.5 } as AudioBuffer)
  moteur.jouer('recharge-pistolet', { duree: 1.1 })
  expect(crees(Source)[0]!.playbackRate).toBeCloseTo(1.5 / 1.1)
})

test('le candidat choisi est celui qui joue', () => {
  const moteur = creer()
  moteur.choisir({ 'recharge-chasse': 'b' })
  moteur.jouer('recharge-chasse')
  expect(lus()).toEqual([expect.stringContaining('/recharge-chasse-b')])
})

test.each(['joueur', 'goule', 'sprinteuse'] as const)('%s : marche sur la matière donnée par le jeu, à sa foulée, sans répéter une prise', (qui) => {
  for (const sol of ['pierre', 'bois', 'eau', 'sable'] as const) {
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

test('une prise demandée est jouée, à chaque fois la même', () => {
  const moteur = creer()
  noeuds = []
  for (const prise of [0, 1, 1, 2, 3]) moteur.jouer('sprinteuse-alerte', { position, prise })
  expect(crees(Source).map(({ buffer }) => /-a(\d)/.exec(String(buffer))![1])).toEqual(['1', '2', '2', '1', '2'])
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
  expect([bruitDePas('goule', 'eau').vitesse, bruitDePas('sprinteuse', 'eau').vitesse]).toEqual([0.75, 1.15])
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

test.each(['tir-pistolet', 'tir-chasse', 'tir-assaut', 'goule-repos', 'goule-alerte', 'goule-attaque', 'goule-mort', 'sprinteuse-repos', 'echafaudeur-repos', 'filet-balance', 'boss-pas', 'bidon-explosion'] as const)('%s remet à zéro le silence des bruits rares, et le temps du menu ne compte pas', (danger) => {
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

test.each(['pierre', 'bois', 'eau', 'sable'] as const)('une goule ou une sprinteuse qui marche (%s) fait taire les bruits rares, pas le joueur', (sol) => {
  const marcher = (qui: 'goule' | 'sprinteuse' | 'joueur') => {
    noeuds = []
    contexte.currentTime = 0
    const moteur = creer()
    moteur.fond(true)
    const un = moteur.creerMarcheur(qui)
    ecouterLeFond(moteur, 0, 600, () => un(2, sol, { position }))
    return combien('rare')
  }
  expect(marcher('goule')).toBe(0)
  expect(marcher('sprinteuse')).toBe(0)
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

test('les haut-parleurs jouent la même source, chacun de sa place ; le plus lointain, plus faible, plus sourd et plus tard ; ils se taisent avec le fond', () => {
  const moteur = creer()
  noeuds = []
  const entree = new Noeud(contexte)
  const [pres, loin] = [moteur.pavillon(entree as unknown as AudioNode), moteur.pavillon(entree as unknown as AudioNode)]
  expect(entree.vers).toEqual(crees(Retard))
  const lire = () => [0, 1].map((i) => ({ volume: crees(Gain)[i]!.gain.value, retard: crees(Retard)[i]!.delayTime.value, aigus: crees(Filtre)[i]!.frequency.value, cote: crees(Cote)[i]!.pan.value }))
  expect(lire().map((p) => p.volume)).toEqual([0, 0])
  pres({ position: { x: 5, y: 1.6, z: 0 }, endroit: RUE, degage: true })
  loin({ position: { x: -68, y: 1.6, z: 0 }, endroit: RUE, degage: true })
  const [a, b] = lire() as [ReturnType<typeof lire>[number], ReturnType<typeof lire>[number]]
  // La lecture arrive à -20 LUFS : tout près et sans mur, ce volume l'amène au niveau de la table.
  expect(20 * Math.log10(a.volume) - 20).toBeCloseTo(SONS['fond-radio'].niveau)
  expect(b.volume).toBeGreaterThan(0)
  expect(b.volume).toBeLessThan(a.volume / 3)
  expect(b.aigus).toBeLessThan(a.aigus / 2)
  expect(b.retard).toBeCloseTo(0.2)
  expect(a.retard).toBeLessThan(0.02)
  expect([a.cote > 0.5, b.cote < -0.5]).toEqual([true, true])
  // Un mur l'étouffe ; sans lecture, il se tait, et lui seul.
  pres({ position: { x: 5, y: 1.6, z: 0 }, endroit: HALLE, degage: false })
  expect(lire()[0]!.volume).toBeLessThan(a.volume / 2)
  expect(lire()[0]!.aigus).toBeLessThan(1000)
  pres()
  expect(lire().map((p) => p.volume)).toEqual([0, b.volume])
  // Leur sortie commune s'ouvre et se ferme avec le fond.
  const [ensemble, ...autres] = [...new Set(crees(Cote).flatMap((c) => c.vers))] as Noeud[]
  expect(autres).toEqual([])
  expect(ensemble!.gain.value).toBe(0)
  moteur.fond(true)
  expect(ensemble!.gain.value).toBe(1)
  moteur.taire()
  expect(ensemble!.gain.value).toBe(0)
})

test('à la mort, le monde passe par le filtre sourd ; ce qui est dans la tête du joueur, non, et tout revient', () => {
  const moteur = creer()
  // Ce qui entre dans le son général, le plus près de la sortie : le clair, puis le sourd.
  const general = crees(Gain)[0]!
  const [clair, sourd] = crees(Gain).filter((g) => g.vers.includes(general)) as [Noeud, Noeud]
  const monde = crees(Gain).find((g) => g.vers.includes(clair))!
  const sorties = () => crees(Cote).at(-1)!.vers
  moteur.jouer('goule-repos', { position })
  expect(sorties()).toEqual([monde])
  moteur.jouer('joueur-mort')
  expect(sorties()).toEqual([general])
  expect([clair.gain.value, sourd.gain.value]).toEqual([1, 0])
  moteur.etouffer(true)
  expect(clair.gain.value).toBe(0)
  // Jamais plus fort qu'avant : il couvrirait le coup et le cri du joueur.
  expect(sourd.gain.value).toBeGreaterThan(0)
  expect(sourd.gain.value).toBeLessThan(1)
  moteur.etouffer(false)
  expect([clair.gain.value, sourd.gain.value]).toEqual([1, 0])
})

test('une explosion toute proche assourdit le reste un instant, pas elle ; mort entre-temps, le monde ne se rouvre pas', () => {
  const moteur = creer()
  const general = crees(Gain)[0]!
  const [clair, sourd] = crees(Gain).filter((g) => g.vers.includes(general)) as [Noeud, Noeud]
  const suite = [clair, sourd].map(({ gain }) => {
    const appels: [number, number][] = []
    Object.assign(gain, { setTargetAtTime: (v: number, quand: number) => void (appels.push([v, quand]), (gain.value = v)) })
    return appels
  })
  moteur.jouer('grenade-explosion', { position, plein: true })
  expect(crees(Cote).at(-1)!.vers).toEqual([general])
  moteur.assourdir(1)
  const [[ferme, puis], [ouvre, retombe]] = suite as [[number, number][], [number, number][]]
  expect(ferme![0]).toBeLessThan(0.1)
  expect(ouvre![0]).toBeGreaterThan(0.3)
  expect([puis![0], retombe![0]]).toEqual([1, 0])
  expect(puis![1]).toBeGreaterThan(ferme![1])
  annules = 0
  moteur.etouffer(true)
  expect(annules).toBe(2) // la réouverture prévue est annulée
  expect(clair.gain.value).toBe(0)
})
