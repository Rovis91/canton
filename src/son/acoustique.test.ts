import { expect, test } from 'vitest'
import {
  ACOUSTIQUES, acoustique, bruitDePas, creerFoulee, creerRares, ECHOS, etouffement, forceEcho, NATURES, PAS, placer, quiCede, reponse, varier, VOIX_AU_PLUS,
  type Ecouteur, type Endroit, type Nature,
} from './acoustique.ts'
import { NOMS, SONS } from './banque.ts'

// Des endroits de la forme que produit la carte de E4 : un rectangle de sol, un lieu, une nature, et rien d'autre.
const endroitE4 = (lieu: string, nature: Nature) => ({ x: [0, 4] as [number, number], z: [0, 4] as [number, number], niveau: 0, lieu, nature })
const HALLE = endroitE4('marché et mezzanine', 'couvert')
const AUBERGE = endroitE4('cour au banian', 'couvert')
const RUE = endroitE4('marché et mezzanine', 'rue')
const COUR = endroitE4('cour au banian', 'ciel ouvert')
const ICI: Ecouteur = { x: 0, y: 1.6, z: 0, lacet: 0 }
const SON = { portee: 5, importance: 1 }

/** Une suite de nombres entre 0 et 1, toujours la même. */
const suite = () => {
  let graine = 1
  return () => (graine = (graine * 16807) % 2147483647) / 2147483647
}

test('un endroit de la carte de E4 suffit : acoustique, vent et étouffement pour chacune des cinq natures', () => {
  const natures: Nature[] = ['couvert', 'ciel ouvert', 'rue', 'pont', 'terrasse']
  expect(Object.keys(NATURES).sort()).toEqual([...natures].sort())
  for (const nature of natures) {
    const endroit = endroitE4('place du marché', nature)
    expect(ACOUSTIQUES[acoustique(endroit)].duree).toBeGreaterThan(0)
    expect(NATURES[nature].vent).toBeGreaterThan(0)
    expect(etouffement(endroit, endroit)).toBe(0)
  }
  expect(acoustique(HALLE)).toBe('grand volume')
  expect(acoustique({ ...HALLE, acoustique: 'petite pièce' })).toBe('petite pièce')
})

test('étouffement : entier entre dedans et dehors ou entre deux bâtiments, partiel entre deux rues, nul au même endroit', () => {
  expect(etouffement(HALLE, RUE)).toBe(1)
  expect(etouffement(RUE, HALLE)).toBe(1)
  expect(etouffement(HALLE, AUBERGE)).toBe(1)
  expect(etouffement(HALLE, { ...HALLE, acoustique: 'petite pièce' } as Endroit)).toBe(1)
  expect(etouffement(RUE, COUR)).toBe(0.4)
  expect(etouffement(RUE, { ...RUE, nature: 'pont' })).toBe(0)
  // Une ligne dégagée ouvre, une ligne barrée ferme, même dans un seul endroit.
  expect(etouffement(HALLE, RUE, true)).toBeLessThan(0.4)
  expect(etouffement(RUE, RUE, false)).toBeGreaterThan(0.5)
  expect(etouffement(HALLE, RUE, false)).toBe(1)
  // Deux salles du même lieu, que la carte ne distingue pas : c'est la ligne barrée qui le dit.
  expect(etouffement(HALLE, HALLE)).toBe(0)
  expect(etouffement(HALLE, HALLE, false)).toBeGreaterThan(0.5)
})

test('placement : à droite, à gauche, selon le regard ; plus faible de moitié à distance double ; moins d’aigus derrière un mur', () => {
  // Regard au nord (-z) : l'est est à droite.
  expect(placer(0, SON, ICI, { x: 5, y: 1.6, z: 0 }).cote).toBeCloseTo(0.9)
  expect(placer(0, SON, ICI, { x: -5, y: 1.6, z: 0 }).cote).toBeCloseTo(-0.9)
  expect(placer(0, SON, ICI, { x: 0, y: 1.6, z: -5 }).cote).toBeCloseTo(0)
  // Un quart de tour à gauche : regard à l'ouest, le nord est à droite.
  expect(placer(0, SON, { ...ICI, lacet: Math.PI / 2 }, { x: 0, y: 1.6, z: -5 }).cote).toBeCloseTo(0.9)

  const [pres, loin] = [placer(0, SON, ICI, { x: 0, y: 1.6, z: -10 }), placer(0, SON, ICI, { x: 0, y: 1.6, z: -20 })]
  expect(loin.volume).toBeCloseTo(pres.volume / 2)
  expect(loin.echo / loin.volume).toBeGreaterThan(pres.echo / pres.volume)

  const mur = placer(0, SON, ICI, { x: 0, y: 1.6, z: -10 }, 1)
  expect(mur.coupure).toBeCloseTo(900)
  expect(mur.volume).toBeLessThan(pres.volume / 2)
  expect(placer(0, SON, ICI, { x: 0, y: 1.6, z: 10 }).coupure).toBeLessThan(pres.coupure)
  // Le joueur lui-même : au milieu, entier.
  expect(placer(0, SON, ICI, undefined)).toEqual({ volume: 1, echo: 1, cote: 0, coupure: 20000 })
})

test('une goule proche garde un volume plancher, mur ou pas ; de loin, elle le perd', () => {
  const son = SONS['goule-attaque']
  expect(placer(0, son, ICI, { x: 9, y: 1.6, z: 0 }, 1).volume).toBeCloseTo(son.plancher)
  expect(placer(0, son, ICI, { x: 30, y: 1.6, z: 0 }, 1).volume).toBeLessThan(son.plancher * 0.2)
})

test('voix : une goule qui va frapper passe devant douze tirs, un pas ne coupe pas douze goules au repos', () => {
  const pleines = (nom: keyof typeof SONS) => Array.from({ length: VOIX_AU_PLUS }, () => ({ importance: SONS[nom].importance, volume: 1 }))
  const nouvelle = (nom: keyof typeof SONS, volume = 1) => ({ importance: SONS[nom].importance, volume })
  expect(quiCede(pleines('tir-assaut'), nouvelle('goule-attaque', 0.1))).toBe(0)
  expect(quiCede([...pleines('tir-assaut').slice(1), nouvelle('pas-pierre')], nouvelle('goule-attaque'))).toBe(11)
  for (const nom of ['pas-pierre', 'goule-pas-pierre', 'chute-corps', 'rare-choc', 'travail-tole'] as const) expect(quiCede(pleines('goule-repos'), nouvelle(nom))).toBe('aucune')
  // Rien ne prend la place d'une goule qui va frapper.
  for (const nom of Object.keys(SONS) as (keyof typeof SONS)[]) if (nom !== 'goule-attaque') expect(quiCede(pleines('goule-attaque'), nouvelle(nom))).toBe('aucune')
  expect(quiCede(pleines('tir-assaut').slice(1), nouvelle('pas-pierre'))).toBeUndefined()
  // À importance égale : le plus faible cède.
  const melange = pleines('goule-repos')
  melange[7]!.volume = 0.2
  expect(quiCede(melange, nouvelle('goule-repos', 0.5))).toBe(7)
  expect(quiCede(melange, nouvelle('goule-repos', 0.1))).toBe('aucune')
})

test('bruits rares : jamais moins de 40 s après un danger, et 40 à 120 s entre deux', () => {
  const hasard = suite()
  const rares = creerRares(hasard)
  let danger = -Infinity
  let dernier = -Infinity
  let nombre = 0
  for (let t = 0; t < 20000; t += 0.5) {
    if (hasard() < 0.004) rares.danger((danger = t))
    if (!rares.tour(t)) continue
    nombre++
    expect(t - danger).toBeGreaterThanOrEqual(40)
    expect(t - dernier).toBeGreaterThanOrEqual(40)
    dernier = t
  }
  expect(nombre).toBeGreaterThan(20)

  const calme = creerRares(hasard)
  const instants = Array.from({ length: 40000 }, (_, i) => i / 2).filter((t) => calme.tour(t))
  const ecarts = instants.slice(1).map((t, i) => t - instants[i]!)
  expect(Math.min(...ecarts)).toBeGreaterThanOrEqual(40)
  expect(Math.max(...ecarts)).toBeLessThanOrEqual(120.5)
})

test('pas : un bruit tous les tant de mètres, quel que soit le découpage en images', () => {
  for (const metres of [0.01, 0.07, 0.3]) {
    const foulee = creerFoulee('joueur')
    let pas = 0
    for (let d = 0; d < 100 - 1e-9; d += metres) if (foulee(metres)) pas++
    expect(Math.abs(pas - 100 / PAS.joueur)).toBeLessThanOrEqual(1)
  }
  // Immobile, aucun bruit.
  const immobile = creerFoulee('goule')
  expect(Array.from({ length: 1000 }, () => immobile(0)).some(Boolean)).toBe(false)
})

test('pas : chaque sol a son bruit, et ceux de la goule ne sont pas ceux du joueur', () => {
  for (const sol of ['pierre', 'bois', 'eau', 'sable'] as const) {
    expect(bruitDePas('joueur', sol)).toEqual({ nom: `pas-${sol}`, vitesse: 1, plus: 0 })
    expect(bruitDePas('goule', sol)).not.toEqual(bruitDePas('joueur', sol))
  }
})

test('variantes : jamais deux fois la même de suite quand il y en a plusieurs, et toutes servent', () => {
  const hasard = suite()
  let derniere: number | undefined
  const vues = new Set<number>()
  for (let i = 0; i < 500; i++) {
    const rang = varier(4, derniere, hasard)
    expect(rang).not.toBe(derniere)
    vues.add((derniere = rang))
  }
  expect([...vues].sort()).toEqual([0, 1, 2, 3])
  expect(varier(1, 0, hasard)).toBe(0)
})

test('réponse d’un lieu : la bonne durée, qui s’éteint, deux canaux différents', () => {
  for (const echo of Object.values(ACOUSTIQUES)) {
    const [gauche, droite] = reponse(echo, 48000, suite())
    expect(gauche.length).toBe(Math.ceil(echo.duree * 48000))
    const energie = (canal: Float32Array, de: number, a: number) => canal.slice(de * canal.length, a * canal.length).reduce((s, v) => s + v * v, 0)
    // La réponse perd 60 dB sur sa durée : le dernier dixième pèse moins d'un dix-millième du premier.
    expect(energie(gauche, 0.9, 1) / energie(gauche, 0, 0.1)).toBeLessThan(1e-4)
    expect(gauche).not.toEqual(droite)
    // Un son grave ressort avec la moitié de son énergie de chaque côté, quel que soit le lieu : la table des échos dit seule lequel est fort.
    // Moyenne sur les fréquences de 100 à 500 Hz : à une seule fréquence, une réverbération monte et descend de plusieurs décibels.
    let somme = 0
    for (let hertz = 100; hertz < 500; hertz += 5) {
      let [cos, sin] = [0, 0]
      for (let i = 0; i < gauche.length; i++) {
        cos += gauche[i]! * Math.cos((2 * Math.PI * hertz * i) / 48000)
        sin += gauche[i]! * Math.sin((2 * Math.PI * hertz * i) / 48000)
      }
      somme += (cos * cos + sin * sin) / 80
    }
    expect(Math.abs(10 * Math.log10(somme / 0.5))).toBeLessThan(2)
  }
})

test('le fusil de chasse est plus fort que le pistolet, et tout a un écho, sauf le fond, le tonnerre et les vagues', () => {
  expect(SONS['tir-chasse'].niveau - SONS['tir-pistolet'].niveau).toBeGreaterThanOrEqual(3)
  for (const nom of NOMS) expect('famille' in SONS[nom], nom).toBe(!/^(fond-|vague-|rare-orage)/.test(nom))
})

test('échos : un pas et une voix en ont plus qu’un tir ; dedans et dehors restent proches ; à découvert, presque rien', () => {
  for (const lieu of Object.keys(ACOUSTIQUES) as (keyof typeof ACOUSTIQUES)[]) {
    expect(ECHOS.tir[lieu]).toBeGreaterThan(ECHOS.choc[lieu])
    for (const famille of ['pas', 'voix'] as const) expect(ECHOS[famille][lieu]).toBeLessThan(ECHOS.choc[lieu])
    // Court partout : une seconde au plus.
    expect(ACOUSTIQUES[lieu].duree).toBeLessThan(1)
  }
  for (const force of Object.values(ECHOS)) expect(Math.max(...Object.values(force)) - Math.min(...Object.values(force))).toBeLessThanOrEqual(5)
  expect(forceEcho('tir', HALLE)).toBeCloseTo(10 ** (-28 / 20))
  expect(forceEcho('tir', { ...RUE, nature: 'pont' })).toBeLessThan(forceEcho('tir', RUE) / 2)
  expect(forceEcho(undefined, HALLE)).toBe(0)
})
