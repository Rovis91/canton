// Ticket #14 : les tables des trois préréglages de difficulté. Critères de la spec E2 : C9 et C33 (seconde partie).
// Aucune valeur n'est recopiée : les tests ne portent que sur l'ordre entre les valeurs des tables.
import { expect, test } from 'vitest'
import { ARENE } from './arene.ts'
import { ARMES } from './arme.ts'
import { DECORS } from './decors.ts'
import { DIFFICULTES, composerVague, sansDegat, type Difficulte, type Vague } from './difficulte.ts'
import { DEPLACEMENT } from './deplacement.ts'
import { HATE, TYPES, type TypeEnnemi } from './ennemis.ts'
import { creerNavigation } from './navigation.ts'
import { JOUEUR } from './partie.ts'

const PREREGLAGES = Object.entries(DIFFICULTES) as [string, Difficulte][]
const ECRITES = Array.from({ length: 10 }, (_, i) => i + 1)
/** La résistance d'une vague, sans son boss, qui vient seul à la fin (boss.test.ts) ; une sprinteuse y pèse la goule qu'elle remplace : moins de vie, mais plus vite. */
const pointsDeVie = (d: Difficulte, numero: number) => composerVague(d, numero).ennemis.filter((e) => e.type !== 'boss').reduce((somme, e) => somme + (e.type === 'sprinteuse' ? d.ennemis.goule.vie : e.vie), 0)
const compte = (d: Difficulte, numero: number, type: string) => composerVague(d, numero).ennemis.filter((e) => e.type === type).length

test('trois préréglages : A « clément », B « tendu », C « rude »', () => {
  expect(PREREGLAGES.map(([lettre, d]) => [lettre, d.nom])).toEqual([['A', 'clément'], ['B', 'tendu'], ['C', 'rude']])
})

test.for(PREREGLAGES)('préréglage %s : l’argent de départ paie une barricade', ([, d]) => {
  expect(d.argentDeDepart).toBeGreaterThanOrEqual(d.barricade.prix)
})

test.for(PREREGLAGES)('C9, préréglage %s : dix vagues écrites, toutes différentes, et le total des points de vie ne baisse jamais de l’une à la suivante', ([, d]) => {
  expect(d.vagues).toHaveLength(10)
  expect(new Set(d.vagues.map((v) => `${v.goules} + ${v.brutes}`)).size).toBe(10)
  for (const numero of ECRITES.slice(1)) expect(pointsDeVie(d, numero), `vague ${numero}`).toBeGreaterThanOrEqual(pointsDeVie(d, numero - 1))
})

test.for(PREREGLAGES)('préréglage %s : une vague écrite se compose de ses goules puis de ses brutes, aux points de vie de leur type, tour à tour à ses entrées, qui sont des entrées de l’arène', ([, d]) => {
  for (const numero of ECRITES) {
    const ecrite = d.vagues[numero - 1]!
    const { cadence, ennemis } = composerVague(d, numero)
    expect(cadence).toBe(ecrite.cadence)
    expect(ennemis.map((e) => e.type)).toEqual([...Array(ecrite.goules).fill('goule'), ...Array(ecrite.brutes).fill('brute')])
    for (const [i, e] of ennemis.entries()) {
      expect(e.vie).toBe(d.ennemis[e.type].vie)
      expect(e.entree).toBe(ecrite.entrees[i % ecrite.entrees.length])
      expect(ARENE.entrees![e.entree]).toBeDefined()
    }
    expect(ecrite.entrees.length).toBeGreaterThan(0)
    expect(new Set(ecrite.entrees).size).toBe(ecrite.entrees.length)
  }
})

test.for(PREREGLAGES)('C9, préréglage %s : la première brute de la partie arrive seule, après les goules de sa vague', ([, d]) => {
  const premiere = ECRITES.find((numero) => compte(d, numero, 'brute') > 0)!
  const types = composerVague(d, premiere).ennemis.map((e) => e.type)
  expect(types.filter((type) => type === 'brute')).toHaveLength(1)
  expect(types.at(-1)).toBe('brute')
  expect(types.length).toBeGreaterThan(1)
})

test.for(PREREGLAGES)('C9, préréglage %s : la vague 11 et les suivantes reprennent la dixième, ennemis et points de vie multipliés par le facteur à chaque vague de plus', ([, d]) => {
  expect(d.facteur).toBeGreaterThan(1)
  const dixieme = d.vagues[9]!
  for (const numero of [11, 12, 13, 20]) {
    const plus = d.facteur ** (numero - 10)
    const { cadence, ennemis } = composerVague(d, numero)
    expect(cadence).toBe(dixieme.cadence)
    expect(compte(d, numero, 'goule')).toBe(Math.round(dixieme.goules * plus))
    expect(compte(d, numero, 'brute')).toBe(Math.round(dixieme.brutes * plus))
    for (const e of ennemis) expect(e.vie).toBe(Math.round(d.ennemis[e.type].vie * plus))
    expect(new Set(ennemis.map((e) => e.entree))).toEqual(new Set(dixieme.entrees))
    // Toujours plus dure que la précédente : plus d'ennemis, et plus résistants.
    expect(ennemis.length).toBeGreaterThan(composerVague(d, numero - 1).ennemis.length)
    expect(pointsDeVie(d, numero)).toBeGreaterThan(pointsDeVie(d, numero - 1))
  }
})

test('C33 : de A à C, pour chaque vague écrite, le total des points de vie des ennemis ne baisse pas, et l’argent de départ ne monte pas', () => {
  const { A, B, C } = DIFFICULTES
  for (const numero of ECRITES) {
    expect(pointsDeVie(B, numero), `vague ${numero}, de A à B`).toBeGreaterThanOrEqual(pointsDeVie(A, numero))
    expect(pointsDeVie(C, numero), `vague ${numero}, de B à C`).toBeGreaterThanOrEqual(pointsDeVie(B, numero))
  }
  expect(B.argentDeDepart).toBeLessThanOrEqual(A.argentDeDepart)
  expect(C.argentDeDepart).toBeLessThanOrEqual(B.argentDeDepart)
})

const { difficultes: QUARTIER, decor: { entrees } } = DECORS.xiguan
test.for(Object.entries(QUARTIER) as [string, Difficulte][])('S19, S29, quartier, préréglage %s : quinze vagues écrites, de plus en plus dures et sans saut, et la partie se gagne à la dernière ; personne n’a tout acheté avant la vague 10', ([, d]) => {
  expect([d.vagues.length, d.derniere]).toEqual([15, 15])
  const points = d.vagues.map((_, i) => pointsDeVie(d, i + 1))
  for (const [i, p] of points.entries()) if (i > 0) expect(p / points[i - 1]!, `vague ${i + 1}`).toBeGreaterThanOrEqual(1)
  // Aucune ne demande plus d'une moitié de plus que la précédente.
  for (let i = 1; i < 15; i++) expect(points[i]! / points[i - 1]!, `vague ${i + 1}`).toBeLessThan(1.5)
  const gains = d.vagues.slice(0, 9).reduce((s, v) => s + d.prime + v.goules * d.ennemis.goule.gain + v.brutes * d.ennemis.brute.gain, d.argentDeDepart)
  const { chasse, assaut, mainsSures, cuirEpais, bricoleur } = d.prix
  expect(gains).toBeLessThan(chasse + assaut + mainsSures + cuirEpais + bricoleur)
  for (const e of d.vagues.flatMap((v) => v.entrees)) expect(entrees![e]).toBeDefined()
})

test.for(Object.entries(QUARTIER) as [string, Difficulte][])('S29, quartier, préréglage %s : les cinq dernières vagues ont chacune leur visage', ([, d]) => {
  const [nuee, brutes, goules, sansReprise, derniere] = d.vagues.slice(10) as [Vague, Vague, Vague, Vague, Vague]
  const part = (v: Vague) => v.brutes / (v.goules + v.brutes)
  const arrivee = (v: Vague) => (v.goules + v.brutes) * v.cadence
  expect(part(nuee)).toBeLessThan(0.03)
  expect(part(brutes)).toBe(Math.max(...d.vagues.map(part)))
  // Deux brutes de suite n'arrivent jamais du même côté du quartier.
  const cotes = composerVague(d, 12).ennemis.filter((e) => e.type === 'brute').map((e) => entrees![e.entree]!.x < 60)
  for (const [i, cote] of cotes.entries()) if (i > 0) expect(cote).not.toBe(cotes[i - 1])
  expect([goules.brutes, goules.entrees.length]).toEqual([0, entrees!.length])
  expect(sansReprise.goules * sansReprise.brutes).toBeGreaterThan(0)
  // Sans temps mort : aucune autre vague n'arrive aussi vite.
  expect(d.vagues.filter((v) => v.cadence <= sansReprise.cadence)).toEqual([sansReprise])
  expect(arrivee(derniere)).toBe(Math.max(...d.vagues.map(arrivee)))
  // Les brutes entrent après les goules (`composerVague`) : la dernière finit sur plus de brutes que celle d'avant.
  expect(derniere.brutes).toBeGreaterThan(sansReprise.brutes)
})

test.for(Object.entries(QUARTIER) as [string, Difficulte][])('S17, quartier, préréglage %s : des sprinteuses dès la vague 4, des échafaudeurs dès la 6, à la place de goules ; ni le nombre d’ennemis ni l’argent d’une vague ne montent', ([, d]) => {
  const { goule, sprinteuse, echafaudeur } = d.ennemis
  expect(echafaudeur).toEqual(sprinteuse)
  expect(sprinteuse.vie).toBeLessThan(goule.vie)
  expect(sprinteuse.degats).toBe(goule.degats)
  const argent = (numero: number, v: Vague) => composerVague({ ...d, vagues: d.vagues.map((w, i) => (i === numero - 1 ? v : w)) }, numero).ennemis.map((e) => d.ennemis[e.type].gain).reduce((s, g) => s + g, 0)
  for (const [i, v] of d.vagues.entries()) {
    const numero = i + 1
    const vives = compte(d, numero, 'sprinteuse')
    if (numero < 4) expect(vives, `vague ${numero}`).toBe(0)
    else expect(vives, `vague ${numero}`).toBeGreaterThan(0)
    // Les échafaudeurs (#87), après elles, sauf à leur nuée : une petite part des goules, au même prix.
    const grimpeurs = compte(d, numero, 'echafaudeur')
    if (numero < 6 || numero === 11) expect(grimpeurs, `vague ${numero}`).toBe(0)
    else expect(grimpeurs, `vague ${numero}`).toBeGreaterThan(0)
    expect(compte(d, numero, 'goule') + vives + grimpeurs + compte(d, numero, 'pecheur')).toBe(v.goules)
    expect(argent(numero, v)).toBeLessThanOrEqual(argent(numero, { ...v, sprinteuses: 0, echafaudeurs: 0 }))
    // Réparties : chaque moitié des goules en a sa part, à une près.
    const troupe = composerVague(d, numero).ennemis.slice(0, v.goules).map((e) => +(e.type === 'sprinteuse'))
    const debut = troupe.slice(0, Math.floor(v.goules / 2)).reduce((s, n) => s + n, 0)
    expect(Math.abs(2 * debut - vives)).toBeLessThanOrEqual(2)
  }
  // La onzième est leur nuée : plus de la moitié de la vague.
  expect(compte(d, 11, 'sprinteuse')).toBeGreaterThan(composerVague(d, 11).ennemis.length / 2)
})

test('#103, quartier : de clément à rude, chaque ennemi est nettement plus dur et rapporte moins, chaque article coûte plus cher, et chaque vague demande bien plus', () => {
  const { A, B, C } = QUARTIER as Record<string, Difficulte>
  for (const [doux, dur] of [[A!, B!], [B!, C!]] as const) {
    for (const type of Object.keys(TYPES) as TypeEnnemi[]) {
      const [avant, apres] = [doux.ennemis[type], dur.ennemis[type]]
      expect(apres.vie, type).toBeGreaterThan(avant.vie)
      expect(apres.degats, type).toBeGreaterThan(avant.degats)
      if (type !== 'boss') expect(apres.gain, type).toBeLessThan(avant.gain)
      expect(apres.vitesse ?? TYPES[type].vitesse, type).toBeGreaterThanOrEqual(avant.vitesse ?? TYPES[type].vitesse)
    }
    for (const type of ['goule', 'brute', 'pecheur'] as const) expect(dur.ennemis[type].vitesse, type).toBeGreaterThan(doux.ennemis[type].vitesse ?? TYPES[type].vitesse)
    for (const [article, prix] of Object.entries(dur.prix)) expect(prix, article).toBeGreaterThan(doux.prix[article as keyof typeof doux.prix])
    for (const piece of ['mur', 'tourelle', 'mine', 'barbele'] as const) expect(dur[piece].prix, piece).toBeGreaterThan(doux[piece].prix)
    expect(dur.chanceMunitions).toBeLessThan(doux.chanceMunitions)
    expect(dur.prime).toBeLessThan(doux.prime)
    for (let numero = 1; numero <= 15; numero++) expect(pointsDeVie(dur, numero), `vague ${numero}`).toBeGreaterThan(1.4 * pointsDeVie(doux, numero))
  }
  // Clément garde les allures d'origine.
  for (const e of Object.values(A!.ennemis)) expect(e.vitesse).toBeUndefined()
})

test.for(PREREGLAGES)('préréglage %s : un coup de fusil de chasse tue une brute, aucun coup ne tue un joueur en pleine vie, et le joueur qui marche sème goules, brutes et pêcheurs', ([, { ennemis }]) => {
  expect(ennemis.brute.vie).toBeLessThanOrEqual(ARMES.chasse.plombs * ARMES.chasse.degats)
  for (const { degats } of Object.values(ennemis)) expect(degats).toBeLessThan(JOUEUR.vie)
  for (const type of ['goule', 'brute', 'pecheur'] as const) expect(ennemis[type].vitesse ?? TYPES[type].vitesse, type).toBeLessThan(DEPLACEMENT.marche)
  // Les derniers d'une vague, qui se pressent, restent loin de son sprint, comme la sprinteuse.
  for (const type of ['goule', 'brute', 'pecheur'] as const) expect((ennemis[type].vitesse ?? TYPES[type].vitesse) * HATE, type).toBeLessThan(7.3)
  expect(ennemis.brute.vitesse ?? TYPES.brute.vitesse).toBeLessThan(ennemis.goule.vitesse ?? TYPES.goule.vitesse)
})

test('le préréglage sans dégât ne change que les dégâts des ennemis', () => {
  const { B } = DIFFICULTES
  const inoffensif = sansDegat(B)
  expect(inoffensif.ennemis.goule).toEqual({ ...B.ennemis.goule, degats: 0 })
  expect(inoffensif.ennemis.brute).toEqual({ ...B.ennemis.brute, degats: 0 })
  expect(inoffensif.ennemis.sprinteuse).toEqual({ ...B.ennemis.sprinteuse, degats: 0 })
  expect({ ...inoffensif, ennemis: B.ennemis }).toEqual(B)
})

test.for(Object.entries(QUARTIER) as [string, Difficulte][])('retours du 27 décembre, quartier, préréglage %s : des goules seules aux vagues 1 à 3, des brutes dès la 7 et pas avant, et une dizaine de vagues qui montent de cinq ennemis au plus', ([, d]) => {
  for (const numero of [1, 2, 3]) expect(new Set(composerVague(d, numero).ennemis.map((e) => e.type)), `vague ${numero}`).toEqual(new Set(['goule']))
  expect(d.vagues.map((v) => v.brutes > 0).indexOf(true)).toBe(6)
  const nombres = d.vagues.map((v) => v.goules + v.brutes)
  for (let i = 1; i < 10; i++) expect(nombres[i]! - nombres[i - 1]!, `vague ${i + 1}`).toBeLessThanOrEqual(5)
})

test('chaque entrée du quartier a ses neuf places au sol des ennemis, et sert à au moins une vague', async () => {
  const navigation = await creerNavigation(DECORS.xiguan.decor)
  for (const [rang, { x, z, pieds }] of entrees!.entries()) {
    for (const dx of [-1.5, 0, 1.5]) for (const dz of [-1.5, 0, 1.5]) expect(navigation.sol({ x: x + dx, y: pieds, z: z + dz }, { x: 0.4, y: 0.4, z: 0.4 }), `entrée ${rang}`).not.toBeNull()
    expect(QUARTIER.B.vagues.some((v) => v.entrees.includes(rang)), `entrée ${rang}`).toBe(true)
  }
  navigation.liberer()
})
