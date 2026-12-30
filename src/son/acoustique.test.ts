import { expect, test } from 'vitest'
import {
  bruitDePas, creerFoulee, creerRares, ECHOS, etouffement, forceEcho, MATIERES, NATURES, nomEcho, PAS, placer, quiCede, reponse, TAILLES, typeEcho, varier, VOIX_AU_PLUS,
  type Ecouteur, type Matiere, type Nature, type Taille,
} from './acoustique.ts'
import { DECORS } from '../partie/decors.ts'
import { TYPES as TYPES_ENNEMIS } from '../partie/ennemis.ts'
import { NOMS, SONS } from './banque.ts'
import { DU_CHIEN } from './jeu.ts'
import { GROUPES, ZONES } from './zones.ts'

// Des endroits de la forme que produit la carte de E4 : un rectangle de sol, un lieu, une nature, et rien d'autre.
const endroitE4 = (lieu: string, nature: Nature) => ({ x: [0, 4] as [number, number], z: [0, 4] as [number, number], niveau: 0, lieu, nature })
const HALLE = endroitE4('marché et mezzanine', 'couvert')
const AUBERGE = endroitE4('cour au banian', 'couvert')
const RUE = endroitE4('marché et mezzanine', 'rue')
const COUR = endroitE4('cour au banian', 'ciel ouvert')
const ICI: Ecouteur = { x: 0, y: 1.6, z: 0, lacet: 0 }
const SON = { portee: 5, importance: 1 }
const PETITE = { taille: 'petite pièce', matiere: 'dur' } as const
const TYPES = (Object.keys(TAILLES) as Taille[]).flatMap((taille) => (Object.keys(MATIERES) as Matiere[]).map((matiere) => ({ taille, matiere })))

/** Une suite de nombres entre 0 et 1, toujours la même. */
const suite = () => {
  let graine = 1
  return () => (graine = (graine * 16807) % 2147483647) / 2147483647
}

test('un endroit de la carte de E4 suffit : écho, vent et étouffement pour chacune des cinq natures', () => {
  const natures: Nature[] = ['couvert', 'ciel ouvert', 'rue', 'pont', 'terrasse']
  expect(Object.keys(NATURES).sort()).toEqual([...natures].sort())
  for (const nature of natures) {
    const endroit = endroitE4('place du marché', nature)
    expect(forceEcho('tir', endroit)).toBeGreaterThan(0)
    expect(NATURES[nature].vent).toBeGreaterThan(0)
    expect(etouffement(endroit, endroit)).toBe(0)
  }
  // Sa zone, quand elle est dite, l'emporte sur sa nature ; un écho imposé l'emporte sur tout ; une zone inconnue ne casse rien.
  expect(typeEcho(HALLE)).toEqual({ taille: 'salle', matiere: 'dur' })
  expect(typeEcho({ ...HALLE, zone: 'marche' })).toMatchObject({ taille: 'halle', matiere: 'dur' })
  expect(typeEcho({ ...HALLE, zone: 'marche', echo: PETITE })).toBe(PETITE)
  expect(typeEcho({ ...HALLE, zone: 'inconnue' })).toEqual(typeEcho(HALLE))
})

test('zones : chacune des endroits du quartier, une seule fois', () => {
  const toutes = GROUPES.flatMap((g) => g.zones)
  expect(new Set(toutes).size).toBe(toutes.length)
  const duPlan = DECORS.xiguan.decor.endroits!.map((e) => e.zone)
  expect(duPlan.length).toBeGreaterThan(20)
  for (const zone of duPlan) expect(toutes).toContain(zone)
  expect(ZONES['mezz']!.nom).toBe('La mezzanine')
})

test('matière : bois et tissus baissent la force de l’écho et en coupent les aigus', () => {
  const force = (matiere: Matiere) => forceEcho('tir', { ...RUE, echo: { taille: 'salle', matiere } })
  const aigus = (matiere: Matiere) => {
    const voie = reponse({ taille: 'salle', matiere }, 48000, suite())[0].slice(480)
    return voie.slice(1).reduce((s, x, i) => s + (x - voie[i]!) ** 2, 0) / voie.reduce((s, x) => s + x * x, 0)
  }
  for (const mesure of [force, aigus]) {
    expect(mesure('bois')).toBeLessThan(0.85 * mesure('dur'))
    expect(mesure('doux')).toBeLessThan(0.85 * mesure('bois'))
  }
})

test('étouffement : entier entre dedans et dehors ou entre deux bâtiments, partiel entre deux rues, nul au même endroit', () => {
  expect(etouffement(HALLE, RUE)).toBe(1)
  expect(etouffement(RUE, HALLE)).toBe(1)
  expect(etouffement(HALLE, AUBERGE)).toBe(1)
  expect(etouffement(HALLE, { ...HALLE, echo: PETITE })).toBe(1)
  // Deux bâtiments d'un même lieu, que leur zone distingue ; le marché et sa mezzanine ne font qu'un volume.
  const zone = (nom: string) => ({ ...HALLE, zone: nom })
  expect(etouffement(zone('atelier'), zone('logis'))).toBe(1)
  expect(etouffement(zone('marche'), zone('marche'))).toBe(0)
  expect(etouffement(zone('marche'), zone('mezz'))).toBe(0)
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
  expect(mur.echo).toBeLessThan(pres.echo / 2)
  expect(placer(0, SON, ICI, { x: 0, y: 1.6, z: 10 }).coupure).toBeLessThan(pres.coupure)
  // Le joueur lui-même : au milieu, entier.
  expect(placer(0, SON, ICI, undefined)).toEqual({ volume: 1, echo: 1, cote: 0, coupure: 20000 })
})

test('une goule proche garde un volume plancher, mur ou pas ; de loin, elle le perd', () => {
  for (const son of [SONS['goule-attaque'], SONS['sprinteuse-attaque']]) {
    expect(son.plancher).toBeGreaterThanOrEqual(0.6)
    expect(placer(0, son, ICI, { x: 9, y: 1.6, z: 0 }, 1).volume).toBeCloseTo(son.plancher)
    expect(placer(0, son, ICI, { x: 30, y: 1.6, z: 0 }, 1).volume).toBeLessThan(son.plancher * 0.2)
  }
})

test('on entend venir une sprinteuse : souffle à 30 m et pas à 15 m au-dessus du vent de la rue, coup aussi fort que celui d’une goule', () => {
  const force = (nom: keyof typeof SONS, x: number) => 20 * Math.log10(placer(SONS[nom].niveau, SONS[nom], ICI, { x, y: 1.6, z: 0 }).volume)
  const vent = SONS['fond-vent'].niveau + 20 * Math.log10(NATURES.rue.vent)
  expect(force('sprinteuse-repos', 30) - vent).toBeGreaterThan(6)
  for (const pas of ['sprinteuse-pas-pierre', 'sprinteuse-pas-bois'] as const) expect(force(pas, 15) - vent, pas).toBeGreaterThan(6)
  for (const x of [2, 9, 30]) expect(force('sprinteuse-attaque', x)).toBeGreaterThanOrEqual(force('goule-attaque', x))
  // À douze voix prises, son souffle cède aux cris, pas aux pas.
  expect(SONS['sprinteuse-repos'].importance).toBe(SONS['goule-repos'].importance)
})

test('on entend venir un chien : ses griffes à 30 m et son halètement à 40 m, nettement au-dessus du vent de la rue ; il lui faut plus de trois secondes pour arriver', () => {
  const force = (nom: keyof typeof SONS, x: number, plus: number) => 20 * Math.log10(placer(SONS[nom].niveau + plus, SONS[nom], ICI, { x, y: 1.6, z: 0 }).volume)
  const vent = SONS['fond-vent'].niveau + 20 * Math.log10(NATURES.rue.vent)
  const { nom, plus } = bruitDePas('chien', 'pierre')
  expect(force(nom, 30, plus) - vent).toBeGreaterThan(9)
  expect(force(DU_CHIEN.repos.nom, 40, DU_CHIEN.repos.plus) - vent).toBeGreaterThan(9)
  expect(30 / TYPES_ENNEMIS.chien.vitesse).toBeGreaterThan(3)
})

test('on entend venir un échafaudeur : son grattement à 25 m au-dessus du vent de la rue, coup aussi fort que celui d’une goule', () => {
  const force = (nom: keyof typeof SONS, x: number) => 20 * Math.log10(placer(SONS[nom].niveau, SONS[nom], ICI, { x, y: 1.6, z: 0 }).volume)
  expect(force('echafaudeur-gratte', 25) - (SONS['fond-vent'].niveau + 20 * Math.log10(NATURES.rue.vent))).toBeGreaterThan(6)
  for (const x of [2, 9, 30]) expect(force('echafaudeur-attaque', x)).toBeGreaterThanOrEqual(force('goule-attaque', x))
  for (const qui of ['echafaudeur', 'chien'] as const) for (const sol of ['pierre', 'bois'] as const) expect(bruitDePas(qui, sol).nom).toBe('echafaudeur-gratte')
})

test('on entend le boss avant de le voir : son plomb racle à 40 m au-dessus du vent de la rue, plus fort que les pas de toutes les autres', () => {
  const force = (nom: keyof typeof SONS, x: number) => 20 * Math.log10(placer(SONS[nom].niveau, SONS[nom], ICI, { x, y: 1.6, z: 0 }).volume)
  expect(force('boss-pas', 40) - (SONS['fond-vent'].niveau + 20 * Math.log10(NATURES.rue.vent))).toBeGreaterThan(6)
  for (const autre of ['goule-pas-pierre', 'sprinteuse-pas-pierre', 'echafaudeur-gratte'] as const) expect(force('boss-pas', 10)).toBeGreaterThan(force(autre, 10) + 6)
})

test('le filet prévient : à vingt mètres, ses plombs s’entendent aussi fort que le cri d’une goule qui va frapper, bien au-dessus du vent', () => {
  const force = (nom: keyof typeof SONS, x: number) => 20 * Math.log10(placer(SONS[nom].niveau, SONS[nom], ICI, { x, y: 1.6, z: 0 }).volume)
  for (const x of [5, 20]) expect(force('filet-balance', x)).toBeGreaterThanOrEqual(force('goule-attaque', x))
  expect(force('filet-balance', 20) - (SONS['fond-vent'].niveau + 20 * Math.log10(NATURES.rue.vent))).toBeGreaterThan(6)
})

test('le haut-parleur s’entend de la grue ; dessous, le cri de celle qui va frapper passe toujours ; le claquoir, à trois mètres, ne couvre pas les voix', () => {
  const force = (nom: keyof typeof SONS, x: number, mur = 0) => 20 * Math.log10(placer(SONS[nom].niveau, SONS[nom], ICI, { x, y: 1.6, z: 0 }, mur).volume)
  for (const cri of ['goule-attaque', 'sprinteuse-attaque'] as const) for (const mur of [0, 1]) expect(force('fond-radio', 0.5), cri).toBeLessThan(force(cri, 6, mur) - 3)
  for (const goule of ['goule-repos', 'goule-attaque', 'sprinteuse-repos'] as const) expect(force('tourelle-claquoir', 3), goule).toBeLessThan(force(goule, 10))
  // La grue est à dix-sept mètres du haut-parleur du quai.
  expect(force('fond-radio', 17)).toBeGreaterThan(SONS['fond-vent'].niveau + 20 * Math.log10(NATURES['ciel ouvert'].vent) + 6)
})

test('voix : une goule qui va frapper passe devant douze tirs, un pas ne coupe pas douze goules au repos', () => {
  const pleines = (nom: keyof typeof SONS) => Array.from({ length: VOIX_AU_PLUS }, () => ({ importance: SONS[nom].importance, volume: 1 }))
  const nouvelle = (nom: keyof typeof SONS, volume = 1) => ({ importance: SONS[nom].importance, volume })
  for (const coup of ['goule-attaque', 'sprinteuse-attaque'] as const) expect(quiCede(pleines('tir-assaut'), nouvelle(coup, 0.1))).toBe(0)
  expect(quiCede([...pleines('tir-assaut').slice(1), nouvelle('pas-pierre')], nouvelle('goule-attaque'))).toBe(11)
  for (const nom of ['pas-pierre', 'goule-pas-pierre', 'chute-corps', 'rare-choc', 'travail-tole'] as const) expect(quiCede(pleines('goule-repos'), nouvelle(nom))).toBe('aucune')
  // Rien ne prend la place d'une goule qui va frapper.
  for (const nom of Object.keys(SONS) as (keyof typeof SONS)[]) if (!nom.endsWith('-attaque')) for (const coup of ['goule-attaque', 'sprinteuse-attaque'] as const) expect(quiCede(pleines(coup), nouvelle(nom))).toBe('aucune')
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

test('réponse d’un type d’écho : la bonne durée, qui s’éteint, deux canaux différents', () => {
  for (const type of TYPES) {
    const duree = TAILLES[type.taille].duree * MATIERES[type.matiere].duree
    const retard = Math.round(TAILLES[type.taille].retard * 48000)
    const hasard = suite()
    const [tout, droite] = reponse(type, 48000, hasard)
    expect(tout.length).toBe(retard + Math.ceil(duree * 48000))
    // Rien avant que les premiers murs répondent.
    expect(tout.slice(0, retard).every((v) => v === 0)).toBe(true)
    const gauche = tout.slice(retard)
    const energie = (canal: Float32Array, de: number, a: number) => canal.slice(de * canal.length, a * canal.length).reduce((s, v) => s + v * v, 0)
    // La réponse perd 60 dB sur sa durée : le dernier dixième pèse moins d'un dix-millième du premier.
    expect(energie(gauche, 0.9, 1) / energie(gauche, 0, 0.1)).toBeLessThan(1e-4)
    expect(tout).not.toEqual(droite)
    // Un son grave ressort avec la moitié de son énergie de chaque côté, quel que soit le type : les tables disent seules lequel est fort.
    // Moyenne sur les fréquences de 100 à 500 Hz : à une seule fréquence, une réverbération monte et descend de plusieurs décibels
    // et sur quatre tirages : quelques coups de façade portent presque tout l'écho d'une rue.
    let somme = 0
    for (const canal of [tout, droite, ...reponse(type, 48000, hasard)])
      for (let hertz = 100; hertz < 500; hertz += 10) {
        let [cos, sin] = [0, 0]
        for (let i = 0; i < canal.length; i++) {
          cos += canal[i]! * Math.cos((2 * Math.PI * hertz * i) / 48000)
          sin += canal[i]! * Math.sin((2 * Math.PI * hertz * i) / 48000)
        }
        somme += (cos * cos + sin * sin) / 160
      }
    expect(Math.abs(10 * Math.log10(somme / 0.5)), nomEcho(type)).toBeLessThan(2.5)
  }
})

test('le fusil de chasse est plus fort que le pistolet, et tout a un écho, sauf le fond, le tonnerre, les vagues, la victoire et ce qui est dans la tête du joueur ou dans un menu', () => {
  expect(SONS['tir-chasse'].niveau - SONS['tir-pistolet'].niveau).toBeGreaterThanOrEqual(3)
  for (const nom of NOMS) expect('famille' in SONS[nom], nom).toBe(!/^(fond-|vague-|victoire|rare-orage|joueur-(mort|chute)|menu-)/.test(nom))
})

test('les pas du joueur ne couvrent pas ceux des goules, sur aucun sol', () => {
  for (const sol of ['pierre', 'bois', 'eau', 'sable'] as const) {
    const [moi, elle] = (['joueur', 'goule'] as const).map((qui) => bruitDePas(qui, sol)).map(({ nom, plus }) => SONS[nom].niveau + plus)
    expect(elle! - moi!, sol).toBeGreaterThanOrEqual(12)
  }
})

/** Le niveau de l'écho d'un bruit de près, en décibels, dans chaque dixième de seconde après lui : même échelle que `niveau`. */
const echoDansLeTemps = (nom: 'tir-pistolet' | 'pas-pierre' | 'goule-repos' | 'barricade-coup', zone: string) => {
  const { niveau, famille } = SONS[nom]
  const endroit = { ...RUE, zone }
  const [gauche, droite] = reponse(typeEcho(endroit), 48000, suite())
  // `niveau` se compte sur 0,4 s : toute l'énergie du bruit y tient. Un vrai tir, plus grave que ce claquement, garde plus d'écho.
  const total = niveau + 10 * Math.log10(0.4) + 20 * Math.log10(forceEcho(famille, endroit))
  return Array.from({ length: 8 }, (_, i) => {
    const energie = [gauche, droite].flatMap((canal) => [...canal.slice(i * 4800, (i + 1) * 4800)]).reduce((s, v) => s + v * v, 0)
    return total + 10 * Math.log10(energie / 0.1 + 1e-12)
  })
}
const ventDe = (nature: Nature) => SONS['fond-vent'].niveau + 20 * Math.log10(NATURES[nature].vent)

test('l’écho d’un tir passe nettement au-dessus du vent dans une rue, une salle et la halle, et celui de tes pas s’entend à couvert', () => {
  for (const [zone, nature] of [['street_4', 'rue'], ['atelier', 'couvert'], ['marche', 'couvert']] as const) expect(echoDansLeTemps('tir-pistolet', zone)[1]! - ventDe(nature), zone).toBeGreaterThan(10)
  // Une demi-seconde après, seule la halle résonne encore.
  expect(echoDansLeTemps('tir-pistolet', 'marche')[5]! - ventDe('couvert')).toBeGreaterThan(2)
  expect(echoDansLeTemps('tir-pistolet', 'atelier')[5]!).toBeLessThan(ventDe('couvert'))
  for (const zone of ['atelier', 'marche']) expect(echoDansLeTemps('pas-pierre', zone)[0]!, zone).toBeGreaterThan(ventDe('couvert'))
  // Une goule et un choc sur le bois en ont aussi.
  for (const nom of ['goule-repos', 'barricade-coup'] as const) for (const zone of ['atelier', 'marche']) expect(echoDansLeTemps(nom, zone)[0]!, `${nom}, ${zone}`).toBeGreaterThan(ventDe('couvert') + 6)
  // La halle, un peu plus forte à la demande du porteur.
  expect(TAILLES.halle.plus - TAILLES.salle.plus).toBeGreaterThanOrEqual(5)
})

test('rue, salle, halle et dehors ne se confondent pas : à un moment au moins, 6 dB séparent deux d’entre eux au-dessus du vent', () => {
  const zones = ['street_4', 'atelier', 'marche', 'quai']
  const niveaux = zones.map((zone) => echoDansLeTemps('tir-pistolet', zone).map((v) => Math.max(v, ventDe('couvert'))))
  for (const [i, a] of niveaux.entries()) for (const [j, b] of niveaux.entries()) if (i < j) expect(Math.max(...a.map((v, k) => Math.abs(v - b[k]!))), `${zones[i]} et ${zones[j]}`).toBeGreaterThan(6)
})

test('une cour répète plus vite qu’une rue, et dehors la réponse arrive tard', () => {
  const premier = (taille: 'rue' | 'cour') => TAILLES[taille].rebonds![0]![0]
  expect(premier('cour')).toBeLessThan(0.7 * premier('rue'))
  expect(TAILLES.cour.rebonds!.length).toBeGreaterThan(TAILLES.rue.rebonds!.length)
  expect(TAILLES.dehors.retard).toBeGreaterThan(0.15)
})

test('une rue et une cour renvoient le bruit coup par coup ; la halle le laisse mourir sans répéter', () => {
  const pointe = (type: Parameters<typeof reponse>[0], secondes: number) => {
    const [canal] = reponse(type, 48000, suite())
    const force = (a: number, b: number) => Math.sqrt(canal.slice(Math.round(a * 48000), Math.round(b * 48000)).reduce((s, v) => s + v * v, 0) / (b - a))
    const quand = TAILLES[type.taille].retard + secondes
    return force(quand, quand + 0.008) / force(quand - 0.02, quand)
  }
  for (const taille of ['rue', 'cour'] as const) for (const [quand] of TAILLES[taille].rebonds!) expect(pointe({ taille, matiere: 'dur' }, quand), `${taille} ${quand}`).toBeGreaterThan(2)
  for (const quand of [0.1, 0.2]) expect(pointe({ taille: 'halle', matiere: 'dur' }, quand)).toBeLessThan(1.5)
})

test('échos : un pas en a plus qu’un tir, une voix moins ; plus l’espace est grand, plus il dure ; bois et tissus l’abrègent et le baissent', () => {
  expect(ECHOS.pas).toBeLessThan(ECHOS.tir)
  expect(ECHOS.voix).toBeGreaterThan(ECHOS.tir)
  expect(TAILLES['petite pièce'].duree).toBeLessThan(TAILLES.salle.duree)
  expect(TAILLES.salle.duree).toBeLessThan(TAILLES.halle.duree)
  for (const cle of ['duree', 'coupure', 'plus'] as const) {
    expect(MATIERES.bois[cle]).toBeLessThan(MATIERES.dur[cle])
    expect(MATIERES.doux[cle]).toBeLessThan(MATIERES.bois[cle])
  }
  // À 2,4 s, le porteur trouvait trop d'écho ; et aucun ne monte à moins de 7 dB du bruit : la halle a été renforcée à sa demande.
  for (const echo of TYPES) {
    expect(TAILLES[echo.taille].duree * MATIERES[echo.matiere].duree).toBeLessThan(1.7)
    for (const famille of ['tir', 'choc', 'pas', 'voix'] as const) expect(20 * Math.log10(forceEcho(famille, { ...RUE, echo }))).toBeLessThan(-7)
  }
  // À découvert, presque rien.
  expect(forceEcho('tir', { ...RUE, nature: 'pont' })).toBeLessThan(forceEcho('tir', RUE) / 2)
  expect(forceEcho(undefined, HALLE)).toBe(0)
})
